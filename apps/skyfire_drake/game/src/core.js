// Rules of the dragon flight: no drawing, no sound. The dragon stays at z = 0
// and the world comes at it from negative z.
export const LANE = 2.7,
  X = 3.2,
  FLY = 2.3,
  RUSH_TIME = 6,
  STAGE = 1050;
export const POWERS = {
  flame: { name: 'Twin Flame', text: '+1 fire bolt', max: 4 },
  rapid: { name: 'Hot Breath', text: 'Fire 25% faster', max: 5 },
  force: { name: 'Blue Core', text: '+40% damage', max: 5 },
  seek: { name: 'Hunter Fire', text: 'Bolts chase enemies', max: 3 },
  chain: { name: 'Chain Blast', text: 'Kills explode', max: 3 },
  ward: { name: 'Star Shield', text: 'Blocks a hit, then recharges', max: 3 },
  pull: { name: 'Gem Magnet', text: 'Pull gems from further', max: 3 },
  fury: { name: 'Wild Heart', text: 'Rush fills 35% faster', max: 3 },
  heal: { name: 'Life Spark', text: '+1 heart', max: 2 },
};
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const R = { gem: 0.4, bat: 0.75, golem: 1.5, shard: 1.05, orb: 0.36, heart: 0.5 };

export class Game {
  constructor(rand = Math.random) {
    this.rand = rand;
    this.events = [];
    this.reset();
  }
  reset() {
    Object.assign(this, {
      t: 0,
      dist: 0,
      speed: 26,
      px: 0,
      py: FLY,
      tx: 0,
      hp: 3,
      maxHp: 3,
      inv: 1.5,
      shield: false,
      shieldT: 0,
      meter: 0,
      rush: 0,
      combo: 0,
      comboT: 0,
      best: 0,
      score: 0,
      xp: 0,
      level: 1,
      powers: {},
      pending: 0,
      offer: null,
      offerAt: 0,
      stage: 0,
      stageAt: STAGE,
      boss: null,
      warn: 0,
      ents: [],
      bolts: [],
      nextAt: 70,
      shotT: 0,
      kills: 0,
      over: false,
      rescued: false,
      gems: 0,
      last: '',
      id: 0,
    });
    for (const k in POWERS) this.powers[k] = 0;
  }
  rnd(a, b) {
    return a + this.rand() * (b - a);
  }
  get need() {
    return 11 + this.level * 5;
  }
  get mult() {
    return Math.min(10, 1 + Math.floor(this.combo / 12));
  }
  add(kind, x, y, z, more = {}) {
    const e = {
      id: ++this.id,
      kind,
      x,
      y,
      z,
      bx: x,
      by: y,
      r: R[kind] ?? 1,
      hp: 1,
      t: this.rnd(0, 6),
      flash: 0,
      dead: false,
      passed: false,
      ...more,
    };
    this.ents.push(e);
    return e;
  }
  aim(x) {
    this.tx = clamp(x, -X, X);
  }
  /** One lane left or right. */
  step(k) {
    this.aim(clamp(Math.round(this.tx / LANE) + k, -1, 1) * LANE);
  }
  /** Nobody is steering: slide into the middle of the nearest lane. */
  settle(dt) {
    this.tx += (clamp(Math.round(this.tx / LANE), -1, 1) * LANE - this.tx) * (1 - Math.exp(-dt * 9));
  }

