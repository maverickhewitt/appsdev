// How buildings stand and fall. No drawing in here: this also runs in the tests.
// The world is a grid of blocks, one metre each. A building stands as long as its
// lowest floors can carry it. What loses its hold becomes a Piece, which tips, falls
// and breaks up; single blocks become crumbs that pile up on the ground.
export const NX = 48,
  NZ = 48,
  NY = 40,
  DT = 1 / 60,
  G = 12;
export const at = (x, y, z) => x + NX * (z + NZ * y),
  inside = (x, y, z) => x >= 0 && z >= 0 && y >= 0 && x < NX && z < NZ && y < NY,
  // Middle of a cell in metres. The job is in the middle of the world.
  mx = (x) => x - NX / 2 + 0.5,
  cx = (m) => Math.floor(m + NX / 2);
export const BRICK = 1,
  CONCRETE = 2,
  GLASS = 3,
  PLASTER = 4,
  STEEL = 5,
  WOOD = 6,
  SLAB = 7,
  BARREL = 8,
  TILE = 9,
  SAFE = 10,
  STONE = 11;
/** hp: how much it takes. m: weight. k: how much it can carry. */
export const KIND = [
  null,
  { hp: 1.7, m: 1, k: 46 },
  { hp: 3, m: 1.25, k: 150 },
  { hp: 0.25, m: 0.3, k: 14 },
  { hp: 1.3, m: 0.8, k: 40 },
  { hp: 4.2, m: 1, k: 190 },
  { hp: 0.9, m: 0.45, k: 30 },
  { hp: 1.6, m: 0.75, k: 60 },
  { hp: 0.4, m: 0.6, k: 10 },
  { hp: 0.8, m: 0.5, k: 25 },
  { hp: 6, m: 1.5, k: 120 },
  { hp: 2.4, m: 1.2, k: 110 },
];
export const MANY = 1900; // crumbs at the same time
const SPAN = 5, // how far a floor can reach without anything under it
  SIDES = [[1, 0], [-1, 0], [0, 1], [0, -1]];

export function dice(seed) {
  let a = seed >>> 0 || 1;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
/** Corners of the smallest shape without dents around these points. */
function hull(p) {
  p.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const turn = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]),
    half = (l) => {
      const h = [];
      for (const q of l) {
        while (h.length > 1 && turn(h[h.length - 2], h[h.length - 1], q) <= 0) h.pop();
        h.push(q);
      }
      h.pop();
      return h;
    };
  return [...half(p), ...half([...p].reverse())];
}
/** The nearest point on the edge, or null when the point is inside. */
function edge(h, x, z) {
  let best = null,
    near = Infinity,
    out = false;
  for (let i = 0; i < h.length; i++) {
    const a = h[i],
      b = h[(i + 1) % h.length],
      dx = b[0] - a[0],
      dz = b[1] - a[1],
      t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1))),
      px = a[0] + dx * t,
      pz = a[1] + dz * t,
      d = Math.hypot(x - px, z - pz);
    if (dx * (z - a[1]) - dz * (x - a[0]) < 0) out = true;
    if (d < near) (near = d), (best = [px, pz]);
  }
  return out ? best : null;
}

/** What is under a stone that lies on a floor? */
const type0 = (w, c) => {
  const x = cx(c.p[0]),
    y = Math.floor(c.p[1] - 0.6),
    z = cx(c.p[2]);
  return inside(x, y, z) && w.type[at(x, y, z)];
};

