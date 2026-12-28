// Plays the built page in a browser, as the app does, and checks every message.
// Needs Playwright: npm run build && node tools/check.mjs [folder for screenshots]
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { PRODUCTS } from '../src/core.js';
const { chromium } = createRequire(import.meta.url)('playwright');
const url = new URL('../../assets/game/index.html', import.meta.url).href,
  shots = process.argv[2],
  browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });

async function check(name, shop, run, viewport = { width: 360, height: 640 }) {
  const p = await browser.newPage({ viewport }),
    errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  await p.addInitScript(() => {
    window.sent = [];
    window.Mav = { postMessage: (m) => window.sent.push(JSON.parse(m)) };
  });
  await p.goto(`${url}?debug`);
  await p.waitForFunction(() => window.sent.some((m) => m.type === 'ready'));
  await p.evaluate((s) => {
    window.SplinterStreet.configure(JSON.stringify({ sound: true, ...(s && { shop: s }) }));
    // The check moves the time itself; drawing every frame would only cost time.
    window.SplinterStreet.debug.still = true;
  }, shop);
  const js = (f, a) => p.evaluate(f, a),
    state = () => js(() => window.SplinterStreet.state),
    sent = (type) => js((t) => window.sent.filter((m) => m.type === t).length, type),
    go = (...a) =>
      js((v) => {
        window.SplinterStreet.debug.go(...v);
        window.SplinterStreet.debug.draw();
      }, a),
    /** Works like a careful player until the piece is finished. */
    build = () =>
      js(() => {
        const { debug } = window.SplinterStreet;
        for (let i = 0; i < 8 && window.SplinterStreet.state.mode === 'work'; i++) {
          debug.auto(60);
          debug.draw();
          debug.skip(1.7);
        }
        return window.SplinterStreet.state.mode;
      }),
    skip = (s) => js((t) => window.SplinterStreet.debug.skip(t), s);
  await run({ p, js, state, sent, go, build, skip });
  if (shots) await p.screenshot({ path: `${shots}/check-${name}.png` });
  await p.close();
  assert.deepEqual(errors, [], name);
  console.log('ok', name);
}

