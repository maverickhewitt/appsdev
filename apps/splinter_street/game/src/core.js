// The rules of the workshop, with no graphics: orders, the eight jobs, money and levels.
// Boards lie on the bench from x -1.6 to 1.6 and from z 2 (near) to -2 (far away).
import { COLORS, MAX, PRODUCTS, TOOLS, WOODS, toolCost } from './data.js';
export * from './data.js';
export const BX = 1.6,
  BZ = 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// ---------------------------------------------------------------- the jobs. Each has `prog` and `score` from 0 to 1, `done`, and `events`
class Job {
  constructor(tool = 0) {
    this.tool = tool;
    this.prog = 0;
    this.score = 1;
    this.done = false;
    this.events = [];
    /** 0 to 1: how hard the tool works right now, for sound and dust. */
    this.work = 0;
  }
  finish() {
    if (this.done) return;
    this.done = true;
    this.prog = 1;
    this.events.push({ type: 'done' });
  }
  update(dt) {
    this.work *= Math.exp(-dt * 9);
  }
}

/** The line to follow: x for a way t from 0 (near) to 1 (far). */
export const lineAt = (cut, t) => 0.55 + (cut === 'arc' ? 0.42 * Math.sin(t * Math.PI) - 0.2 : cut === 'wave' ? 0.3 * Math.sin(t * Math.PI * 2) : 0);
export class Saw extends Job {
  constructor(cut, tool, rand) {
    super(tool);
    this.cut = cut;
    this.x = lineAt(cut, 0);
    this.phase = rand() * 6;
    this.path = [this.x];
    this.stroke = 0;
    this.miss = 0;
    this.n = 0;
  }
  /** A drag of (dx, dy), in board units. The blade wanders a little; sideways movement steers it. */
  drag(dx, dy) {
    if (this.done) return;
    this.x = clamp(this.x + dx * 0.75, lineAt(this.cut, this.prog) - 0.42, lineAt(this.cut, this.prog) + 0.42);
    const d = Math.min(0.6, Math.abs(dy));
    if (d < 0.004) return;
    this.stroke += dy;
    this.work = Math.min(1, this.work + d * 1.6);
    const from = this.prog;
    this.prog = Math.min(1, this.prog + (d / 40) * (1 + this.tool * 0.16));
    const drift = Math.sin(this.prog * 11 + this.phase) * (0.55 - this.tool * 0.045);
    this.x += drift * (this.prog - from);
    const off = Math.abs(this.x - lineAt(this.cut, this.prog));
    this.miss += Math.max(0, off - 0.06) * (this.prog - from);
    this.score = clamp(1 - (this.miss / Math.max(0.05, this.prog)) * 4, 0, 1);
    while (this.path.length <= this.prog * 60) this.path.push(this.x);
    if (this.prog >= 1) this.finish();
  }
  get off() {
    return this.x - lineAt(this.cut, this.prog);
  }
}

const GX = 26,
  GZ = 32;
/** Sanding and planing: rub every part of the board. The plane only cuts when it is pushed away. */
export class Cover extends Job {
  constructor(kind, tool) {
    super(tool);
    this.kind = kind;
    this.cells = new Float32Array(GX * GZ);
    this.left = GX * GZ;
    this.r = (kind === 'plane' ? 0.38 : 0.36) * (1 + tool * 0.09);
    this.push = 0;
  }
  /** Moves the tool from one place on the board to the next. */
  rub(x0, z0, x1, z1) {
    if (this.done) return;
    const l = Math.hypot(x1 - x0, z1 - z0),
      plane = this.kind === 'plane';
    if (l < 0.003 || (plane && z1 > z0 - l * 0.35)) return;
    this.work = Math.min(1, this.work + l * 1.4);
    this.push += l;
    const n = Math.ceil(l / 0.12),
      power = (plane ? 1 : 0.42) * (1 + this.tool * 0.08);
    for (let k = 1; k <= n; k++) {
      const x = x0 + ((x1 - x0) * k) / n,
        z = z0 + ((z1 - z0) * k) / n;
      for (let j = 0; j < GZ; j++)
        for (let i = 0; i < GX; i++) {
          const o = j * GX + i;
          if (this.cells[o] >= 1) continue;
          const dx = Math.abs(((i + 0.5) / GX) * BX * 2 - BX - x),
            dz = Math.abs(((j + 0.5) / GZ) * BZ * 2 - BZ - z);
          if (plane ? dx > this.r || dz > 0.16 : dx * dx + dz * dz > this.r * this.r) continue;
          this.cells[o] = Math.min(1, this.cells[o] + power);
          if (this.cells[o] >= 1) this.left--;
        }
    }
    // The last crumbs are free.
    this.prog = Math.min(1, (1 - this.left / this.cells.length) / 0.965);
    if (this.prog >= 1) this.finish();
  }
}

