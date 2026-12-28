// Plays the built page in a browser, as the app does, and checks every message.
// Needs Playwright: npm run build && node tools/check.mjs [folder for screenshots] [name of one check]
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const url = new URL('../../assets/game/index.html', import.meta.url).href,
  shots = process.argv[2],
  only = process.argv[3],
  browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });

async function check(name, saved, run, viewport = { width: 360, height: 640 }) {
  if (only && name !== only) return;
  const p = await browser.newPage({ viewport }),
    errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('console', (m) => /Shader Error/.test(m.text()) && errors.push(m.text().slice(0, 300)));
  await p.addInitScript(() => {
    window.sent = [];
    window.Mav = { postMessage: (m) => window.sent.push(JSON.parse(m)) };
  });
  // "still": the check moves the time itself; drawing every frame would only cost time.
  await p.goto(`${url}?debug&still`);
  await p.waitForFunction(() => window.sent.some((m) => m.type === 'ready'));
  await p.evaluate((s) => window.GleamBay.configure(s), JSON.stringify(saved));
  const js = (f, a) => p.evaluate(f, a),
    state = () => js(() => window.GleamBay.state),
    sent = (type) => js((t) => window.sent.filter((m) => m.type === t).length, type),
    skip = (s) => js((v) => window.GleamBay.debug.skip(v), s),
    go = (...a) => js((v) => window.GleamBay.debug.go(...v), a),
    /** The buttons of a screen end above the banner. */
    clear = async (...ids) => {
      for (const id of ids) {
        const b = await p.locator(id).boundingBox();
        assert.ok(b && b.y > 0 && b.y + b.height <= viewport.height - 62, `${id} keeps clear of the banner`);
      }
    };
  await js(() => window.GleamBay.setInset(62));
  await run({ p, js, state, sent, skip, go, clear });
  await js(() => window.GleamBay.debug.draw());
  if (shots) await p.screenshot({ path: `${shots}/check-${name}.png` });
  await p.close();
  assert.deepEqual(errors, [], name);
  console.log('ok', name);
}

