import assert from 'node:assert/strict';
import test from 'node:test';
import { FLY, Game, LANE, POWERS, bot } from '../src/core.js';
import { LANDS, SKINS } from '../src/models.js';

const seeded = (a) => () => {
  a = (a + 0x6d2b79f5) >>> 0;
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const LANES = [-LANE, 0, LANE];
const fly = (seed, steer, limit = 900) => {
  const g = new Game(seeded(seed)),
    seen = {};
  while (!g.over && g.t < limit) {
    steer(g);
    g.update(1 / 60);
    for (const e of g.events.splice(0)) seen[e.type] = (seen[e.type] || 0) + 1;
  }
  return { g, seen };
};
const median = (list) => list.sort((a, b) => a - b)[list.length >> 1];

test('nobody survives by staying in one spot', () => {
  for (const x of [-3.2, -LANE, -LANE / 2, 0, LANE / 2, LANE, 3.2]) {
    const times = Array.from({ length: 9 }, (_, s) => fly(s + 1, (g) => g.aim(x)).g.t);
    assert.ok(median(times) < 60, `x ${x}: ${median(times)}`);
  }
});

for (const [skill, low, high] of [
  [1, 60, 400],
  [0.2, 25, 240],
])
  test(`a player of skill ${skill} gets a proper run, but not forever`, () => {
    const runs = Array.from({ length: 9 }, (_, s) => {
      const memory = {};
      return fly(s + 1, (g) => bot(g, skill, memory));
    });
    const time = median(runs.map((r) => r.g.t));
    console.log(
      `skill ${skill}: ${time.toFixed(0)} s, titans ${median(runs.map((r) => r.g.stage))}, gems ${median(runs.map((r) => r.g.gems))}`,
    );
    assert.ok(runs.every((r) => r.g.over));
    assert.ok(time > low && time < high, `${time}`);
  });

test('pillars always leave a lane open', () => {
  for (let seed = 1; seed <= 60; seed++)
    for (const kind of ['slalom', 'slide', 'storm', 'gate']) {
      const g = new Game(seeded(seed));
      g.stage = seed % 6;
      g.speed = 33 + (seed % 9) * 10;
      g[kind](-88);
      const walls = g.ents.filter((e) => e.kind === 'pillar' || e.kind === 'gate');
      for (const w of walls) {
        const row = walls.filter((e) => Math.abs(e.z - w.z) < 3);
        const open = LANES.some((x) =>
          row.every((e) =>
            e.kind === 'gate'
              ? g.gateGap(e, e.x - x, e.y - FLY) > 0
              : Math.abs(e.x - x) - (e.slide ? LANE / 2 : 0) - e.r - 0.4 > 0,
          ),
        );
        assert.ok(open, `${kind} ${seed}`);
      }
    }
});

test('a level brings rings, and never stops the flight', () => {
  const g = new Game(seeded(3));
  g.inv = 1e9;
  g.xp = g.need;
  let taken = null;
  for (let i = 0; i < 60 * 12 && !taken; i++) {
    const before = g.dist;
    if (g.offer) g.aim(g.offer.list[0].x);
    const first = g.offer?.list[0].k;
    g.update(1 / 60);
    assert.ok(g.dist > before);
    taken = g.events.splice(0).find((e) => e.type === 'take');
    if (taken) assert.equal(taken.k, first);
  }
  assert.ok(taken && g.powers[taken.k] === 1);
});

test('powers stop at their limit', () => {
  const { g } = fly(5, (g) => (g.inv = 9), 400);
  for (const k in POWERS) assert.ok(g.powers[k] <= POWERS[k].max);
  assert.ok(g.stage >= 3, 'every titan has been met');
});

test('a hit costs a heart, a shield saves it, and one rescue is allowed', () => {
  const g = new Game(seeded(1));
  g.shield = true;
  g.hurt({ kind: 'orb' });
  assert.equal(g.hp, 3);
  for (let i = 0; i < 3; i++) g.hurt({ kind: 'orb' });
  assert.ok(g.over && g.rescue());
  assert.ok(!g.over && g.hp === 3 && g.rush > 0);
  for (let i = 0; i < 3; i++) g.hurt({ kind: 'orb' });
  assert.ok(g.over);
  assert.equal(g.rescue(), false);
});

test('every dragon and place can be earned, and one of each is free', () => {
  for (const list of [SKINS, LANDS]) {
    assert.equal(list[0].cost, 0);
    assert.equal(new Set(list.map((i) => i.id)).size, list.length);
    for (const i of list.slice(1)) assert.ok(i.cost > 0 || i.goal?.[1] > 0);
  }
});