  update(dt) {
    if (this.over) return;
    this.t += dt;
    const top =
      Math.min(118, 33 + this.t * 0.17 + this.stage * 4) * (this.boss ? 0.85 : 1) * (this.rush > 0 ? 2 : 1);
    this.speed += (top - this.speed) * (1 - Math.exp(-dt * 3));
    this.dist += this.speed * dt;
    const k = 1 - Math.exp(-dt * 16);
    this.px += (this.tx - this.px) * k;
    this.py += (FLY - this.py) * k;
    this.inv = Math.max(0, this.inv - dt);
    this.comboT -= dt;
    if (this.comboT <= 0 && this.combo) this.combo = 0;
    if (this.powers.ward && !this.shield && (this.shieldT -= dt) <= 0) {
      this.shield = true;
      this.events.push({ type: 'shield' });
    }
    if (this.rush > 0 && (this.rush -= dt) <= 0) {
      this.rush = 0;
      this.meter = 0;
      this.inv = Math.max(this.inv, 1.2);
      this.events.push({ type: 'rushEnd' });
    }
    this.moveOffer(dt);
    this.spawn(dt);
    this.shoot(dt);
    this.moveAll(dt);
    this.ents = this.ents.filter((e) => !e.dead && e.z < 14);
    this.bolts = this.bolts.filter((b) => !b.dead && b.z > -95);
    if (!this.over && this.xp >= this.need) this.levelUp();
  }

  // ---------------------------------------------------------------- what comes next
  spawn(dt) {
    if (this.boss) return;
    if (this.warn > 0) {
      if ((this.warn -= dt) <= 0) this.bossIn();
      return;
    }
    if (this.dist > this.stageAt && !this.offer) {
      this.warn = 2.6;
      this.events.push({ type: 'warn', stage: this.stage });
      return;
    }
    if (this.dist < this.nextAt) return;
    const kinds = [
      'arc',
      'vee',
      'slalom',
      'gate',
      'shards',
      'swirl',
      ...(this.stage || this.dist > 420 ? ['golem'] : []),
      ...(this.stage || this.dist > 700 ? ['slide'] : []),
      ...(this.stage ? ['storm', 'slalom', 'slide'] : []),
    ].filter((k) => k !== this.last);
    const kind =
      this.dist < 80 ? 'arc' : this.dist < 160 ? 'vee' : kinds[Math.floor(this.rand() * kinds.length)];
    this.last = kind;
    this.nextAt =
      this.dist + this[kind](-88) * (1 + this.speed * 0.004) * Math.max(0.5, 0.86 - this.t * 0.0012);
    if (this.rand() < 0.03 / (1 + this.stage) && this.hp < this.maxHp)
      this.add('heart', this.lane(), FLY, -100);
  }
  lane() {
    return (Math.floor(this.rand() * 3) - 1) * LANE;
  }
  other(x) {
    let o = this.lane();
    while (o === x) o = this.lane();
    return o;
  }
  line(x0, x1, z, n, gap = 2.8) {
    for (let i = 0; i < n; i++) this.add('gem', x0 + (x1 - x0) * (i / (n - 1)), FLY, z - i * gap);
  }
  bat(x, y, z, more) {
    return this.add('bat', x, y, z, { hp: 1 + this.stage * 0.8, amp: 0, ...more });
  }
  arc(z) {
    const a = this.lane(),
      b = this.other(a);
    this.line(a, a, z, 5);
    this.line(b, b, z - 18, 5);
    return 38;
  }
  vee(z) {
    for (let r = 0; r <= Math.min(2, this.stage); r++)
      for (let i = -2; i <= 2; i++) this.bat(i * 1.35, FLY + 0.2, z - Math.abs(i) * 2 - r * 9);
    return 36 + 9 * Math.min(2, this.stage);
  }
  swirl(z) {
    const n = 7 + Math.min(5, this.stage);
    for (let i = 0; i < n; i++) this.bat(0, FLY + 0.2, z - i * 3, { amp: LANE, t: i * 0.5 });
    return 46;
  }
  /** Pillars close some lanes; gems show the open one. */
  slalom(z) {
    const n = 3 + Math.min(2, this.stage),
      gap = Math.max(22, this.speed * 0.52);
    let open = this.lane();
    for (let i = 0; i < n; i++) {
      const zz = z - i * gap;
      open = this.other(open);
      const shut = [-LANE, 0, LANE].filter((x) => x !== open);
      if (this.rand() < 0.3) shut.splice(Math.floor(this.rand() * 2), 1);
      for (const x of shut) this.add('pillar', x, 0, zz, { r: 1.05 });
      this.line(open, open, zz + 4, 4);
    }
    return gap * n + 10;
  }
  /** Pillars that glide between two lanes; the third lane, with the gems, stays open. */
  slide(z) {
    const n = 2 + Math.min(3, this.stage),
      gap = Math.max(26, this.speed * 0.56);
    let side = this.rand() < 0.5 ? -1 : 1;
    for (let i = 0; i < n; i++) {
      this.add('pillar', side * LANE * 0.5, 0, z - i * gap, { r: 1.05, slide: 1 });
      this.line(-side * LANE, -side * LANE, z - i * gap + 4, 4);
      side = -side;
    }
    return gap * n + 8;
  }
  gate(z) {
    let x = this.lane();
    const n = 1 + (this.rand() < 0.5 ? 1 : 0),
      gap = Math.max(26, this.speed * 0.6);
    for (let i = 0; i < n; i++) {
      this.add('gate', x, FLY + 0.1, z - i * gap, { r: 2.3 });
      this.line(x, x, z - i * gap + 4, 5, 2);
      x = this.other(x);
    }
    return 26 + n * gap * 0.8;
  }
  shards(z) {
    const open = this.lane();
    for (const x of [-LANE, 0, LANE])
      if (x !== open) this.add('shard', x, FLY, z, { hp: 4 * 1.35 ** this.stage });
    this.line(open, open, z + 4, 6);
    return 40;
  }
  golem(z) {
    const n = this.stage > 0 ? 2 : 1;
    for (let i = 0; i < n; i++)
      this.add('golem', n > 1 ? (i ? LANE : -LANE) : this.lane(), FLY + 1.2, z, {
        hp: 9 * 1.5 ** this.stage,
        max: 9 * 1.5 ** this.stage,
        stay: 6.5 + this.stage,
        gun: 1 + i * 0.6,
      });
    return this.stage ? 22 : 50;
  }
  storm(z) {
    const gap = Math.max(17, this.speed * 0.36);
    let x = this.lane();
    for (let i = 0; i < 6; i++) {
      this.add('pillar', x, 0, z - i * gap, { r: 1 });
      x = this.other(x);
    }
    this.vee(z - gap * 2.5);
    return gap * 6 + 14;
  }
  bossIn() {
    const hp = 64 * 1.6 ** this.stage;
    this.boss = this.add('boss', 0, 5, -120, {
      r: 3.6,
      hp,
      max: hp,
      t: 0,
      gun: 2.6,
      form: this.stage % 3,
      turn: 0,
    });
    this.events.push({ type: 'boss', form: this.stage % 3 });
  }

