import assert from 'node:assert/strict';
import test from 'node:test';
import { Dive, FISH, UPGRADES, WIDE, bot, metres, price, room, zoneAt } from '../src/core.js';

const seeded = (a) => () => {
  a = (a + 0x6d2b79f5) >>> 0;
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
/** One dive with an automatic player. */
function dive(up, seed, see, miss) {
  const d = new Dive(up, seeded(seed)),
    seen = {};
  let quiet = 0,
    wait = 0,
    think = 0;
  while (d.phase !== 'done' && d.time < 200) {
    if ((think -= 1 / 60) <= 0) {
      d.steer(bot(d, see, miss));
      think = miss ? 0.25 : 0.1;
    }
    d.update(1 / 60);
    wait = Math.max(wait, (quiet += 1 / 60));
    for (const e of d.events.splice(0)) {
      seen[e.type] = (seen[e.type] || 0) + 1;
      if (['coin', 'fish', 'close', 'chest', 'full'].includes(e.type)) quiet = 0;
    }
  }
  return { d, seen, wait };
}
function career(n, see, miss) {
  const up = {},
    log = [];
  let coins = 0,
    buys = 0,
    full = 0,
    stung = 0,
    none = 0;
  for (let i = 0; i < n; i++) {
    const { d, seen, wait } = dive(up, i + 1, see, miss);
    assert.equal(d.phase, 'done');
    coins += d.earned;
    full += !!seen.full;
    stung += d.best < d.deep;
    let got = 0;
    for (;;) {
      const key = Object.keys(UPGRADES).filter((k) => price(up, k) !== null).sort((a, b) => price(up, a) - price(up, b))[0];
      if (price(up, key) > coins) break;
      coins -= price(up, key);
      up[key] = (up[key] || 0) + 1;
      got++;
    }
    buys += got;
    none = got ? 0 : none + 1;
    log.push({ time: d.time, best: d.best, earned: d.earned, got, wait, none });
  }
  const show = [0, 1, 2, 4, 8, 14, 24, n - 1].map((i) => `#${i + 1} ${Math.round(log[i].time)}s ${log[i].best}m ${log[i].earned}c +${log[i].got}`);
  console.log(`see ${see}: ${show.join(' | ')} | full ${full}, turned early ${stung} of ${n}, ${JSON.stringify(up)}`);
  return { log, up, buys, full, stung };
}

test('a casual player keeps getting deeper', () => {
  const { log, buys, full, stung } = career(40, 3.2, 0.5);
  assert.ok(log.every((l) => l.time > 7 && l.time < 45), 'a dive is short');
  assert.ok(log[0].got >= 1 && log[1].got >= 1, 'something to buy after each of the first dives');
  assert.ok(buys >= 40, 'about one upgrade a dive');
  assert.ok(Math.max(...log.map((l) => l.none)) <= 3, 'never long without an upgrade');
  assert.ok(full >= 10, 'the full-beak dash happens often');
  assert.ok(stung > 3 && stung < 34, 'jellyfish matter, but do not rule');
  assert.ok(Math.max(...log.map((l) => l.wait)) < 6, 'always something to grab');
});
test('a keen player still has goals after 150 dives', () => {
  const { log, buys } = career(150, 6, 0);
  assert.ok(buys > 100);
  assert.ok(log.at(-1).time < 45);
  assert.ok(log.slice(-20).reduce((s, l) => s + l.got, 0) >= 5);
});

test('there is always a way past the jellyfish', () => {
  for (let s = 0; s < 60; s++) {
    const d = new Dive({ lungs: s % 20 }, seeded(s));
    const rows = {};
    for (const o of d.items.filter((o) => o.type === 'jelly')) (rows[o.y] ??= []).push(o);
    for (const row of Object.values(rows)) {
      const free = [];
      for (let x = -WIDE; x <= WIDE; x += 0.05) if (row.every((o) => Math.abs(o.x - x) > 0.9 || o.wave)) free.push(x);
      assert.ok(free.length > 4);
    }
  }
});
test('a sting on the way down only turns the pelican round', () => {
  const d = new Dive({}, seeded(1));
  d.items = [];
  d.shield = 0;
  d.add('jelly', 0, 5);
  for (let t = 0; t < 1.6; t += 1 / 60) d.update(1 / 60);
  assert.equal(d.phase, 'up');
  assert.ok(d.best > 0);
});
test('a shield takes the first sting, and a sting on the way up costs fish', () => {
  const d = new Dive({}, seeded(1));
  d.items = [];
  Object.assign(d, { phase: 'up', y: 30, beak: 5, earned: 50, shield: 1 });
  d.add('jelly', 0, 28);
  d.add('jelly', 0, 15);
  for (let t = 0; t < 1.5; t += 1 / 60) d.update(1 / 60);
  assert.equal(d.beak, 5);
  assert.equal(d.shield, 0);
  for (let t = 0; t < 2.5; t += 1 / 60) d.update(1 / 60);
  assert.equal(d.beak, 2);
  assert.equal(d.earned, 20);
});
test('a full beak starts the dash', () => {
  const d = new Dive({}, seeded(2));
  d.items = [];
  Object.assign(d, { phase: 'up', y: 40, beak: room({}) - 1 });
  d.add('fish', 0, 38, { kind: 0 });
  d.add('jelly', 0, 30);
  for (let t = 0; t < 1.5; t += 1 / 60) d.update(1 / 60);
  assert.ok(d.full && d.v > 9);
  assert.ok(d.events.some((e) => e.type === 'pop'), 'jellyfish burst');
});
test('prices, depths and fish', () => {
  assert.equal(price({ beak: 20 }, 'beak'), null);
  assert.ok(metres(5) > metres(4) && metres(40) > metres(30));
  assert.equal(zoneAt(1e6) * 2 + 2, FISH.length);
  const d = new Dive({ lungs: 30 }, seeded(3));
  assert.ok(d.items.every((o) => o.type !== 'fish' || o.kind < FISH.length));
});
