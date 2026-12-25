// Plays the built page in a browser, as the app does, and checks every message.
// Needs Playwright: npm run build && node tools/check.mjs [folder for screenshots] [name of one check]
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const url = new URL('../../assets/game/index.html', import.meta.url).href,
  shots = process.argv[2],
  only = process.argv[3], // the name of a single check
  browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });

async function check(name, career, run, viewport = { width: 360, height: 640 }) {
  if (only && !name.startsWith(only)) return;
  const p = await browser.newPage({ viewport }),
    errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  await p.addInitScript(() => {
    window.sent = [];
    window.Mav = { postMessage: (m) => window.sent.push(JSON.parse(m)) };
  });
  // "still": the check moves the time itself; drawing every frame would only cost time.
  await p.goto(`${url}?debug&still`);
  await p.waitForFunction(() => window.sent.some((m) => m.type === 'ready'));
  await p.evaluate((c) => window.RubbleRow.configure(JSON.stringify({ sound: true, ...(c && { career: c }) })), career);
  const js = (f, a) => p.evaluate(f, a),
    state = () => js(() => window.RubbleRow.state),
    sent = (type) => js((t) => window.sent.filter((m) => m.type === t).length, type),
    skip = (s) => js((v) => window.RubbleRow.debug.skip(v), s),
    settle = () => js(() => window.RubbleRow.debug.settle()),
    go = (...a) => js((v) => window.RubbleRow.debug.go(...v), a);
  await run({ p, js, state, sent, skip, settle, go });
  await js(() => window.RubbleRow.debug.draw());
  if (shots) await p.screenshot({ path: `${shots}/check-${name}.png` });
  await p.close();
  assert.deepEqual(errors, [], name);
  console.log('ok', name);
}
/** Plenty of dynamite on the wall in front of us. */
const wreck = async ({ js, skip, settle }, places = [0.3, 0.42, 0.55, 0.68]) => {
  await js((l) => l.forEach((x) => window.RubbleRow.debug.tap(x, 0.6)), places);
  await skip(1.2);
  await js(() => window.RubbleRow.debug.fire());
  return settle();
};

