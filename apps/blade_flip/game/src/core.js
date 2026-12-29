// The rules of Blade Flip, without any drawing. The blade moves in the x-y
// plane: x is forward, y is up. Its angle is the way the tip points.
export const TIP = 1.15,
  TAIL = 0.72,
  GRAVITY = 20,
  THICK = 0.6,
  DOWN = -Math.PI / 2;
const FLIP = { x: 3.7, y: 8.2 },
  SPIN = 9,
  LEAN = 1.25,
  CEILING = 8.6,
  FLOOR = -6;
/** What can lie on a table: width, height and coins. */
export const KINDS = {
  melon: { w: 1.0, h: 0.95, coins: 3 },
  pineapple: { w: 0.62, h: 1.25, coins: 4 },
  log: { w: 1.1, h: 0.62, coins: 2 },
  ice: { w: 0.72, h: 0.72, coins: 2 },
  pencils: { w: 0.9, h: 0.7, coins: 4 },
  candy: { w: 0.95, h: 0.34, coins: 2 },
  duck: { w: 0.9, h: 0.85, coins: 5 },
  cake: { w: 0.85, h: 0.72, coins: 3 },
  orange: { w: 0.56, h: 0.54, coins: 2 },
  bread: { w: 1.1, h: 0.62, coins: 2 },
  cheese: { w: 0.85, h: 0.55, coins: 3 },
  /** Never cut: it throws the blade back. */
  steel: { w: 0.7, h: 1.1, coins: 0, hard: true },
};
/** The pillar at the end, from the bottom up: the top of each part, and what it pays. */
export const PILLAR = [
  { top: 1.9, times: 2 },
  { top: 3.4, times: 3 },
  { top: 4.8, times: 5 },
  { top: 6, times: 8 },
  { top: 7, times: 10 },
];
export const timesAt = (y) => (PILLAR.find((p) => y < p.top) || { times: 2 }).times;

