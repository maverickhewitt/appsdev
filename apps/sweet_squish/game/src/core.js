// Drop-and-merge physics: soft circles in a glass bowl.
export const R = [0.27, 0.37, 0.48, 0.6, 0.74, 0.88, 1.03, 1.18, 1.34, 1.5];
export const NAMES = [
  'Candy',
  'Strawberry',
  'Mochi',
  'Macaron',
  'Cupcake',
  'Donut',
  'Pudding',
  'Ice cream',
  'Roll cake',
  'Party cake',
];
export const W = 2.5,
  LINE = 6.1,
  DROP_Y = 7.15,
  CORNER = 0.9;
export const RUSH_TIME = 9; // seconds of double points
const GOLD_CHANCE = 0.09;
const JOKER_R = 0.46;
export const GIFTS = ['rainbow', 'gold', 'shake', 'pop', 'rush'];
const G = 17,
  SUB = 6,
  COOL = 0.42,
  RUSH_COOL = 0.26,
  LIMIT = 1.8,
  MAX_SHAKES = 3;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

export class Game {
  constructor(rand = Math.random) {
    this.rand = rand;
    this.reset();
  }
  /** @param shakes free shakes to start with (more on a daily streak) */
  reset(shakes = 1) {
    this.b = [];
    this.id = 0;
    this.score = 0;
    this.over = false;
    this.events = [];
    this.cool = 0;
    this.chain = 0;
    this.chainT = 0;
    this.danger = 0;
    this.biggest = 0;
    this.shakes = shakes;
    this.rescued = false;
    this.aim = 0;
    this.drops = 0;
    this.shakeT = 0;
    this.meter = 0;
    this.rush = 0; // Sugar Rush: 0..1 filling up, then seconds left
    this.gifts = 0;
    this.giftFrom = 0;
    this.giftAt = 60;
    this.lastGift = '';
    this.now = this.pick();
    this.next = this.pick();
  }
  /** The next sweet to hold: { tier, gold, joker }. */
  pick() {
    const top = this.drops < 4 ? 2 : this.drops < 12 ? 3 : 5;
    const w = [30, 26, 20, 14, 10].slice(0, top);
    let r = this.rand() * w.reduce((a, c) => a + c, 0),
      tier = 0;
    for (let i = 0; i < top; i++)
      if ((r -= w[i]) <= 0) {
        tier = i;
        break;
      }
    return { tier, gold: this.drops > 4 && this.rand() < GOLD_CHANCE, joker: false };
  }
  static radius(held) {
    return held.joker ? JOKER_R : R[held.tier];
  }
  add(tier, x, y, grow = 1) {
    const o = {
      id: this.id++,
      tier,
      x,
      y,
      px: x,
      py: y,
      vx: 0,
      vy: 0,
      a: 0,
      va: 0,
      r: R[tier] * grow,
      age: 0,
      hit: false,
      high: 0,
      sq: 0,
      sv: 0,
      ax: Math.PI / 2,
      gold: false,
      joker: false,
      full: R[tier],
    };
    this.b.push(o);
    return o;
  }
  setAim(x) {
    const m = W - Game.radius(this.now) - 0.02;
    this.aim = clamp(x, -m, m);
  }
  drop() {
    if (this.over || this.cool > 0) return false;
    this.setAim(this.aim);
    const { tier, gold, joker } = this.now;
    const o = this.add(tier, this.aim + (this.rand() - 0.5) * 0.01, DROP_Y);
    o.gold = gold;
    o.joker = joker;
    o.r = o.full = Game.radius(this.now);
    o.vy = -2;
    this.drops++;
    this.now = this.next;
    this.next = this.pick();
    this.cool = this.rush > 0 ? RUSH_COOL : COOL;
    this.setAim(this.aim);
    this.events.push({ type: 'drop', tier, gold, joker });
    return true;
  }
  addShake() {
    this.shakes = Math.min(MAX_SHAKES, this.shakes + 1);
  }
  shake() {
    if (this.over || !this.shakes || !this.b.length) return false;
    this.shakes--;
    this.shakeT = 0.9;
    this.events.push({ type: 'shake' });
    return true;
  }
  /** Once per run: clears the small sweets and everything near the line. */
  rescue() {
    if (!this.over || this.rescued) return false;
    this.rescued = true;
    this.over = false;
    this.danger = 0;
    this.cool = 0.5;
    const gone = this.b.filter((o) => o.tier < 3 || o.y + o.r > LINE - 1.4);
    this.b = this.b.filter((o) => !gone.includes(o));
    this.b.forEach((o) => {
      o.high = 0;
    });
    this.events.push({ type: 'rescue', gone });
    return true;
  }
  wall(o) {
    const cx = W - CORNER,
      r = Math.min(o.r, CORNER);
    if (o.y - o.r < 0) this.push(o, 0, 1, o.r - o.y);
    if (o.x + o.r > W) this.push(o, -1, 0, o.x + o.r - W);
    if (o.x - o.r < -W) this.push(o, 1, 0, -W - o.x + o.r);
    if (o.r < CORNER && o.y < CORNER && Math.abs(o.x) > cx) {
      const s = Math.sign(o.x),
        dx = o.x - s * cx,
        dy = o.y - CORNER,
        d = Math.hypot(dx, dy);
      if (d > CORNER - r) this.push(o, -dx / d, -dy / d, d - CORNER + r);
    }
  }
  push(o, nx, ny, d) {
    o.x += nx * d;
    o.y += ny * d;
    o.hit = true;
    const vn = o.vx * nx + o.vy * ny;
    this.dent(o, nx, ny, -vn);
    o.c.push(nx, ny, null);
  }
  dent(o, nx, ny, speed) {
    if (speed > 1.6 && o.sq < 0.1) {
      o.sv = Math.max(o.sv, Math.min(5, speed * 0.55));
      o.ax = Math.atan2(ny, nx);
      if (!o.thud) {
        o.thud = true;
        this.events.push({ type: 'thud', tier: o.tier, speed });
      }
    }
  }
  update(dt) {
    if (this.over) return;
    this.cool -= dt;
    this.chainT -= dt;
    if (this.chainT <= 0) this.chain = 0;
    const h = dt / SUB;
    if (this.rush > 0) {
      this.rush -= dt;
      if (this.rush <= 0) {
        this.rush = 0;
        this.meter = 0;
        this.events.push({ type: 'rushEnd' });
      }
    }
    for (let s = 0; s < SUB; s++) this.sub(h);
    this.merge();
    let danger = 0;
    for (const o of this.b) {
      o.age += dt;
      o.high = o.hit && o.age > 1 && o.y + o.r > LINE ? o.high + dt : 0;
      danger = Math.max(danger, o.high);
      o.sv += (-o.sq * 260 - o.sv * 13) * dt;
      o.sq = clamp(o.sq + o.sv * dt, -0.2, 0.3);
    }
    this.danger = danger / LIMIT;
    if (danger > LIMIT) {
      this.over = true;
      this.events.push({ type: 'over' });
    }
  }
  sub(h) {
    this.shakeT -= h;
    const b = this.b;
    for (const o of b) {
      o.r = Math.min(o.full, o.r + o.full * 3.2 * h);
      o.vy -= G * h;
      if (this.shakeT > 0) {
        o.vx += Math.sin(this.shakeT * 26) * 75 * h;
        o.vy += Math.max(0, Math.cos(this.shakeT * 19)) * 46 * h;
      }
      const v = Math.hypot(o.vx, o.vy);
      if (v > 14) {
        o.vx *= 14 / v;
        o.vy *= 14 / v;
      }
      o.px = o.x;
      o.py = o.y;
      o.x += o.vx * h;
      o.y += o.vy * h;
      o.c = [];
    }
    for (let it = 0; it < 3; it++) {
      for (let i = 0; i < b.length; i++)
        for (let j = i + 1; j < b.length; j++) {
          const p = b[i],
            q = b[j],
            dx = q.x - p.x,
            dy = q.y - p.y,
            rr = p.r + q.r;
          if (Math.abs(dx) >= rr || Math.abs(dy) >= rr) continue;
          const d = Math.hypot(dx, dy) || 1e-4;
          if (d >= rr) continue;
          const nx = dx / d,
            ny = dy / d,
            mp = p.r * p.r,
            mq = q.r * q.r,
            k = ((rr - d) * 0.75) / (mp + mq); // under 1 = soft
          p.x -= nx * k * mq;
          p.y -= ny * k * mq;
          q.x += nx * k * mp;
          q.y += ny * k * mp;
          const vn = (p.vx - q.vx) * nx + (p.vy - q.vy) * ny;
          this.dent(p, nx, ny, vn);
          this.dent(q, nx, ny, vn);
          if (!p.hit) p.hit = q.hit;
          if (!q.hit) q.hit = p.hit;
          if (!it) {
            p.c.push(-nx, -ny, q);
          }
        }
      for (const o of b) this.wall(o);
    }
    for (const o of b) {
      // Being squeezed out of an overlap must not launch a sweet.
      const top = Math.max(2.2, Math.hypot(o.vx, o.vy));
      o.vx = (o.x - o.px) / h;
      o.vy = (o.y - o.py) / h;
      const v = Math.hypot(o.vx, o.vy);
      if (v > top) {
        o.vx *= top / v;
        o.vy *= top / v;
      }
    }
    // friction and rolling
    for (const o of b)
      for (let i = 0; i < o.c.length; i += 3) {
        const nx = o.c[i],
          ny = o.c[i + 1],
          q = o.c[i + 2],
          tx = -ny,
          ty = nx;
        const slip =
          (o.vx - (q ? q.vx : 0)) * tx + (o.vy - (q ? q.vy : 0)) * ty - o.va * o.r - (q ? q.va * q.r : 0);
        const f = clamp(slip * 0.12, -0.12, 0.12),
          share = q ? (q.r * q.r) / (o.r * o.r + q.r * q.r) : 1;
        o.vx -= f * share * tx;
        o.vy -= f * share * ty;
        o.va += (f * share) / o.r;
        if (q) {
          q.vx += f * (1 - share) * tx;
          q.vy += f * (1 - share) * ty;
          q.va += (f * (1 - share)) / q.r;
        }
      }
    for (const o of b) {
      o.va *= 1 - 1.2 * h;
      o.vx *= 1 - 0.25 * h;
      o.vy *= 1 - 0.25 * h;
      o.a += o.va * h;
    }
  }
  /** Joins the first pair that touches: two the same, or a rainbow sweet and anything. */
  merge() {
    for (let i = 0; i < this.b.length; i++)
      for (let j = i + 1; j < this.b.length; j++) {
        const p = this.b[i],
          q = this.b[j],
          joker = p.joker || q.joker;
        if ((!joker && p.tier !== q.tier) || p.age < 0.06 || q.age < 0.06) continue;
        if (Math.hypot(p.x - q.x, p.y - q.y) > p.r + q.r + 0.025) continue;
        this.b.splice(j, 1);
        this.b.splice(i, 1);
        this.join(p, q, joker);
        return;
      }
  }
  join(p, q, joker) {
    const from = p.joker && q.joker ? 2 : p.joker ? q : p;
    const tier = (from.tier ?? from) + 1,
      x = (p.x + q.x) / 2,
      y = (p.y + q.y) / 2,
      gold = p.gold || q.gold;
    this.chain++;
    this.chainT = 1.1;
    const points =
      ((tier * (tier + 1)) / 2 + (tier >= R.length ? 200 : 0)) *
      Math.min(this.chain, 5) *
      (gold ? 3 : 1) *
      (this.rush > 0 ? 2 : 1);
    if (tier < R.length) {
      const o = this.add(tier, x, y, 0.72);
      Object.assign(o, {
        hit: true,
        thud: true,
        sv: -3.4,
        a: p.a,
        vx: (p.vx + q.vx) / 2,
        vy: (p.vy + q.vy) / 2 + 1,
      });
    }
    const first = tier > this.biggest;
    this.biggest = Math.max(this.biggest, tier);
    this.score += points;
    this.events.push({ type: 'merge', tier, x, y, chain: this.chain, points, first, gold, joker });
    if (!this.rush) {
      this.meter = Math.min(1, this.meter + 0.035 + 0.009 * tier + 0.02 * Math.min(this.chain - 1, 4));
      if (this.meter >= 1) this.startRush();
    }
    if (this.score >= this.giftAt) this.gift();
  }
  startRush() {
    this.meter = 1;
    this.rush = RUSH_TIME;
    this.events.push({ type: 'rush' });
  }
  /** A surprise every so many points, never the same one twice in a row. */
  gift() {
    const can = GIFTS.filter(
      (g) =>
        g !== this.lastGift &&
        !(g === 'shake' && this.shakes >= MAX_SHAKES) &&
        !(g === 'rush' && this.rush > 0),
    );
    const kind = can[Math.floor(this.rand() * can.length)];
    this.lastGift = kind;
    this.gifts++;
    this.giftFrom = this.score;
    this.giftAt = this.score + 60 + 45 * Math.min(this.gifts, 12);
    let gone = [];
    if (kind === 'rainbow') this.next = { tier: 2, gold: false, joker: true };
    if (kind === 'gold') {
      this.now.gold = !this.now.joker;
      this.next.gold = !this.next.joker;
    }
    if (kind === 'shake') this.addShake();
    if (kind === 'rush') this.startRush();
    if (kind === 'pop') {
      gone = this.b.filter((o) => o.tier < 2 && !o.joker);
      this.b = this.b.filter((o) => !gone.includes(o));
      this.score += gone.length * 5;
    }
    this.events.push({ type: 'gift', kind, gone });
  }
  get giftProgress() {
    return clamp((this.score - this.giftFrom) / (this.giftAt - this.giftFrom), 0, 1);
  }
}

/** Automatic player: aims at a matching sweet it can reach, else the lowest spot. */
export function autoAim(g) {
  const r = Game.radius(g.now),
    top = (x) => Math.max(0, ...g.b.filter((o) => Math.abs(o.x - x) < o.r + r).map((o) => o.y + o.r));
  const open = g.b.filter(
    (o) =>
      (g.now.joker ? o.tier > 3 : o.tier === g.now.tier) &&
      !g.b.some((q) => q !== o && q.y > o.y && Math.abs(q.x - o.x) < (q.r + r) * 0.75),
  );
  if (open.length) return open.sort((a, b) => b.tier - a.tier || a.y - b.y)[0].x;
  let x = 0,
    low = Infinity;
  for (let k = -2.2; k <= 2.21; k += 0.4)
    if (top(k) < low) {
      low = top(k);
      x = k;
    }
  return x;
}
