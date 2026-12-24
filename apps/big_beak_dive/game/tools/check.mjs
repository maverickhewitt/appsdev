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
  await p.evaluate((s) => window.BigBeakDive.configure(JSON.stringify(s)), save);
  const js = (f, a) => p.evaluate(f, a),
    state = () => js(() => window.BigBeakDive.state),
    sent = (type) => js((t) => window.sent.filter((m) => m.type === t).length, type),
    /** Runs the game ahead, with or without the automatic player. */
    ahead = (seconds, bot = false) =>
      js(
        ([s, b]) => {
          const d = window.BigBeakDive.debug;
          d.bot = b;
          d.skip(s);
          d.bot = false;
        },
        [seconds, bot],
      );
  await run({ p, js, state, sent, ahead });
  if (shots) await p.screenshot({ path: `${shots}/check-${name}.png` });
  await p.close();
  assert.deepEqual(errors, [], name);
  console.log('ok', name);
}

await Promise.all([
  check('steer', {}, async ({ p, js, state, sent, ahead }) => {
    await p.click('#play');
    assert.equal(await sent('start'), 1);
    await ahead(1);
    // A real drag to the right.
    await p.mouse.move(180, 500);
    await p.mouse.down();
    await p.mouse.move(260, 500, { steps: 5 });
    await p.mouse.up();
    await ahead(0.5);
    assert.ok((await state()).x > 0.8, 'the pelican follows the finger');
    // The start bubble takes one jellyfish, the next one turns the pelican round.
    await js(() => {
      const d = window.BigBeakDive.debug.dive;
      // A spare bubble on the way would rightly block the second one.
      d.items = d.items.filter((o) => o.type !== 'jelly' && o.type !== 'shield');
      d.add('jelly', d.x, d.y + 3);
      d.add('jelly', d.x, d.y + 16);
    });
    await ahead(1);
    assert.equal((await state()).phase, 'down');
    await ahead(2.4);
    assert.equal((await state()).phase, 'up');
    await ahead(14, true);
    const s = await state();
    assert.equal(s.mode, 'won');
    assert.equal(s.save.dives, 1);
    assert.equal(s.save.coins, s.prize);
    assert.equal(await sent('over'), 1);
  }),
  check('prize', { dives: 5, coins: 100, up: { lungs: 2 } }, async ({ p, js, state, sent, ahead }) => {
    await p.click('#play');
    await ahead(35, true);
    let s = await state();
    assert.equal(s.mode, 'won');
    assert.ok(s.prize > 0);
    assert.equal(await p.isVisible('#double'), false, 'no ad offer without an ad');
    await js(() => window.BigBeakDive.setRewarded(true));
    assert.equal(await p.isVisible('#deep'), false, 'one ad button at a time');
    await p.click('#double');
    assert.equal(await sent('reward'), 1);
    await js(() => window.BigBeakDive.reward('double'));
    await js(() => window.BigBeakDive.reward('double'));
    assert.equal((await state()).save.coins, 100 + s.prize * 2, 'coins double once');
    await p.click('#deep');
    await js(() => window.BigBeakDive.reward('deep'));
    assert.equal(await p.isVisible('#deep'), false);
    const deep = s.deep;
    await p.click('#next');
    assert.equal(await sent('again'), 1);
    await js(() => window.BigBeakDive.start());
    s = await state();
    assert.ok(s.deep > deep * 1.5, 'the next dive goes deeper');
    await ahead(3);
    await js(() => window.BigBeakDive.pause());
    assert.equal(await sent('paused'), 1);
    const y = (await state()).y;
    await p.waitForTimeout(200);
    assert.equal((await state()).y, y, 'a pause stops everything');
    await p.click('#resume');
    assert.equal(await sent('start'), 3);
  }),
  check('shop', { dives: 9, coins: 1000, up: { lungs: 3 } }, async ({ p, js, state, ahead }) => {
    await js(() => window.BigBeakDive.setInset(62));
    await p.click('#s-shop');
    await p.click('[data-key=beak]');
    const s = await state();
    assert.deepEqual(s.save.up, { lungs: 3, beak: 1 });
    assert.equal(s.save.coins, 1000 - 120);
    const done = await p.locator('#shop-done').boundingBox();
    assert.ok(done.y + done.height <= 640 - 62, 'the list fits a small phone, above the banner');
    await p.click('#shop-done');
    await p.click('#play');
    await ahead(35, true);
    await js(() => window.BigBeakDive.setRewarded(true));
    const ad = await p.locator('#double').boundingBox();
    assert.ok(ad.y + ad.height <= 640 - 62 - 10, 'the result card keeps clear of the banner');
  }, { width: 360, height: 640 }),
  ...[0, 1].map((half) =>
    check(`long${half}`, { dives: 9 }, async ({ js, state, ahead }) => {
      // Every part of the sea, and no errors.
      for (let n = half * 3; n < 48; n += 8) {
        await js((x) => window.BigBeakDive.debug.go({ lungs: x, beak: x % 9, reach: x % 5 }), n);
        await ahead(42, true);
        assert.equal((await state()).mode, 'won');
      }
      await js((h) => window.BigBeakDive.debug.go({ lungs: h ? 30 : 12 }), half);
      await ahead(9, true);
    }),
  ),
]);
await browser.close();
