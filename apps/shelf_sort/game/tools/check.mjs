// Plays the built page in a browser, as the app does, and checks every message.
// Needs Playwright: npm run build && node tools/check.mjs [folder for screenshots]
import assert from 'node:assert/strict';
import { check, done } from './studio.mjs';
const N = 'ShelfSort';
await Promise.all([
  check(N, 'win', {}, async ({ p, js, state, sent, call, ahead }) => {
    await p.click('#play');
    assert.equal(await sent('start'), 1);
    await ahead(1);
    // Real fingers finish the first level by dragging.
    for (let i = 0; i < 40 && !(await state()).over; i++) {
      const [from, to] = await js(() => {
        const d = window.ShelfSort.debug,
          m = d.next();
        return [d.at(m.shelf, m.slot), d.at(m.to, m.into)];
      });
      await p.mouse.move(...from);
      await p.mouse.down();
      await p.mouse.move(...to, { steps: 3 });
      await ahead(0.4);
      await p.mouse.up();
      await ahead(0.6);
    }
    assert.equal((await state()).over, 'won', 'dragging works');
    await ahead(2);
    const s = await state();
    assert.equal(s.mode, 'won');
    assert.equal(s.save.level, 2);
    assert.ok(s.coins >= 95);
    assert.equal(await p.isVisible('#double'), false, 'no ad offer without an ad');
    await call('setRewarded', true);
    await p.click('#double');
    await call('reward', 'coins');
    await call('reward', 'coins');
    assert.equal((await state()).coins, s.coins + s.coins - 80, 'coins double once');
    await p.click('#next');
    assert.equal(await sent('again'), 1);
    await call('start');
    assert.equal((await state()).level, 2);
  }),
  check(N, 'timeout', { level: 14, coins: 120, magnet: 0, shuffle: 1, freeze: 1, rev: 3 }, async ({ p, state, sent, call, ahead }) => {
    await p.click('#play');
    await p.click('#shuffle');
    assert.equal((await state()).save.shuffle, 0);
    const { left } = await state();
    await p.click('#magnet');
    assert.deepEqual([(await state()).coins, (await state()).left], [30, left - 3]);
    await ahead(420);
    assert.equal((await state()).mode, 'timeout');
    assert.equal(await p.isVisible('#more'), false, 'nothing to pay with');
    await call('setRewarded', true);
    await p.click('#more');
    assert.equal(await sent('reward'), 1);
    await call('reward', 'time');
    assert.equal((await state()).paused, true, 'waits until the ad is closed');
    await p.click('#resume');
    assert.ok((await state()).time > 40);
  }),
  check(N, 'pause', { level: 20, coins: 500, rev: 1 }, async ({ p, state, call, ahead }) => {
    await p.click('#play');
    await call('setInset', 62);
    const low = await p.locator('#tools').boundingBox();
    assert.ok(low.y + low.height <= 700 - 62, 'buttons stay above the banner');
    await ahead(4, true);
    await call('pause');
    const { time } = await state();
    await p.waitForTimeout(300);
    assert.equal((await state()).time, time, 'the clock stands still');
    await p.click('#restart');
    assert.deepEqual([(await state()).mode, (await state()).paused, (await state()).over], ['play', false, null]);
  }),
  check(N, 'long', { level: 30 }, async ({ p, state, ahead }) => {
    for (const l of [5, 13, 24, 36, 41, 60]) {
      await p.evaluate((n) => window.ShelfSort.debug.go(n), l);
      await ahead(70, true);
      assert.equal((await state()).over, 'won', `level ${l}`);
    }
  }),
]);
await done();
