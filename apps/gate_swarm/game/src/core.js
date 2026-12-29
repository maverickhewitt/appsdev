// The rules of Gate Swarm, without any drawing. The lane is `WIDE` to each side
// of the middle; z is 0 at the cannon and `LONG` at the rival tower.
export const WIDE = 3,
  LONG = 36,
  CROWD = 300,
  SPEED = 7.2;
const RIVAL = 2.5,
  BODY = 0.27;
export function seeded(n) {
  let s = (Math.imul(n, 2654435761) ^ 0x6a09e667) >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------------------------------------------------------------- upgrades
export const UPGRADES = {
  rate: { name: 'Fire rate', base: 40 },
  power: { name: 'Squad power', base: 50 },
  champion: { name: 'Champion', base: 45 },
};
export const priceOf = (kind, level) => Math.round((UPGRADES[kind].base * (1 + level * 0.35) ** 1.7) / 5) * 5;
export const shotsPerSecond = (level) => Math.min(16, 5 + level * 0.45);
export const powerOf = (level) => 1 + level * 0.18;
export const championOf = (level) => 15 + level * 5;

/** How hard a stage is. Every fifth one is a big fight. `best` is how many
 * runners its gates can make out of one; `tries` how often it was just lost,
 * which makes it a little easier each time. */
export function spec(stage, best = 6, tries = 0) {
  const boss = stage % 5 === 0;
  return {
    boss,
    tower: Math.round((170 + stage * 48 + stage ** 1.6 * 5) * (boss ? 1.4 : 1) * (0.65 + best * 0.07) * 0.92 ** Math.min(tries, 4)),
    /** Rivals in a wave, seconds between waves, strength of each rival. */
    wave: Math.min(30, 4 + stage),
    every: Math.max(3.4, 5.4 - stage * 0.05),
    strength: (1.7 + stage * 0.2) * (0.7 + best * 0.05) * 0.85 ** Math.min(tries, 5),
    base: 12,
  };
}
/** Gates and bumpers. The first stages show one new thing at a time. */
export function build(stage) {
  const rand = seeded(stage),
    r = (a, b) => a + rand() * (b - a),
    pick = (...a) => a[Math.floor(rand() * a.length)],
    gates = [],
    bumpers = [];
  const gate = (z, x, w, op, n, amp = 0) =>
    gates.push({ id: gates.length, z, x, w, op, n, amp, speed: amp ? r(0.7, 1 + Math.min(0.8, stage * 0.03)) : 0, phase: r(0, 6.28), left: n, wait: 0, odd: 0 });
  const rows = stage === 1 ? [11, 21] : [9, 16.5, 24];
  // One runner never becomes more than twelve, however well the gates line up.
  let most = 1,
    row = 1;
  const plus = () => ['+', pick(15, 20, 25, 30)];
  const times = (n) => {
    if (most * n > 12) return plus();
    row = Math.max(row, n);
    return ['x', n];
  };
  rows.forEach((z, i) => {
    most *= row;
    row = 1;
    const good = () => (rand() < 0.62 ? times(i === 0 ? pick(2, 3) : pick(2, 2, 3, stage > 6 ? 4 : 2)) : plus());
    if (stage === 1) return gate(z, i ? 0 : -1, 2.6, 'x', i ? 3 : 2, i ? 1.4 : 0);
    const kind = stage < 3 ? pick('one', 'pair') : pick('one', 'pair', 'split', 'split');
    if (kind === 'one') gate(z, 0, r(1.9, 2.5), ...good(), r(1, 1.9));
    else if (kind === 'pair') {
      const side = pick(-1, 1);
      gate(z, side * 1.5, 2.5, ...good());
      gate(z, -side * 1.5, 2.5, ...good());
    } else {
      const side = pick(-1, 1);
      gate(z, side * 1.6, 2.2, ...times(pick(2, 3)));
      gate(z, -side * 1.6, 2.2, ...pick(['-', 10], ['-', 20], ['/', 2]));
    }
  });
  if (stage > 3) {
    const n = stage > 12 ? 2 : 1;
    for (let i = 0; i < n; i++) bumpers.push({ z: [12.8, 28][(i + stage) % 2], x: pick(-1.5, 1.5), size: r(0.9, 1.25), spin: pick(-1, 1) * r(1.3, 2.2), angle: 0 });
  }
  // What a good player gets out of this lane, on average.
  let best = 0;
  for (let t = 0; t < 24; t++) best += Math.max(...places.map((x) => worth({ gates, bumpers }, x, t))) / 24;
  return { gates, bumpers, best };
}

const gateX = (g, t) => g.x + g.amp * Math.sin(g.speed * t + g.phase);
/** Roughly how many runners come out of one that starts at x at time t. */
function worth({ gates, bumpers }, x, t) {
  let n = 1;
  for (const g of gates) {
    const away = (g.z - 0.9) / SPEED;
    if (Math.abs(x - gateX(g, t + away)) > g.w / 2 - 0.1) continue;
    if (g.op === 'x') n *= g.n;
    else if (g.op === '+') n += g.wait < away ? g.n * 0.04 : 0;
    else if (g.op === '/') n /= g.n;
    else n *= g.left > 0 ? 0.5 : 1;
  }
  for (const b of bumpers) if (Math.abs(x - b.x) < b.size) n *= 0.7;
  return n;
}
const places = [-2.6, -2.2, -1.8, -1.4, -1, -0.6, -0.2, 0.2, 0.6, 1, 1.4, 1.8, 2.2, 2.6];
/** Where an automatic player would aim. */
export function bot(c) {
  const score = (x) => worth(c, x, c.time) - Math.abs(x - c.x) * 0.05;
  return places.reduce((a, b) => (score(b) > score(a) ? b : a));
}

export class Clash {
  constructor(stage, { rate = 0, power = 0, champion = 0, turbo = false, mega = false, tries = 0 } = {}) {
    this.stage = stage;
    Object.assign(this, build(stage));
    this.spec = spec(stage, this.best, tries);
    this.rate = shotsPerSecond(rate) * (turbo ? 1.8 : 1);
    this.power = powerOf(power);
    this.champion = championOf(champion);
    this.aim = 0;
    this.x = 0;
    this.hold = false;
    this.charge = mega ? 1 : 0;
    this.wait = 0;
    this.time = 0;
    this.next = 2.2;
    this.squad = [];
    this.rivals = [];
    this.tower = this.spec.tower;
    this.base = this.spec.base;
    this.most = 0;
    this.over = null;
    this.events = [];
    this.rand = seeded(stage + 999);
  }
  gateX(g) {
    return gateX(g, this.time);
  }
  add(x, z, v, extra) {
    this.squad.push({ x, z, v, r: BODY, vx: 0, seen: 0, born: this.time, hop: this.rand() * 6, big: false, ...extra });
  }
  /** Lets the golden champion go once the bar is full. */
  launch() {
    if (this.charge < 1 || this.over) return false;
    this.charge = 0;
    this.add(this.x, 0.9, this.champion * this.power, { big: true, r: 0.75 });
    this.events.push({ type: 'champion', x: this.x });
    return true;
  }

  update(dt) {
    if (this.over) return;
    this.time += dt;
    this.x += (Math.max(-WIDE + 0.3, Math.min(WIDE - 0.3, this.aim)) - this.x) * (1 - Math.exp(-dt * 18));
    this.shoot(dt);
    this.waves(dt);
    for (const b of this.bumpers) b.angle += b.spin * dt;
    for (const g of this.gates) if (g.wait > 0) g.wait -= dt;
    this.walk(dt);
    this.fight();
    this.most = Math.max(this.most, this.squad.length);
  }

  shoot(dt) {
    this.wait -= dt;
    while (this.hold && this.wait <= 0) {
      this.wait += 1 / this.rate;
      if (this.squad.length < CROWD) this.add(this.x + (this.rand() - 0.5) * 0.25, 0.9, this.power);
      if (this.charge < 1 && (this.charge = Math.min(1, this.charge + 1 / 42)) === 1) this.events.push({ type: 'charged' });
      this.events.push({ type: 'shot' });
    }
    if (this.wait < 0) this.wait = 0;
  }
  waves(dt) {
    if ((this.next -= dt) > 0) return;
    const { every, wave, boss } = this.spec,
      // Rivals get tired, so no fight goes on forever.
      strength = this.spec.strength * Math.max(0.3, 1 - Math.max(0, this.time - 40) * 0.015);
    this.next = every;
    const side = (this.rand() - 0.5) * 2.4;
    for (let i = 0; i < wave && this.rivals.length < 150; i++)
      this.rivals.push({ x: Math.max(-2.6, Math.min(2.6, side + (this.rand() - 0.5) * 2.6)), z: LONG - 1.2 + this.rand() * 1.4, v: strength, r: BODY, hop: this.rand() * 6, big: false });
    this.count = (this.count || 0) + 1;
    if (this.stage > 3 && this.count % (boss ? 2 : 4) === 0) this.rivals.push({ x: side, z: LONG - 0.5, v: strength * 9, full: strength * 9, r: 0.7, hop: 0, big: true });
    this.events.push({ type: 'wave' });
  }

  walk(dt) {
    const fresh = [];
    for (const u of this.squad) {
      u.z += (u.big ? 5.6 : SPEED) * dt;
      u.x += u.vx * dt;
      u.vx *= Math.exp(-dt * 2.6);
      for (const g of this.gates) {
        if (u.z < g.z || u.seen & (1 << g.id)) continue;
        u.seen |= 1 << g.id; // jostling can carry a runner over the same line twice
        if (Math.abs(u.x - this.gateX(g)) < g.w / 2 + 0.05) this.pass(u, g, fresh);
      }
      if (u.v > 0) this.bump(u, dt);
      if (Math.abs(u.x) > WIDE + 0.25 && u.v > 0) {
        u.v = 0;
        this.events.push({ type: 'fell', x: u.x, z: u.z });
      }
      if (u.v > 0 && u.z >= LONG) {
        this.tower = Math.max(0, this.tower - u.v);
        this.events.push({ type: 'hit', x: u.x, big: u.big });
        u.v = 0;
      }
    }
    for (const u of fresh) this.squad.push(u);
    for (const u of this.rivals) {
      u.z -= (u.big ? RIVAL * 0.75 : RIVAL) * dt;
      u.x += (Math.sign(this.x - u.x) * Math.min(0.35, Math.abs(this.x - u.x))) * dt;
      if (u.z <= 0.6) {
        this.base = Math.max(0, this.base - (u.big ? 6 : 1));
        this.events.push({ type: 'hurt', x: u.x });
        u.v = 0;
      }
    }
    this.squad = this.squad.filter((u) => u.v > 0);
    this.rivals = this.rivals.filter((u) => u.v > 0);
    this.spread(this.squad, dt);
    this.spread(this.rivals, dt);
    if (this.tower <= 0) {
      this.over = 'won';
      this.events.push({ type: 'won' });
    } else if (this.base <= 0) {
      this.over = 'lost';
      this.events.push({ type: 'lost' });
    }
  }
  /** A runner goes through a gate. */
  pass(u, g, fresh) {
    if (u.v <= 0) return;
    const v = u.v;
    const room = () => this.squad.length + fresh.length < CROWD;
    const copies = (n) => {
      for (let i = 0; i < n; i++)
        if (room()) {
          fresh.push({ ...u, v, x: Math.max(-WIDE + 0.1, Math.min(WIDE - 0.1, u.x + (this.rand() - 0.5) * 0.9)), z: u.z + this.rand() * 0.5, vx: (this.rand() - 0.5) * 2.4, born: this.time, hop: this.rand() * 6, ...(g.op === '+' ? { v: this.power, r: BODY, big: false } : {}) });
        } else if (g.op === 'x') u.v += v; // a full lane makes runners stronger instead
        else u.v += this.power;
    };
    if (g.op === 'x') copies(g.n - 1);
    else if (g.op === '+') {
      if (g.wait > 0) return;
      g.wait = 6;
      copies(g.n);
    } else if (g.op === '-') {
      if (g.left <= 0) return;
      const taken = Math.min(g.left, Math.max(1, Math.ceil(u.v / this.power - 1e-6)));
      g.left -= taken;
      u.v -= taken * this.power;
      if (u.v < 0.01) u.v = 0;
      if (g.left <= 0) this.events.push({ type: 'broken', gate: g });
    } else if (u.big) u.v /= g.n;
    else if (g.odd++ % g.n) u.v = 0;
    this.events.push({ type: 'gate', gate: g, x: u.x });
  }
  bump(u) {
    for (const b of this.bumpers) {
      const dx = u.x - b.x,
        dz = u.z - b.z,
        reach = b.size + u.r;
      if (dx * dx + dz * dz > reach * reach) continue;
      const c = Math.cos(b.angle),
        s = Math.sin(b.angle),
        along = dx * c + dz * s,
        off = -dx * s + dz * c;
      if (Math.abs(along) > b.size || Math.abs(off) > 0.16 + u.r) continue;
      const side = Math.sign(off) || 1;
      if (u.big) continue;
      u.x += -s * side * (0.16 + u.r - Math.abs(off));
      u.vx = -s * side * 5 + -s * b.spin * along * 1.4;
      this.events.push({ type: 'bump' });
    }
  }
  /** Keeps runners from standing inside each other. */
  spread(list, dt) {
    const cells = new Map();
    for (const u of list) {
      const k = Math.floor(u.z * 1.6) * 64 + Math.floor((u.x + 8) * 1.6);
      (cells.get(k) || cells.set(k, []).get(k)).push(u);
    }
    for (const cell of cells.values())
      for (let i = 1; i < cell.length; i++) {
        const a = cell[i],
          b = cell[i - 1],
          dx = a.x - b.x || (i % 2 ? 0.01 : -0.01),
          dz = a.z - b.z || 0.01,
          d = Math.hypot(dx, dz),
          gap = a.r + b.r - d;
        if (gap <= 0) continue;
        const k = (gap / d) * Math.min(0.5, dt * 7);
        a.x += dx * k;
        b.x -= dx * k;
        a.z += dz * k * 0.5;
        b.z -= dz * k * 0.5;
        // Pushing never throws anybody off the edge.
        for (const u of [a, b]) {
          const edge = Math.abs(u.vx || 0) < 1 ? WIDE - 0.05 : WIDE + 0.25;
          u.x = Math.max(-edge, Math.min(edge, u.x));
        }
      }
  }
  fight() {
    if (!this.rivals.length || !this.squad.length) return;
    const cells = new Map();
    for (const u of this.rivals) {
      const k = Math.floor(u.z);
      (cells.get(k) || cells.set(k, []).get(k)).push(u);
    }
    for (const a of this.squad) {
      const row = Math.floor(a.z);
      for (let k = row - 1; k <= row + 1 && a.v > 0; k++)
        for (const b of cells.get(k) || []) {
          if (b.v <= 0 || (a.x - b.x) ** 2 + (a.z - b.z) ** 2 > (a.r + b.r + 0.12) ** 2) continue;
          const hit = Math.min(a.v, b.v);
          a.v -= hit;
          b.v -= hit;
          if (a.v < 0.02) a.v = 0;
          if (b.v < 0.02) b.v = 0;
          this.events.push({ type: 'clash', x: (a.x + b.x) / 2, z: (a.z + b.z) / 2, big: a.big || b.big });
          if (a.v <= 0) break;
        }
    }
    this.squad = this.squad.filter((u) => u.v > 0);
    this.rivals = this.rivals.filter((u) => u.v > 0);
  }
}

export const coinsFor = (c) => (c.over === 'won' ? 35 + c.stage * 6 + (c.spec.boss ? 40 : 0) : 8 + Math.round((1 - c.tower / c.spec.tower) * (15 + c.stage * 2)));
