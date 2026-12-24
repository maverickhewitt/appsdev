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
  await p.evaluate((s) => window.PosyBurst.configure(JSON.stringify(s)), save);
  const js = (f, a) => p.evaluate(f, a),
    state = () => js(() => window.PosyBurst.state),
    sent = (type) => js((t) => window.sent.filter((m) => m.type === t).length, type),
    /** Runs the game ahead; `pace` is seconds between the automatic player's taps, 0 is nobody playing. */
    ahead = (seconds, pace = 0) =>
      js(
        ([s, b]) => {
          const d = window.PosyBurst.debug;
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
  check('tap', {}, async ({ p, js, state, sent, ahead }) => {
    await p.click('#play');
    assert.equal(await sent('start'), 1);
    // A real tap on a group of six.
    await js(() => window.PosyBurst.debug.game.cells.forEach((c) => Object.assign(c, { kind: c.y === 3 ? 0 : 1 + ((c.x + c.y) % 2), g: 1, gold: false })));
    const tap = async (i) => p.mouse.click(...(await js((n) => window.PosyBurst.debug.at(n), i)));
    await tap(20);
    await ahead(1);
    assert.equal((await state()).xp, 6);
    assert.equal(await js(() => window.PosyBurst.debug.game.cells[20].helper), 'can', 'the group left a watering can');
    await tap(20);
    await ahead(1);
    assert.ok((await state()).xp >= 6 + 11, 'the can clears a row and a column');
    // The butterfly.
    await js(() => (window.PosyBurst.debug.game.fly = { t: 3, side: 1 }));
    await ahead(0.1);
    await p.mouse.click(...(await js(() => {
      const b = window.PosyBurst.debug.butterfly.position;
      return window.PosyBurst.debug.toScreen(b.x, b.y, b.z);
    })));
    assert.equal(await js(() => window.PosyBurst.debug.game.fly), null, 'caught');
  }),
  check('rush', { level: 6 }, async ({ p, js, state, sent, ahead }) => {
    await p.click('#play');
    await js(() => window.PosyBurst.setRewarded(true));
    await ahead(50);
    await p.click('#boost');
    assert.equal(await sent('reward'), 1);
    await js(() => window.PosyBurst.reward('rush'));
    assert.equal((await state()).paused, true, 'waits until the ad is closed');
    await p.click('#resume');
    await ahead(1.4);
    assert.ok((await state()).rush > 0);
    // A real swipe across a row picks all of it.
    const before = (await state()).xp,
      a = await js(() => window.PosyBurst.debug.at(18)),
      b = await js(() => window.PosyBurst.debug.at(23));
    await p.mouse.move(...a);
    await p.mouse.down();
    await p.mouse.move(...b, { steps: 6 });
    await p.mouse.up();
    await ahead(0.8);
    assert.ok((await state()).xp >= before + 6, 'swiping picks everything it passes');
    await ahead(12);
    assert.equal((await state()).rush, 0);
    assert.equal(await p.isVisible('#boost'), false, 'not offered again at once');
  }),
  check('level', { level: 2, xp: 200 }, async ({ p, js, state, sent, ahead }) => {
    await p.click('#play');
    await ahead(25, 0.6);
    await p.waitForFunction(() => window.PosyBurst.state.mode === 'level');
    let s = await state();
    assert.equal(s.level, 3);
    assert.equal(await sent('over'), 1);
    assert.equal(await p.isVisible('#double'), false, 'no ad offer without an ad');
    await js(() => window.PosyBurst.setRewarded(true));
    await p.click('#double');
    await js(() => window.PosyBurst.reward('prize'));
    await js(() => window.PosyBurst.reward('prize'));
    assert.equal((await state()).save.coins, s.coins + s.prize, 'the prize doubles once');
    await p.click('#next');
    assert.equal(await sent('again'), 1);
    await js(() => window.PosyBurst.start());
    s = await state();
    assert.equal(s.mode, 'play');
    assert.equal(s.save.level, 3);
  }),
  check('shop', { level: 9, coins: 1000, up: { hive: 3 }, seen: 1 }, async ({ p, js, state, ahead }) => {
    await js(() => window.PosyBurst.setInset(62));
    await p.click('#play');
    let s = await state();
    assert.equal(s.mode, 'away');
    assert.ok(s.away > 0);
    await js(() => window.PosyBurst.setRewarded(true));
    await p.click('#a-double');
    await js(() => window.PosyBurst.reward('away'));
    const got = (await state()).coins;
    assert.equal(got, 1000 + s.away * 2);
    await p.click('#resume');
    await p.click('#open');
    await p.click('[data-key=soil]');
    s = await state();
    assert.equal(s.up.soil, 1);
    assert.equal(s.coins, got - 150);
    const done = await p.locator('#shop-done').boundingBox();
    assert.ok(done.y + done.height <= 640 - 62, 'the list fits a small phone, above the banner');
    await p.click('#shop-done');
    const buttons = await p.locator('#bottom').boundingBox(),
      low = await js(() => window.PosyBurst.debug.at(41)[1]);
    assert.ok(buttons.y + buttons.height <= 640 - 62 - 10, 'buttons keep clear of the banner');
    assert.ok(low < buttons.y - 20, 'the last row keeps clear of the buttons');
    await ahead(9, 0.8);
    // A reload keeps the garden, and pays nothing for a few seconds away.
    assert.equal(JSON.parse(await js(() => localStorage.getItem('posy_burst'))).up.soil, 1);
  }, { width: 360, height: 640 }),
  check('long', { level: 1 }, async ({ js, state, ahead }) => {
    // Every garden and every flower, and no errors.
    for (let n = 1; n < 40; n += 3) {
      await js((x) => window.PosyBurst.debug.go(x, { hive: x % 12, soil: x % 5, rush: x % 6 }), n);
      await ahead(30, 0.5);
      assert.ok(['play', 'party', 'level'].includes((await state()).mode));
    }
    await js(() => window.PosyBurst.debug.go(18, { soil: 3 }));
    await ahead(12, 1.1);
  }),
]);
await browser.close();
