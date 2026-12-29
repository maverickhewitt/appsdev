// Plays the built page in a browser, as the app does, and checks every message.
// Needs Playwright: npm run build && node tools/check.mjs [folder for screenshots]
import assert from 'node:assert/strict';
import { check, done } from './studio.mjs';
const N = 'GateSwarm';
const soon = async (state, ahead, mode, bot) => {
  for (let i = 0; i < 40 && (await state()).mode !== mode; i++) await ahead(4, bot);
  assert.equal((await state()).mode, mode);
};
await Promise.all([
  check(N, 'win', {}, async ({ p, state, sent, call, ahead }) => {
    await p.click('#play');
    assert.equal(await sent('start'), 1);
    // A real finger: hold to fire, slide to aim, let go to stop.
    await p.mouse.move(180, 500);
    await p.mouse.down();
    await p.waitForFunction(() => window.GateSwarm.state.crowd > 2);
    await p.mouse.move(80, 480, { steps: 4 });
    await p.waitForFunction(() => window.GateSwarm.state.x < -1.4);
    await p.mouse.up();
    const { crowd } = await state();
    await ahead(0.5);
    assert.ok((await state()).crowd <= crowd * 2, 'stops firing');
    await soon(state, ahead, 'won', true);
    const s = await state();
    assert.equal(s.save.stage, 2);
    assert.equal(s.save.coins, 41);
    assert.equal(await sent('over'), 1);
    assert.equal(await p.isVisible('#triple'), false, 'no ad offer without an ad');
    await call('setRewarded', true);
    await p.click('#triple');
    await call('reward', 'triple');
    await call('reward', 'triple');
    assert.equal((await state()).save.coins, 123, 'paid once');
    await p.click('[data-on=won] [data-kind=rate]');
    assert.deepEqual([(await state()).save.rate, (await state()).save.coins], [1, 83]);
    await p.click('#next');
    assert.equal(await sent('again'), 1);
    await call('start');
    assert.equal((await state()).stage, 2);
  }),
  check(N, 'lose', { stage: 7, rev: 4 }, async ({ p, js, state, call, ahead }) => {
    await call('setRewarded', true);
    await p.click('#offer');
    await call('reward', 'turbo');
    await p.click('#play');
    assert.ok((await state()).rate > (await state()).normal * 1.7, 'turbo');
    await soon(state, ahead, 'over', false);
    const s = await state();
    assert.deepEqual([s.save.stage, s.save.tries], [7, 1]);
    await p.click('#mega');
    await call('reward', 'mega');
    await p.click('#again');
    await call('start');
    assert.equal((await state()).charge, 1);
    await p.mouse.click(180, 400);
    assert.equal((await state()).charge < 0.1, true, 'a tap lets the champion go');
    await js(() => window.GateSwarm.debug.skip(0.2));
  }),
  check(N, 'shop', { coins: 200, stage: 3, rev: 2 }, async ({ p, state, call }) => {
    await call('setInset', 62);
    const low = await p.locator('#to-shop').boundingBox();
    assert.ok(low.y + low.height <= 700 - 62, 'buttons stay above the banner');
    await p.click('#to-shop');
    await p.click('#squads button:nth-child(2)');
    const { save } = await state();
    assert.deepEqual([save.squad, save.coins, save.squads], [1, 50, [0, 1]]);
    assert.equal(await p.locator('#cannons button:nth-child(2)').isDisabled(), true);
    await p.click('[data-on=shop] [data-kind=champion]');
    assert.deepEqual([(await state()).save.champion, (await state()).save.coins], [1, 5]);
    await p.click('#shop-done');
    assert.equal((await state()).mode, 'start');
  }),
  check(N, 'pause', { stage: 30, rate: 9, power: 8, champion: 8 }, async ({ p, state, call, ahead }) => {
    await p.click('#play');
    await ahead(12, true);
    const { calls, triangles, crowd } = await state();
    console.log({ calls, triangles, crowd });
    await call('pause');
    assert.equal((await state()).paused, true);
    await p.click('#restart');
    assert.deepEqual([(await state()).mode, (await state()).paused, (await state()).crowd], ['play', false, 0]);
    for (const n of [5, 7, 10, 13, 16, 21]) {
      await p.evaluate((k) => window.GateSwarm.debug.go(k), n);
      await ahead(8, true);
    }
    await call('setAudio', false, true);
  }),
]);
await done();