  // ---------------------------------------------------------------- fire
  shoot(dt) {
    this.shotT -= dt;
    if (this.shotT > 0) return;
    const p = this.powers,
      n = 1 + p.flame + (this.rush > 0 ? 2 : 0);
    this.shotT = 0.19 / (1 + 0.25 * p.rapid + (this.rush > 0 ? 0.6 : 0));
    for (let i = 0; i < n; i++) {
      const o = i - (n - 1) / 2;
      this.bolts.push({
        x: this.px + o * 0.42,
        y: this.py + 0.1,
        z: -1.6,
        vx: o * 1.5,
        vy: 0,
        d: (1 + 0.4 * p.force) * (n > 1 ? 0.8 : 1),
        dead: false,
      });
    }
    this.events.push({ type: 'shot' });
  }
  moveBolts(dt) {
    const foes = this.ents.filter(
      (e) =>
        !e.dead &&
        e.z < -2 &&
        e.z > -72 &&
        (e.kind === 'bat' || e.kind === 'golem' || e.kind === 'shard' || e.kind === 'boss'),
    );
    const steer = 5 + this.powers.seek * 9,
      cone = 1.6 + this.powers.seek * 1.5;
    for (const b of this.bolts) {
      let best = null,
        low = cone;
      for (const e of foes)
        if (e.z < b.z && !e.dead) {
          const d = Math.hypot(e.x - b.x, e.y - b.y) - e.r * 0.5;
          if (d < low) {
            low = d;
            best = e;
          }
        }
      if (best) {
        const eta = Math.max(0.08, (b.z - best.z) / 120),
          kk = 1 - Math.exp(-dt * steer);
        b.vx += ((best.x - b.x) / eta - b.vx) * kk;
        b.vy += ((best.y - b.y) / eta - b.vy) * kk;
      }
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      const z0 = b.z;
      b.z -= 95 * dt;
      for (const e of foes)
        if (!e.dead && e.z < z0 + 0.8 && e.z > b.z - 1.2 && Math.hypot(e.x - b.x, e.y - b.y) < e.r + 0.25) {
          b.dead = true;
          this.hit(e, b.d, b.x, b.y);
          break;
        }
    }
  }
  hit(e, d, x = e.x, y = e.y) {
    if (e.dead) return;
    e.hp -= d;
    e.flash = 1;
    if (e.kind === 'boss' || e.kind === 'golem')
      this.events.push({ type: 'spark', x, y, z: e.z + e.r * 0.7, boss: e.kind === 'boss' });
    if (e.hp <= 0) this.kill(e);
  }
  kill(e) {
    if (e.dead) return;
    e.dead = true;
    const worth = { bat: 10, shard: 15, golem: 60, boss: 600, pillar: 8, gate: 8, orb: 2 }[e.kind] || 5;
    const points = Math.round(worth * this.mult * (this.rush > 0 ? 2 : 1));
    this.score += points;
    if (e.kind !== 'orb') {
      this.kills++;
      this.bump(e.kind === 'boss' ? 20 : 2);
      this.xp += { bat: 1.4, shard: 1, golem: 6 }[e.kind] || 0;
      this.fill(0.017);
    }
    this.events.push({ type: 'kill', kind: e.kind, x: e.x, y: e.y, z: e.z, points, combo: this.combo });
    if (e.kind === 'golem')
      for (let i = 0; i < 6; i++) this.add('gem', clamp(e.x, -LANE, LANE), FLY, e.z - i * 2);
    if (this.powers.chain && (e.kind === 'bat' || e.kind === 'golem' || e.kind === 'shard')) {
      this.events.push({ type: 'ring', x: e.x, y: e.y, z: e.z });
      for (const o of this.ents)
        if (
          !o.dead &&
          o !== e &&
          ['bat', 'golem', 'shard'].includes(o.kind) &&
          Math.hypot(o.x - e.x, o.y - e.y, (o.z - e.z) * 0.5) < 2 + this.powers.chain
        ) {
          o.hp -= 1 + this.powers.chain * (1 + this.stage * 0.5);
          o.flash = 1;
          if (o.hp <= 0) o.boom = 0.07;
        }
    }
    if (e.kind === 'boss') this.bossDown(e);
  }
  bossDown(e) {
    this.boss = null;
    this.stage++;
    this.stageAt = this.dist + STAGE + 260;
    this.nextAt = this.dist + 175;
    this.inv = 3;
    for (const o of this.ents) if (o.kind === 'orb') o.dead = true;
    for (let i = 0; i < 30; i++) this.add('gem', Math.sin(i * 0.32) * LANE, FLY, e.z - i * 1.9);
    if (this.hp < this.maxHp && this.stage < 2) this.hp++;
    this.events.push({ type: 'bossDown', stage: this.stage, x: e.x, y: e.y, z: e.z });
  }
  bump(n) {
    this.combo += n;
    this.comboT = 3;
    this.best = Math.max(this.best, this.combo);
  }
  fill(v) {
    if (this.rush > 0) return;
    this.meter += v * (1 + 0.35 * this.powers.fury);
    if (this.meter >= 1) {
      this.meter = 1;
      this.rush = RUSH_TIME;
      this.events.push({ type: 'rush' });
    }
  }

