// Plays the built page in a browser, as the app does, and checks every message.
// Needs Playwright: npm run build && node tools/check.mjs [folder for screenshots]
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const url = new URL('../../assets/game/index.html', import.meta.url).href,
  shots = process.argv[2],
  browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });

async function check(name, valley, run, viewport = { width: 360, height: 700 }) {
  const p = await browser.newPage({ viewport }),
    errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  await p.addInitScript(() => {
    window.sent = [];
    window.Mav = { postMessage: (m) => window.sent.push(JSON.parse(m)) };
  });
  await p.goto(`${url}?debug`);
  await p.waitForFunction(() => window.sent.some((m) => m.type === 'ready'));
  await p.evaluate((v) => {
    window.TurnipHollow.configure(JSON.stringify({ sound: true, valley: v && { ...window.TurnipHollow.debug.g.toJSON(), ...v } }));
    // The camera glides to its place first.
    for (let i = 0; i < 4; i++) window.TurnipHollow.debug.draw();
  }, valley);
  const js = (f, a) => p.evaluate(f, a),
    state = () => js(() => window.TurnipHollow.state),
    sent = (type) => js((t) => window.sent.filter((m) => m.type === t).length, type),
    ahead = (seconds) =>
      js((s) => {
        window.TurnipHollow.debug.skip(s);
        window.TurnipHollow.debug.draw();
      }, seconds),
    /** A real tap on a tile. */
    tile = async (x, y, up = 0) => {
      await js(() => window.TurnipHollow.debug.draw());
      const [a, b] = await js((t) => window.TurnipHollow.debug.where(...t), [x, y, up]);
      await p.mouse.click(a, b);
    };
  await run({ p, js, state, sent, ahead, tile });
  if (shots) await p.screenshot({ path: `${shots}/check-${name}.png` });
  await p.close();
  assert.deepEqual(errors, [], name);
  console.log('ok', name);
}

