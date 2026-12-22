// Teacup Hop rules. No rendering here, so the automatic player in
// test/bot.test.mjs can run thousands of cups in a second.

export const MIN_HOP = 2.2; // a quick tap
export const MAX_HOP = 6.0; // a full hold
export const FULL_HOLD = 0.85; // seconds to charge the biggest hop
export const PERFECT = 0.32; // landing this close to the middle is "Perfect!"
export const LEVEL_OFF = 45; // difficulty stops rising at this cup
const FALL_TIME = 1.0;

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;

/** Small seeded random generator, so a run can be replayed in tests. */
export function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 0 at the start, 1 from cup LEVEL_OFF onwards. */
export const difficulty = (i) => clamp(i / LEVEL_OFF, 0, 1);
export const hopDistance = (hold) =>
  lerp(MIN_HOP, MAX_HOP, clamp(hold / FULL_HOLD, 0, 1));
export const holdFor = (distance) =>
  ((distance - MIN_HOP) / (MAX_HOP - MIN_HOP)) * FULL_HOLD;
export const flightTime = (distance) => 0.36 + distance * 0.055;
export const hopHeight = (distance) => 0.9 + distance * 0.28;

/** Seconds a cup holds Mochi before it sinks. */
export const cupPatience = (i) => lerp(5, 2.6, difficulty(i));
export const cupRadius = (i) => lerp(1.05, 0.78, difficulty(i));

export class Game {
  constructor(rand = Math.random) {
    this.rand = rand;
    this.reset();
  }

  reset() {
    this.time = 0;
    this.cups = [];
    this.index = 0; // cup Mochi stands on (or left last)
    this.score = 0;
    this.stars = 0;
    this.combo = 0;
    this.revived = false;
    this.phase = 'ready'; // ready, charging, flying, falling, over
    this.reason = '';
    this.hold = 0;
    this.sink = 0; // 0..1, how far the current cup has sunk
    this.waiting = true; // the cup does not sink until the first hop
    this.pressed = false;
    this.pos = { x: 0, y: 0, z: 0 };
    this.hop = null;
    this.events = [];
    this.cups.push({
      i: 0, x: 0, z: 0, dx: 0, dz: -1, r: 1.15, amp: 0, freq: 0, phase: 0, star: false,
    });
    this.ensure(8);
  }

  emit(type, data = {}) {
    this.events.push({ type, ...data });
  }

  /** Makes sure cups exist up to and including number n. */
  ensure(n) {
    while (this.cups.length <= n) {
      const i = this.cups.length;
      const prev = this.cups[i - 1];
      const d = difficulty(i);
      const r = this.rand;
      // Sliding cups never come twice in a row, and the gaps before and after
      // one leave room for the slide. That keeps every hop inside
      // MIN_HOP..MAX_HOP (checked by the tests).
      const slides = i > 14 && !prev.amp && r() < 0.15 + 0.25 * d;
      const amp = slides ? lerp(0.4, 0.75, d) : 0;
      let gap;
      if (i <= 3) gap = 2.55 + 0.1 * i; // a plain tap is enough
      else gap = lerp(2.6, lerp(3.6, 5.4, d), r());
      if (slides || prev.amp) gap = clamp(gap, 3.1, 5.1);
      const bend = i <= 2 ? 0 : lerp(0.25, 0.75, d) * (r() * 2 - 1);
      const angle = clamp(bend - prev.x * 0.06, -0.8, 0.8);
      const dx = Math.sin(angle);
      const dz = -Math.cos(angle);
      this.cups.push({
        i,
        x: prev.x + dx * gap,
        z: prev.z + dz * gap,
        dx,
        dz,
        r: cupRadius(i),
        amp,
        freq: slides ? lerp(1.4, 2.2, d) : 0,
        phase: r() * Math.PI * 2,
        star: i > 2 && r() < 0.35,
      });
    }
  }

  /** Where cup c is at time t. */
  cupAt(c, t = this.time) {
    const s = c.amp ? c.amp * Math.sin(c.freq * t + c.phase) : 0;
    return { x: c.x + c.dx * s, z: c.z + c.dz * s };
  }

  /** Distance and direction from Mochi to the next cup at time t. */
  toNext(t = this.time) {
    const p = this.cupAt(this.cups[this.index + 1], t);
    const x = p.x - this.pos.x;
    const z = p.z - this.pos.z;
    const distance = Math.hypot(x, z);
    return { distance, x: x / distance, z: z / distance };
  }

  press() {
    this.pressed = true;
    if (this.phase !== 'ready') return;
    this.phase = 'charging';
    this.hold = 0;
    this.emit('charge');
  }