/** A part of a building that has lost its hold. */
export class Piece {
  constructor(world) {
    this.w = world;
    this.b = []; // [x, y, z, type, tint, owner, id], in the grid where they came from
    this.p = [0, 0, 0]; // the centre of weight
    this.q = [0, 0, 0, 1];
    this.v = [0, 0, 0];
    this.o = [0, 0, 0]; // turning
    this.c = [0, 0, 0]; // centre of weight in the old grid
    this.pivot = null;
    this.angle = 0;
    this.calm = 0;
    this.rest = 0; // 1: lies still for good, 2: crumbles
    this.hits = 0;
    this.age = 0;
  }
  /** Finds weight and centre again after a change. */
  weigh(first) {
    let m = 0,
      x = 0,
      y = 0,
      z = 0;
    for (const b of this.b) {
      const k = KIND[b[3]].m;
      m += k;
      x += b[0] * k;
      y += b[1] * k;
      z += b[2] * k;
    }
    x /= m;
    y /= m;
    z /= m;
    if (first) this.p = [mx(x), y + 0.5, mx(z)];
    else {
      const d = this.turn(x - this.c[0], y - this.c[1], z - this.c[2]);
      for (let i = 0; i < 3; i++) this.p[i] += d[i];
    }
    this.c = [x, y, z];
    this.m = m;
    let I = 0;
    for (const b of this.b) I += KIND[b[3]].m * ((b[0] - x) ** 2 + (b[1] - y) ** 2 + (b[2] - z) ** 2 + 0.3);
    this.I = Math.max(1, I * 0.62);
  }
  turn(x, y, z) {
    const [a, b, c, w] = this.q,
      tx = 2 * (b * z - c * y),
      ty = 2 * (c * x - a * z),
      tz = 2 * (a * y - b * x);
    return [x + w * tx + b * tz - c * ty, y + w * ty + c * tx - a * tz, z + w * tz + a * ty - b * tx];
  }
  place(b, r = this.turn(b[0] - this.c[0], b[1] - this.c[1], b[2] - this.c[2])) {
    return [r[0] + this.p[0], r[1] + this.p[1], r[2] + this.p[2], r];
  }
  speed(r) {
    const { v, o } = this;
    return [v[0] + o[1] * r[2] - o[2] * r[1], v[1] + o[2] * r[0] - o[0] * r[2], v[2] + o[0] * r[1] - o[1] * r[0]];
  }
  push(r, j) {
    const { v, o, m, I } = this;
    for (let i = 0; i < 3; i++) v[i] += j[i] / m;
    o[0] += (r[1] * j[2] - r[2] * j[1]) / I;
    o[1] += (r[2] * j[0] - r[0] * j[2]) / I;
    o[2] += (r[0] * j[1] - r[1] * j[0]) / I;
  }
  rotate(dt) {
    const { q, o } = this,
      [x, y, z, w] = q,
      a = o[0] * dt * 0.5,
      b = o[1] * dt * 0.5,
      c = o[2] * dt * 0.5;
    q[0] = x + a * w + b * z - c * y;
    q[1] = y + b * w + c * x - a * z;
    q[2] = z + c * w + a * y - b * x;
    q[3] = w - a * x - b * y - c * z;
    const l = Math.hypot(...q);
    for (let i = 0; i < 4; i++) q[i] /= l;
  }
  step(dt) {
    const { w, b, p, v, o } = this;
    this.age += dt;
    if (this.rest === 1) return;
    if (this.rest === 2) {
      // Crumbles from the top.
      const n = Math.ceil(b.length * 0.05) + 2;
      for (let i = 0; i < n && b.length; i++) {
        let k = Math.floor(w.random() * b.length);
        for (let j = 0; j < 3; j++) {
          const l = Math.floor(w.random() * b.length);
          if (this.place(b[l])[1] > this.place(b[k])[1]) k = l;
        }
        this.lose(k, [w.random() * 2 - 1, 0.5, w.random() * 2 - 1]);
      }
      return;
    }
    if (this.pivot) {
      // Tips over the edge like a felled tree.
      const { at: e, axis, I0 } = this.pivot,
        rx = p[0] - e[0],
        ry = p[1] - e[1],
        rz = p[2] - e[2],
        lever = rx * axis[2] * -1 + rz * axis[0],
        d = Math.max(0.35, Math.abs(lever));
      this.w0 += ((this.m * G * d) / I0) * dt;
      for (let i = 0; i < 3; i++) o[i] = axis[i] * this.w0;
      v[0] = o[1] * rz - o[2] * ry;
      v[1] = o[2] * rx - o[0] * rz;
      v[2] = o[0] * ry - o[1] * rx;
      this.angle += this.w0 * dt;
      if (this.angle > 0.42) this.pivot = null;
    } else v[1] -= G * dt;
    for (let i = 0; i < 3; i++) p[i] += v[i] * dt;
    this.rotate(dt);
    // Whoever touches something breaks, or holds the piece up.
    let soft = 0,
      deep = 0,
      broken = 0;
    const sum = [0, 0, 0],
      arm = [0, 0, 0],
      dead = [],
      old = this.pivot ? this.pivot.level : -1;
    for (let i = 0; i < b.length; i++) {
      const c = b[i],
        [x, y, z, r] = this.place(c),
        X = cx(x),
        Y = Math.floor(y),
        Z = cx(z),
        solid = inside(X, Y, Z) && w.type[at(X, Y, Z)],
        floor = w.floor(X, Z);
      if (!solid && y - 0.42 > floor) continue;
      if (this.pivot && !solid && c[1] <= old) continue;
      const s = this.speed(r),
        n = solid && Math.hypot(s[0], s[2]) > Math.abs(s[1]) * 1.6 ? [-s[0] / Math.hypot(s[0], s[2]), 0, -s[2] / Math.hypot(s[0], s[2])] : [0, 1, 0],
        hit = -(s[0] * n[0] + s[1] * n[1] + s[2] * n[2]);
      if (hit <= 0) continue;
      const K = KIND[c[3]];
      if (solid) w.harm(X, Y, Z, hit * 0.2 * Math.min(2.2, 0.5 + this.m / 120), s);
      if (hit > 2.1 + K.hp * (0.9 + w.random() * 0.9)) {
        dead.push([i, s]);
        broken++;
        const j = hit * K.m * 2.1;
        this.push(r, [n[0] * j, n[1] * j, n[2] * j]);
      } else {
        soft++;
        if (n[1]) deep = Math.max(deep, solid ? 0.1 : floor - y + 0.42);
        for (let k = 0; k < 3; k++) {
          sum[k] += n[k] * hit;
          arm[k] += r[k];
        }
      }
    }
    if (soft) {
      // Stops at what is strong enough, and rolls over it.
      const j = sum.map((s) => (s / soft) * this.m * 0.55);
      this.push(arm.map((a) => (a / soft) * 0.8), j);
      p[1] += Math.min(0.2, deep * 0.5);
      const f = Math.exp(-dt * 7);
      v[0] *= f;
      v[2] *= f;
      for (let i = 0; i < 3; i++) o[i] *= Math.exp(-dt * 2.2);
    }
    if (dead.length) {
      this.hits += dead.length;
      for (let i = dead.length - 1; i >= 0; i--) this.lose(dead[i][0], dead[i][1].map((s, k) => s * (k === 1 ? -0.12 : 0.5)), true);
      w.quake = Math.max(w.quake, Math.min(1, dead.length / 30));
      if (b.length) this.weigh();
      if (this.pivot && broken > 6) this.pivot = null;
      if (this.hits > 14 && this.age - (this.cut || 0) > 0.12) this.split();
    }
    const quick = Math.hypot(...v) + Math.hypot(...o) * 2;
    this.calm = quick < 1.3 && (soft || broken) ? this.calm + 1 : Math.max(0, this.calm - 1);
    if (this.calm > 14 || (this.age > 7 && soft)) {
      let top = 0;
      for (const c of b) top = Math.max(top, this.place(c)[1]);
      this.rest = top < 2.4 && b.length < 90 ? 1 : 2;
      if (this.rest === 1) for (const c of b) w.pile(...this.place(c), 0.55);
    }
  }
  /** A block leaves the piece. */
  lose(i, v, hard) {
    const c = this.b[i],
      [x, y, z] = this.place(c);
    this.b[i] = this.b[this.b.length - 1];
    this.b.pop();
    this.w.crumb(x, y, z, c, v, hard);
    if (c[3] === BARREL) this.w.fuse(x, y, z, 0.05 + this.w.random() * 0.2);
    if (c[3] === SAFE) this.w.open(x, y, z);
  }
  /** Falls apart where it is no longer connected, and breaks in the middle after a hard knock. */
  split() {
    this.cut = this.age;
    this.hits = 0;
    const { b, w } = this;
    if (b.length < 5) {
      while (b.length) this.lose(0, this.v.map((x) => x * 0.6));
      return;
    }
    if (b.length > 70 && w.random() < 0.7) {
      // A crack across the longest side.
      const lo = [99, 99, 99],
        hi = [-99, -99, -99];
      for (const c of b) for (let k = 0; k < 3; k++) (lo[k] = Math.min(lo[k], c[k])), (hi[k] = Math.max(hi[k], c[k]));
      const size = hi.map((h, k) => h - lo[k]),
        k = size.indexOf(Math.max(...size)),
        cut = lo[k] + size[k] * (0.35 + w.random() * 0.3);
      if (size[k] > 5) for (const c of b) c[7] = c[k] + Math.sin(c[(k + 1) % 3] * 1.3 + c[(k + 2) % 3]) * 0.8 > cut ? 1 : 0;
    }
    const map = new Map(),
      key = (x, y, z) => x + 64 * (y + 64 * z);
    b.forEach((c, i) => map.set(key(c[0], c[1], c[2]), i));
    const mark = new Int32Array(b.length).fill(-1),
      groups = [];
    for (let i = 0; i < b.length; i++) {
      if (mark[i] >= 0) continue;
      const g = [i],
        n = groups.length;
      mark[i] = n;
      for (let h = 0; h < g.length; h++) {
        const c = b[g[h]];
        for (const [x, y, z] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) {
          const j = map.get(key(c[0] + x, c[1] + y, c[2] + z));
          if (j === undefined || mark[j] >= 0 || (b[j][7] || 0) !== (c[7] || 0)) continue;
          mark[j] = n;
          g.push(j);
        }
      }
      groups.push(g);
    }
    for (const c of b) c.length = 7;
    if (groups.length < 2) return;
    const all = [...b],
      { v, o, c: mid, p } = this;
    groups.sort((a, z) => z.length - a.length);
    groups.forEach((g, n) => {
      const l = g.map((i) => all[i]);
      if (!n) {
        this.b = l;
        this.weigh();
        return;
      }
      const q = new Piece(w);
      q.b = l;
      q.q = [...this.q];
      q.c = [...mid];
      q.p = [...p];
      q.weigh();
      const r = [q.p[0] - p[0], q.p[1] - p[1], q.p[2] - p[2]];
      q.v = [v[0] + o[1] * r[2] - o[2] * r[1], v[1] + o[2] * r[0] - o[0] * r[2], v[2] + o[0] * r[1] - o[1] * r[0]];
      q.o = o.map((x) => x + (w.random() - 0.5) * 0.5);
      if (l.length < 5) while (q.b.length) q.lose(0, q.v.map((x) => x * 0.7));
      else w.pieces.push(q);
    });
  }
}

