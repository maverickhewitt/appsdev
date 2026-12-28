import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FINDS, TYPES } from '../src/cars.js';
import { CELL, FILM, FOAM, MUD, SHINE, Wash } from '../src/wash.js';

/** A plain box as a car: two sides and a roof. */
function box() {
  const points = [];
  for (let z = -1; z <= 1; z += CELL / 2) {
    for (let y = 0.2; y < 1; y += CELL / 2) points.push([0.6, y, z, 1, 0, 0, 0], [-0.6, y, z, -1, 0, 0, 1]);
    for (let x = -0.55; x < 0.55; x += CELL / 2) points.push([x, 1, z, 0, 1, 0, 2]);
  }
  const w = new Wash(points, [0.6, 1, 1], ['Right', 'Left', 'Roof']);
  w.soil(3);
  return w;
}
/** Goes over every point, as a very careful player. */
function sweep(w, stage, skip = () => false) {
  w.start(stage);
  for (let i = 0; i < w.points.length; i += 7) {
    const p = w.points[i];
    if (!skip(p)) w.work(stage, p.slice(0, 3), 0.2, 1, 0.1);
  }
  for (let i = 0; i < 40; i++) {
    w.count(true);
    w.step(0.05);
  }
}

test('a new car is muddy all over and has no shine', () => {
  const w = box();
  w.start('jet');
  w.count(true);
  assert.ok(w.done < 0.1);
  assert.ok(w.where.every((i) => w.data[i * 4 + SHINE] === 0 && w.data[i * 4 + FILM] > 200));
});

test('mud, foam, rinse and polish can all be finished', () => {
  const w = box();
  for (const s of ['jet', 'foam', 'rinse', 'buff']) {
    sweep(w, s);
    assert.ok(w.finished, s);
    assert.equal(w.done, 1);
  }
  for (const i of w.where) {
    assert.ok(w.data[i * 4 + MUD] < 70);
    assert.ok(w.data[i * 4 + FOAM] < 80);
    assert.ok(w.data[i * 4 + SHINE] > 125);
  }
});

test('a part that was not touched stays open', () => {
  const w = box();
  sweep(w, 'jet', (p) => p[6] === 1);
  assert.deepEqual(w.panels.map((p) => p.shut), [true, false, true]);
  assert.ok(!w.finished);
});

test('better tools work faster', () => {
  const done = (power) => {
    const w = box();
    w.start('jet');
    return w.work('jet', [0.6, 0.6, 0], 0.25, power, 0.03);
  };
  assert.ok(done(1.5) > done(1) * 1.3);
});

test('a ray hits the near side and misses beside the car', () => {
  const w = box(),
    hit = w.ray([3, 0.6, 0], [-1, 0, 0]);
  assert.ok(hit.p[0] > 0.5);
  assert.equal(w.panels[hit.panel].name, 'Right');
  assert.equal(w.ray([3, 0.6, 3], [-1, 0, 0]), null);
  assert.equal(w.ray([3, 3, 0], [-1, 0, 0]), null);
});

test('only changed slices are sent to the screen', () => {
  const w = box();
  assert.deepEqual(w.changed(), [0, w.n[2]]);
  assert.equal(w.changed(), null);
  w.work('jet', [0.6, 0.5, 0], 0.1, 1, 0.1);
  const [a, b] = w.changed();
  assert.ok(b - a < 10);
});

test('twenty different cars, some in every rank', () => {
  assert.equal(FINDS.length, 20);
  assert.equal(new Set(FINDS.map((f) => f.id)).size, 20);
  assert.equal(new Set(FINDS.map((f) => f.name)).size, 20);
  for (const f of FINDS) assert.ok(TYPES[f.type], f.type);
  for (const r of [0, 1, 2, 3]) assert.ok(FINDS.some((f) => f.rank === r));
});
