// Plays the built page in a browser, as the app does, and checks every message.
// Needs Playwright: npm run build && node tools/check.mjs [folder for screenshots]
import assert from 'node:assert/strict';
import { check, done } from './studio.mjs';
const N = 'BladeFlip';
await Promise.all([
  check(N, 'win', {}, async ({ p, state, sent, call, ahead }) => {
    await p.click('#play');
    assert.equal(await sent('start'), 1);
    await p.mouse.click(180, 400);
    assert.equal((await state()).stuck, false, 'a tap flips the blade');
    await p.waitForFunction(() => window.BladeFlip.state.stuck);
    assert.ok((await state()).x > 1);
    await ahead(60, true);
    const s = await state();
    assert.equal(s.mode, 'won');
    assert.equal(s.save.stage, 2);
    assert.ok(s.slices > 3 && s.times >= 2 && s.coins > 9);
    assert.equal(await p.isVisible('#double'), false, 'no ad offer without an ad');
    await call('setRewarded', true);
    await p.click('#double');
    await call('reward', 'double');
    await call('reward', 'double');
    assert.equal((await state()).coins, s.coins * 2, 'coins double once');
    await p.click('#next');
    assert.equal(await sent('again'), 1);
    await call('start');
    assert.equal((await state()).stage, 2);
  }),
  check(N, 'fall', { stage: 9, rev: 1 }, async ({ p, js, state, sent, call, ahead }) => {
    await call('setRewarded', true);
    await p.click('#premium');
    assert.equal(await sent('reward'), 1);
    await call('reward', 'premium');
    assert.equal((await state()).trial, 11);
    await p.click('#play');
    await js(() => {
      const { run } = window.BladeFlip.debug;
      Object.assign(run, { stuck: false, x: run.level.tables[0].x1 + 0.6, y: -3.5, vy: -1 });
    });
    await ahead(3);
    assert.equal((await state()).mode, 'over');
    await p.click('#revive');
    await call('reward', 'revive');
    assert.equal((await state()).paused, true, 'waits until the ad is closed');
    await p.click('#resume');
    assert.deepEqual([(await state()).over, (await state()).stuck], [null, true]);
  }),
  check(N, 'shop', { coins: 100, stage: 3, rev: 2 }, async ({ p, state, call }) => {
    await call('setInset', 62);
    const low = await p.locator('#to-shop').boundingBox();
    assert.ok(low.y + low.height <= 700 - 62, 'buttons stay above the banner');
    await p.click('#to-shop');
    await p.click('#blades button:nth-child(2)');
    const { save } = await state();
    assert.deepEqual([save.blade, save.coins, save.blades], [1, 20, [0, 1]]);
    assert.equal(await p.locator('#blades button:nth-child(3)').isDisabled(), true);
    await p.click('#shop-done');
    assert.equal((await state()).mode, 'start');
  }),
  check(N, 'pause', { stage: 14 }, async ({ p, state, call, ahead }) => {
    await p.click('#play');
    await ahead(6, true);
    await call('pause');
    assert.equal((await state()).paused, true);
    await p.click('#restart');
    assert.deepEqual([(await state()).mode, (await state()).paused, (await state()).x], ['play', false, 0]);
    // One stage of every theme, with everything there is to cut.
    for (const n of [4, 7, 10, 15]) {
      await p.evaluate((k) => window.BladeFlip.debug.go(k), n);
      await ahead(9, true);
    }
  }),
]);
await done();
