import assert from 'node:assert/strict';
import test from 'node:test';
import { ART, BX, Burn, Cover, Drill, Hammer, LONG, Lathe, MAX, PRODUCTS, SHAPES, STEPS, Saw, Shop, TOOLS, WOODS, lineAt, toolCost } from '../src/core.js';
const seeded = (a) => () => {
  a = (a + 0x6d2b79f5) >>> 0;
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const DT = 1 / 60;
/** Does one job like a person: `slip` is how clumsy the hands are. Returns the seconds it took. */
function work(j, kind, slip, r) {
  let t = 0,
    x = 0,
    z = 1.8,
    wob = 0;
  const cap = 90;
  if (kind === 'saw')
    for (; !j.done && t < cap; t += DT) {
      wob += (r() - 0.5) * slip * 0.02;
      wob *= 0.97;
      j.drag((lineAt(j.cut, j.prog + 0.02) - j.x) * (0.16 - slip * 0.1) + wob, Math.sin(t * 9) * 0.12);
      j.update(DT);
    }
  if (kind === 'sand' || kind === 'plane') {
    let lane = 0;
    const step = j.r * (1.25 - slip * 0.4);
    while (!j.done && t < cap) {
      const a = -BX + 0.2 + ((lane * step) % (BX * 2 - 0.3)),
        up = kind === 'plane' || lane % 2 === 0;
      for (let k = 0; k < 24 && !j.done; k++, t += DT) j.rub(a, up ? 2 - k / 6 : -2 + k / 6, a + 0.01, up ? 2 - (k + 1) / 6 : -2 + (k + 1) / 6);
      if (kind === 'plane') t += 0.3;
      lane++;
    }
  }
  if (kind === 'hammer' || kind === 'drill')
    while (!j.done && t < cap) {
      j.press();
      const aim = kind === 'hammer' ? (j.zone[0] + j.zone[1]) / 2 + (r() - 0.5) * slip * 0.5 : j.hole.goal + (r() - 0.5) * slip * 0.3;
      while (j.held && (kind === 'hammer' ? j.lift < aim && j.t < 1 : j.hole.depth < aim)) {
        j.update(DT);
        t += DT;
      }
      j.release();
      for (let k = 0; k < 30; k++, t += DT) j.update(DT);
    }
  if (kind === 'lathe')
    for (; !j.done && t < cap; t += DT) {
      const u = 0.5 + 0.5 * Math.sin(t * 1.3);
      x = (u - 0.5) * LONG;
      j.cut(x, SHAPES[j.shape](u) - slip * 0.05 * r(), DT);
    }
  if (kind === 'burn')
    for (; !j.done && t < cap; t += DT) {
      const p = j.next;
      wob += (r() - 0.5) * slip * 0.06;
      wob *= 0.93;
      const s = j.strokes[j.stroke],
        q = j.on ? s[Math.min(s.length - 1, j.at + 1)] : p;
      if (Math.floor(t / DT) % 4 === 0) j.move(q[0] + wob, q[1] + wob);
    }
  if (kind === 'paint')
    for (; !j.done && t < cap; t += DT) for (let k = 0; k < 9; k++) j.dab(Math.floor(r() * j.coat.length), 0.6);
  return t;
}
/** Plays many orders; buys the cheapest useful thing. */
function career(orders, slip, seed = 4) {
  const r = seeded(seed),
    shop = new Shop({}, r),
    log = [],
    times = {},
    marks = {};
  for (let n = 0; n < orders; n++) {
    const o = shop.next();
    let time = 9;
    for (let last = false; !last; ) {
      const { kind } = shop;
      if (kind === 'paint') o.can = r() < 0.95 ? o.want : o.cans[0];
      const j = shop.begin(400),
        t = work(j, kind, slip, r);
      assert.ok(j.done, `${kind} can be finished`);
      time += t + 2;
      (times[kind] ??= []).push(t);
      (marks[kind] ??= []).push(j.score);
      last = shop.complete();
    }
    const got = shop.sell();
    log.push({ time, ...got });
    for (;;) {
      const w = Object.keys(WOODS).find((k) => !shop.s.woods.includes(k)),
        k = Object.keys(TOOLS).filter((q) => shop.tool(q) < MAX).sort((a, b) => toolCost(a, shop.tool(a)) - toolCost(b, shop.tool(b)))[0];
      if (w && shop.s.coins >= WOODS[w].cost) shop.buyWood(w);
      else if (k && shop.s.coins >= toolCost(k, shop.tool(k))) shop.buyTool(k);
      else break;
    }
  }
  const avg = (a) => +(a.reduce((x, y) => x + y, 0) / a.length).toFixed(2);
  const show = Object.keys(STEPS).map((k) => `${k} ${avg(times[k] || [0])}s/${avg(marks[k] || [0])}`).join(', ');
  return { shop, log, show, mean: avg(log.map((l) => l.stars)), time: avg(log.map((l) => l.time)) };
}
test('a careful player gets three stars, a clumsy one still gets on', () => {
  const good = career(60, 0.15),
    bad = career(60, 1);
  for (const [n, c] of [['careful', good], ['clumsy', bad]]) console.log(n, `stars ${c.mean} order ${c.time}s level ${c.shop.s.level} woods ${c.shop.s.woods.length} |`, c.show);
  assert.ok(good.mean > 2.75);
  assert.ok(bad.mean > 1.2 && bad.mean < 2.6);
  assert.ok(good.time < 75 && bad.time < 110);
  assert.ok(good.shop.s.level >= 12, 'everything is open after about an hour');
  assert.ok(bad.shop.s.level >= 6);
});
test('sawing beside the line costs points, steering back saves them', () => {
  const a = new Saw('straight', 0, seeded(1)),
    b = new Saw('straight', 0, seeded(1));
  while (!a.done) a.drag(0, 0.1);
  while (!b.done) b.drag((lineAt('straight', b.prog) - b.x) * 0.3, 0.1);
  assert.ok(b.score > 0.95 && b.score >= a.score);
  assert.ok(a.path.length > 55);
});
test('the plane only cuts when pushed away', () => {
  const p = new Cover('plane', 0);
  p.rub(0, -2, 0, 2);
  assert.equal(p.prog, 0);
  p.rub(0, 2, 0, -2);
  assert.ok(p.prog > 0.15);
});
test('hammer and drill punish the wrong moment', () => {
  const h = new Hammer(1, 0);
  h.press();
  while (h.lift < 0.97) h.update(DT);
  h.release();
  assert.ok(h.score < 0.6 && h.nails[0].bent);
  const d = new Drill(1, 0, seeded(2));
  d.press();
  for (let i = 0; i < 400 && !d.done; i++) d.update(DT);
  assert.ok(d.done && d.score < 0.7, 'too deep');
});
test('the chisel cannot ruin the piece', () => {
  const l = new Lathe('bat', 0);
  for (let i = 0; i < 9000 && !l.done; i++) l.cut(Math.sin(i / 90) * 1.7, 0, DT);
  assert.ok(l.done && l.score >= 0.3);
});
test('burning needs the right start and the right way', () => {
  const b = new Burn('heart');
  b.move(9, 9);
  assert.equal(b.prog, 0);
  for (const s of Object.values(ART)) for (const l of s) assert.ok(l.every(([x, y]) => Math.abs(x) <= 1 && Math.abs(y) <= 1.02));
});
test('the lists fit together', () => {
  for (const [id, p] of Object.entries(PRODUCTS)) {
    assert.ok(p.steps.every((s) => STEPS[s]), id);
    if (p.steps.includes('burn')) assert.ok(ART[p.art], id);
    if (p.steps.includes('lathe')) assert.ok(SHAPES[p.turn], id);
    if (p.steps.includes('saw')) assert.ok(p.cut, id);
  }
  const s = new Shop({ coins: 1e6 });
  assert.ok(s.buyWood('ebony') && s.buyTool('saw'));
  s.vip = true;
  assert.ok(s.next().vip);
});
