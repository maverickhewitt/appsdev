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

async function check(name, save, run) {
  const p = await browser.newPage({ viewport: { width: 360, height: 700 } }),
    errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  await p.addInitScript(() => {
    window.sent = [];
    window.Mav = { postMessage: (m) => window.sent.push(JSON.parse(m)) };
  });
  await p.goto(`${url}?debug`);
  await p.waitForFunction(() => window.sent.some((m) => m.type === 'ready'));
  await p.evaluate((s) => window.OtterFerry.configure(JSON.stringify(s)), save);
  const js = (f, a) => p.evaluate(f, a),
    state = () => js(() => window.OtterFerry.state),
    sent = (type) => js((t) => window.sent.filter((m) => m.type === t).length, type),
    /** Runs the game ahead; `see` is how far the automatic player looks, 0 is nobody playing. */
    ahead = (seconds, see = 0) =>
      js(([s, b]) => {
        const d = window.OtterFerry.debug;
        d.bot = b;
        d.skip(s);
        d.bot = 0;
      }, [seconds, see]);
  await run({ p, js, state, sent, ahead });
  if (shots) await p.screenshot({ path: `${shots}/check-${name}.png` });
  await p.close();
  assert.deepEqual(errors, [], name);
  console.log('ok', name);
}
/** Fills every dock with boats nobody at the front is waiting for. */
const jam = (js) =>
  js(() => {
    const { game: g, skip } = window.OtterFerry.debug;
    for (let i = 0; i < 40 && !g.over; i++) {
      const b = g.boats.find((o) => g.movable(o) && o.color !== g.queue[0]) || g.boats.find((o) => g.movable(o));
      if (b && g.freeDock() >= 0) g.tap(b);
      skip(0.3);
    }
  });

await Promise.all([
  check('win', {}, async ({ p, js, state, sent, ahead }) => {
    await p.click('#play');
    assert.equal(await sent('start'), 1);
    // A real tap on the boat that the hand points at.
    await ahead(1);
    const at = await js(() => {
      const { game: g, toScreen } = window.OtterFerry.debug;
      const b = g.boats.find((o) => g.movable(o) && o.color === g.queue[0]) || g.boats.find((o) => g.movable(o)),
        [x, z] = g.middle(b);
      return toScreen(x, 0.3, z);
    });
    await p.mouse.click(...at);
    assert.equal(await js(() => window.OtterFerry.debug.game.left), 1, 'a tap moves the boat under it');
    await ahead(60, 12);
    await p.waitForFunction(() => window.OtterFerry.state.mode === 'won');
    const s = await state();
    assert.equal(s.save.level, 2);
    assert.equal(s.coins, 80);
    assert.equal(await p.isVisible('#double'), false, 'no ad offer without an ad');
    await js(() => window.OtterFerry.setRewarded(true));
    await p.click('#double');
    await js(() => window.OtterFerry.reward('coins'));
    await js(() => window.OtterFerry.reward('coins'));
    assert.equal((await state()).coins, 100, 'coins double once');
    await p.click('#next');
    assert.equal(await sent('again'), 1);
    await js(() => window.OtterFerry.start());
    assert.equal((await state()).level, 2);
  }),
  check('stuck', { level: 12, coins: 0, sort: 0, dock: 1 }, async ({ p, js, state, sent }) => {
    await p.click('#play');
    await jam(js);
    assert.equal((await state()).mode, 'stuck');
    assert.equal(await p.isVisible('#s-sort'), false, 'nothing to pay with');
    await p.click('#s-dock');
    assert.equal((await state()).mode, 'play');
    assert.equal((await state()).save.dock, 0);
    await jam(js);
    assert.equal((await state()).mode, 'stuck');
    await js(() => window.OtterFerry.setRewarded(true));
    await p.click('#s-sort');
    assert.equal(await sent('reward'), 1);
    await js(() => window.OtterFerry.reward('sort'));
    assert.equal((await state()).paused, true, 'waits until the ad is closed');
    await p.click('#resume');
    assert.equal((await state()).paused, false);
  }),
  check('pause', { level: 20, coins: 500 }, async ({ p, js, state, ahead }) => {
    await p.click('#play');
    await js(() => window.OtterFerry.setInset(62));
    await ahead(8, 12);
    await js(() => window.OtterFerry.pause());
    assert.equal((await state()).paused, true);
    await p.click('#restart');
    const s = await state();
    assert.deepEqual([s.mode, s.paused, s.over], ['play', false, null]);
    await ahead(6, 12);
    await p.click('#dock');
    const low = await p.locator('#tools').boundingBox();
    assert.ok(low.y + low.height <= 700 - 62, 'buttons stay above the banner');
  }),
  check('long', { level: 33 }, async ({ p, js, state, ahead }) => {
    // Thirty different levels in a row, with every kind of boat, and no errors.
    for (let l = 5; l < 65; l += 2) {
      await js((n) => window.OtterFerry.debug.go(n), l);
      await ahead(25, 10);
    }
    await p.waitForTimeout(200);
    assert.ok(await state());
  }),
]);
await browser.close();