const flow = [
  // One whole order, with buttons, ads and the shop.
  () =>
    check('order', { made: 7, coins: 500, level: 3 }, async ({ p, js, state, sent, go, build, skip }) => {
      await js(() => window.SplinterStreet.setInset(62));
      assert.match(await p.textContent('#where'), /7 made/);
      await p.click('#play');
      assert.equal(await sent('start'), 1);
      await go('birdhouse', -1);
      await p.click('#go');
      assert.equal((await state()).kind, 'saw');
      assert.equal(await build(), 'cans', 'the colour comes after the last nail');
      assert.equal(await p.locator('#c-list button').count(), 3);
      await p.click('[data-key=teal]');
      assert.equal(await build(), 'reveal');
      const { coins, made } = await state();
      assert.equal(made, 8);
      await js(() => window.SplinterStreet.setRewarded(true));
      await skip(2.5);
      assert.equal((await state()).mode, 'won');
      assert.equal(await sent('over'), 1);
      const pay = parseInt((await p.textContent('#w-coins')).trim().replace(',', ''), 10),
        ad = await p.locator('#double').boundingBox();
      assert.equal(coins, 500 + pay);
      assert.equal(await p.locator('#w-stars .on').count(), 3);
      assert.ok(ad.y + ad.height <= 640 - 62 - 6, 'the buttons keep clear of the banner');
      await p.click('#double');
      await js(() => window.SplinterStreet.reward('double'));
      await js(() => window.SplinterStreet.reward('double'));
      assert.equal((await state()).coins, coins + pay, 'only once');
      await p.click('#vip');
      await js(() => window.SplinterStreet.reward('vip'));
      assert.equal(await sent('reward'), 2);
      assert.ok(await js(() => window.SplinterStreet.debug.shop.vip));
      // The shop, from the result card and back.
      await p.click('#w-shop');
      const wide = await js(() => Math.max(...[...document.querySelectorAll('.item button')].map((b) => b.offsetWidth)));
      assert.ok(wide < 120, `a button is ${wide} wide`);
      await p.click('[data-key=saw]');
      await p.click('#t-woods');
      await p.click('[data-key=oak]');
      assert.equal(await js(() => window.SplinterStreet.debug.shop.s.wood), 'oak');
      await p.click('#shop-done');
      assert.equal((await state()).mode, 'won');
      await p.click('#next');
      assert.equal(await sent('again'), 1);
      await js(() => window.SplinterStreet.start());
      assert.equal((await state()).mode, 'greet');
      assert.ok((await sent('save')) > 3);
    }),
  // A real finger on the screen for every tool that is dragged.
  () =>
    check('fingers', null, async ({ p, state, go, skip, js }) => {
      const draw = () => js(() => window.SplinterStreet.debug.draw());
      for (const [id, step] of [['car', 0], ['board', 1], ['sign', 0], ['bat', 0], ['birdhouse', 2]]) {
        await go(id, step);
        await p.mouse.move(180, 330);
        await p.mouse.down();
        for (let i = 0; i < 3; i++) {
          await p.mouse.move(175 + i * 4, 210, { steps: 5 });
          await skip(0.1);
          await p.mouse.move(180, 390, { steps: 5 });
          await skip(0.1);
        }
        await p.mouse.up();
        await draw();
        const s = await state();
        assert.ok(s.prog > 0.01, `${s.kind}: ${s.prog}`);
      }
      // Hammer and drill: hold, then let go.
      for (const [id, step] of [['birdhouse', 1], ['car', 1]]) {
        await go(id, step);
        await p.mouse.move(180, 330);
        await p.mouse.down();
        await js(() => {
          const { debug } = window.SplinterStreet,
            j = debug.job;
          for (let i = 0; i < 400 && (j.nails ? j.lift < j.zone[0] + 0.03 : j.hole.depth < j.hole.goal); i++) debug.skip(0.02);
        });
        await p.mouse.up();
        await skip(0.2);
        assert.ok((await state()).prog > 0, id);
      }
    }),
  () =>
    check('pause', { made: 3, coins: 321, shelf: [{ id: 'car', can: 'red', wood: 'pine' }] }, async ({ p, js, state, sent, go }) => {
      assert.equal((await state()).coins, 321, 'the saved shop is back');
      await go('sign', 0);
      await p.click('#pause');
      assert.equal(await sent('paused'), 1);
      const before = await state();
      await p.mouse.move(180, 400);
      await p.mouse.down();
      await p.mouse.move(180, 200, { steps: 5 });
      await p.mouse.up();
      assert.equal((await state()).prog, before.prog, 'nothing moves in a pause');
      await p.click('#p-settings');
      assert.equal(await sent('settings'), 1);
      await p.click('#resume');
      assert.equal((await state()).paused, false);
      await p.click('#sound');
      assert.equal(await p.getAttribute('#sound', 'aria-pressed'), 'false');
    }),
];
// Every product, from the first cut to the reveal, in every kind of wood.
const ids = Object.keys(PRODUCTS),
  woods = ['pine', 'oak', 'cherry', 'walnut', 'ebony'],
  groups = [0, 1, 2].map((k) => ids.filter((_, i) => i % 3 === k)),
  products = groups.map((list, k) => () =>
    check(`products${k}`, null, async ({ js, state, go, build, skip }) => {
      for (const id of list) {
        await go(id, 0, { wood: woods[ids.indexOf(id) % 5] });
        let mode = await build();
        if (mode === 'cans') {
          await js(() => document.querySelector('#c-list button').click());
          mode = await build();
        }
        assert.equal(mode, 'reveal', id);
        await js(() => window.SplinterStreet.debug.draw());
        await skip(2.5);
        assert.equal((await state()).mode, 'won', id);
      }
    }),
  );
// Three pages at a time are quick without choking a small computer.
const queue = [...flow, ...products];
await Promise.all([0, 1, 2].map(async () => {
  while (queue.length) await queue.shift()();
}));
await browser.close();