  // ---------------------------------------------------------------- everything that flies
  orb(e, vx, vy, vz) {
    this.add('orb', e.x, e.y, e.z + e.r * 0.6, { vx, vy, vz });
  }
  aimed(e, v, dx = 0, dy = 0) {
    const eta = -e.z / v;
    this.orb(e, (this.px + dx - e.x) / eta, (this.py + dy - e.y) / eta, v);
  }
  moveAll(dt) {
    this.moveBolts(dt);
    const rush = this.rush > 0,
      pull = 1.5 + this.powers.pull * 1.5 + (rush ? 3 : 0);
    for (const e of [...this.ents]) {
      if (e.dead) continue;
      e.t += dt;
      e.flash = Math.max(0, e.flash - dt * 7);
      const z0 = e.z;
      if (e.boom && (e.boom -= dt) <= 0) {
        this.kill(e);
        continue;
      }
      if (e.kind === 'boss') {
        this.bossMove(e, dt);
        continue;
      }
      if (e.kind === 'orb') {
        e.x += e.vx * dt;
        e.y += e.vy * dt;
        e.z += e.vz * dt;
      } else if (e.kind === 'golem') {
        if (e.z < -30 || e.stay <= 0) {
          e.z += this.speed * dt * (e.stay <= 0 ? 1.1 : 0.8);
          if (e.stay <= 0) e.y += dt * 9;
        } else {
          e.stay -= dt;
          e.x = e.bx + Math.sin(e.t) * 1.2;
          if ((e.gun -= dt) <= 0) {
            e.gun = Math.max(0.75, 1.6 - this.stage * 0.15);
            this.aimed(e, 30 + this.stage * 4);
            this.events.push({ type: 'gun' });
          }
        }
      } else e.z += this.speed * dt * (e.kind === 'bat' ? 0.9 : 1);
      if (e.slide) e.x = e.bx + Math.sin(e.t * 1.9) * LANE * 0.5;
      if (e.kind === 'bat') {
        if (e.amp) {
          e.x = Math.sin(e.t * 1.7) * e.amp;
          e.y = e.by + Math.sin(e.t * 1.7) * 0.3;
        } else {
          e.x = e.bx + Math.sin(e.t * 2) * 0.5;
          e.y = e.by + Math.cos(e.t * 2.6) * 0.3;
        }
      }
      const dx = e.x - this.px,
        dy = e.y - this.py;
      if (e.kind === 'gem' || e.kind === 'heart') {
        const d = Math.hypot(dx, dy);
        if (e.z > -16 && d < pull + 0.6) {
          const v = Math.min(1, dt * (9 + (16 + e.z) * 0.5));
          e.x -= dx * v;
          e.y -= dy * v;
        }
        if (e.z > -1.2 && e.z < 2.5 && d < 1.15) {
          e.dead = true;
          if (e.kind === 'heart') {
            this.hp = Math.min(this.maxHp, this.hp + 1);
            this.events.push({ type: 'heart' });
          } else {
            this.xp++;
            this.gems++;
            this.bump(1);
            this.score += this.mult * (rush ? 2 : 1);
            this.fill(0.0085);
            this.events.push({ type: 'gem', combo: this.combo, x: e.x, y: e.y });
          }
        }
        continue;
      }
      // Solid things: near the dragon, or crossing it in this step.
      const deep = e.kind === 'pillar' ? e.r * 0.8 : e.kind === 'gate' ? 0.5 : e.r * 0.8;
      if (e.z > -deep - 0.5 && z0 < deep) {
        const gap =
          e.kind === 'pillar'
            ? Math.abs(dx) - e.r - 0.4
            : e.kind === 'gate'
              ? this.gateGap(e, dx, dy)
              : Math.hypot(dx, dy) - e.r - 0.36;
        e.near = Math.min(e.near ?? 9, gap);
        if (gap < 0) {
          if (rush) this.kill(e);
          else if (this.inv <= 0) {
            this.hurt(e);
            if (e.kind !== 'pillar' && e.kind !== 'gate') e.dead = true;
          } else e.near = 9;
        }
      }
      if (!e.passed && e.z > deep) {
        e.passed = true;
        if (e.kind === 'gate' && Math.hypot(dx, dy) < e.r - 0.5) {
          this.score += 25 * this.mult;
          this.bump(4);
          this.fill(0.08);
          this.events.push({ type: 'gate', x: e.x, y: e.y });
        } else if (e.near < 0.75 && !rush && this.inv <= 0) {
          this.score += 15 * this.mult;
          this.bump(3);
          this.fill(0.06);
          this.events.push({ type: 'close', x: this.px, y: this.py });
        }
      }
    }
  }
  /** The gate is a stone ring: free inside, free well outside. */
  gateGap(e, dx, dy) {
    const d = Math.hypot(dx, dy);
    return d < e.r + 0.35 ? e.r - 0.42 - d : d - e.r - 1.1;
  }
  bossMove(e, dt) {
    if (e.z < -36) e.z = Math.min(-36, e.z + 46 * dt);
    e.x = Math.sin(e.t * 0.7) * 2.6;
    e.y = 4.9 + Math.sin(e.t * 1.1) * 0.5;
    if (e.z < -37 || (e.gun -= dt) > 0) return;
    const hot = 1 - e.hp / e.max,
      rage = Math.max(0, e.t - 22) * 0.05,
      v = 30 + this.stage * 4 + hot * 6 + rage * 8;
    e.turn++;
    e.gun = Math.max(0.36, 1.5 - this.stage * 0.15 - hot * 0.45 - rage);
    const both = this.stage >= 2 || rage > 0.4 || (this.stage && e.turn % 3 === 0);
    this.pattern(e, (e.turn + e.form) % 3, v);
    if (both) this.pattern(e, (e.turn + e.form + 1) % 3, v * 0.86);
    this.events.push({ type: 'gun', boss: true });
  }
  pattern(e, kind, v) {
    const eta = -e.z / v,
      at = (x, w = v) => {
        const n = -e.z / w;
        this.orb(e, (x - e.x) / n, (FLY - e.y) / n, w);
      };
    // At you and one side of you; two waves with one lane open; a wall with one gap.
    if (kind === 0) {
      this.aimed(e, v);
      this.aimed(e, v, this.px > 1 ? -LANE : this.px < -1 ? LANE : this.rand() < 0.5 ? LANE : -LANE);
    }
    if (kind === 1) {
      const a = this.lane(),
        b = this.other(a);
      for (const x of [-LANE, 0, LANE]) {
        if (x !== a) at(x);
        if (x !== b) at(x, v / (1 + 0.62 / eta));
      }
    }
    if (kind === 2) {
      const gap = this.lane();
      for (let x = -LANE * 1.4; x <= LANE * 1.41; x += LANE * 0.4) if (Math.abs(x - gap) > 1.5) at(x);
    }
  }
  hurt(e) {
    if (this.shield) {
      this.shield = false;
      this.shieldT = 24 - this.powers.ward * 3;
      this.inv = 1;
      this.events.push({ type: 'block' });
      return;
    }
    this.hp--;
    this.combo = 0;
    this.inv = 1.8;
    this.events.push({ type: 'hurt', hp: this.hp, by: e.kind });
    if (this.hp <= 0) {
      this.over = true;
      this.events.push({ type: 'over' });
    }
  }

