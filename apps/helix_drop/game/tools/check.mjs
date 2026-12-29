// Plays the built page in a browser, as the app does, and checks every message.
// Needs Playwright: npm run build && node tools/check.mjs [folder for screenshots]
import assert from 'node:assert/strict';
import { check, done } from './studio.mjs';
const N = 'HelixDrop';
await Promise.all([
  check(N, 'win', {}, async ({ p, state, sent, call, ahead }) => {
    await p.click('#play');
    assert.equal(await sent('start'), 1);
    // A real finger: hold to smash, let go to bounce.
    await p.mouse.move(180, 500);
    await p.mouse.down();
    await p.waitForFunction(() => window.HelixDrop.state.at > 1);
    await p.mouse.up();
    const { at } = await state();
    await ahead(1);
    assert.equal((await state()).at, at, 'nothing breaks after letting go');
    await ahead(60, true);
    const s = await state();
    assert.equal(s.mode, 'won');
    assert.equal(s.save.stage, 2);
    assert.equal(s.save.gems, 12);
    assert.equal(await sent('over'), 1);
    await p.click('#next');
    assert.equal(await sent('again'), 1);
    await call('start');
    assert.equal((await state()).stage, 2);
  }),
  check(N, 'crash', { stage: 12, gems: 65, rev: 4 }, async ({ p, js, state, sent, call, ahead }) => {
    assert.equal(await p.isVisible('#fireball'), false, 'no ad offer without an ad');
    await call('setRewarded', true);
    await p.click('#fireball');
    assert.equal(await sent('reward'), 1);
    await call('reward', 'fireball');
    await p.click('#play');
    await js(() => (window.HelixDrop.debug.game.hold = true));
    await ahead(0.2);
    assert.ok((await state()).fire > 0, 'starts on fire');
    for (let i = 0; i < 9 && (await state()).mode !== 'crashed'; i++) {
      await js(() => (window.HelixDrop.debug.game.hold = true));
      await ahead(2);
    }
    const s = await state();
    assert.equal(s.mode, 'crashed');
    await p.click('#revive');
    await call('reward', 'revive');
    assert.equal((await state()).paused, true, 'waits until the ad is closed');
    await p.click('#resume');
    assert.deepEqual([(await state()).at, (await state()).over], [s.at, null]);
  }),
  check(N, 'shop', { gems: 65, stage: 3, rev: 2 }, async ({ p, state, call }) => {
    await call('setInset', 62);
    const low = await p.locator('#to-shop').boundingBox();
    assert.ok(low.y + low.height <= 700 - 62, 'buttons stay above the banner');
    await p.click('#to-shop');
    await p.click('#skins button:nth-child(2)');
    const { save } = await state();
    assert.deepEqual([save.ball, save.gems, save.balls], [1, 5, [0, 1]]);
    assert.equal(await p.locator('#skins button:nth-child(3)').isDisabled(), true);
    await p.click('#shop-done');
    assert.equal((await state()).mode, 'start');
  }),
  check(N, 'pause', { stage: 30 }, async ({ p, state, call, ahead }) => {
    await p.click('#play');
    await ahead(12, true);
    await call('pause');
    assert.equal((await state()).paused, true);
    await p.click('#restart');
    assert.deepEqual([(await state()).mode, (await state()).paused, (await state()).at], ['play', false, 0]);
    for (const n of [5, 7, 10, 13, 16]) {
      await p.evaluate((k) => window.HelixDrop.debug.go(k), n);
      await ahead(8, true);
    }
    await call('setAudio', false, true);
  }),
]);
await done();