export function seeded(n) {
  let s = (Math.imul(n, 2654435761) ^ 0x51ab3c7d) >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const THEMES = [
  { name: 'Fruit Stand', kinds: ['melon', 'orange', 'pineapple', 'cheese'] },
  { name: 'Workshop', kinds: ['log', 'pencils', 'ice', 'duck'] },
  { name: 'Sweet Kitchen', kinds: ['cake', 'candy', 'bread', 'orange'] },
  { name: 'Party Table', kinds: ['duck', 'melon', 'cake', 'ice', 'candy'] },
];
export const themeOf = (stage) => THEMES[Math.floor((stage - 1) / 4) % THEMES.length];

/** Tables, objects and the pillar of a stage. */
export function build(stage) {
  const rand = seeded(stage),
    r = (a, b) => a + rand() * (b - a),
    hard = 1 - Math.exp(-(stage - 1) / 16),
    { kinds } = themeOf(stage),
    length = Math.min(95, 30 + stage * 1.6),
    tables = [],
    items = [],
    mats = [];
  const put = (kind, x, y) => {
    const k = KINDS[kind];
    items.push({ id: items.length, kind, x, y, w: k.w, h: k.h });
    return y + k.h;
  };
  let x = -3,
    y = 0,
    red = false;
  while (x < length) {
    const first = !tables.length,
      len = first ? 10 : r(6.5, 11) - hard * 1.5,
      t = { x0: x, x1: x + len, y };
    tables.push(t);
    red = false;
    // Room to land at both ends, things to cut in between.
    for (let at = first ? 2.6 : x + 1.9; at < t.x1 - 1.6; at += r(1.15, 2.1)) {
      const roll = rand();
      if (stage > 3 && !first && roll < 0.05 + hard * 0.07) {
        put('steel', at, y);
        at += 1.2;
      } else if (stage > 5 && !first && !red && roll > 0.93 - hard * 0.05) {
        red = true;
        mats.push({ x0: at - 0.45, x1: at + 0.45, y });
        at += 1;
      } else {
        const kind = kinds[Math.floor(rand() * kinds.length)],
          small = KINDS[kind].h < 0.8;
        let top = put(kind, at, y);
        for (let i = 0; small && i < 3 && rand() < 0.5; i++) top = put(kind, at, top);
      }
    }
    x = t.x1 + (first ? 1.3 : r(1.2, 1.7 + hard * 1.1));
    y = Math.max(-1.2, Math.min(1.4, y + r(-0.8, 0.8)));
  }
  const goal = x + 9;
  tables.push({ x0: x, x1: goal + 2, y: 0 });
  for (let at = x + 2; at < goal - 4.4; at += 1.3) put(kinds[0], at, 0);
  return { stage, tables, items, mats, goal };
}

const turn = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export class Run {
  constructor(stage) {
    this.level = build(stage);
    this.stage = stage;
    this.cut = new Uint8Array(this.level.items.length);
    /** How far each object has come down, because one below it was cut. */
    this.drop = new Float32Array(this.level.items.length);
    this.x = 0;
    this.y = TIP - 0.22;
    this.vx = this.vy = 0;
    this.angle = DOWN;
    this.stuck = true;
    this.wait = 0;
    this.numb = 0;
    this.grace = 0;
    this.combo = 0;
    this.coins = 0;
    this.slices = 0;
    this.times = 1;
    this.over = null;
    this.safe = { x: 0, y: this.y };
    this.events = [];
  }
  copy() {
    const c = Object.assign(Object.create(Run.prototype), this);
    c.cut = this.cut.slice();
    c.drop = this.drop.slice();
    c.safe = { ...this.safe };
    c.events = [];
    return c;
  }

  tap() {
    if (this.over || this.wait > 0) return false;
    // Swinging away from a spot next to a red mat is always fair.
    if (this.stuck) this.grace = 0.3;
    this.stuck = false;
    this.wait = 0.14;
    this.vx = FLIP.x;
    this.vy = FLIP.y;
    this.combo = this.landed ? 0 : this.combo;
    this.landed = false;
    this.events.push({ type: 'flip' });
    return true;
  }

  update(dt) {
    for (let left = dt; left > 1e-6 && !this.over; left -= 1 / 120) this.tick(Math.min(left, 1 / 120));
  }

  tick(dt) {
    this.wait -= dt;
    this.numb -= dt;
    this.grace -= dt;
    if (this.stuck) return;
    this.vy -= GRAVITY * dt;
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    if (this.y > CEILING) {
      this.y = CEILING;
      this.vy = Math.min(0, this.vy);
    }
    // The flip hurries through the back and lingers with the edge forward.
    this.angle -= SPIN * (1 - 0.55 * Math.cos(this.angle + 1.05)) * dt;
    if (this.angle < -Math.PI * 2) this.angle += Math.PI * 2;
    if (this.y < FLOOR) return this.end('fell');
    if (this.x + TIP * Math.max(0, Math.cos(this.angle)) >= this.level.goal) {
      const y = this.y + TIP * Math.sin(this.angle) * 0.6;
      this.times = timesAt(y);
      this.hitY = y;
      return this.end('won');
    }
    this.things();
    if (!this.over && !this.stuck) this.ground();
  }

  end(how) {
    this.over = how;
    this.events.push({ type: how });
  }

  /** Cuts what the edge touches. The handle, the back of the blade and steel bounce. */
  things() {
    const c = Math.cos(this.angle),
      s = Math.sin(this.angle);
    for (const o of this.level.items) {
      if (this.cut[o.id] || Math.abs(o.x - this.x) > 1.9) continue;
      const y = o.y - this.drop[o.id];
      const inside = (k) => {
        const px = this.x + c * k,
          py = this.y + s * k;
        return Math.abs(px - o.x) < o.w / 2 && py > y && py < y + o.h;
      };
      let edge = false,
        blunt = false;
      for (let k = 0.15; k <= TIP; k += 0.1) if (inside(k)) edge = true;
      for (let k = -TAIL; k < 0 && !edge; k += 0.12) if (inside(k)) blunt = true;
      if (!edge && !blunt) continue;
      // The edge is on the side the blade turns towards: (sin, -cos).
      const forward = this.vx * s - this.vy * c + 6 > 0;
      if (edge && forward && !KINDS[o.kind].hard) {
        this.cut[o.id] = 1;
        for (const n of this.level.items) if (n.x === o.x && n.y > o.y) this.drop[n.id] += o.h;
        this.combo++;
        this.slices++;
        const coins = KINDS[o.kind].coins + Math.min(5, Math.floor(this.combo / 3));
        this.coins += coins;
        this.events.push({ type: 'slice', item: o, coins, combo: this.combo });
      } else if (this.numb <= 0) this.bounce(o.kind === 'steel' ? 'steel' : 'blunt', o);
    }
  }

  bounce(what, item) {
    this.numb = 0.35;
    this.vx = -2.6;
    this.vy = Math.max(5.2, this.vy * 0.4);
    this.events.push({ type: 'clank', what, item });
  }

  ground() {
    const c = Math.cos(this.angle),
      s = Math.sin(this.angle),
      tip = [this.x + c * TIP, this.y + s * TIP],
      tail = [this.x - c * TAIL, this.y - s * TAIL];
    for (const m of this.grace > 0 ? [] : this.level.mats)
      for (const [px, py] of [tip, tail]) if (px > m.x0 && px < m.x1 && py < m.y + 0.12 && py > m.y - THICK) return this.end('crashed');
    for (const t of this.level.tables) {
      for (const p of [tip, tail]) {
        const [px, py] = p;
        if (px < t.x0 || px > t.x1 || py > t.y || py < t.y - 3) continue;
        // Into the side of a table, coming from the gap in front of it.
        if (px - t.x0 < 0.45 && t.y - py > 0.3 && this.vx > 0) {
          this.vx = -1.2;
          this.x -= px - t.x0;
          this.events.push({ type: 'clank', what: 'side' });
          return;
        }
        if (this.vy > 0 || t.y - py > 1.1) continue;
        if (p === tip && Math.abs(turn(this.angle - DOWN)) < LEAN) {
          this.stuck = this.landed = true;
          this.vx = this.vy = 0;
          this.y += t.y - 0.2 - py;
          this.safe = { x: Math.min(t.x1 - 0.4, Math.max(t.x0 + 0.4, this.x)), y: t.y + TIP - 0.22 };
          this.events.push({ type: 'stick', combo: this.combo });
          return;
        }
        this.y += t.y - py;
        this.vy = 5.4;
        this.vx = p === tail ? -1.4 : Math.min(this.vx, 1.6);
        this.events.push({ type: 'clank', what: 'table' });
        return;
      }
    }
  }

  /** Stands upright on the table where it stood last. */
  revive() {
    if (this.over !== 'fell' && this.over !== 'crashed') return false;
    this.over = null;
    Object.assign(this, { ...this.safe, vx: 0, vy: 0, angle: DOWN, stuck: true, combo: 0, wait: 0.2, numb: 0 });
    return true;
  }
}

const TIMES = [0.25, 0.4, 0.55, 0.7, 0.85, 1.05],
  FINE = Array.from({ length: 13 }, (_, i) => 0.16 + i * 0.09);
/** An automatic player: tries out when to tap, and returns the best times (first one is now). */
export function plan(run, aim = 0, times = TIMES) {
  let best = null;
  for (const a of [null, ...times])
    for (const b of a === null ? [null] : [null, ...times]) {
      const taps = [0, ...(a === null ? [] : [a]), ...(b === null ? [] : [a + b])],
        r = run.copy();
      let t = 0,
        i = 0;
      while (!r.over && t < 5 && !(r.stuck && i >= taps.length)) {
        if (i < taps.length && t >= taps[i] - 1e-6) {
          r.tap();
          i++;
        }
        r.update(1 / 60);
        t += 1 / 60;
      }
      const won = r.over === 'won';
      if ((r.over && !won) || (!won && !r.stuck)) continue;
      const score = r.x - run.x + (r.slices - run.slices) * 0.8 - taps.length * 0.5 + (won ? 20 + (aim ? r.times * aim : 0) : 0);
      if (!best || score > best.score) best = { score, taps };
    }
  if (!best && times === TIMES) return plan(run, aim, FINE);
  return best ? best.taps : [0];
}
export const coinsFor = (run) => Math.max(5, run.coins) * run.times;
