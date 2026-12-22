import assert from 'node:assert/strict';
import test from 'node:test';
import { COUNTS, FIT, Game, LAND, NEED, RADII, SIZES, START_TIME, bot } from '../src/core.js';

const seeded = (a) => () => {
  a = (a + 0x6d2b79f5) >>> 0;
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const run = (g, seconds, x = 0, z = 0) => {
  for (let t = 0; t < seconds; t += 1 / 60) g.update(1 / 60, x, z);
};

function play(skill, runs) {
  const all = [];
  for (let seed = 1; seed <= runs; seed++) {
    const g = new Game(seeded(seed)),
      memory = {},
      seen = { gift: 0, rush: 0 };
    let time = 0;
    while (!g.over && time < 900) {
      g.update(1 / 60, ...bot(g, skill, memory));
      time += 1 / 60;
      for (const e of g.events.splice(0)) if (e.type in seen) seen[e.type]++;
      assert.ok(Math.hypot(g.x, g.z) <= LAND, 'the mouth stays on the island');
    }
    assert.ok(g.over, 'even a perfect player runs out of time in the end');
    all.push({ time, island: g.world + 1, score: g.score, ...seen });
  }
  const mid = (key) => all.map((r) => r[key]).sort((a, b) => a - b)[Math.floor(runs / 2)];
  console.log(
    `skill ${skill}:`,
    Object.keys(all[0])
      .map((k) => `${k} ${Math.round(mid(k))}`)
      .join(', '),
  );
  return mid;
}

test('a perfect player gets far, but not forever', () => assert.ok(play(1, 6)('island') >= 5));
test('an average player sees new islands and bonuses', () => {
  const mid = play(0.6, 10);
  assert.ok(mid('island') >= 2 && mid('gift') >= 3 && mid('rush') >= 1);
  assert.ok(mid('time') > 90 && mid('time') < 400);
});
test('a clumsy player still gets a proper run', () => assert.ok(play(0.25, 10)('time') >= START_TIME));

test('every island has everything it needs', () => {
  for (let seed = 1; seed <= 40; seed++) {
    const g = new Game(seeded(seed));
    COUNTS.forEach((n, tier) => assert.equal(g.items.filter((o) => o.tier === tier).length, n));
  }
});

test('each size can always be reached with food that already fits', () => {
  NEED.forEach((need, n) => {
    const food = SIZES.reduce((sum, s, t) => sum + (s <= RADII[n] * FIT ? s ** 1.6 * COUNTS[t] : 0), 0);
    assert.ok(need < food * 0.6);
  });
  assert.ok(SIZES.at(-1) <= RADII.at(-1) * FIT, 'the biggest mouth fits the landmark');
});

test('small things are eaten, big ones are not', () => {
  const g = new Game(seeded(1));
  const berry = g.items.find((o) => o.tier === 0),
    barn = g.items.find((o) => o.tier === 6);
  g.items = [barn, berry];
  Object.assign(barn, { x: g.x, z: g.z });
  run(g, 0.5);
  assert.equal(barn.state, 0);
  Object.assign(berry, { x: g.x, z: g.z });
  run(g, 0.1);
  assert.ok(berry.state > 0 && g.score > 0);
});

test('swallowing the landmark opens the next island', () => {
  const g = new Game(seeded(1));
  const before = g.time;
  g.eat(g.boss);
  assert.ok(g.time > before);
  run(g, 2.2);
  assert.equal(g.world, 1);
  assert.equal(g.level, 0);
});

test('time runs out, and can be extended once', () => {
  const g = new Game(seeded(1));
  g.items = [];
  run(g, START_TIME + 1);
  assert.ok(g.over && g.rescue());
  assert.equal(g.time, 20);
  run(g, 21);
  assert.ok(g.over);
  assert.equal(g.rescue(), false);
});
