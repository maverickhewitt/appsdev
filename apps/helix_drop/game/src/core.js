// The rules of Helix Drop, without any drawing. A tower is a stack of rings,
// twelve wedges each. The ball stays at the front while the tower turns.
export const SEGS = 12,
  /** Height of one ring. */
  STEP = 0.36,
  SMASH = 3.4,
  FIRE_TIME = 3,
  /** Rings in a row before the meter fills at full speed. */
  CHAIN = 6;
const TAU = Math.PI * 2,
  WEDGE = TAU / SEGS,
  GRAVITY = 26,
  HOP = 6.6,
  /** Where the ball is, as an angle around the tower (towards the player). */
  FRONT = -Math.PI / 2;
const mod = (a, b) => ((a % b) + b) % b;

export function seeded(n) {
  let s = (Math.imul(n, 2654435761) ^ 0x9e3779b9) >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** How hard a stage is. Every fifth tower is a tall one. */
export function spec(stage) {
  const k = 1 - Math.exp(-(stage - 1) / 14);
  return {
    rings: Math.min(220, 56 + stage * 5) + (stage % 5 === 0 ? 24 : 0),
    spin: 1.25 + k * 1.25,
    /** Most wedges of a ring that may be dark. */
    dark: Math.round(3 + k * 5),
    arcs: stage < 3 ? 1 : stage < 9 ? 2 : 3,
    turns: stage > 5,
    tall: stage % 5 === 0,
  };
}

/** Rings from top to bottom: `dark` has a bit for each dark wedge. */
export function build(stage) {
  const rand = seeded(stage),
    { rings, dark, arcs } = spec(stage),
    out = [];
  let twist = rand() * TAU,
    lean = 0;
  while (out.length < rings) {
    const start = out.length === 0,
      open = start || rand() < 0.12,
      len = start ? 7 : 4 + Math.floor(rand() * 8);
    let mask = 0;
    if (!open) {
      const n = 1 + Math.floor(rand() * arcs),
        total = Math.max(n, Math.round(dark * (0.5 + rand() * 0.5)));
      for (let a = 0; a < n; a++) {
        const from = Math.floor((a * SEGS) / n + rand() * 1.5),
          size = Math.min(Math.floor(total / n), Math.floor(SEGS / n) - 2);
        for (let i = 0; i < Math.max(1, size); i++) mask |= 1 << (from + i) % SEGS;
      }
    }
    if (rand() < 0.5) lean = (rand() - 0.5) * 0.24;
    twist += rand() * 2;
    for (let i = 0; i < len && out.length < rings; i++) out.push({ dark: mask, twist: (twist += lean) });
  }
  return out;
}

export class Tower {
  constructor(stage, { charged = false } = {}) {
    this.stage = stage;
    this.spec = spec(stage);
    this.rings = build(stage);
    this.at = 0;
    this.angle = 0;
    this.time = 0;
    this.y = 1.4;
    this.vy = 0;
    this.hold = false;
    this.streak = 0;
    this.best = 0;
    this.meter = charged ? 1 : 0;
    this.fire = 0;
    this.shield = 0;
    this.score = 0;
    this.over = null;
    this.events = [];
  }

  /** Height of the top of ring i. */
  top(i) {
    return -i * STEP;
  }

  /** How fast the tower turns; later towers slow down and turn back. */
  spinAt(t) {
    const { spin, turns } = this.spec;
    return turns ? spin * Math.max(-1, Math.min(1, 1.9 * Math.sin(t * 0.55 + 1.2))) : spin;
  }

  /** True if the wedge of ring i under the ball is dark, `ahead` radians from now. */
  darkUnder(i, ahead = 0, edge = 0.05) {
    const r = this.rings[i];
    if (!r || !r.dark) return false;
    const a = mod(FRONT - this.angle - ahead - r.twist, TAU),
      is = (x) => (r.dark >> Math.floor(mod(x, TAU) / WEDGE)) & 1;
    // Touching just the edge of a dark wedge is forgiven.
    return !!(is(a - edge) && is(a + edge));
  }

  get safe() {
    return this.fire > 0 || this.shield > 0;
  }

  update(dt) {
    if (this.over) return;
    this.time += dt;
    this.angle += this.spinAt(this.time) * dt;
    this.shield = Math.max(0, this.shield - dt);
    if (this.fire > 0) {
      this.fire -= dt;
      if (this.fire <= 0) {
        this.fire = this.meter = 0;
        this.events.push({ type: 'cool' });
      }
    } else if (!this.hold) this.meter = this.meter >= 1 ? 1 : Math.max(0, this.meter - dt * 0.3);
    if (this.hold) {
      if (this.meter >= 1 && !(this.fire > 0)) {
        this.fire = FIRE_TIME;
        this.events.push({ type: 'fire' });
      }
      this.vy = -SMASH * (this.fire > 0 ? 1.35 : 1);
      this.y += this.vy * dt;
      while (this.hold && !this.over && this.y <= this.top(this.at)) this.strike();
    } else {
      this.vy -= GRAVITY * dt;
      this.y += this.vy * dt;
      const top = this.top(this.at);
      if (this.y <= top && this.vy < 0) {
        this.y = top;
        this.vy = HOP;
        this.streak = 0;
        this.events.push({ type: 'bounce', ring: this.at });
      }
    }
  }

  strike() {
    const i = this.at;
    if (this.darkUnder(i) && !this.safe) {
      this.y = this.top(i);
      this.over = 'crashed';
      this.events.push({ type: 'crash', ring: i });
      return;
    }
    this.at++;
    this.streak++;
    this.best = Math.max(this.best, this.streak);
    const gain = this.fire > 0 ? 3 : this.streak >= CHAIN ? 2 : 1;
    this.score += gain;
    if (!(this.fire > 0)) this.meter = Math.min(1, this.meter + (this.streak >= CHAIN ? 0.05 : 0.02));
    this.events.push({ type: 'smash', ring: i, streak: this.streak, gain });
    if (this.at >= this.rings.length) {
      this.y = this.top(this.at);
      this.over = 'won';
      this.events.push({ type: 'won' });
    }
  }

  /** Carries on from the same ring, safe for a moment. */
  revive() {
    if (this.over !== 'crashed') return false;
    this.over = null;
    this.shield = 2.5;
    this.hold = false;
    this.vy = HOP;
    this.y = this.top(this.at) + 0.01;
    return true;
  }
}

/** An automatic player: true when it is a good moment to hold. */
export function bot(t) {
  if (t.safe && t.fire > 0.15) return true;
  const ahead = (t.spinAt(t.time) * Math.max(0, t.y - t.top(t.at))) / SMASH;
  if ([-0.12, 0, 0.12].some((k) => t.darkUnder(t.at, ahead + k, 0))) return false;
  return true;
}
/** Gems for finishing a tower. */
export const gemsFor = (tower) => 10 + Math.min(40, tower.stage * 2) + (tower.spec.tall ? 20 : 0);