const queue = [
  // The first job with a real finger, from the start screen to the next job, with ads.
  () =>
    check('job', null, async (t) => {
      const { p, js, state, sent, skip, settle } = t;
      await js(() => window.RubbleRow.setInset(62));
      const low = await p.locator('#s-yard').boundingBox();
      assert.ok(low.y + low.height <= 640 - 62 - 4, 'the buttons keep clear of the banner');
      assert.ok(await p.isDisabled('#s-yard'), 'the blast yard is still closed');
      assert.ok(await p.isDisabled('#j-next'));
      await p.click('#play');
      assert.equal(await sent('start'), 1);
      await skip(2);
      assert.match(await p.textContent('#tip'), /Tap a wall/);
      assert.ok(await p.isHidden('#fire') || (await p.evaluate(() => getComputedStyle(document.querySelector('#fire')).visibility)) === 'hidden');
      await p.mouse.click(120, 370);
      await p.mouse.click(180, 370);
      assert.equal((await state()).charges, 2);
      await skip(1);
      // Tapping a stick takes it back.
      const at = await js(() => {
        const { debug } = window.RubbleRow;
        let c;
        debug.scene.traverse((o) => o.userData.lamp && o.parent === debug.scene && (c ||= o));
        return debug.project(c.position);
      });
      await p.mouse.click(at[0], at[1]);
      assert.equal((await state()).charges, 1);
      assert.equal((await state()).kit.tnt, 4);
      for (const x of [100, 140, 235]) await p.mouse.click(x, 372);
      await skip(1);
      assert.equal((await state()).charges, 4);
      await p.click('#fire');
      await skip(0.6);
      assert.equal((await state()).phase, 'run');
      assert.equal((await state()).charges, 0);
      await settle();
      const s = await state();
      assert.equal(s.mode, 'show', `the replay after ${s.done}%`);
      assert.equal(await sent('paused'), 1, 'Back is free during the replay');
      await skip(1);
      await p.mouse.click(180, 300);
      await skip(2);
      const { coins, step, mode } = await state();
      assert.equal(mode, 'won');
      assert.equal(await sent('over'), 1);
      assert.equal(step, 1);
      assert.ok(coins > 50);
      assert.ok(await p.isHidden('#double'));
      await js(() => window.RubbleRow.setRewarded(true));
      await p.click('#double');
      assert.equal(await sent('reward'), 1);
      await js(() => (window.RubbleRow.reward('double'), window.RubbleRow.reward('double')));
      assert.equal((await state()).coins, coins * 2, 'only once');
      await p.click('#next');
      assert.equal(await sent('again'), 1);
      await js(() => window.RubbleRow.start());
      assert.equal((await state()).pick, 1);
      assert.equal((await state()).mode, 'play');
      assert.ok((await sent('save')) >= 2);
    }),
  // The replay ends as the job ended.
  () =>
    check('replay', null, async (t) => {
      const { js, state, skip, go } = t;
      await go(1);
      assert.equal(await wreck(t, [0.3, 0.36, 0.7]), 'show');
      const paid = await js(() => document.querySelector('#percent').textContent);
      for (let i = 0; i < 12 && (await state()).mode === 'show'; i++) await skip(2.5);
      const s = await state();
      assert.equal(s.mode, 'won');
      assert.ok(Math.abs(s.done - parseFloat(paid)) < 4, `${s.done} in the replay, ${paid} in the job`);
    }),
  // Not enough: three more sticks for a video, once.
  () =>
    check('extra', null, async (t) => {
      const { p, js, state, sent, skip, go } = t;
      await js(() => window.RubbleRow.setRewarded(true));
      await go(14, { extra: { tnt: 1, ball: 0, rocket: 0 } });
      assert.equal(await wreck(t, [0.5]), 'won');
      assert.match(await p.textContent('#w-title'), /Still standing/);
      assert.equal((await state()).step, 0);
      await p.click('#extra');
      assert.deepEqual(await js(() => window.sent.filter((m) => m.type === 'reward')), [{ type: 'reward', kind: 'extra' }]);
      const before = (await state()).done;
      await js(() => window.RubbleRow.reward('extra'));
      let s = await state();
      assert.equal(s.mode, 'play');
      assert.equal(s.kit.tnt, 3);
      assert.equal(s.done, before, 'the rubble is still there');
      await skip(0.5);
      assert.equal(await wreck(t, [0.3, 0.5, 0.7]), 'won');
      assert.ok(await p.isHidden('#extra'));
      await p.click('#next');
      s = await state();
      assert.equal(await sent('again'), 0, 'no ad after a lost job');
      assert.equal(s.mode, 'play');
      assert.equal(s.done, 0);
      assert.equal(s.kit.tnt, 8);
    }),
  // Ball and rocket: aim, change the mind, go.
  () =>
    check('tools', null, async ({ p, js, state, skip, settle, go }) => {
      await go(11);
      await js(() => window.RubbleRow.debug.tap(0.5, 0.6));
      await skip(1);
      assert.equal((await state()).charges, 1);
      await p.click('[data-tool=ball]');
      let s = await state();
      assert.equal(s.charges, 0);
      assert.equal(s.kit.tnt, 5, 'the stick is back in the bag');
      await js(() => window.RubbleRow.debug.tap(0.5, 0.45));
      assert.equal((await state()).kit.ball, 1, 'aiming costs nothing');
      assert.equal(await p.textContent('#fire'), 'SWING!');
      await p.click('#fire');
      await settle();
      s = await state();
      assert.equal(s.kit.ball, 0);
      assert.ok(s.done > 0.5, `the ball hits (${s.done}%)`);
      await p.click('[data-tool=rocket]');
      await js(() => window.RubbleRow.debug.tap(0.4, 0.58));
      assert.equal(await p.textContent('#fire'), 'FIRE!');
      await p.click('#fire');
      await settle();
      assert.ok((await state()).done > s.done + 0.5, 'the rocket hits');
      assert.equal((await state()).kit.rocket, 0);
    }),
  // Drive round, go up, pause, leave.
  () =>
    check('drive', { coins: 0, step: 3, jobs: 4 }, async ({ p, js, state, sent, skip }) => {
      await p.click('#play');
      await skip(2);
      const eye = () => js(() => window.RubbleRow.debug.project([0, 3, 0]) && window.RubbleRow.debug.scene.children.find((c) => c.isCamera).position.toArray());
      const a = await eye();
      await p.mouse.move(180, 300);
      await p.mouse.down();
      await p.mouse.move(280, 400, { steps: 6 });
      await p.mouse.up();
      await skip(1);
      const b = await eye();
      assert.ok(Math.hypot(a[0] - b[0], a[2] - b[2]) > 8, 'round the house');
      assert.ok(b[1] > a[1] + 2, 'and up');
      assert.equal((await state()).charges, 0, 'a drag throws nothing');
      await p.click('#pause');
      assert.equal(await sent('paused'), 1);
      await p.click('#resume');
      await js(() => window.RubbleRow.pause());
      await p.click('#p-settings');
      assert.equal(await sent('settings'), 1);
      await p.click('#leave');
      assert.equal(await sent('over'), 1);
      const s = await state();
      assert.equal(s.mode, 'start');
      assert.equal(s.paused, false);
    }),
  // Tools and colours, the blast yard, a small phone.
  () =>
    check(
      'shop',
      { coins: 1000, step: 6, jobs: 9 },
      async ({ p, state, skip, js, settle }) => {
        await p.click('#s-shop');
        const done = await p.locator('#shop-done').boundingBox();
        assert.ok(done.y > 0);
        await p.click('[data-key=tnt]');
        await p.click('[data-key=blue]');
        assert.equal((await state()).coins, 480);
        assert.ok(await p.isDisabled('[data-key=gold]'));
        await p.click('#shop-done');
        await p.click('#j-prev');
        assert.equal((await state()).pick, 5);
        await p.click('#s-yard');
        await skip(1.5);
        assert.equal((await state()).yard, true);
        await js(() => [0.4, 0.5, 0.6].forEach((x) => window.RubbleRow.debug.tap(x, 0.6)));
        await skip(1);
        await p.click('#fire');
        await settle();
        const s = await state();
        assert.ok(s.done > 3);
        assert.equal(s.mode, 'play', 'the yard never ends');
        assert.equal(s.coins, 480);
        await p.click('#finish');
        assert.equal((await state()).pick, 6);
        assert.equal((await state()).done, 0);
      },
      { width: 320, height: 568 },
    ),
  // Many buildings one after the other do not fill the memory.
  () =>
    check('memory', null, async ({ js, go }) => {
      const list = [];
      for (let i = 0; i < 16; i++) {
        await go([0, 5, 15, 26][i % 4]);
        await js(() => window.RubbleRow.debug.draw());
        list.push(await js(() => window.RubbleRow.state.memory));
      }
      for (const k of [0, 1]) assert.ok(list[15][k] <= list[7][k] + 1, `${list.map((l) => l[k])}`);
    }),
];
// Three pages at a time: more would only wait for each other.
await Promise.all([0, 1, 2].map(async () => {
  for (let f; (f = queue.shift()); ) await f();
}));
await browser.close();
