import assert from 'node:assert/strict';
import { test } from 'node:test';
import { AISLES, Game, SLOTS, TYPES, bot, build, seeded, solve, spec } from '../src/core.js';

const count = (g) => g.shelves.flat(2).filter(Boolean);
/** Plays with a wait between moves. */
function play(level, wait = 1.4) {
  const g = new Game(level);
  for (let n = 0; !g.over && n < 2000; n++) {
    const m = bot(g);
    assert.ok(m, `level ${level} has a move`);
    assert.ok(g.move(m.item, m.to, m.into));
    for (let t = 0; t < wait; t += 0.1) g.update(0.1);
  }
  return g;
}

test('330 levels are solvable, start without a match and hold only full sets', () => {
  for (let l = 1; l <= 330; l++) {
    const shelves = build(l),
      { shelves: n, triples } = spec(l),
      items = shelves.flat(2).filter((t) => t !== null);
    assert.equal(shelves.length, n);
    assert.equal(items.length, triples * SLOTS);
    for (const t of new Set(items)) assert.equal(items.filter((x) => x === t).length % SLOTS, 0);
    for (const row of shelves.flat()) assert.ok(!(row[0] !== null && row[0] === row[1] && row[1] === row[2]));
    assert.ok([0, 1, 2, 3, 4].some((k) => solve(shelves, seeded(l * 7 + k))), `level ${l}`);
  }
});

test('levels can be finished in time, with a second and a half for each move', () => {
  for (const l of [1, 2, 3, 5, 9, 10, 14, 20, 33, 40, 57, 90, 150, 300]) {
    const g = play(l);
    assert.equal(g.over, 'won', `level ${l} with ${g.left} left`);
    assert.equal(count(g).length, 0);
  }
});

test('three of a kind clear, and the row behind comes forward', () => {
  const g = new Game(5);
  const a = [0, 1, 2].map((id) => ({ id, type: 0 })),
    b = [3, 4, 5].map((id, i) => ({ id, type: i ? 1 : 2 })),
    [c, d, e] = [1, 2, 2].map((type, i) => ({ id: 6 + i, type }));
  g.shelves = [[[a[0], a[1], null], [b[0], b[1], b[2]]], [[a[2], null, null]], [[c, d, null]], [[e, null, null]]];
  g.left = 9;
  assert.equal(g.move(a[2], 0, 0), false, 'the slot is taken');
  assert.ok(g.move(a[2], 0, 2));
  assert.deepEqual(g.shelves[0], [[b[0], b[1], b[2]]]);
  assert.deepEqual(g.events.slice(0, 3).map((e) => e.type), ['move', 'match', 'reveal']);
});

test('quick matches raise the combo, and it cools down', () => {
  const g = new Game(12);
  for (let i = 0; i < 3; i++) g.magnet();
  assert.equal(g.combo, 3);
  assert.equal(g.score, 60);
  g.update(2);
  assert.equal(g.combo, 3);
  g.update(2.1);
  assert.equal(g.combo, 0);
});

test('helpers keep every level solvable', () => {
  for (const l of [6, 20, 45, 80]) {
    const g = new Game(l),
      before = count(g).length;
    assert.ok(g.shuffle());
    assert.equal(count(g).length, before);
    assert.ok(g.magnet());
    assert.equal(count(g).length, before - SLOTS);
    for (let n = 0; !g.over && n < 900; n++) {
      const m = bot(g);
      assert.ok(m);
      g.move(m.item, m.to, m.into);
    }
    assert.equal(g.over, 'won');
  }
});

test('careless play never ends in a dead end', () => {
  const rand = seeded(5);
  for (let l = 4; l < 40; l++) {
    const g = new Game(l);
    for (let n = 0; n < 250 && !g.over; n++) {
      const front = g.shelves.flatMap((s) => s[0]).filter(Boolean),
        gaps = g.shelves.flatMap((s, i) => s[0].flatMap((x, k) => (x ? [] : [[i, k]])));
      assert.ok(gaps.length && front.length, 'there is always a move');
      g.move(front[Math.floor(rand() * front.length)], ...gaps[Math.floor(rand() * gaps.length)]);
      assert.equal(count(g).length, g.left);
    }
    assert.ok(g.over === 'won' || bot(g), `level ${l}`);
  }
});

test('time runs out, stands still when frozen, and can be bought back', () => {
  const g = new Game(3),
    { time } = g;
  g.freeze();
  g.update(5);
  assert.equal(g.time, time);
  for (let i = 0; i < 4000; i++) g.update(0.1);
  assert.equal(g.over, 'timeout');
  assert.ok(g.extend());
  assert.equal(g.over, null);
  assert.equal(g.time, 45);
});

test('every aisle has twelve real things', () => {
  for (const a of AISLES) {
    assert.equal(new Set(a.types).size, 12);
    a.types.forEach((t) => assert.ok(TYPES.includes(t)));
  }
});
