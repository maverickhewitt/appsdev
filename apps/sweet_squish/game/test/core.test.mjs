import assert from 'node:assert/strict';
import test from 'node:test';
import { Game, R, RUSH_TIME, W, autoAim } from '../src/core.js';

const seeded = (a) => () => {
  a = (a + 0x6d2b79f5) >>> 0;
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const run = (g, seconds) => {
  for (let t = 0; t < seconds; t += 1 / 60) g.update(1 / 60);
};

test('automatic player: every run is fair, contained and full of bonuses', () => {
  const runs = [];
  for (let seed = 1; seed <= 16; seed++) {
    const g = new Game(seeded(seed));
    const seen = { rush: 0, gift: 0, gold: 0 };
    let time = 0,
      wait = 0;
    while (!g.over && time < 1200) {
      wait -= 1 / 60;
      if (wait <= 0 && g.cool <= 0) {
        g.setAim(autoAim(g));
        g.drop();
        wait = 1.1;
      }
      g.update(1 / 60);
      time += 1 / 60;
      for (const e of g.events.splice(0)) {
        if (e.type in seen) seen[e.type]++;
        if (e.gold && e.type === 'merge') seen.gold++;
      }
      for (const o of g.b)
        assert.ok(
          Number.isFinite(o.x) && Math.abs(o.x) <= W + 0.1 && o.y > -0.1 && o.y < 9,
          `seed ${seed}: a sweet escaped at ${o.x}, ${o.y}`,
        );
    }
    runs.push({ time, drops: g.drops, score: g.score, biggest: g.biggest, ...seen });
  }
  const mid = (key) => runs.map((r) => r[key]).sort((a, b) => a - b)[8];
  console.log(
    'median run:',
    Object.keys(runs[0])
      .map((k) => `${k} ${Math.round(mid(k))}`)
      .join(', '),
  );
  assert.ok(mid('time') > 60 && mid('time') < 600);
  assert.ok(mid('rush') >= 1 && mid('gift') >= 2 && mid('gold') >= 1);
});

test('two the same become the next one, different ones do not', () => {
  const g = new Game(seeded(1));
  g.add(3, 0, 0.7);
  g.add(3, 0.1, 2.5);
  g.add(5, 0, 5);
  run(g, 2);
  assert.deepEqual(g.b.map((o) => o.tier).sort(), [4, 5]);
  assert.equal(g.score, 10);
});

test('gold triples and Sugar Rush doubles the points', () => {
  const score = (gold, rush) => {
    const g = new Game(seeded(1));
    g.rush = rush;
    g.add(3, 0, 0.7).gold = gold;
    g.add(3, 0.1, 2.5);
    run(g, 1);
    return g.score;
  };
  assert.equal(score(true, 0), 30);
  assert.equal(score(false, 5), 20);
  assert.equal(score(true, 5), 60);
});

test('a rainbow sweet upgrades whatever it touches', () => {
  const g = new Game(seeded(1));
  g.add(6, 0, 1);
  g.add(2, 0, 4).joker = true;
  run(g, 2);
  assert.deepEqual(
    g.b.map((o) => o.tier),
    [7],
  );
});

test('Sugar Rush starts when the meter is full, then ends', () => {
  const g = new Game(seeded(1));
  g.meter = 0.98;
  g.add(1, 0, 0.5);
  g.add(1, 0.1, 2);
  run(g, 1);
  assert.ok(g.rush > 0);
  run(g, RUSH_TIME);
  assert.equal(g.rush, 0);
  assert.ok(g.meter < 0.5);
});

test('a resting pile is calm, and a full bowl ends the run once rescued', () => {
  const g = new Game(seeded(3));
  for (let i = 0; i < 12; i++) {
    g.add(i % 6, ((i % 5) - 2) * 0.9, 1 + i * 0.6);
  }
  run(g, 5);
  assert.ok(Math.max(...g.b.map((o) => Math.hypot(o.vx, o.vy))) < 0.3);
  const fill = () => {
    for (let i = 0; i < 30 && !g.over; i++) {
      g.add(5 + (i % 3), ((i % 3) - 1) * 1.3, 7.2);
      run(g, 1);
    }
  };
  fill();
  assert.ok(g.over);
  assert.ok(g.rescue());
  run(g, 3);
  assert.ok(!g.over, 'the rescue leaves room to play on');
  fill();
  assert.equal(g.rescue(), false);
});

test('shakes run out, and cannot pile up past three', () => {
  const g = new Game(seeded(2));
  g.add(4, 0, 1);
  assert.ok(g.shake());
  assert.equal(g.shake(), false);
  for (let i = 0; i < 9; i++) g.addShake();
  assert.equal(g.shakes, 3);
  assert.equal(R.length, 10);
});
