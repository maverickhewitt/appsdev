import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DOWN, KINDS, Run, build, plan, timesAt } from '../src/core.js';

const step = (r, seconds) => {
  for (let i = 0; i < seconds * 60 && !r.over; i++) r.update(1 / 60);
};
/** Plays a stage with the automatic player. */
function play(stage) {
  const r = new Run(stage);
  let flips = 0;
  while (!r.over && flips < 150) {
    const taps = plan(r);
    let t = 0,
      i = 0;
    while (!r.over && t < 6 && !(r.stuck && i >= taps.length)) {
      if (i < taps.length && t >= taps[i] - 1e-6) {
        r.tap();
        i++;
      }
      r.update(1 / 60);
      t += 1 / 60;
    }
    flips++;
  }
  return { r, flips };
}

test('a flip on an empty table turns once and sticks further on', () => {
  const r = new Run(1);
  r.level.items.length = 0;
  assert.ok(r.tap());
  assert.equal(r.tap(), false, 'not twice at once');
  step(r, 3);
  assert.ok(r.stuck);
  assert.ok(r.x > 2 && r.x < 4, `${r.x}`);
  assert.ok(Math.abs(Math.atan2(Math.sin(r.angle - DOWN), Math.cos(r.angle - DOWN))) < 1.3);
});

test('every stage can be finished', () => {
  for (let s = 1; s <= 120; s += s < 40 ? 1 : 5) {
    const { r, flips } = play(s);
    assert.equal(r.over, 'won', `stage ${s}: ${r.over} at ${r.x.toFixed(1)} of ${r.level.goal.toFixed(1)}, ${flips} flips`);
    assert.ok(r.slices > 4, `stage ${s}: ${r.slices} slices`);
  }
});

test('the edge cuts and the handle bounces', () => {
  const item = { id: 0, kind: 'melon', x: 1, y: 0, w: 1, h: 0.95 };
  const make = (angle, kind = 'melon') => {
    const r = new Run(1);
    r.level = { ...r.level, items: [{ ...item, kind }], mats: [] };
    r.cut = new Uint8Array(1);
    r.drop = new Float32Array(1);
    Object.assign(r, { stuck: false, x: 0.4, y: 1.2, vx: 2, vy: -3, angle });
    r.tick(1 / 120);
    return r;
  };
  const edge = make(-0.6);
  assert.equal(edge.cut[0], 1);
  assert.equal(edge.events[0].type, 'slice');
  const handle = make(Math.PI - 0.7);
  assert.equal(handle.cut[0], 0);
  assert.ok(handle.vx < 0, 'thrown back');
  const steel = make(-0.6, 'steel');
  assert.equal(steel.cut[0], 0);
  assert.ok(steel.vx < 0);
});

test('falling between the tables ends the run, and a revive stands on the last one', () => {
  const r = new Run(4);
  const [first] = r.level.tables;
  Object.assign(r, { stuck: false, x: first.x1 + 0.6, y: -3.5, vx: 0, vy: -2, angle: DOWN });
  step(r, 4);
  assert.equal(r.over, 'fell');
  assert.ok(r.revive());
  assert.ok(r.stuck && r.x >= first.x0 && r.x <= first.x1);
  assert.equal(r.revive(), false);
});

test('the pillar pays more higher up, but not above the top', () => {
  assert.deepEqual([0, 2, 4, 5, 6.5, 8].map(timesAt), [2, 3, 5, 8, 10, 2]);
});

test('stages repeat exactly, grow, and only hold things, never animals or people', () => {
  assert.deepEqual(build(7), build(7));
  assert.ok(build(40).goal > build(1).goal);
  for (let s = 1; s < 60; s++) for (const i of build(s).items) assert.ok(KINDS[i.kind]);
});
