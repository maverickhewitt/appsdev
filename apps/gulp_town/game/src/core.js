// Rules of Gulp Town: no drawing, no sound. Sizes are footprint radii.
export const LAND = 16;
export const RADII = [0.5, 0.68, 0.92, 1.22, 1.62, 2.15, 2.85];
export const SIZES = [0.22, 0.31, 0.43, 0.6, 0.85, 1.2, 1.7, 2.3];
export const COUNTS = [66, 38, 24, 15, 10, 8, 4, 1];
export const FIT = 0.86,
  RUSH_TIME = 7,
  START_TIME = 60;
export const CLOCK = 8; // tier number of the +5 s clocks
export const GIFTS = ['magnet', 'time', 'gold', 'rush'];
const XP = SIZES.map((s) => s ** 1.6);
/** Food needed for each size: a bit over half of what already fits, so there is always enough. */
export const NEED = RADII.slice(1).map((_, n) => {
  let sum = 0;
  SIZES.forEach((s, t) => {
    if (s <= RADII[n] * FIT) sum += XP[t] * COUNTS[t];
  });
  return sum * 0.55;
});
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export class Game {
  constructor(rand = Math.random) {
    this.rand = rand;
    this.events = [];
    this.reset();
  }
  /** @param extra bonus seconds (daily streak) */
  reset(extra = 0) {
    this.world = 0;
    this.score = 0;
    this.time = START_TIME + extra;
    this.over = false;
    this.rescued = false;
    this.chain = 0;
    this.chainT = 0;
    this.bestChain = 0;
    this.eaten = 0;
    this.meter = 0;
    this.rush = 0;
    this.magnet = 0;
    this.gifts = 0;
    this.giftFrom = 0;
    this.giftAt = 120;
    this.lastGift = '';
    this.build();
  }
  build() {
    this.x = 0;
    this.z = 11;
    this.vx = 0;
    this.vz = 0;
    this.xp = 0;
    this.level = 0;
    this.r = RADII[0];
    this.leaving = 0;
    const list = (this.items = []);
    let id = 0;
    const free = (x, z, s) =>
      Math.hypot(x, z) < LAND - s - 0.3 &&
      Math.hypot(x, z - 11) > (s > 0.8 ? s + 3.6 : s + 1) &&
      !list.some((o) => Math.hypot(o.x - x, o.z - z) < (o.s + s) * 1.12 + 0.05);
    const put = (tier, x, z, s) =>
      list.push({
        id: id++,
        tier,
        s,
        x,
        z,
        hx: x,
        hz: z,
        a: (this.rand() - 0.5) * 0.7,
        gold: tier < 7 && this.rand() < 0.05,
        state: 0,
        t: this.rand() * 9,
        y: 0,
        vy: 0,
        tilt: 0,
        dir: 0,
      });
    put(7, 0, -7, SIZES[7]);
    for (let tier = 6; tier >= 0; tier--) {
      let left = COUNTS[tier];
      const s = SIZES[tier],
        group = tier < 2 ? 6 : tier === 2 ? 3 : 1;
      for (let tries = 0; left > 0 && tries < 4000; tries++) {
        const near = tier < 3 && left > COUNTS[tier] * 0.62,
          a = this.rand() * 6.283,
          q = Math.sqrt(this.rand()) * (near ? 7 : LAND);
        const cx = Math.cos(a) * q,
          cz = Math.sin(a) * q + (near ? 8 : 0),
          turn = this.rand() * 6.283;
        for (let k = 0; k < group && left > 0; k++) {
          // small ones come in curved rows
          const d = (k - (group - 1) / 2) * s * 2.7,
            x = cx + Math.cos(turn + k * 0.22) * d,
            z = cz + Math.sin(turn + k * 0.22) * d;
          if (free(x, z, s)) {
            put(tier, x, z, s);
            left--;
          }
        }
      }
    }
    for (let k = 0, tries = 0; k < Math.max(1, 3 - this.world) && tries < 900; tries++) {
      const a = this.rand() * 6.283,
        q = 5 + this.rand() * 9,
        x = Math.cos(a) * q,
        z = Math.sin(a) * q;
      if (free(x, z, 0.36)) {
        put(CLOCK, x, z, 0.36);
        k++;
      }
    }
  }
  get radius() {
    return this.r * (this.rush > 0 ? 1.3 : 1);
  }
  fits(o) {
    return o.s <= this.radius * FIT + 1e-6;
  }
  get progress() {
    return this.level >= RADII.length - 1
      ? 1
      : clamp(
          (this.xp - (NEED[this.level - 1] || 0)) / (NEED[this.level] - (NEED[this.level - 1] || 0)),
          0,
          1,
        );
  }
  get giftProgress() {
    return clamp((this.score - this.giftFrom) / (this.giftAt - this.giftFrom), 0, 1);
  }
  get multiplier() {
    return Math.min(5, 1 + Math.floor(this.chain / 10));
  }
  get boss() {
    return this.items.find((o) => o.tier === 7 && !o.state);
  }
  /** (mx, mz) is the stick: length 0 to 1. */
  update(dt, mx, mz) {
    if (this.over) return;
    if (this.leaving > 0) {
      // the big one went down: a short party, then the next island
      this.leaving -= dt;
      this.fall(dt);
      if (this.leaving <= 0) {
        this.world++;
        this.build();
        this.events.push({ type: 'world', world: this.world });
      }
      return;
    }
    const speed = 4.5 + this.r * 1.5,
      k = 1 - Math.exp(-dt * 11);
    this.vx += (mx * speed - this.vx) * k;
    this.vz += (mz * speed - this.vz) * k;
    this.x += this.vx * dt;
    this.z += this.vz * dt;
    const d = Math.hypot(this.x, this.z),
      edge = LAND - Math.min(this.radius, 2) * 0.75;
    if (d > edge) {
      this.x *= edge / d;
      this.z *= edge / d;
    }
    this.r += (RADII[this.level] - this.r) * (1 - Math.exp(-dt * 7));
    this.chainT -= dt;
    if (this.chainT <= 0) this.chain = 0;
    if (this.magnet > 0) this.magnet -= dt;
    if (this.rush > 0 && (this.rush -= dt) <= 0) {
      this.rush = 0;
      this.meter = 0;
      this.events.push({ type: 'rushEnd' });
    }
    const r = this.radius,
      pull = this.magnet > 0 ? r * 2 + 2.4 : this.rush > 0 ? r + 1.4 : 0;
    for (const o of this.items) {
      if (o.state) continue;
      let dx = this.x - o.x,
        dz = this.z - o.z,
        q = Math.hypot(dx, dz) || 1e-6;
      const fits = this.fits(o);
      if (WALKERS.has(`${this.world % 3}:${o.tier}`) && q > r) {
        o.t += dt;
        const scared = q < r + 2.2; // walkers stroll, and trot away when the mouth is close
        const a = scared
            ? Math.atan2(-dz, -dx)
            : Math.atan2(
                o.hz + Math.sin(o.t * 0.5 + o.id) * 1.2 - o.z,
                o.hx + Math.cos(o.t * 0.5 + o.id) * 1.2 - o.x,
              ),
          v = scared ? 1.5 : 0.6;
        const nx = o.x + Math.cos(a) * v * dt,
          nz = o.z + Math.sin(a) * v * dt;
        if (Math.hypot(nx, nz) < LAND - o.s - 0.2) {
          o.x = nx;
          o.z = nz;
        }
        o.dir = a;
        o.walking = scared ? 2 : 1;
      }
      if (fits && pull && q < pull) {
        const v = Math.min(q, dt * (7 - (q / pull) * 3));
        o.x += (dx / q) * v;
        o.z += (dz / q) * v;
        dx = this.x - o.x;
        dz = this.z - o.z;
        q = Math.hypot(dx, dz) || 1e-6;
      }
      const lean = clamp((r - q + o.s * 0.5) / (r + o.s), 0, 1);
      o.tilt +=
        ((fits ? lean * 0.5 : lean * 0.09 * Math.sin(this.time * 34)) - o.tilt) * Math.min(1, dt * 16);
      if (!fits) {
        if (lean > 0.25 && !o.bump) {
          o.bump = true;
          this.events.push({ type: 'tooBig', x: o.x, z: o.z, tier: o.tier });
        }
        if (lean === 0) o.bump = false;
      } else if (q < r - o.s * 0.42) this.eat(o);
      if (this.leaving > 0) break;
    }
    this.fall(dt);
    if (this.leaving > 0) return;
    const before = this.time;
    this.time -= dt;
    if (this.time <= 10 && Math.ceil(before) !== Math.ceil(this.time) && this.time > 0)
      this.events.push({ type: 'tick', left: Math.ceil(this.time) });
    if (this.time <= 0) {
      this.time = 0;
      this.over = true;
      this.events.push({ type: 'over' });
    }
  }
  fall(dt) {
    for (const o of this.items)
      if (o.state === 1) {
        o.vy -= 26 * dt;
        o.y += o.vy * dt;
        o.ox *= 1 - Math.min(1, dt * 5);
        o.oz *= 1 - Math.min(1, dt * 5);
        o.x = this.x + o.ox;
        o.z = this.z + o.oz;
        o.tilt = Math.min(1.5, o.tilt + dt * 3);
        if (o.y < -3 - o.s * 2) o.state = 2;
      }
  }
  eat(o) {
    Object.assign(o, { state: 1, vy: -0.6, ox: o.x - this.x, oz: o.z - this.z });
    this.eaten++;
    this.chain++;
    this.chainT = 1.3;
    this.bestChain = Math.max(this.bestChain, this.chain);
    if (o.tier === CLOCK) {
      this.time += 5;
      this.events.push({ type: 'clock', x: o.x, z: o.z });
      return;
    }
    const points =
      Math.round((1 + o.s * o.s * 12) * this.multiplier * (o.gold ? 3 : 1) * (this.rush > 0 ? 2 : 1)) +
      (o.tier === 7 ? 250 : 0);
    this.score += points;
    this.xp += XP[o.tier];
    this.events.push({ type: 'eat', tier: o.tier, x: o.x, z: o.z, points, chain: this.chain, gold: o.gold });
    if (o.tier === 7) {
      this.leaving = 2;
      const bonus = Math.max(8, 32 - this.world * 5);
      this.time += bonus;
      this.rush = 0;
      this.meter = 0;
      this.magnet = 0;
      this.events.push({ type: 'boss', bonus });
      return;
    }
    while (this.level < NEED.length && this.xp >= NEED[this.level]) {
      this.level++;
      this.events.push({ type: 'grow', level: this.level, last: this.level === NEED.length });
    }
    if (!this.rush) {
      this.meter += 0.011 + o.s * 0.018;
      if (this.meter >= 1) this.startRush();
    }
    if (this.score >= this.giftAt) this.gift();
  }
  startRush() {
    this.meter = 1;
    this.rush = RUSH_TIME;
    this.events.push({ type: 'rush' });
  }
  gift() {
    const can = GIFTS.filter((g) => g !== this.lastGift && !(g === 'rush' && this.rush > 0)),
      kind = can[Math.floor(this.rand() * can.length)];
    this.lastGift = kind;
    this.gifts++;
    this.giftFrom = this.score;
    this.giftAt = this.score + 160 + 110 * Math.min(this.gifts, 14);
    if (kind === 'magnet') this.magnet = 6;
    if (kind === 'time') this.time += 5;
    if (kind === 'rush') this.startRush();
    if (kind === 'gold')
      this.items
        .filter((o) => !o.state && o.tier < 7 && !o.gold && this.fits(o))
        .sort((a, b) => Math.hypot(a.x - this.x, a.z - this.z) - Math.hypot(b.x - this.x, b.z - this.z))
        .slice(0, 12)
        .forEach((o) => {
          o.gold = true;
        });
    this.events.push({ type: 'gift', kind });
  }
  rescue() {
    if (!this.over || this.rescued) return false;
    this.rescued = true;
    this.over = false;
    this.time = 20;
    this.magnet = 6;
    return true;
  }
  /** Where to go next: the big one once it fits, else the nearest food. */
  target() {
    const b = this.boss;
    if (b && this.fits(b)) return b;
    let best = null,
      low = Infinity;
    for (const o of this.items)
      if (!o.state && this.fits(o)) {
        const d = Math.hypot(o.x - this.x, o.z - this.z);
        if (d < low) {
          low = d;
          best = o;
        }
      }
    return best;
  }
}
/** Sheep, cars and crabs move. Written as "world:tier". */
export const WALKERS = new Set(['0:3', '1:4', '2:2']);

/** Automatic player. skill 1 is quick and greedy, lower ones hesitate and wobble. */
export function bot(g, skill, st) {
  st.wait = (st.wait ?? 0) - 1 / 60;
  if (st.wait <= 0 || !st.o || st.o.state) {
    let best = null,
      top = -1;
    for (const o of g.items)
      if (!o.state && g.fits(o)) {
        const d = Math.hypot(o.x - g.x, o.z - g.z),
          v =
            ((o.tier === 7 ? 1e3 : o.tier === CLOCK ? 1.2 : o.s ** 1.6) / (d + 0.8)) *
            (skill > 0.8 ? 1 : 0.3 + g.rand());
        if (v > top) {
          top = v;
          best = o;
        }
      }
    if (st.o !== best) st.lag = (1 - skill) * 0.5;
    st.o = best;
    st.wait = 0.25 + (1 - skill) * 0.5;
  }
  st.lag = (st.lag || 0) - 1 / 60;
  if (!st.o || st.lag > 0) return [0, 0];
  const a = Math.atan2(st.o.z - g.z, st.o.x - g.x) + Math.sin(g.time * 3) * (1 - skill) * 0.9;
  return [Math.cos(a), Math.sin(a)];
}