  // ---------------------------------------------------------------- powers
  /** A level never stops the flight: the powers come as three rings, once no titan is near. */
  levelUp() {
    this.xp -= this.need;
    this.level++;
    this.pending++;
    this.events.push({ type: 'level', level: this.level });
  }
  makeOffer() {
    this.pending--;
    const pool = Object.keys(POWERS).filter((k) => this.powers[k] < POWERS[k].max),
      out = [];
    while (out.length < 3 && pool.length) out.push(pool.splice(Math.floor(this.rand() * pool.length), 1)[0]);
    if (!out.length) {
      this.score += 500;
      this.hp = this.maxHp;
      return;
    }
    // Behind everything already on its way, with clear air after it.
    const z = Math.min(-95, ...this.ents.filter((e) => e.kind !== 'gem').map((e) => e.z - 20));
    this.offer = { z, list: out.map((k, i) => ({ k, x: (i - (out.length - 1) / 2) * LANE })) };
    this.nextAt = Math.max(this.nextAt, this.dist - z - 88 + 26);
    this.events.push({ type: 'offer' });
  }
  /** The ring nearest to the dragon: the one it will take. */
  get pick() {
    return this.offer.list.reduce((a, b) => (Math.abs(b.x - this.px) < Math.abs(a.x - this.px) ? b : a));
  }
  moveOffer(dt) {
    if (!this.offer) {
      if (this.pending && this.t > this.offerAt && !this.boss && this.warn <= 0) this.makeOffer();
      return;
    }
    if ((this.offer.z += this.speed * dt) < 0) return;
    const { k, x } = this.pick;
    this.offer = null;
    this.offerAt = this.t + 3;
    this.powers[k]++;
    if (k === 'heal') {
      this.maxHp++;
      this.hp++;
    }
    if (k === 'ward') this.shieldT = 0;
    this.events.push({ type: 'take', k, x });
  }
  rescue() {
    if (!this.over || this.rescued) return false;
    this.rescued = true;
    this.over = false;
    this.hp = Math.min(3, this.maxHp);
    this.meter = 1;
    this.rush = RUSH_TIME;
    for (const e of this.ents) if (e.kind === 'orb') e.dead = true;
    this.events.push({ type: 'rush' });
    return true;
  }
}

