// Plays the built page in a browser, as the app does, and checks every message.
// Needs Playwright: npm run build && node tools/check.mjs [folder for screenshots]
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const url = new URL('../../assets/game/index.html', import.meta.url).href,
  shots = process.argv[2],
  browser = await chromium.launch({
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  });

async function check(name, save, run, viewport = { width: 360, height: 700 }) {
  const p = await browser.newPage({ viewport }),
    errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  await p.addInitScript(() => {
    window.sent = [];
    window.Mav = { postMessage: (m) => window.sent.push(JSON.parse(m)) };
  });
  await p.goto(`${url}?debug`);
  await p.waitForFunction(() => window.sent.some((m) => m.type === 'ready'));
  await p.evaluate((s) => window.SatayDash.configure(JSON.stringify(s)), save);
  const js = (f, a) => p.evaluate(f, a),
    state = () => js(() => window.SatayDash.state),
    sent = (type) => js((t) => window.sent.filter((m) => m.type === t).length, type),
    /** Runs the game ahead; `pace` is seconds between the automatic player's taps, 0 is nobody playing. */
    ahead = (seconds, pace = 0) =>
      js(
        ([s, b]) => {
          const d = window.SatayDash.debug;
          d.bot = b;
          d.skip(s);
          d.bot = 0;
        },
        [seconds, pace],
      );
  await run({ p, js, state, sent, ahead });
  if (shots) await p.screenshot({ path: `${shots}/check-${name}.png` });
  await p.close();
  assert.deepEqual(errors, [], name);
  console.log('ok', name);
}

await Promise.all([
  check('win', {}, async ({ p, js, state, sent, ahead }) => {
    await p.click('#play');
    assert.equal(await sent('start'), 1);
    // A real tap on the satay box, then on the cooked satay.
    const tap = async (kind) => {
      const at = await js((k) => {
        const d = window.SatayDash.debug;
        return d.toScreen(...d.targets().find((t) => t[0] === k)[2]);
      }, kind);
      await p.mouse.click(...at);
    };
    await ahead(2);
    await tap('put');
    assert.equal(await js(() => window.SatayDash.debug.game.grill[0]?.food), 0, 'satay is on the grill');
    await ahead(5);
    await tap('take');
    assert.equal(await js(() => window.SatayDash.debug.game.served), 1, 'the customer got it');
    await ahead(120, 0.6);
    let s = await state();
    assert.equal(s.mode, 'won');
    assert.equal(s.save.night, 2);
    assert.equal(s.save.coins, s.earned);
    assert.equal(await p.isVisible('#double'), false, 'no ad offer without an ad');
    await js(() => window.SatayDash.setRewarded(true));
    await p.click('#double');
    assert.equal(await sent('reward'), 1);
    await js(() => window.SatayDash.reward('coins'));
    await js(() => window.SatayDash.reward('coins'));
    s = await state();
    assert.equal(s.save.coins, s.earned * 2, 'coins double once');
    await p.click('#next');
    assert.equal(await sent('again'), 1);
    await js(() => window.SatayDash.start());
    assert.equal((await state()).night, 2);
    await ahead(3);
  }),
  check('short', { night: 12, coins: 200 }, async ({ p, js, state, sent, ahead }) => {
    await p.click('#play');
    await ahead(25, 0.8);
    await ahead(200);
    let s = await state();
    assert.equal(s.mode, 'short');
    assert.equal(s.save.night, 12);
    assert.equal(s.save.coins, 200 + s.earned);
    assert.equal(await p.isVisible('#rescue'), false);
    await js(() => window.SatayDash.setRewarded(true));
    await p.click('#rescue');
    await js(() => window.SatayDash.reward('rescue'));
    assert.equal((await state()).paused, true, 'waits until the ad is closed');
    await p.click('#resume');
    const first = s.earned;
    await ahead(20, 0.7);
    await ahead(200);
    s = await state();
    assert.ok(s.earned > first);
    assert.equal(s.save.coins, 200 + s.earned, 'coins are never paid twice');
    assert.equal(await p.isVisible('#rescue'), false, 'one second chance a night');
  }),
  check('shop', { night: 9, coins: 1000 }, async ({ p, state, js, ahead }) => {
    await js(() => window.SatayDash.setInset(62));
    await p.click('#to-shop');
    await p.click('[data-key=grill]');
    await p.click('[data-key=grill]');
    await p.click('[data-key=tray]');
    let s = await state();
    assert.deepEqual(s.save.up, { grill: 2, tray: 1 });
    assert.equal(s.save.coins, 1000 - 90 - 260 - 80);
    assert.equal(await p.isDisabled('[data-key=grill]'), true, 'too expensive');
    const done = await p.locator('#shop-done').boundingBox();
    assert.ok(done.y + done.height <= 640 - 62, 'the list fits a small phone, above the banner');
    await p.click('#shop-done');
    await p.click('#play');
    assert.equal(await js(() => window.SatayDash.debug.game.grill.length), 5);
    await ahead(9, 0.8);
  }, { width: 360, height: 640 }),
  check('long', { night: 30 }, async ({ js, state, ahead }) => {
    // Many nights in a row with every food and market, and no errors.
    for (let n = 2; n < 40; n += 3) {
      await js((x) => window.SatayDash.debug.go(x, { grill: x % 4, tray: x % 3, coals: x % 5 }), n);
      await ahead(100, 0.7);
      assert.ok(['won', 'short'].includes((await state()).mode));
    }
    await js(() => window.SatayDash.debug.go(26, { grill: 3, tray: 2 }));
    await ahead(13, 1.1);
    await js(() => (window.SatayDash.pause(), (document.body.dataset.screen = 'play')));
  }),
]);
await browser.close();
