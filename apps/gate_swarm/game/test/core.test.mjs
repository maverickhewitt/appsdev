import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CROWD, Clash, LONG, WIDE, bot, build, coinsFor, priceOf, spec } from '../src/core.js';

const run = (c, seconds, aim = bot) => {
  for (let i = 0; i < seconds * 30 && !c.over; i++) {
    c.aim = aim(c);
    c.hold = true;
    if (c.charge >= 1) c.launch();
    c.update(1 / 30);
    c.events.length = 0;
  }
  return c;
};
const bare = (gates, stage = 1) => {
  const c = new Clash(stage);
  c.gates = gates.map((g, id) => ({ id, x: 0, w: 6.5, z: 5, amp: 0, speed: 0, phase: 0, wait: 0, odd: 0, left: g.n, ...g }));
  c.bumpers = [];
  c.next = 1e9;
  return c;
};
const through = (gates, runners, big) => {
  const c = bare(gates);
  for (let i = 0; i < runners; i++) c.add(-2 + (i % 9) * 0.5, 1 + Math.floor(i / 9) * 0.4, big || 1, big ? { big: true, r: 0.75 } : {});
  for (let i = 0; i < 60; i++) c.update(1 / 30);
  return c.squad.length;
};

test('gates multiply, add, take away and halve', () => {
  assert.equal(through([{ op: 'x', n: 3 }], 10), 30);
  assert.equal(through([{ op: '+', n: 20 }], 10), 30);
  assert.equal(through([{ op: '-', n: 10 }], 15), 5);
  assert.equal(through([{ op: '/', n: 2 }], 20), 10);
  assert.equal(through([{ op: 'x', n: 2 }, { op: 'x', n: 2, z: 8 }], 10), 40);
  assert.equal(through([{ op: '-', n: 10 }], 1, 15), 1, 'a champion breaks through');
});

test('the crowd never passes the limit and never loses strength to it', () => {
  const c = bare([{ op: 'x', n: 4 }]);
  for (let i = 0; i < 200; i++) c.add((i % 11) * 0.4 - 2, 1 + (i % 20) * 0.1, 1);
  for (let i = 0; i < 40; i++) c.update(1 / 30);
  assert.ok(c.squad.length <= CROWD);
  assert.ok(Math.abs(c.squad.reduce((n, u) => n + u.v, 0) - 800) < 1, `${c.squad.reduce((n, u) => n + u.v, 0)}`);
});

test('runners and rivals cancel each other out', () => {
  const c = bare([]);
  for (let i = 0; i < 12; i++) c.add(i * 0.4 - 2.2, 5, 1);
  for (let i = 0; i < 5; i++) c.rivals.push({ x: i * 0.4 - 1, z: 8, v: 1, r: 0.27, hop: 0 });
  for (let i = 0; i < 60; i++) c.update(1 / 30);
  const left = c.squad.reduce((n, u) => n + u.v, 0) + c.rivals.reduce((n, u) => n + u.v, 0);
  assert.equal(c.rivals.length, 0);
  assert.equal(left, 7);
});

test('nobody stays on the lane outside its edges', () => {
  for (const s of [5, 9, 14, 25]) {
    const c = new Clash(s);
    for (let i = 0; i < 900 && !c.over; i++) {
      c.aim = Math.sin(i / 20) * 3;
      c.hold = true;
      c.update(1 / 30);
      for (const u of c.squad) assert.ok(Math.abs(u.x) <= WIDE + 0.26 && u.z <= LONG + 0.5);
    }
  }
});

test('the champion charges while firing and is worth fifteen runners', () => {
  const c = bare([]);
  c.hold = true;
  assert.equal(c.launch(), false);
  for (let i = 0; i < 300 && c.charge < 1; i++) c.update(1 / 30);
  assert.ok(c.launch());
  assert.equal(c.squad.find((u) => u.big).v, 15);
  assert.equal(c.charge, 0);
  assert.equal(new Clash(1, { mega: true }).charge, 1);
});

test('a hundred stages in a row can be won with the coins they pay', () => {
  const up = { rate: 0, power: 0, champion: 0 };
  let coins = 0,
    lost = 0;
  for (let s = 1; s <= 100; s++) {
    for (let tries = 0; ; tries++) {
      const c = run(new Clash(s, { ...up, tries }), 150);
      coins += coinsFor(c);
      for (;;) {
        const kind = Object.keys(up).filter((k) => k !== 'rate' || up.rate < 25).sort((a, b) => priceOf(a, up[a]) - priceOf(b, up[b]))[0];
        if (coins < priceOf(kind, up[kind])) break;
        coins -= priceOf(kind, up[kind]++);
      }
      if (process.env.SHOW) console.log(s, c.over, c.time.toFixed(0), 'base', c.base, 'most', c.most, 'tower', c.spec.tower, JSON.stringify(up));
      if (c.over === 'won') {
        assert.ok(c.time > 9, `stage ${s} is over in ${c.time}`);
        break;
      }
      lost++;
      assert.ok(tries < 3, `stage ${s} stays too hard: ${c.over}`);
    }
  }
  assert.ok(lost <= 12, `${lost} lost`);
});

test('standing still loses, sooner or later', () => {
  const c = new Clash(6);
  for (let i = 0; i < 9000 && !c.over; i++) c.update(1 / 30);
  assert.equal(c.over, 'lost');
});

test('stages repeat exactly and always hold a gate that helps', () => {
  assert.deepEqual(build(8), build(8));
  for (let s = 1; s < 200; s++) assert.ok(build(s).gates.some((g) => 'x+'.includes(g.op)));
  assert.ok(spec(20).tower > spec(4).tower);
});
