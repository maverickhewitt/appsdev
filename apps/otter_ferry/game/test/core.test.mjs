import assert from 'node:assert/strict';
import test from 'node:test';
import { Game, bot, cellsOf, makeLevel, seeded, spec } from '../src/core.js';

const LEVELS = 120;

/** One attempt by the automatic player. */
function attempt(level, see, seed, made) {
  const g = new Game(level, made),
    rand = seeded(seed);
  let think = 0;
  for (let t = 0; t < 60 * 400 && !g.over; t++) {
    if (--think <= 0) {
      const b = bot(g, see, rand);
      if (b) g.tap(b);
      think = 20;
    }
    g.update(1 / 60);
  }
  return g;
}

test('every level has a solution, no overlaps, and as many seats as animals', () => {
  for (let n = 1; n <= LEVELS; n++) {
    const m = makeLevel(n), // only returns levels whose solution was played through
      cells = m.plan.flatMap((b) => cellsOf(b).map(String));
    assert.equal(new Set(cells).size, cells.length, `level ${n} overlaps`);
    assert.equal(m.plan.length, spec(n).boats, `level ${n} is missing boats`);
    assert.equal(
      m.plan.reduce((s, b) => s + b.seats, 0),
      m.queue.length,
    );
  }
});

test('a level is the same every time it is played', () =>
  assert.deepEqual(makeLevel(23), makeLevel(23)));

test('difficulty: levels are winnable, early ones easily', () => {
  const rate = (from, to, see) => {
    let won = 0,
      n = 0;
    for (let l = from; l <= to; l++) {
      const made = makeLevel(l);
      for (let s = 1; s <= 6; s++, n++) won += attempt(l, see, s, made).over === 'won';
    }
    return won / n;
  };
  const r = [rate(1, 5, 12), rate(6, 20, 12), rate(21, 60, 12), rate(21, 60, 4)];
  console.log('win rates', r.map((x) => x.toFixed(2)).join(' '));
  assert.ok(r[0] > 0.85, 'the first levels teach, they do not punish');
  assert.ok(r[1] > 0.4);
  assert.ok(r[2] > 0.15 && r[2] < 0.9);
});

test('there is always a boat that can move while boats remain', () => {
  for (let n = 1; n <= 60; n++) {
    const g = new Game(n),
      rand = seeded(n);
    while (g.boats.some((b) => b.state === 'grid')) {
      const go = g.boats.filter((b) => g.movable(b));
      assert.ok(go.length, `level ${n} is locked`);
      go[Math.floor(rand() * go.length)].state = 'gone';
      g.left++;
    }
  }
});

test('getting stuck ends the level, and an extra dock or sorting continues it', () => {
  let stuck = 0;
  for (let n = 10; n < 60 && stuck < 5; n++) {
    const g = attempt(n, 1, 3);
    if (g.over !== 'stuck') continue;
    stuck++;
    const before = g.queue.length;
    assert.ok(g.sort());
    assert.equal(g.queue.length, before);
    for (let t = 0; t < 600; t++) g.update(1 / 60);
    assert.ok(g.queue.length < before && g.over !== 'stuck', 'the docks clear');
    const h = attempt(n, 1, 3);
    assert.ok(h.addDock());
    assert.equal(h.over, null);
    assert.ok(h.freeDock() >= 0);
  }
  assert.ok(stuck);
});

test('blocked, frozen and dockless boats stay where they are', () => {
  const g = new Game(12);
  const blocked = g.boats.find((b) => g.ahead(b).hit && !g.frozen(b));
  assert.equal(g.tap(blocked), false);
  assert.equal(g.events.at(-1).type, 'bump');
  const ice = g.boats.find((b) => g.frozen(b));
  assert.equal(g.tap(ice), false);
  assert.equal(g.events.at(-1).type, 'frozen');
  g.docks.forEach((d) => (d.open = false));
  assert.equal(g.tap(g.boats.find((b) => g.movable(b))), false);
  assert.equal(g.events.at(-1).type, 'full');
});
