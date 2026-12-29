import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SEGS, STEP, Tower, bot, build, spec } from '../src/core.js';

const play = (stage, options, seconds = 150) => {
  const t = new Tower(stage, options);
  for (let i = 0; i < seconds * 60 && !t.over; i++) {
    t.hold = bot(t);
    t.update(1 / 60);
  }
  return t;
};

test('every ring leaves room to pass', () => {
  for (let s = 1; s <= 300; s++)
    for (const [i, r] of build(s).entries()) {
      let open = 0,
        best = 0;
      for (let k = 0; k < SEGS * 2; k++) best = Math.max(best, (open = (r.dark >> k % SEGS) & 1 ? 0 : open + 1));
      assert.ok(best >= 2, `stage ${s} ring ${i}`);
      if (i < 7) assert.equal(r.dark, 0, 'the first rings are free');
    }
});

test('the same stage is always the same tower, and towers grow', () => {
  assert.deepEqual(build(9), build(9));
  assert.notDeepEqual(build(9), build(10));
  assert.ok(spec(30).rings > spec(1).rings && spec(30).spin > spec(1).spin);
});

test('a careful player can finish every tower', () => {
  for (let s = 1; s <= 80; s++) {
    const t = play(s);
    assert.equal(t.over, 'won', `stage ${s} ended with ${t.over} at ${t.at}/${t.rings.length}`);
    assert.ok(t.time > 6, `stage ${s} takes a while`);
  }
});

test('holding without looking crashes, unless the ball is on fire', () => {
  let crashed = 0;
  for (let s = 4; s < 24; s++) {
    const t = new Tower(s);
    t.hold = true;
    for (let i = 0; i < 6000 && !t.over; i++) t.update(1 / 60);
    if (t.over === 'crashed') crashed++;
  }
  assert.ok(crashed > 14, `${crashed} of 20`);
  const t = new Tower(12, { charged: true });
  t.hold = true;
  for (let i = 0; i < 170; i++) t.update(1 / 60);
  assert.equal(t.over, null);
  assert.ok(t.at > 25);
});

test('letting go is always safe, even on a dark wedge', () => {
  const t = new Tower(20);
  t.at = t.rings.findIndex((r) => r.dark);
  t.y = t.top(t.at) + 1;
  for (let i = 0; i < 1200; i++) t.update(1 / 60);
  assert.equal(t.over, null);
  assert.ok(t.events.some((e) => e.type === 'bounce'));
  assert.ok(t.y >= t.top(t.at));
});

test('six rings in a row fill the meter faster, and resting empties it', () => {
  const t = new Tower(1);
  t.hold = true;
  while (t.streak < 5) t.update(1 / 60);
  const slow = t.meter;
  while (t.streak < 7) t.update(1 / 60);
  assert.ok(t.meter - slow > 0.06);
  t.hold = false;
  for (let i = 0; i < 400; i++) t.update(1 / 60);
  assert.equal(t.meter, 0);
});

test('a second chance goes on from the same ring with a shield', () => {
  const t = new Tower(15);
  t.hold = true;
  while (!t.over) t.update(1 / 60);
  const { at } = t;
  assert.equal(t.over, 'crashed');
  assert.ok(t.revive());
  assert.equal(t.at, at);
  t.hold = true;
  for (let i = 0; i < 60; i++) t.update(1 / 60);
  assert.equal(t.over, null);
  assert.ok(t.at > at);
  assert.equal(t.revive(), false);
  assert.ok(STEP > 0);
});
