import test from 'node:test';
import assert from 'node:assert/strict';
import * as W from '../src/core.js';
import * as B from '../src/build.js';
import { Career, TOOLS, TOP, power } from '../src/career.js';
import { face, settle } from './bot.mjs';

test('every building stands until somebody touches it', () => {
  for (let n = 0; n < 50; n++) {
    const w = B.site(n);
    for (let i = 0; i < 90; i++) w.step();
    assert.equal(w.left, w.total, `job ${n + 1}, ${w.job.plan}`);
    assert.equal(w.hurt, 0);
    assert.ok(w.strain < 0.9, `job ${n + 1} is not close to falling`);
    assert.ok(w.total > 300 && w.total < 2600);
  }
});
test('the same actions give the same collapse again', () => {
  const run = () => {
    const w = B.site(3),
      l = [];
    for (let i = 0; i < 700; i++) {
      if (i === 20) W.act(w, { k: 'boom', l: [[20, 1, 20], [26, 1, 20], [23, 1, 28]], size: 3.1, power: 4.2 });
      if (i === 300) W.act(w, { k: 'ball', to: [0, 6, 0], dir: [0, 0, -1], size: 1.7, weight: 110 });
      if (i === 320) W.act(w, { k: 'rocket', from: [0, 3, 24], dir: [0, 0, -1], size: 3, power: 5, dig: 2 });
      w.step();
      if (i % 50 === 0) l.push([w.left, w.pieces.length, w.crumbs.length, w.crumbs.reduce((a, c) => a + c.p[1], 0)]);
    }
    return JSON.stringify(l);
  };
  assert.equal(run(), run());
});
test('a tower without one side tips over to that side', () => {
  const w = new W.World(5);
  for (let y = 0; y < 16; y++) for (let x = 22; x < 27; x++) for (let z = 22; z < 27; z++) w.set(x, y, z, W.BRICK);
  w.ready(0.2);
  for (let x = 24; x < 27; x++) for (let z = 22; z < 27; z++) w.harm(x, 1, z, 99);
  w.step();
  const p = w.pieces[0];
  assert.ok(p?.pivot, 'it tips');
  settle(w);
  const x = w.crumbs.map((c) => c.p[0]).sort((a, b) => a - b);
  assert.ok(x[Math.floor(x.length / 2)] > 4, 'towards the hole');
  assert.ok(w.done > 0.9);
});
test('what has no hold falls, and nothing hangs in the air at the end', () => {
  for (const n of [0, 3, 8, 13]) {
    const w = B.site(n);
    for (const d of [0, 1, 2, 3]) {
      const l = face(w, 1, d);
      for (let k = 0; k < 3; k++) {
        const c = l[Math.floor(((k + 0.5) / 3) * l.length)];
        w.fuse(W.mx(c[0]), 1.5, W.mx(c[2]), 0.1 * k);
      }
    }
    settle(w, 3000);
    assert.ok(!w.busy, `job ${n + 1} comes to rest`);
    const hanging = w.crumbs.filter((c) => {
      const x = W.cx(c.p[0]),
        z = W.cx(c.p[2]);
      if (c.p[1] < w.floor(x, z) + 1.6) return false;
      for (let y = Math.floor(c.p[1]); y >= Math.max(0, Math.floor(c.p[1]) - 2); y--) if (W.inside(x, y, z) && w.type[W.at(x, y, z)]) return false;
      return true;
    }).length;
    assert.ok(hanging <= 3, `job ${n + 1}: ${hanging} stones hang in the air`);
  }
});
test('barrels explode in a chain, and safes give gold', () => {
  const w = new W.World(2);
  for (let x = 10; x < 30; x += 2) w.set(x, 0, 20, W.BARREL);
  w.set(29, 0, 20, W.SAFE);
  w.set(30, 0, 20, W.BARREL);
  w.set(40, 0, 40, W.BRICK);
  w.ready();
  w.fuse(W.mx(9), 0.5, W.mx(20), 0);
  settle(w);
  assert.equal(w.gold, 1);
  assert.equal(w.left, 1, 'only the brick far away is left');
});
test('a tap goes through a window and sticks to the wall behind it', () => {
  const w = new W.World(1);
  w.set(24, 3, 30, W.GLASS);
  w.set(24, 3, 20, W.BRICK);
  const h = w.ray([0.5, 3.5, 20], [0, 0, -1], 90, true);
  assert.equal(h.z, 20);
  assert.deepEqual(h.side, [0, 0, 1]);
  assert.deepEqual(h.broken, [[24, 3, 30]]);
  assert.equal(w.ray([0.5, 3.5, 20], [0, 0, -1]).z, 30);
  assert.equal(w.ray([0.5, 3.5, 20], [0, 0, 1]), null);
});
test('one step is quick, even in the biggest collapse', () => {
  let most = 0;
  for (const n of [14, 23, 27]) {
    const w = B.site(n);
    for (const d of [0, 1, 2, 3]) for (const [x, y, z] of face(w, 1, d).filter((_, i) => i % 3 === 0)) w.fuse(W.mx(x), y, W.mx(z), 0.2);
    let t = performance.now(),
      i = 0;
    for (; i < 500; i++) w.step(), (w.events.length = 0);
    most = Math.max(most, (performance.now() - t) / i);
  }
  assert.ok(most < 2, `${most.toFixed(2)} ms`);
});
test('stars, money and tools', () => {
  const c = new Career({}),
    all = { done: 0.97, goal: 60, hurt: 0, others: 0, left: 1, gold: 1, blocks: 400 };
  assert.deepEqual(Career.judge({ ...all, done: 0.5 }), [false, false, false]);
  assert.deepEqual(Career.judge({ ...all, done: 0.7 }), [true, false, true]);
  assert.deepEqual(Career.judge({ ...all, others: 100, hurt: 9, left: 0 }), [true, false, false]);
  const a = c.finish(0, all);
  assert.ok(a.fresh && a.got === 3 && a.coins > 100);
  assert.equal(c.s.step, 1);
  assert.ok(c.finish(0, all).coins < a.coins, 'the same job again pays less');
  assert.equal(c.s.step, 1);
  assert.equal(c.upgrade('tnt'), true);
  c.s.coins = 1e6;
  for (let i = 0; i < 20; i++) for (const k in TOOLS) c.upgrade(k);
  assert.ok(Object.values(c.s.level).every((l) => l === TOP));
  assert.equal(c.price('tnt'), 0);
  assert.ok(power(c.s.level).tnt.size > power(new Career({}).s.level).tnt.size + 0.8);
  assert.ok(c.dress('gold') && c.s.style === 'gold');
  const d = new Career(JSON.parse(JSON.stringify(c.s)));
  assert.deepEqual(d.s, c.s);
});