await Promise.all([
  check('first-day', null, async ({ p, js, state, sent, ahead, tile }) => {
    await p.click('#play');
    assert.equal(await sent('start'), 1);
    // Four taps on the field line up, and are done one after the other.
    for (const verb of ['till', 'plant', 'water']) {
      for (const x of [6, 7, 8, 9]) await tile(x, 10);
      await ahead(9);
      assert.equal(await js((k) => window.TurnipHollow.debug.g.s.count[k], verb), 4, verb);
    }
    assert.equal((await state()).goal, 3);
    // A drag walks, the big button works.
    let s = await state();
    await p.mouse.move(120, 480);
    await p.mouse.down();
    await p.mouse.move(180, 480, { steps: 4 });
    await ahead(0.5);
    await p.mouse.up();
    assert.ok((await state()).x > s.x + 1, 'the farmer follows the finger');
    await js(() => Object.assign(window.TurnipHollow.debug.g, { x: 7.5, y: 11.6, dx: 0, dy: 1, path: [] }));
    await ahead(0.1);
    s = await js(() => window.TurnipHollow.debug.g.s.count.till);
    const box = await p.locator('#act').boundingBox();
    await p.mouse.move(box.x + 40, box.y + 40);
    await p.mouse.down();
    await ahead(1);
    await p.mouse.up();
    assert.ok((await js(() => window.TurnipHollow.debug.g.s.count.till)) > s, 'the button tills');
    // Home, and to bed.
    await tile(7, 7, 0.4);
    await ahead(4);
    assert.equal((await state()).mode, 'sheet');
    const t = (await state()).time;
    await ahead(2);
    assert.equal((await state()).time, t, 'time stands still on a card');
    await p.click('#s-body .chunky');
    await ahead(1);
    s = await state();
    assert.equal(s.mode, 'day');
    assert.equal(s.day, 2);
    assert.equal(await sent('over'), 1);
    await p.click('#next');
    assert.equal(await sent('again'), 1);
    await js(() => window.TurnipHollow.start());
    assert.equal((await state()).mode, 'play');
  }),
  check('business', { coins: 2000, today: 90, bag: { wood: 60, stone: 40, ore: 9, strawberry: 6, raspberry: 1 }, quest: { who: 'mira', id: 'wood', n: 5, coins: 70, until: 9 } }, async ({ p, js, state, sent, ahead }) => {
    await js(() => window.TurnipHollow.setInset(62));
    await p.click('#play');
    const open = (id, more) => js((a) => window.TurnipHollow.debug.open(...a), [id, more]);
    // No button on a card may cover the words next to it.
    for (const id of ['shop', 'bag', 'crate', 'bakery', 'seeds']) {
      await open(id);
      const wide = await js(() => Math.max(0, ...[...document.querySelectorAll('.item button')].map((b) => b.offsetWidth)));
      assert.ok(wide < 110, `${id}: a button is ${wide} wide`);
      assert.ok(await js(() => [...document.querySelectorAll('.item div')].every((d) => d.scrollWidth <= d.clientWidth + 1)), id);
    }
    await open('shop');
    await p.click('[data-key=buy-turnip]');
    assert.equal((await state()).bag.turnip_seed, 1);
    await p.click('text=Tools');
    await p.click('[data-key=tool-can]');
    await p.click('text=More');
    assert.ok(await p.isDisabled('[data-key=buy-hen]'));
    await p.click('#close');
    await open('coop');
    await p.click('#build');
    await open('board');
    await p.click('#help');
    await p.click('#close');
    await open('crate');
    await p.click('#sell-all');
    await p.click('#close');
    await open('talk', 'mira');
    await p.click('[data-key=stone]');
    await p.click('text=Bye!');
    let s = await state();
    assert.equal(s.bag.strawberry, undefined);
    assert.equal(s.bag.wood, 25);
    assert.equal(await js(() => window.TurnipHollow.debug.g.s.met.mira), 2);
    // Too tired: one ad a day gives the energy back.
    await js(() => (window.TurnipHollow.debug.g.s.energy = 0));
    await js(() => window.TurnipHollow.setRewarded(true));
    await open('tired');
    await p.click('#refill');
    assert.equal(await sent('reward'), 1);
    await js(() => window.TurnipHollow.reward('energy'));
    s = await state();
    assert.ok(s.energy >= 100 && s.mode === 'play');
    await open('tired');
    assert.equal(await p.isVisible('#refill'), false, 'once a day');
    await p.click('#close');
    // Midnight comes by itself, and the earnings double once.
    await js(() => (window.TurnipHollow.debug.g.time = 1439));
    await ahead(1);
    s = await state();
    assert.equal(s.mode, 'day');
    const earned = parseInt((await p.textContent('#d-coins')).trim(), 10),
      ad = await p.locator('#double').boundingBox();
    assert.ok(earned > 90);
    assert.ok(ad.y + ad.height <= 640 - 62 - 10, 'the buttons keep clear of the banner');
    await p.click('#double');
    await js(() => window.TurnipHollow.reward('double'));
    await js(() => window.TurnipHollow.reward('double'));
    assert.equal((await state()).coins, s.coins + earned);
  }, { width: 360, height: 640 }),
  check('pause', { day: 4, coins: 321, time: 800 }, async ({ p, js, state, sent, ahead }) => {
    assert.match(await p.textContent('#where'), /An old farm|day 4/);
    await p.click('#play');
    assert.equal((await state()).coins, 321, 'the saved valley is back');
    assert.ok((await state()).time >= 800);
    await p.click('#pause');
    assert.equal(await sent('paused'), 1);
    const t = await js(() => window.TurnipHollow.debug.g.time);
    await p.waitForTimeout(200);
    assert.equal(await js(() => window.TurnipHollow.debug.g.time), t);
    await p.click('#p-settings');
    assert.equal(await sent('settings'), 1);
    await p.click('#resume');
    // Fishing with real taps: the first one is too early.
    await js(() => {
      const { g } = window.TurnipHollow.debug;
      Object.assign(g, { x: 22.5, y: 25.4 });
      g.cast({ x: 21, y: 25 });
      g.fishing.t = 99;
    });
    await p.mouse.click(180, 420);
    assert.equal((await state()).fishing, undefined);
    await js(() => {
      const { g } = window.TurnipHollow.debug;
      g.cast({ x: 21, y: 25 });
      g.fishing.t = 0;
    });
    await ahead(0.1);
    assert.ok(await p.isVisible('#reel'));
    for (let i = 0; i < 4 && (await state()).fishing; i++)
      await js(() => {
        const f = window.TurnipHollow.debug.g.fishing;
        f.at = f.zone;
        window.TurnipHollow.debug.g.reel();
      });
    await ahead(0.1);
    assert.equal(await js(() => window.TurnipHollow.debug.g.s.count.fish), 1);
  }),
  ...[0, 1, 2, 3].map((q) =>
    check(`season${q}`, null, async ({ js, ahead }) => {
      // Every corner of the valley in every season, with everything built, and no errors.
      await js((s) => {
        const plots = {},
          crops = ['turnip', 'potato', 'strawberry', 'tomato', 'corn', 'melon', 'carrot', 'eggplant', 'pumpkin', 'leek', 'snowcabbage', 'frostberry'];
        crops.forEach((c, i) => [0, 1, 2, 9].forEach((n, k) => (plots[(9 + k + (i > 8 ? 4 : 0)) * 32 + 4 + (i % 9)] = { c, g: n, w: k % 2 === 0 })));
        window.TurnipHollow.debug.go({ day: s * 7 + 7, plots, things: {}, built: ['coop', 'bridge', 'greenhouse', 'barn', 'mill', 'tower'], hens: 6, cows: 4, rain: s === 1 });
        window.TurnipHollow.debug.g.grow();
      }, q);
      for (const [x, y, time] of [[7, 12, 400], [24, 7, 700], [22, 16, 1100], [8, 20, 1250], [6, 27, 1350], [22, 25, 1420]]) {
        await js((a) => Object.assign(window.TurnipHollow.debug.g, a), { x: x + 0.5, y: y + 0.5, time });
        await ahead(1);
      }
      for (const id of ['house', 'crate', 'shop', 'bakery', 'seeds', 'bag', 'board']) await js((i) => window.TurnipHollow.debug.open(i), id);
      for (const id of ['odette', 'tobin', 'mira', 'fenn', 'juno']) await js((i) => window.TurnipHollow.debug.open('talk', i), id);
    }),
  ),
]);
await browser.close();
