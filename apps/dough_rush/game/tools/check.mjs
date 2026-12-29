// Plays the built page in a browser, as the app does, and checks every message.
// Needs Playwright: npm run build && node tools/check.mjs [folder for screenshots]
import assert from 'node:assert/strict';
import { check, done } from './studio.mjs';
const N = 'DoughRush',
  plan = ['table1', 'register', 'oven2', 'table2', 'drive', 'shoes', 'carry1', 'runner', 'table3', 'cleaner', 'heat', 'carry2', 'table4', 'runner2'];
await Promise.all([
  check(N, 'first', {}, async ({ p, js, state, sent, call, ahead }) => {
    await p.click('#play');
    assert.equal(await sent('start'), 1);
    // A real thumb: drag to walk, let go to stop.
    const { x, z } = await state();
    await p.mouse.move(180, 480);
    await p.mouse.down();
    await p.mouse.move(120, 430, { steps: 4 });
    await p.waitForFunction((a) => window.DoughRush.state.x < a - 0.8, x);
    await p.mouse.up();
    const stop = await state();
    assert.ok(stop.z < z, 'walks up the screen');
    await ahead(1);
    assert.equal((await state()).x, stop.x, 'stops when the thumb is lifted');
    await ahead(45, true);
    const s = await state();
    assert.ok(s.bought > 0 && s.served > 2, JSON.stringify(s));
    assert.ok((await sent('save')) > 2);
    // Closing and opening the app brings the shop back.
    const saved = await js(() => window.sent.filter((m) => m.type === 'save').at(-1).save);
    assert.ok(JSON.parse(saved).bought.includes('table1'));
    assert.equal(await sent('over'), 0, 'no break while the shop is open');
    await call('pause');
    assert.equal((await state()).paused, true);
  }),
  check(N, 'rewards', { bought: plan.slice(0, 6), cash: 20, rev: 4 }, async ({ p, state, sent, call, ahead }) => {
    await p.click('#play');
    await ahead(1);
    assert.equal(await p.isVisible('#offer'), false, 'no ad offer without an ad');
    await call('setRewarded', true);
    await ahead(1);
    await p.click('#offer', { force: true });
    assert.equal(await sent('reward'), 1);
    await call('reward', 'turbo');
    assert.equal((await state()).paused, true, 'waits until the ad is closed');
    await p.click('#resume');
    assert.equal((await state()).capacity, 9);
    await ahead(1);
    assert.equal(await p.isVisible('#offer'), false, 'one boost at a time');
    await p.click('#halt');
    await p.click('#r-helper');
    await call('reward', 'helper');
    await p.click('#r-cash');
    await call('reward', 'cash');
    await p.click('#resume');
    await ahead(1);
    assert.equal((await state()).staff, 1);
    assert.ok((await state()).boost.cash > 50);
    await ahead(100, true);
    const s = await state();
    assert.deepEqual([s.boost.cash, s.boost.turbo], [0, 0]);
  }),
  check(N, 'grand', { bought: plan, cash: 1700, served: 10, rev: 2 }, async ({ p, js, state, sent, call, ahead }) => {
    await call('setInset', 62);
    const low = await p.locator('#play').boundingBox();
    assert.ok(low.y + low.height <= 700 - 62, 'buttons stay above the banner');
    await call('setInset', 0);
    await p.click('#play');
    for (let i = 0; i < 20 && (await state()).mode === 'play'; i++) await ahead(3, true);
    await ahead(3);
    const s = await state();
    assert.equal(s.mode, 'won');
    assert.deepEqual([s.save.shop, s.save.bought, await sent('over')], [1, [], 1]);
    await p.click('#next');
    assert.equal(await sent('again'), 1);
    await call('start');
    assert.deepEqual([(await state()).shop, (await state()).bought, (await state()).mode], [1, 0, 'play']);
    for (const [shop, n] of [[1, 14], [2, 14], [3, 9]]) {
      await js(([a, b]) => window.DoughRush.debug.go(a, b, 500), [shop, n]);
      await ahead(25, true);
      const { calls, triangles } = await state();
      console.log({ shop, calls, triangles });
    }
    await call('setAudio', false, true);
  }),
]);
await done();