/** Automatic player: looks at spots around it and flies to the safest, tastiest one. */
export function bot(g, skill, m) {
  if ((m.wait = (m.wait ?? 0) - 1 / 60) > 0) return;
  m.wait = 0.05 + (1 - skill) * 0.28;
  let best = -1e9,
    bx = g.px;
  for (let i = 0; i < 22; i++) {
    const x = i ? g.rnd(-X, X) : g.px,
      y = FLY;
    let s =
      -Math.hypot(x - g.px, y - g.py) * 0.25 +
      (g.offer && g.offer.z > -35 && Math.abs(x - g.offer.list[g.level % g.offer.list.length].x) < 1
        ? 1.5
        : 0) -
      Math.abs(x) * 0.03;
    for (const e of g.ents) {
      if (e.dead || e.z > 1.5) continue;
      const v = e.kind === 'orb' ? e.vz : g.speed,
        eta = -e.z / v;
      if (eta > 1.5 && e.kind !== 'boss') continue;
      const ex = e.kind === 'orb' ? e.x + e.vx * eta : e.x,
        ey = e.kind === 'orb' ? e.y + e.vy * eta : e.y,
        d = Math.hypot(x - ex, y - ey);
      if (e.kind === 'gem') s += d < 1.6 ? 0.35 : 0;
      else if (e.kind === 'boss') s += Math.abs(x - ex) < 3 ? 0.8 : 0;
      else {
        const gap =
          e.kind === 'pillar'
            ? Math.abs(x - ex) - e.r - 0.4
            : e.kind === 'gate'
              ? g.gateGap(e, ex - x, ey - y)
              : d - e.r - 0.4;
        if (gap < 0.3) s -= (1.6 - eta) * 14;
        if ((e.kind === 'bat' || e.kind === 'golem') && eta > 0.5 && d < 1.5) s += 0.6;
      }
    }
    if (s > best) {
      best = s;
      bx = x;
    }
  }
  const w = (1 - skill) * 1.1;
  g.aim(bx + g.rnd(-w, w));
}
