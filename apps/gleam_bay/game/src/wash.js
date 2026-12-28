// What is on the car: a box of small cells with mud, foam, road film and shine in each. No drawing here.
export const CELL = 0.034;
export const MUD = 0,
  FOAM = 1,
  FILM = 2,
  SHINE = 3;
export const dice = (s) => () => {
  s = (s + 0x6d2b79f5) | 0;
  let t = Math.imul(s ^ (s >>> 15), 1 | s);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

export class Wash {
  /** `points`: [x, y, z, nx, ny, nz, panel] of the whole surface. `box`: half width, height, half length. */
  constructor(points, box, panels) {
    this.n = [Math.ceil((box[0] * 2) / CELL) + 4, Math.ceil(box[1] / CELL) + 4, Math.ceil((box[2] * 2) / CELL) + 4];
    this.min = [(-this.n[0] / 2) * CELL, -2 * CELL, (-this.n[2] / 2) * CELL];
    const [a, b, c] = this.n;
    this.data = new Uint8Array(a * b * c * 4);
    this.at = new Int32Array(a * b * c).fill(-1);
    this.points = [];
    for (const p of points) {
      const i = this.cell(p[0], p[1], p[2]);
      if (i >= 0 && this.at[i] < 0) {
        this.at[i] = this.points.length;
        this.points.push(p);
      }
    }
    this.where = Int32Array.from(this.points, (p) => this.cell(p[0], p[1], p[2]));
    this.panels = panels.map((name) => ({ name, cells: [], done: 0 }));
    this.points.forEach((p, i) => this.panels[p[6]].cells.push(this.where[i]));
    this.panels = this.panels.filter((p) => p.cells.length > 40);
    this.panelOf = new Int8Array(a * b * c).fill(-1);
    this.panels.forEach((p, k) => p.cells.forEach((i) => (this.panelOf[i] = k)));
    this.fresh = [0, c];
    this.closing = [];
  }
  cell(x, y, z) {
    const [a, b, c] = this.n,
      i = Math.floor((x - this.min[0]) / CELL),
      j = Math.floor((y - this.min[1]) / CELL),
      k = Math.floor((z - this.min[2]) / CELL);
    return i < 0 || j < 0 || k < 0 || i >= a || j >= b || k >= c ? -1 : i + a * (j + b * k);
  }
  /** Calls f(index, weight 0..1) for every cell around p and marks them as changed. */
  ball(p, r, f) {
    const [a, b, c] = this.n,
      q = p.map((v, i) => (v - this.min[i]) / CELL - 0.5),
      R = r / CELL,
      lo = q.map((v) => Math.max(0, Math.ceil(v - R))),
      hi = q.map((v, i) => Math.min(this.n[i] - 1, Math.floor(v + R)));
    if (lo[2] > hi[2]) return;
    for (let k = lo[2]; k <= hi[2]; k++)
      for (let j = lo[1]; j <= hi[1]; j++)
        for (let i = lo[0]; i <= hi[0]; i++) {
          const d = ((i - q[0]) ** 2 + (j - q[1]) ** 2 + (k - q[2]) ** 2) / (R * R);
          if (d < 1) f((i + a * (j + b * k)) * 4, 1 - d);
        }
    this.touch(lo[2], hi[2] + 1);
  }
  touch(a, b) {
    this.fresh[0] = Math.min(this.fresh[0], a);
    this.fresh[1] = Math.max(this.fresh[1], b);
  }
  /** The part of the box that changed since the last call, or null. */
  changed() {
    const [a, b] = this.fresh;
    this.fresh = [this.n[2], 0];
    return a < b ? [a, b] : null;
  }
  /** A new customer: mud from the wheels up, splashes, and dull film everywhere. */
  soil(seed, amount = 1) {
    const rnd = dice(seed),
      d = this.data,
      [a, b, c] = this.n,
      top = b * CELL,
      spots = Array.from({ length: 26 }, () => [0, 1, 2].map((i) => this.min[i] + rnd() * this.n[i] * CELL).concat(0.12 + rnd() * 0.4));
    d.fill(0);
    for (let k = 0; k < c; k++)
      for (let j = 0; j < b; j++)
        for (let i = 0; i < a; i++) {
          const x = this.min[0] + (i + 0.5) * CELL,
            y = this.min[1] + (j + 0.5) * CELL,
            z = this.min[2] + (k + 0.5) * CELL,
            o = (i + a * (j + b * k)) * 4;
          let m = 1.12 - (y / top) * 0.52 + Math.sin(z * 3.1 + seed) * 0.08 + Math.sin(x * 4 + z * 1.7) * 0.07;
          for (const s of spots) {
            const e = (x - s[0]) ** 2 + (y - s[1]) ** 2 + (z - s[2]) ** 2;
            if (e < s[3] * s[3]) m += 0.35;
          }
          d[o] = clamp(m * amount, 0, 1) * 255;
          d[o + FILM] = 235;
        }
    this.touch(0, c);
  }
  /** Where a ray hits the car: { p, n, panel } or null. */
  ray(o, dir, far = 9) {
    for (let t = 0.2; t < far; t += CELL * 0.45) {
      const i = this.cell(o[0] + dir[0] * t, o[1] + dir[1] * t, o[2] + dir[2] * t);
      if (i < 0 || this.at[i] < 0) continue;
      const q = this.points[this.at[i]];
      if (q[3] * dir[0] + q[4] * dir[1] + q[5] * dir[2] > 0.25) continue;
      return { p: q.slice(0, 3), n: q.slice(3, 6), panel: this.panelOf[i], t };
    }
    return null;
  }
  /** One moment of work with a tool at p. Returns how much it changed. */
  work(stage, p, r, power, dt) {
    const d = this.data;
    let sum = 0;
    const down = (o, ch, w, v) => {
        const q = Math.min(d[o + ch], w * v * dt);
        d[o + ch] -= q;
        return q;
      },
      up = (o, ch, w, v) => {
        const q = Math.min(255 - d[o + ch], w * v * dt);
        d[o + ch] += q;
        return q;
      };
    this.ball(p, r, (o, w) => {
      const e = Math.min(1, w * 1.7);
      if (stage === 'jet') sum += down(o, MUD, e, 1500 * power);
      else if (stage === 'foam') sum += up(o, FOAM, e, 1500 * power);
      else if (stage === 'rinse') {
        sum += down(o, FOAM, e, 1700 * power);
        if (d[o + FOAM] < 130) down(o, FILM, e, 3600 * power);
      } else sum += up(o, SHINE, e, 1150 * power);
    });
    return sum / 255;
  }
  /** Share of a cell that is done in this stage. */
  ready(stage, i) {
    const o = i * 4,
      d = this.data;
    return stage === 'jet' ? d[o] < 70 : stage === 'foam' ? d[o + FOAM] > 110 : stage === 'rinse' ? d[o + FOAM] < 80 && d[o + FILM] < 120 : d[o + SHINE] > 125;
  }
  start(stage) {
    this.stage = stage;
    for (const p of this.panels) {
      p.done = 0;
      p.shut = false;
    }
    this.next = 0;
    this.closing = [];
  }
  /** Counts some panels again. Returns the panels that have just become ready. */
  count(all = false) {
    const out = [];
    for (let i = 0; i < (all ? this.panels.length : 4); i++) {
      const p = this.panels[this.next++ % this.panels.length];
      if (p.shut) continue;
      let k = 0;
      for (const c of p.cells) if (this.ready(this.stage, c)) k++;
      p.done = k / p.cells.length;
      if (p.done > 0.76) {
        p.shut = true;
        p.done = 1;
        this.closing.push([p, 0]);
        out.push(p);
      }
    }
    return out;
  }
  /** Panels that are ready get their last corners done by themselves. */
  step(dt) {
    const d = this.data;
    for (const s of this.closing) {
      s[1] += dt;
      const k = this.stage === 'jet' ? [MUD, 0] : this.stage === 'foam' ? [FOAM, 235] : this.stage === 'rinse' ? [FOAM, 0] : [SHINE, 255],
        [a, b] = this.n,
        around = [0, 1, -1, a, -a, a * b, -a * b],
        move = Math.min(255, 900 * dt);
      let lo = 1e9,
        hi = 0;
      for (const c of s[0].cells) {
        for (const e of around) {
          const o = (c + e) * 4 + k[0];
          if (o < 0 || o >= d.length) continue;
          d[o] += clamp(k[1] - d[o], -move, move);
          if (this.stage === 'rinse') d[o - k[0] + FILM] = Math.max(0, d[o - k[0] + FILM] - move);
        }
        lo = Math.min(lo, c);
        hi = Math.max(hi, c);
      }
      this.touch(Math.max(0, Math.floor(lo / (a * b)) - 1), Math.min(this.n[2], Math.floor(hi / (a * b)) + 2));
    }
    this.closing = this.closing.filter((s) => s[1] < 0.35);
  }
  get done() {
    let a = 0,
      b = 0;
    for (const p of this.panels) {
      a += p.done * p.cells.length;
      b += p.cells.length;
    }
    return a / b;
  }
  get finished() {
    return this.panels.every((p) => p.shut);
  }
}