const queue = [
  // The first car with a real finger, from the start screen to the pay card and the next car, with ads.
  () =>
    check('job', {}, async ({ p, js, state, sent, skip, clear }) => {
      await clear('#go', '#to-album');
      await p.click('#settings');
      assert.equal(await sent('settings'), 1);
      await p.click('#go');
      assert.equal(await sent('start'), 1, 'the banner goes away');
      await skip(5);
      assert.equal((await state()).step, 'jet');
      const mud = () => js(() => window.GleamBay.debug.g.wash.where.reduce((s, i) => s + window.GleamBay.debug.g.wash.data[i * 4], 0)),
        before = await mud();
      await p.mouse.move(150, 300);
      await p.mouse.down();
      await skip(0.5);
      await p.mouse.move(200, 320);
      await skip(0.5);
      await p.mouse.up();
      assert.ok((await mud()) < before * 0.98, 'the jet takes mud off');
      // Back pauses, and a second Back may leave.
      await js(() => window.GleamBay.pause());
      assert.equal((await state()).screen, 'paused');
      assert.equal(await sent('paused'), 1);
      await clear('#resume', '#p-settings');
      await p.click('#resume');
      assert.equal(await sent('start'), 2);
      await js(() => {
        const { debug } = window.GleamBay;
        while (window.GleamBay.state.screen === 'play') debug.done();
      });
      await skip(6);
      let s = await state();
      assert.equal(s.screen, 'paid');
      assert.equal(s.n, 1);
      assert.equal(await sent('over'), 1);
      const saved = JSON.parse(await js(() => window.sent.filter((m) => m.type === 'save').at(-1).save));
      assert.equal(saved.coins, s.coins);
      assert.ok(saved.album.red.startsWith('data:image/jpeg'));
      assert.ok(await p.isHidden('#double'), 'no video, no offer');
      await p.click('#next');
      assert.equal(await sent('again'), 1, 'the app decides about an ad first');
      assert.equal((await state()).screen, 'paid');
      await js(() => window.GleamBay.start());
      await js(() => window.GleamBay.start()); // a second call changes nothing
      assert.equal(await sent('start'), 3);
      await skip(9);
      s = await state();
      assert.deepEqual([s.screen, s.step, s.car], ['play', 'jet', 'orange']);
    }),
  // Rewarded videos: once each per car, and only while one is ready.
  () =>
    check('rewards', { n: 3, coins: 90 }, async ({ p, js, state, sent, skip, go, clear }) => {
      await js(() => window.GleamBay.setRewarded(true));
      await go('woody', 5);
      await skip(6);
      await clear('#double', '#next', '#to-shop');
      const { coins } = await state();
      await p.click('#double');
      assert.equal(await sent('reward'), 1);
      assert.equal((await state()).coins, coins, 'nothing before the video has been watched');
      await js(() => window.GleamBay.reward('double'));
      assert.equal((await state()).coins, coins + (coins - 90));
      await js(() => window.GleamBay.reward('double'));
      assert.equal((await state()).coins, coins + (coins - 90), 'only once');
      assert.ok(await p.isHidden('#double'));
      await p.click('#to-shop');
      await clear('#gift', '#shop-next');
      await js(() => window.GleamBay.reward('gift'));
      assert.deepEqual(await js(() => ({ ...window.GleamBay.debug.save.up })), { jet: 1 });
      assert.ok(await p.isHidden('#gift'));
      await p.click('[data-up=power]');
      assert.equal(await js(() => window.GleamBay.debug.save.up.power), 1);
      const c = (await state()).coins;
      await js(() => (window.GleamBay.debug.save.coins = 0));
      await p.click('[data-up=foam]');
      assert.equal(await js(() => window.GleamBay.debug.save.up.foam || 0), 0, 'no coins, no tool');
      assert.ok(c >= 0);
    }),
  // The dent step: too early does nothing, in the green pops.
  () =>
    check('dents', { n: 1 }, async ({ js, state, go }) => {
      await go('orange', 3);
      assert.equal((await state()).step, 'dent');
      const line = await js(() => window.GleamBay.debug.bot(90));
      assert.match(line, /^dent \d+/);
      assert.ok((await js(() => window.GleamBay.debug.g.pops)) > 0);
    }),
  // A whole car, with every step done by the player.
  () =>
    check('play', {}, async ({ js, state, go }) => {
      await go('red');
      const line = await js(() => window.GleamBay.debug.bot(240));
      console.log('  first car:', line.split('|').slice(0, 2).join('|'));
      assert.equal((await state()).screen, 'show', line);
    }),
  // Saves: a broken one is ignored, an old one comes back, the sound setting too.
  () =>
    check('save', { n: 9, coins: 777, sound: false, up: { jet: 2 }, album: { red: 'data:image/gif;base64,R0lGODlhAQABAAAAACw=' } }, async ({ p, js, state, clear }) => {
      assert.equal((await state()).coins, 777);
      assert.equal(await p.textContent('#coins'), '777');
      assert.equal(await p.getAttribute('#sound', 'aria-pressed'), 'false');
      await js(() => window.GleamBay.configure('oops'));
      await js(() => window.GleamBay.configure('{}'));
      assert.equal((await state()).coins, 777);
      await p.click('#to-album');
      assert.match(await p.textContent('#many'), /1 of 20/);
      await clear('#album-ok');
      await p.click('#album-ok');
      assert.equal((await state()).screen, 'start');
    }),
  // Every car can be built, washed and paid.
  ...[0, 1, 2].map((part) => () =>
    check(`cars-${part + 1}`, { n: 12 }, async ({ js, state, skip, go }) => {
      const ids = await js(() => window.GleamBay.cars);
      assert.equal(ids.length, 20);
      for (const id of ids.filter((_, i) => i % 3 === part)) {
        await go(id, 5);
        await skip(6);
        const s = await state();
        assert.deepEqual([s.screen, s.car, s.done], ['paid', id, 1]);
      }
    }),
  ),
];
await Promise.all(
  [0, 1, 2].map(async () => {
    for (let job; (job = queue.shift()); ) await job();
  }),
);
await browser.close();