export class World {
  constructor(seed = 1) {
    const n = NX * NY * NZ;
    this.type = new Uint8Array(n);
    this.tint = new Uint8Array(n);
    this.own = new Uint8Array(n); // 0 is the job, everything else must stay
    this.hp = new Float32Array(n);
    this.pileUp = new Float32Array(NX * NZ); // how high the rubble lies
    this.pieces = [];
    this.crumbs = [];
    this.fuses = [];
    this.events = []; // for pictures and sounds; whoever draws empties it
    this.tools = []; // balls and rockets that are on their way
    this.random = dice(seed);
    this.time = 0;
    this.dirty = true;
    this.quake = 0;
    this.version = 0; // changes with every block that leaves the grid
    this.total = this.left = 0;
    this.firm = 1; // makes all blocks of a job stronger or weaker
    this.others = this.hurt = 0;
    this.gold = 0;
    this.next = 0;
  }
  set(x, y, z, type, tint = 0, own = 0) {
    if (!inside(x, y, z)) return;
    const i = at(x, y, z);
    this.type[i] = type;
    this.tint[i] = tint;
    this.own[i] = own;
    this.hp[i] = type ? KIND[type].hp : 0;
  }
  /** After building: counts what is there. `load`: how hard the lowest floors work, 1 is the limit. */
  ready(load = 0.4) {
    this.total = this.others = 0;
    this.top = 0;
    for (let i = 0; i < this.type.length; i++)
      if (this.type[i]) {
        this.own[i] ? this.others++ : this.total++;
        if (!this.own[i]) this.top = Math.max(this.top, Math.floor(i / (NX * NZ)) + 1);
      }
    this.left = this.total;
    this.solve();
    this.firm = this.strain / load;
    return this;
  }
  /** How much of the job is down, from 0 to 1. */
  get done() {
    return 1 - this.left / this.total;
  }
  get busy() {
    return this.dirty || this.fuses.length > 0 || this.tools.length > 0 || this.pieces.some((p) => p.rest !== 1) || this.crumbs.some((c) => c.on);
  }
  tell(kind, x, y, z, o) {
    if (this.events.length < 260) this.events.push({ kind, x, y, z, ...o });
  }
  floor(X, Z) {
    return X < 0 || Z < 0 || X >= NX || Z >= NZ ? 0 : Math.min(2.2, this.pileUp[X + NX * Z]);
  }
  pile(x, y, z, r, volume) {
    const X = cx(x),
      Z = cx(z);
    if (X >= 0 && Z >= 0 && X < NX && Z < NZ) this.pileUp[X + NX * Z] += volume;
  }
  /** Takes a block out of the grid. */
  take(i) {
    const c = [i % NX, Math.floor(i / (NX * NZ)), Math.floor(i / NX) % NZ, this.type[i], this.tint[i], this.own[i], i];
    this.type[i] = 0;
    this.own[i] ? this.hurt++ : this.left--;
    this.dirty = true;
    this.version++;
    return c;
  }
  /** A block in the grid is hit. */
  harm(x, y, z, much, v = [0, 0, 0]) {
    const i = at(x, y, z);
    if (!this.type[i]) return false;
    this.hp[i] -= much;
    if (this.hp[i] > 0) return false;
    const c = this.take(i);
    this.crumb(mx(x), y + 0.5, mx(z), c, v.map((a) => a * 0.45), true);
    if (c[3] === BARREL) this.fuse(mx(x), y + 0.5, mx(z), 0.06 + this.random() * 0.2);
    if (c[3] === SAFE) this.open(mx(x), y + 0.5, mx(z));
    return true;
  }
  open(x, y, z) {
    this.gold++;
    this.tell('gold', x, y, z);
  }
  /** A loose block. A hard hit breaks it into smaller ones. */
  crumb(x, y, z, c, v, hard) {
    const R = this.random,
      small = c[3] === GLASS,
      n = small ? 1 : !hard ? 1 : this.crumbs.length < MANY * 0.35 ? 3 : this.crumbs.length < MANY * 0.7 ? 2 : 1;
    this.tell(small ? 'glass' : 'crack', x, y, z, { type: c[3], tint: c[4] });
    for (let i = 0; i < n; i++) {
      const s = small ? 0.35 + R() * 0.2 : n > 1 ? 0.36 + R() * 0.4 : 0.62 + R() * 0.3,
        o = {
          p: [x + (R() - 0.5) * 0.5, y + (R() - 0.5) * 0.5, z + (R() - 0.5) * 0.5],
          v: [v[0] + (R() - 0.5) * 2.4, v[1] + R() * 1.6, v[2] + (R() - 0.5) * 2.4],
          a: [R() * 6, R() * 6, R() * 6],
          w: [(R() - 0.5) * 9, (R() - 0.5) * 9, (R() - 0.5) * 9],
          s: [s * (0.8 + R() * 0.5), s * (0.6 + R() * 0.4), s * (0.8 + R() * 0.4)],
          type: c[3],
          tint: c[4],
          on: true,
          t: 0,
        };
      if (this.crumbs.length < MANY) this.crumbs.push(o);
      else {
        // The oldest one goes away under the others.
        this.crumbs[this.next] = o;
        this.next = (this.next + 1) % MANY;
      }
    }
  }
  fuse(x, y, z, time, size = 3.1, power = 4.2) {
    this.fuses.push({ x, y, z, t: time, size, power });
  }
  /** Everything within `size` metres is hit. */
  blast(x, y, z, size, power) {
    this.tell('boom', x, y, z, { size });
    this.quake = Math.max(this.quake, Math.min(1, size / 5));
    const r = Math.ceil(size),
      X = cx(x),
      Y = Math.floor(y),
      Z = cx(z);
    for (let j = Math.max(0, Y - r); j <= Math.min(NY - 1, Y + r); j++)
      for (let k = Math.max(0, Z - r); k <= Math.min(NZ - 1, Z + r); k++)
        for (let i = Math.max(0, X - r); i <= Math.min(NX - 1, X + r); i++) {
          if (!this.type[at(i, j, k)]) continue;
          const d = [mx(i) - x, j + 0.5 - y, mx(k) - z],
            l = Math.hypot(...d);
          if (l > size) continue;
          const f = 1 - l / size,
            s = 5 + f * 13;
          this.harm(i, j, k, power * Math.min(1, f * 1.6), d.map((a, n) => (a / (l || 1)) * s * 1.6 + (n === 1 ? 4 : 0)));
        }
    for (const c of this.crumbs) {
      const d = [c.p[0] - x, c.p[1] - y, c.p[2] - z],
        l = Math.hypot(...d);
      if (l > size * 1.3) continue;
      const s = (1 - l / (size * 1.3)) * 12;
      c.on = true;
      c.t = 0;
      for (let i = 0; i < 3; i++) c.v[i] += (d[i] / (l || 1)) * s + (i === 1 ? s * 0.5 : 0);
    }
    for (const p of [...this.pieces]) {
      let n = 0;
      for (let i = p.b.length - 1; i >= 0; i--) {
        const c = p.place(p.b[i]),
          d = [c[0] - x, c[1] - y, c[2] - z],
          l = Math.hypot(...d);
        if (l > size * 0.8) continue;
        p.lose(i, d.map((a) => (a / (l || 1)) * 8), true);
        n++;
      }
      if (n && p.b.length) (p.rest = 0), (p.calm = 0), p.weigh(), (p.hits = 99), p.split();
    }
  }
  /** Looks for everything that cannot stand any longer. From the top down: what rests on each level? */
  solve() {
    this.dirty = false;
    for (const c of this.crumbs)
      if (c.high && !c.on && !type0(this, c)) (c.on = true), (c.high = false), (c.t = 0);
    this.strain = 0; // how close the most loaded block is to its limit
    const { type } = this,
      layer = NX * NZ,
      root = (this.root ||= new Int32Array(type.length)),
      find = (i) => {
        while (root[i] !== i) i = root[i] = root[root[i]];
        return i;
      },
      sum = new Map(), // root: [weight, x, z]
      fall = [],
      crush = [];
    const join = (a, b) => {
      a = find(a);
      b = find(b);
      if (a === b) return;
      root[b] = a;
      const s = sum.get(a),
        t = sum.get(b);
      s[0] += t[0];
      s[1] += t[1];
      s[2] += t[2];
      sum.delete(b);
    };
    for (let y = NY - 1; y >= 0; y--) {
      const l = [];
      for (let i = y * layer, e = i + layer; i < e; i++)
        if (type[i]) {
          const m = KIND[type[i]].m,
            x = i % NX,
            z = Math.floor(i / NX) % NZ;
          root[i] = i;
          sum.set(i, [m, x * m, z * m]);
          l.push(i);
          if (x && type[i - 1]) join(i - 1, i);
          if (z && type[i - NX]) join(i - NX, i);
          if (y + 1 < NY && type[i + layer]) join(i, i + layer);
        }
      if (!y || !l.length) continue;
      // Floors that reach too far.
      this.reach(l, y, fall);
      const feet = new Map();
      for (const i of l) {
        const r = find(i);
        if (!feet.has(r)) feet.set(r, []);
        if (type[i - layer]) feet.get(r).push(i);
      }
      for (const [r, f] of feet) {
        const [N, sx, sz] = sum.get(r),
          gx = sx / N,
          gz = sz / N;
        if (!f.length) {
          fall.push({ i: r, y, tip: null });
          continue;
        }
        let A = 0,
          ax = 0,
          az = 0;
        const k = f.map((i) => {
          const q = Math.min(KIND[type[i]].k, KIND[type[i - layer]].k) * (0.45 + 0.55 * Math.min(1, this.hp[i - layer] / KIND[type[i - layer]].hp));
          A += q;
          ax += q * (i % NX);
          az += q * (Math.floor(i / NX) % NZ);
          return q;
        });
        ax /= A;
        az /= A;
        const corners = [];
        let Ix = 1,
          Iz = 1;
        f.forEach((i, n) => {
          const x = i % NX,
            z = Math.floor(i / NX) % NZ;
          Ix += k[n] * ((x - ax) ** 2 + 0.1);
          Iz += k[n] * ((z - az) ** 2 + 0.1);
          corners.push([x - 0.5, z - 0.5], [x + 0.5, z - 0.5], [x - 0.5, z + 0.5], [x + 0.5, z + 0.5]);
        });
        const tip = edge(hull(corners), gx, gz);
        if (tip && Math.hypot(gx - tip[0], gz - tip[1]) > 0.15) {
          fall.push({ i: r, y, tip, g: [gx, gz] });
          continue;
        }
        // Those who carry too much give way.
        let bad = 0;
        const load = f.map((i) => (N / this.firm) * (1 / A + ((gx - ax) * ((i % NX) - ax)) / Ix + ((gz - az) * ((Math.floor(i / NX) % NZ) - az)) / Iz));
        for (const u of load) {
          if (u > 1) bad++;
          if (u > this.strain) this.strain = u;
        }
        if (!bad) continue;
        if (bad > f.length * 0.6) fall.push({ i: r, y, tip: null, g: [gx, gz], feet: f });
        else f.forEach((i, n) => load[n] > 1 && crush.push(i - layer));
      }
    }
    // The lowest break counts: everything above goes with it.
    for (let n = fall.length - 1; n >= 0; n--) {
      const c = fall[n];
      if (!type[c.i]) continue;
      if (c.feet) for (const i of c.feet) if (type[i - layer]) this.drop(i - layer);
      this.loosen(c);
    }
    for (const i of crush) if (type[i]) this.drop(i);
  }
  drop(i) {
    this.harm(i % NX, Math.floor(i / (NX * NZ)), Math.floor(i / NX) % NZ, 99, [0, -2, 0]);
  }
  reach(l, y, fall) {
    const { type } = this,
      layer = NX * NZ,
      far = new Map();
    let ring = [];
    for (const i of l) if (type[i - layer]) far.set(i, 0), ring.push(i);
    for (let d = 1; ring.length; d++) {
      const nextRing = [];
      for (const i of ring)
        for (const [x, z] of SIDES) {
          const j = i + x + z * NX,
            X = (i % NX) + x;
          if (X < 0 || X >= NX || j < y * layer || j >= (y + 1) * layer || !type[j] || far.has(j)) continue;
          far.set(j, d);
          if (d > SPAN && !(y + 1 < NY && type[j + layer])) fall.push({ i: j, y, one: true });
          nextRing.push(j);
        }
      ring = nextRing;
    }
  }
  /** Makes a piece of everything that hangs together with this block, from its level upwards. */
  loosen({ i, y, tip, g, one }) {
    if (one) return this.drop(i);
    const { type } = this,
      layer = NX * NZ,
      l = [i],
      seen = new Set(l);
    for (let h = 0; h < l.length; h++) {
      const j = l[h],
        x = j % NX,
        z = Math.floor(j / NX) % NZ,
        go = (k) => type[k] && !seen.has(k) && (seen.add(k), l.push(k));
      if (x) go(j - 1);
      if (x < NX - 1) go(j + 1);
      if (z) go(j - NX);
      if (z < NZ - 1) go(j + NX);
      if (j + layer < type.length) go(j + layer);
      if (j - layer >= y * layer) go(j - layer);
    }
    if (l.length < 5) return l.forEach((j) => this.drop(j));
    const p = new Piece(this);
    p.b = l.map((j) => this.take(j));
    p.weigh(true);
    const R = this.random;
    p.o = [(R() - 0.5) * 0.08, 0, (R() - 0.5) * 0.08];
    if (tip) {
      const dx = g[0] - tip[0],
        dz = g[1] - tip[1],
        d = Math.hypot(dx, dz) || 1,
        at0 = [mx(tip[0]), y, mx(tip[1])],
        r2 = (p.p[0] - at0[0]) ** 2 + (p.p[1] - at0[1]) ** 2 + (p.p[2] - at0[2]) ** 2;
      p.pivot = { at: at0, axis: [dz / d, 0, -dx / d], I0: p.I + p.m * r2, level: y };
      p.w0 = 0.12;
      p.o = [0, 0, 0];
      this.tell('tip', ...p.p, { n: l.length });
    } else this.tell('fall', ...p.p, { n: l.length });
    this.pieces.push(p);
  }
  /** Looks along a ray. Returns the first block, and the free cell in front of it. */
  ray(o, d, far = 90, through = false) {
    let x = Math.floor(o[0] + NX / 2),
      y = Math.floor(o[1]),
      z = Math.floor(o[2] + NZ / 2),
      side = null;
    const s = d.map((v) => (v > 0 ? 1 : -1)),
      dt = d.map((v) => Math.abs(1 / (v || 1e-9))),
      f = [o[0] + NX / 2, o[1], o[2] + NZ / 2],
      t = [x, y, z].map((c, i) => (s[i] > 0 ? c + 1 - f[i] : f[i] - c) * dt[i]),
      broken = [];
    for (let l = 0; l < far; ) {
      const i = inside(x, y, z) ? at(x, y, z) : -1;
      if (i >= 0 && this.type[i]) {
        if (through && this.type[i] === GLASS) broken.push([x, y, z]);
        else return { x, y, z, i, side, l, broken };
      }
      const a = t[0] < t[1] ? (t[0] < t[2] ? 0 : 2) : t[1] < t[2] ? 1 : 2;
      l = t[a];
      t[a] += dt[a];
      if (a === 0) x += s[0];
      else if (a === 1) y += s[1];
      else z += s[2];
      side = [0, 0, 0];
      side[a] = -s[a];
      if (y < 0) return null;
    }
    return null;
  }
  /** The wrecking ball: `to` is where it should hit, `dir` the way it swings. */
  swing(to, dir, { size = 1.7, weight = 110 } = {}) {
    const L = Math.max(14, this.top + 7 - to[1]),
      l = Math.hypot(dir[0], dir[2]) || 1,
      d = [dir[0] / l, 0, dir[2] / l];
    this.tools.push({ kind: 'ball', at: [to[0] - d[0] * 1.2, to[1] + L, to[2] - d[2] * 1.2], d, L, a: -1.15, w: 0, size, weight, m: weight, t: 0, p: [0, 0, 0], hits: 0 });
  }
  /** A rocket: flies straight, digs in and explodes. */
  rocket(from, dir, { size = 3, power = 5, dig = 2 } = {}) {
    this.tools.push({ kind: 'rocket', p: [...from], d: dir, size, power, dig, t: 0 });
  }
  ball(b, dt) {
    b.t += dt;
    b.w += -(G / b.L) * 1.5 * Math.sin(b.a) * dt;
    b.w *= Math.exp(-dt * 0.05);
    b.a += b.w * dt;
    const s = Math.sin(b.a) * b.L,
      v = b.w * b.L * Math.cos(b.a);
    b.p = [b.at[0] + b.d[0] * s, b.at[1] - Math.cos(b.a) * b.L, b.at[2] + b.d[2] * s];
    if (b.p[1] < b.size) b.p[1] = b.size;
    const r = Math.ceil(b.size),
      X = cx(b.p[0]),
      Y = Math.floor(b.p[1]),
      Z = cx(b.p[2]),
      fast = Math.abs(v);
    if (fast > 1.2)
      for (let j = Y - r; j <= Y + r; j++)
        for (let k = Z - r; k <= Z + r; k++)
          for (let i = X - r; i <= X + r; i++) {
            if (!inside(i, j, k) || !this.type[at(i, j, k)]) continue;
            const e = [mx(i) - b.p[0], j + 0.5 - b.p[1], mx(k) - b.p[2]];
            if (Math.hypot(...e) > b.size + 0.4) continue;
            const K = KIND[this.type[at(i, j, k)]];
            if (!b.hits++) this.tell('clang', ...b.p), (this.quake = Math.max(this.quake, 0.5));
            this.harm(i, j, k, fast * 0.4, [b.d[0] * v + e[0] * 2, 1 + e[1], b.d[2] * v + e[2] * 2]);
            // Every block takes some of the swing away.
            b.w *= 1 - Math.min(0.5, (K.m * 1.3 + K.hp * 0.5) / b.weight);
          }
    for (const p of this.pieces) {
      if (p.rest === 1) continue;
      for (let i = p.b.length - 1; i >= 0; i--) {
        const c = p.place(p.b[i]);
        if (Math.hypot(c[0] - b.p[0], c[1] - b.p[1], c[2] - b.p[2]) < b.size + 0.3) p.lose(i, [b.d[0] * v * 0.5, 1, b.d[2] * v * 0.5], true);
      }
      if (p.b.length) p.weigh();
    }
    // Two swings, then the crane pulls it up.
    return b.t > 6.4;
  }
  fly(r, dt) {
    r.t += dt;
    for (let n = 0; n < 4; n++) {
      for (let i = 0; i < 3; i++) r.p[i] += r.d[i] * 9.5 * dt;
      const X = cx(r.p[0]),
        Y = Math.floor(r.p[1]),
        Z = cx(r.p[2]),
        hit = Y < 0 || (inside(X, Y, Z) && this.type[at(X, Y, Z)]);
      if (Y >= 0 && hit && r.dig-- > 0) {
        this.harm(X, Y, Z, 99, r.d.map((a) => a * 9));
        r.in ||= 0.01;
        continue;
      }
      // Two metres behind the first wall it goes off, also in an empty room.
      if (r.in) r.in += 9.5 * dt;
      if (hit || r.in > 2 || r.t > 3) {
        this.blast(...r.p, r.size, r.power);
        return true;
      }
    }
    return false;
  }
  /** The same world once more, for trying something out. */
  copy() {
    const w = Object.create(World.prototype);
    Object.assign(w, this, { pieces: [], crumbs: [], fuses: [], events: [], tools: [], root: null });
    for (const k of ['type', 'tint', 'own', 'hp', 'pileUp']) w[k] = this[k].slice();
    w.random = dice(this.left * 31 + this.version);
    return w;
  }
  /** One sixtieth of a second. */
  step(dt = DT) {
    this.time += dt;
    this.quake *= 0.93;
    for (let i = this.fuses.length - 1; i >= 0; i--) {
      const f = this.fuses[i];
      f.t -= dt;
      if (f.t > 0) continue;
      this.fuses.splice(i, 1);
      this.blast(f.x, f.y, f.z, f.size, f.power);
    }
    this.tools = this.tools.filter((t) => !(t.kind === 'ball' ? this.ball(t, dt) : this.fly(t, dt)));
    this.wait = (this.wait || 0) - 1;
    if (this.dirty && this.wait <= 0) {
      this.solve();
      this.wait = 4; // the break runs on a little later: it looks like a wave
    }
    for (const p of [...this.pieces]) p.step(dt);
    this.pieces = this.pieces.filter((p) => p.b.length);
    for (const c of this.crumbs) if (c.on) this.roll(c, dt);
  }
  roll(c, dt) {
    const { p, v, a, w } = c;
    c.t += dt;
    v[1] -= G * dt;
    const nx = p[0] + v[0] * dt,
      ny = p[1] + v[1] * dt,
      nz = p[2] + v[2] * dt,
      X = cx(nx),
      Y = Math.floor(ny),
      Z = cx(nz),
      half = c.s[1] * 0.4;
    for (let i = 0; i < 3; i++) a[i] += w[i] * dt;
    if (inside(X, Y, Z) && this.type[at(X, Y, Z)]) {
      const fast = Math.hypot(...v);
      // Flying stones break windows, also those of the neighbours.
      if (fast > 6) this.harm(X, Y, Z, fast * 0.03 * c.s[0], v);
      const old = cx(p[0]);
      if (Math.floor(p[1]) > Y) v[1] *= -0.25;
      else if (old !== X) v[0] *= -0.3;
      else v[2] *= -0.3;
      v[0] *= 0.7;
      v[2] *= 0.7;
      if (c.t > 6 && (Math.floor(p[1]) > Y || c.t > 12)) this.lie(c);
      return;
    }
    p[0] = nx;
    p[1] = ny;
    p[2] = nz;
    const h = this.floor(X, Z) + half;
    if (ny > h) return;
    p[1] = h;
    if (v[1] < -5 && this.random() < 0.3) this.tell('land', ...p);
    if (Math.hypot(...v) > 2.6 && c.t < 7) {
      v[1] = Math.abs(v[1]) * 0.24;
      v[0] *= 0.62;
      v[2] *= 0.62;
      for (let i = 0; i < 3; i++) w[i] *= 0.7;
      return;
    }
    // Rolls down from the heap.
    if (X > 0 && Z > 0 && X < NX - 1 && Z < NZ - 1 && c.t < 7) {
      let low = 0.55,
        go = null;
      for (const s of SIDES) {
        const d = this.pileUp[X + NX * Z] - this.pileUp[X + s[0] + NX * (Z + s[1])];
        if (d > low && !this.type[at(X + s[0], Math.min(NY - 1, Math.floor(h)), Z + s[1])]) (low = d), (go = s);
      }
      if (go) {
        v[0] = go[0] * 2.7 + (this.random() - 0.5);
        v[1] = 0.8;
        v[2] = go[1] * 2.7 + (this.random() - 0.5);
        return;
      }
    }
    this.lie(c);
  }
  lie(c) {
    c.on = false;
    if (c.p[1] > this.floor(cx(c.p[0]), cx(c.p[2])) + 1) c.high = true; // on a floor that can still break
    else this.pile(c.p[0], 0, c.p[2], 0, c.s[0] * c.s[1] * c.s[2] * 0.85);
  }
}

/** Everything a player can do to a world. The same list of actions gives the same collapse again. */
export function act(w, a) {
  if (a.k === 'glass') w.harm(...a.c, 9, a.v);
  if (a.k === 'boom') a.l.forEach((p, i) => w.fuse(mx(p[0]), p[1] + 0.5, mx(p[2]), 0.02 + i * 0.16, a.size, a.power));
  if (a.k === 'ball') w.swing(a.to, a.dir, a);
  if (a.k === 'rocket') w.rocket(a.from, a.dir, a);
}