  /** @param seconds exact hold time, if the caller measured it. */
  release(seconds = this.hold) {
    this.pressed = false;
    if (this.phase !== 'charging') return;
    const distance = hopDistance(seconds);
    const dir = this.toNext();
    this.waiting = false;
    this.phase = 'flying';
    this.hop = {
      t: 0,
      time: flightTime(distance),
      height: hopHeight(distance),
      distance,
      x0: this.pos.x,
      y0: this.pos.y,
      z0: this.pos.z,
      x1: this.pos.x + dir.x * distance,
      z1: this.pos.z + dir.z * distance,
      dx: dir.x,
      dz: dir.z,
    };
    this.emit('hop', { distance });
  }

  /** Lets go without hopping (the app was paused, a finger slid off...). */
  cancel() {
    this.pressed = false;
    if (this.phase === 'charging') this.phase = 'ready';
    this.hold = 0;
  }

  update(dt) {
    if (this.phase === 'over') return;
    this.time += dt;
    if (this.phase === 'ready' || this.phase === 'charging') {
      if (this.phase === 'charging') this.hold += dt;
      if (!this.waiting) {
        this.sink += dt / cupPatience(this.index);
        this.pos.y = -0.55 * this.sink * this.sink;
        if (this.sink >= 1) this.fall('sank');
      }
    } else if (this.phase === 'flying') {
      const h = this.hop;
      h.t += dt;
      const k = Math.min(1, h.t / h.time);
      this.pos.x = lerp(h.x0, h.x1, k);
      this.pos.z = lerp(h.z0, h.z1, k);
      this.pos.y = lerp(h.y0, 0, k) + 4 * h.height * k * (1 - k);
      if (k >= 1) this.land();
    } else if (this.phase === 'falling') {
      this.fallTime += dt;
      this.fallSpeed -= 22 * dt;
      this.pos.y += this.fallSpeed * dt;
      if (this.hop) {
        this.pos.x += this.hop.dx * 1.6 * dt;
        this.pos.z += this.hop.dz * 1.6 * dt;
      }
      if (this.fallTime >= FALL_TIME) {
        this.phase = 'over';
        this.emit('over', { score: this.score, reason: this.reason });
      }
    }
  }

  land() {
    this.ensure(this.index + 10);
    for (let i = this.index + 1; i <= this.index + 3; i++) {
      const cup = this.cups[i];
      const at = this.cupAt(cup);
      const off = Math.hypot(this.pos.x - at.x, this.pos.z - at.z);
      if (off > cup.r) continue;
      const skipped = i - this.index - 1;
      const perfect = off <= PERFECT;
      this.combo = perfect ? this.combo + 1 : 0;
      const star = cup.star;
      cup.star = false;
      let points = 1 + skipped * 2 + (star ? 2 : 0);
      if (perfect) points += Math.min(this.combo, 5);
      this.score += points;
      if (star) this.stars++;
      // The cup stops sliding and Mochi settles in the middle.
      cup.x = at.x;
      cup.z = at.z;
      cup.amp = 0;
      this.index = i;
      this.pos = { x: at.x, y: 0, z: at.z };
      this.hop = null;
      this.sink = 0;
      this.hold = 0;
      this.phase = 'ready';
      this.emit('land', { perfect, combo: this.combo, star, skipped, points, off });
      if (this.pressed) this.press(); // holding early charges the next hop
      return;
    }
    this.fall('missed');
  }

  fall(reason) {
    this.reason = reason;
    this.phase = 'falling';
    this.fallTime = 0;
    this.fallSpeed = reason === 'sank' ? 0 : -5;
    this.pressed = false;
    this.combo = 0;
    this.emit('fall', { reason });
  }

  get canRevive() {
    return this.phase === 'over' && !this.revived;
  }

  /** Puts Mochi back on the last cup, once per run. */
  revive() {
    if (!this.canRevive) return false;
    const cup = this.cups[this.index];
    this.revived = true;
    this.pos = { x: cup.x, y: 0, z: cup.z };
    this.hop = null;
    this.sink = 0;
    this.hold = 0;
    this.waiting = true;
    this.phase = 'ready';
    this.emit('revive');
    return true;
  }
}

/**
 * The automatic player. Call it every step; it holds for just long enough to
 * land on the next cup, including one that slides. [error] adds seconds of
 * mistiming and [reaction] is how long it waits before it presses.
 */
export class Bot {
  constructor(game, { error = () => 0, reaction = () => 0.15 } = {}) {
    this.game = game;
    this.error = error;
    this.reaction = reaction;
    this.wait = reaction();
    this.slip = 0;
  }

  step(dt) {
    const g = this.game;
    if (g.phase === 'ready') {
      this.wait -= dt;
      if (this.wait <= 0) {
        this.slip = this.error();
        g.press();
      }
    } else if (g.phase === 'charging') {
      // Would letting go now land on the cup, where it will be by then?
      const reach = hopDistance(g.hold - this.slip);
      const gap = g.toNext(g.time + flightTime(reach)).distance;
      if (g.hold - this.slip >= FULL_HOLD || (g.hold >= this.slip && reach >= gap - 0.04)) {
        g.release();
        this.wait = this.reaction();
      }
    }
  }
}