/** Nails: hold to swing back, let go to strike. */
export class Hammer extends Job {
  constructor(n, tool) {
    super(tool);
    this.nails = Array.from({ length: n }, () => ({ depth: 0, bent: 0 }));
    this.at = 0;
    this.lift = 0;
    this.held = false;
    this.wait = 0;
    this.zone = [0.66 - tool * 0.02, 0.88];
    this.sum = 0;
    this.hits = 0;
  }
  press() {
    if (this.done || this.wait > 0) return;
    this.held = true;
    this.t = 0;
  }
  release() {
    if (!this.held) return;
    this.held = false;
    const p = this.lift,
      nail = this.nails[this.at],
      [a, b] = this.zone,
      good = p >= a && p <= b,
      perfect = good && Math.abs(p - (a + b) / 2) < 0.045;
    this.lift = 0;
    this.wait = 0.3;
    if (p < 0.12) return;
    if (p > b) nail.bent = clamp(nail.bent + (this.hits % 2 ? 0.25 : -0.25), -0.5, 0.5);
    nail.depth = Math.min(1, nail.depth + (good ? (perfect ? 0.62 : 0.52) + this.tool * 0.02 : 0.28 * Math.min(1, p + 0.2)));
    this.sum += perfect ? 1 : good ? 0.92 : 0.45;
    this.hits++;
    this.score = this.sum / this.hits;
    this.work = 1;
    this.events.push({ type: 'hit', nail: this.at, good, perfect, power: p });
    if (nail.depth >= 0.97) {
      nail.depth = 1;
      this.events.push({ type: 'in', nail: this.at });
      this.at++;
      this.wait = 0.42;
    }
    this.prog = this.nails.reduce((s, k) => s + k.depth, 0) / this.nails.length;
    if (this.at >= this.nails.length) this.finish();
  }
  update(dt) {
    super.update(dt);
    this.wait -= dt;
    if (!this.held) return;
    this.t += dt * 1.15;
    // Up, and down again if the player waits too long.
    const k = this.t % 2;
    this.lift = k < 1 ? k : 2 - k;
  }
}

/** Holes: hold to go down, let go at the right depth. */
export class Drill extends Job {
  constructor(n, tool, rand) {
    super(tool);
    this.holes = Array.from({ length: n }, () => ({ depth: 0, goal: 0.6 + rand() * 0.24, done: false }));
    this.at = 0;
    this.held = false;
    this.speed = 0;
    this.wait = 0;
    this.sum = 0;
  }
  get hole() {
    return this.holes[Math.min(this.at, this.holes.length - 1)];
  }
  width = 0.15;
  press() {
    if (!this.done && this.wait <= 0) this.held = true;
  }
  release() {
    if (!this.held) return;
    this.held = false;
    const h = this.hole;
    if (h.depth < h.goal - this.width / 2) return; // not deep enough yet: go on
    this.next();
  }
  next() {
    const h = this.hole,
      off = Math.max(0, Math.abs(h.depth - h.goal) - this.width / 2),
      q = clamp(1 - off * 5, 0.2, 1);
    h.done = true;
    this.held = false;
    this.sum += q;
    this.at++;
    this.score = this.sum / this.at;
    this.wait = 0.45;
    this.events.push({ type: 'hole', good: q > 0.85, perfect: Math.abs(h.depth - h.goal) < 0.028 });
    this.prog = this.at / this.holes.length;
    if (this.at >= this.holes.length) this.finish();
  }
  update(dt) {
    super.update(dt);
    this.wait -= dt;
    this.speed += ((this.held ? 1 : 0) - this.speed) * Math.min(1, dt * 7);
    if (!this.held) return;
    const h = this.hole;
    this.work = 1;
    h.depth += dt * (0.26 + h.depth * 0.42);
    if (h.depth >= 1) {
      h.depth = 1;
      this.next();
    }
  }
}

export const LONG = 3.4, // length of the piece on the lathe
  RAW = 0.62; // how thick it is at first
const smooth = (a, b, v) => {
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
/** Radius along the finished piece, t from 0 to 1. */
export const SHAPES = {
  bat: (t) => (t < 0.05 ? 0.26 : 0.15 + 0.3 * smooth(0.25, 0.8, t) - 0.12 * smooth(0.94, 1, t)),
  leg: (t) => 0.24 + 0.12 * Math.sin(t * 9.4) * (1 - t * 0.5) + 0.16 * smooth(0.82, 0.94, t),
  lamp: (t) => 0.2 + 0.3 * Math.exp(-(((t - 0.35) / 0.17) ** 2)) + 0.32 * smooth(0.14, 0, t) + 0.1 * smooth(0.8, 1, t),
  bowl: (t) => 0.28 + 0.3 * smooth(0.05, 0.75, t) - 0.05 * smooth(0, 0.1, t),
};
const M = 56;
/** Turning: the chisel takes wood away where the finger is. It cannot go much deeper than the shape. */
export class Lathe extends Job {
  constructor(shape, tool) {
    super(tool);
    this.shape = shape;
    this.goal = Array.from({ length: M }, (_, i) => SHAPES[shape](i / (M - 1)));
    this.r = Array(M).fill(RAW);
    this.all = this.goal.reduce((s, g) => s + RAW - g, 0);
    this.over = 0;
  }
  /** Chisel at x (-1.7 to 1.7), with its tip at distance y from the middle. */
  cut(x, y, dt) {
    if (this.done) return;
    const at = ((x + LONG / 2) / LONG) * (M - 1),
      wide = 2.3 + this.tool * 0.45,
      fast = dt * (1.5 + this.tool * 0.2);
    let took = 0;
    for (let i = Math.max(0, Math.floor(at - wide)); i <= Math.min(M - 1, Math.ceil(at + wide)); i++) {
      const d = Math.abs(i - at) / wide;
      if (d > 1) continue;
      const to = Math.max(y + d * d * 0.05, this.goal[i] - 0.045);
      if (this.r[i] <= to) continue;
      // Close to the shape the chisel gets slow, so it is easy to stop in time.
      const near = this.r[i] - this.goal[i] < 0.03 ? 0.12 : 1,
        n = Math.max(to, this.r[i] - fast * near * (1 - d * 0.4));
      took += this.r[i] - n;
      this.r[i] = n;
    }
    if (took > 0.0005) this.work = Math.min(1, this.work + 0.25);
    const left = this.r.reduce((s, r, i) => s + Math.max(0, r - this.goal[i] - 0.02), 0);
    this.over = this.r.reduce((s, r, i) => s + Math.max(0, this.goal[i] - 0.012 - r), 0) / M;
    this.score = clamp(1 - this.over * 14, 0.3, 1);
    this.prog = Math.min(1, (1 - left / this.all) / 0.975);
    if (this.prog >= 1) this.finish();
  }
}

/** Drawings to burn in: strokes of points from -1 to 1. */
const curve = (n, f) => Array.from({ length: n + 1 }, (_, i) => f(i / n)),
  poly = (pts, n = 8) => pts.slice(1).flatMap((p, i) => curve(n, (t) => [pts[i][0] + (p[0] - pts[i][0]) * t, pts[i][1] + (p[1] - pts[i][1]) * t]).slice(i ? 1 : 0)),
  arc = (x, y, r, a, b, n = 24) => curve(n, (t) => [x + Math.cos(a + (b - a) * t) * r, y + Math.sin(a + (b - a) * t) * r]);
export const ART = {
  heart: [curve(56, (t) => [Math.sin(t * 6.2832) ** 3 * 0.86, -(13 * Math.cos(t * 6.2832) - 5 * Math.cos(t * 12.566) - 2 * Math.cos(t * 18.85) - Math.cos(t * 25.13)) / 17 - 0.05])],
  star: [poly([0, 1, 2, 3, 4, 5].map((k) => [Math.sin(k * 2.5133) * 0.9, -Math.cos(k * 2.5133) * 0.9]), 11)],
  apple: [curve(56, (t) => [Math.sin(t * 6.2832) * (0.72 + 0.07 * Math.cos(t * 12.566)), 0.12 - Math.cos(t * 6.2832) * 0.66 + 0.22 * Math.exp(-(((t - (t > 0.5 ? 1 : 0)) / 0.09) ** 2))]), curve(10, (t) => [0.04 + t * 0.22, -0.32 - t * 0.5])],
  sun: [arc(0, 0, 0.45, -1.5708, 4.7124, 40), ...[0, 1, 2, 3, 4, 5].map((k) => curve(6, (t) => [Math.sin((k * Math.PI) / 3) * (0.6 + t * 0.34), -Math.cos((k * Math.PI) / 3) * (0.6 + t * 0.34)]))],
  anchor: [arc(0, -0.68, 0.2, 1.5708, 7.8540, 20), curve(18, (t) => [0, -0.48 + t * 1.3]), arc(0, 0.12, 0.7, 0.25, Math.PI - 0.25, 26), curve(8, (t) => [-0.34 + t * 0.68, -0.2])],
};
/** Burning: follow the strokes with the hot iron. */
export class Burn extends Job {
  constructor(art, tool = 0) {
    super(tool);
    this.strokes = ART[art].map((s) => s.map(([x, y]) => [x * 1.15, y * 1.15]));
    this.stroke = 0;
    this.at = 0;
    this.n = 0;
    this.miss = 0;
    this.total = this.strokes.reduce((n, s) => n + s.length - 1, 0);
    this.steps = 0;
    this.lines = [];
    this.on = false;
  }
  get next() {
    return this.strokes[this.stroke]?.[this.at];
  }
  lift() {
    this.on = false;
  }
  /** The iron touches (x, z). */
  move(x, z) {
    if (this.done) return;
    const s = this.strokes[this.stroke],
      far = ([a, b]) => Math.hypot(a - x, b - z);
    if (!this.on) {
      if (far(s[this.at]) > 0.34) return;
      this.on = true;
      this.lines.push([]);
    }
    // The nearest point a little way ahead.
    let best = this.at,
      d = far(s[this.at]);
    for (let i = this.at + 1; i <= Math.min(s.length - 1, this.at + 6); i++)
      if (far(s[i]) <= d) {
        d = far(s[i]);
        best = i;
      }
    if (d > 0.5) return this.lift();
    this.lines.at(-1).push([x, z]);
    if (best === this.at) return;
    this.work = Math.min(1, this.work + 0.3);
    this.miss += Math.max(0, d - 0.04) * (best - this.at);
    this.steps += best - this.at;
    this.at = best;
    this.score = clamp(1 - (this.miss / this.steps) * 6, 0, 1);
    this.prog = this.steps / this.total;
    if (this.at < s.length - 1) return;
    this.on = false;
    this.at = 0;
    this.stroke++;
    this.events.push({ type: 'stroke' });
    if (this.stroke >= this.strokes.length) this.finish();
  }
}

/** Painting: `n` points on the finished thing, each wants enough paint. */
export class Paint extends Job {
  constructor(n, tool, want, can) {
    super(tool);
    this.coat = new Float32Array(n);
    this.left = n;
    this.score = can === want ? 1 : 0.35;
  }
  dab(i, amount) {
    if (this.done || this.coat[i] >= 1) return;
    this.coat[i] = Math.min(1, this.coat[i] + amount);
    this.work = Math.min(1, this.work + 0.01);
    if (this.coat[i] >= 1) this.left--;
    this.prog = Math.min(1, (1 - this.left / this.coat.length) / 0.92);
    if (this.prog >= 1) this.finish();
  }
}

// ---------------------------------------------------------------- the shop
export const SAVE = { coins: 0, xp: 0, level: 1, made: 0, tools: {}, woods: ['pine'], wood: 'pine', shelf: [], seen: [], stars: 0 };
export class Shop {
  constructor(save = {}, rand = Math.random) {
    this.rand = rand;
    this.s = { ...structuredCloneish(SAVE), ...structuredCloneish(save) };
    this.order = null;
    this.vip = false;
  }
  tool = (k) => this.s.tools[k] || 0;
  open = () => Object.keys(PRODUCTS).filter((k) => PRODUCTS[k].level <= this.s.level);
  need = (level = this.s.level) => 2 + level * 2;
  pick = (list) => list[Math.floor(this.rand() * list.length)];
  /** The next customer. New things come first, and never the same thing twice in a row. */
  next() {
    const s = this.s,
      open = this.open(),
      fresh = open.filter((k) => !s.seen.includes(k)),
      id = fresh[0] || this.pick(open.filter((k) => k !== this.last || open.length < 2)),
      p = PRODUCTS[id],
      want = p.steps.includes('paint') ? this.pick(Object.keys(COLORS)) : null,
      cans = want && [want, ...Object.keys(COLORS).filter((c) => c !== want).sort(() => this.rand() - 0.5).slice(0, 2)].sort(() => this.rand() - 0.5);
    this.last = id;
    this.order = { id, want, cans, can: null, face: Math.floor(this.rand() * 1000), step: 0, scores: [], vip: this.vip, pay: Math.round(p.price * (1 + (s.level - 1) * 0.05) * WOODS[s.wood].pay * (this.vip ? 3 : 1)) };
    this.vip = false;
    this.job = null;
    return this.order;
  }
  get kind() {
    return PRODUCTS[this.order.id].steps[this.order.step];
  }
  /** Starts the job of this step. `points` is only for painting. */
  begin(points = 0) {
    const p = PRODUCTS[this.order.id],
      t = this.tool;
    this.job = {
      saw: () => new Saw(p.cut, t('saw'), this.rand),
      plane: () => new Cover('plane', t('sander')),
      sand: () => new Cover('sand', t('sander')),
      drill: () => new Drill(p.holes, 0, this.rand),
      hammer: () => new Hammer(p.nails, t('hammer')),
      lathe: () => new Lathe(p.turn, t('chisel')),
      burn: () => new Burn(p.art),
      paint: () => new Paint(points, t('brush'), this.order.want, this.order.can),
    }[this.kind]();
    return this.job;
  }
  /** Writes down the score. Returns true if that was the last step. */
  complete() {
    this.order.scores.push(this.job.score);
    this.order.step++;
    return this.order.step >= PRODUCTS[this.order.id].steps.length;
  }
  /** The customer pays. */
  sell() {
    const o = this.order,
      s = this.s,
      q = o.scores.reduce((a, b) => a + b, 0) / o.scores.length,
      stars = q >= 0.86 ? 3 : q >= 0.62 ? 2 : 1,
      pay = Math.round(o.pay * (0.6 + 0.4 * q)),
      tip = Math.round(o.pay * [0, 0, 0.12, 0.35][stars] * (1 + this.tool('counter') * 0.1)),
      from = s.level;
    s.coins += pay + tip;
    s.made++;
    s.stars += stars;
    s.xp += stars;
    if (!s.seen.includes(o.id)) s.seen.push(o.id);
    s.shelf = [...s.shelf, { id: o.id, can: o.can, wood: s.wood }].slice(-6);
    while (s.xp >= this.need()) {
      s.xp -= this.need();
      s.level++;
    }
    return { q, stars, pay, tip, coins: pay + tip, level: s.level > from ? s.level : 0, fresh: Object.keys(PRODUCTS).filter((k) => PRODUCTS[k].level > from && PRODUCTS[k].level <= s.level) };
  }
  buyTool(k) {
    const l = this.tool(k),
      c = toolCost(k, l);
    if (l >= MAX || this.s.coins < c) return false;
    this.s.coins -= c;
    this.s.tools[k] = l + 1;
    return true;
  }
  buyWood(k) {
    const s = this.s;
    if (!s.woods.includes(k)) {
      if (s.coins < WOODS[k].cost) return false;
      s.coins -= WOODS[k].cost;
      s.woods.push(k);
    }
    s.wood = k;
    return true;
  }
}
function structuredCloneish(o) {
  return JSON.parse(JSON.stringify(o));
}
export { TOOLS as UPGRADES };
