// The rules, with no graphics. A pelican plunges into the sea, dodging jellyfish on
// the way down, then races back up scooping fish into its beak. Bumping a jellyfish
// only makes it turn round early, so every dive ends with a catch.
export const WIDE = 2.7, // how far it can go to each side
  FALL = 7.2,
  RISE = 5.6,
  CHAIN = 1.1, // seconds between two fish to keep a streak going
  FULL_SPEED = 2.1;
/** Twelve fish, two for each part of the sea. */
export const FISH = ['Peach minnow', 'Lemon drop', 'Mint stripe', 'Lime puff', 'Sunny ray', 'Cherry fin', 'Plum moonfish', 'Sky needle', 'Lantern fish', 'Glow ribbon', 'Crystal koi', 'Star whale'];
export const ZONES = [
  { name: 'Sunny Shallows', from: 0 },
  { name: 'Kelp Forest', from: 60 },
  { name: 'Coral City', from: 130 },
  { name: 'Sunken Ship', from: 240 },
  { name: 'Glow Deep', from: 420 },
  { name: 'Crystal Trench', from: 750 },
];
export const zoneAt = (m) => ZONES.findLastIndex((z) => m >= z.from);
export const UPGRADES = {
  lungs: { name: 'Deep breath', text: 'dive deeper, to rarer fish', max: Infinity, base: 160, step: 1.42 },
  beak: { name: 'Bigger beak', text: 'room for more fish', max: 20, base: 120, step: 1.7 },
  market: { name: 'Fish market', text: 'every fish pays more', max: Infinity, base: 190, step: 1.31 },
  reach: { name: 'Super scoop', text: 'catch fish from further away', max: 8, base: 160, step: 2.9 },
  luck: { name: 'Lucky shell', text: 'more golden fish', max: 10, base: 220, step: 2.5 },
};
export const price = (up, key) => {
  const u = UPGRADES[key],
    n = up[key] || 0;
  return n >= u.max ? null : Math.round((u.base * u.step ** n) / 10) * 10;
};
export const metres = (lungs) => Math.round(45 * 1.2 ** Math.min(lungs, 8) * 1.09 ** Math.max(0, lungs - 8));
/** Length of the dive in steps of the game: it grows slowly, so a dive never drags on. */
export const lengthOf = (lungs) => Math.min(125, 62 + lungs * 5);
export const room = (up) => 16 + (up.beak || 0) * 4;
export const worth = (kind, up) => 2 * 1.36 ** kind * 1.2 ** (up.market || 0);

export class Dive {
  constructor(up = {}, rand = Math.random, extra = 0) {
    this.up = up;
    this.rand = rand;
    this.lungs = (up.lungs || 0) + extra;
    this.deep = metres(this.lungs);
    this.length = lengthOf(this.lungs);
    this.room = room(up);
    this.reach = 0.62 + (up.reach || 0) * 0.09;
    this.x = 0;
    this.aim = 0;
    this.y = 0;
    this.v = FALL;
    this.phase = 'down';
    this.turn = 0;
    this.time = 0;
    this.beak = 0;
    this.earned = 0;
    this.extra = 0; // coins from bubbles, near misses and the full-beak dash
    this.chain = 0;
    this.chainT = 0;
    this.shield = 1; // every dive starts in one bubble
    this.safe = 0;
    this.full = false;
    this.best = 0;
    this.caught = Array(FISH.length).fill(0);
    this.golds = 0;
    this.events = [];
    this.items = [];
    this.fill();
  }
  /** Metres shown for a place: the deep part goes by faster. */
  depth = (y = this.y) => Math.round(this.deep * Math.max(0, y / this.length) ** 1.35);
  between = (a, b) => a + this.rand() * (b - a);
  add(type, x, y, more = {}) {
    this.items.push({ type, x, y, bx: x, wave: 0, speed: 0, phase: this.between(0, 6.28), gone: false, ...more });
  }
  fill() {
    const end = this.length;
    // Schools of fish. They are only passing by on the way down; catching is for the way up.
    for (let y = 7; y < end - 1; y += this.between(2.5, 3.9)) {
      const zone = zoneAt(this.depth(y)),
        kind = zone * 2 + (this.rand() < 0.36 ? 1 : 0),
        n = 3 + Math.floor(this.rand() * 4),
        shape = Math.floor(this.rand() * 3),
        x = this.between(-WIDE + 0.5, WIDE - 0.5),
        wave = this.between(0.2, 0.8),
        speed = this.between(0.6, 1.3),
        phase = this.between(0, 6.28);
      for (let i = 0; i < n; i++) {
        const k = i - (n - 1) / 2,
          at = shape === 0 ? [k * 0.62, 0] : shape === 1 ? [Math.sin(i) * 0.4, k * 0.55] : [k * 0.6, Math.abs(k) * 0.5];
        this.add('fish', Math.max(-WIDE, Math.min(WIDE, x + at[0])), y + at[1], { kind, wave, speed, phase, gold: this.rand() < 0.02 + (this.up.luck || 0) * 0.01 });
      }
    }
    // Jellyfish, always with a gap wide enough to swim through.
    const calm = Math.max(4.6, 7.4 - this.lungs * 0.18);
    for (let y = this.lungs ? 14 : 20; y < end - 4; y += this.between(calm, calm + 2.4)) {
      const pair = this.lungs > 2 && this.rand() < 0.35,
        x = this.between(-WIDE, WIDE);
      if (pair) {
        const gap = this.between(-1.3, 1.3);
        this.add('jelly', gap - 1.65, y, { speed: 0 });
        this.add('jelly', gap + 1.65, y, { speed: 0 });
      } else this.add('jelly', x * 0.75, y, { wave: this.rand() < 0.5 ? this.between(0.4, 1) : 0, speed: this.between(0.7, 1.4) });
    }
    // Trails of bubbles with coins to follow down.
    for (let y = 5; y < end - 6; y += this.between(7, 11)) {
      const x = this.between(-1.6, 1.6),
        s = this.between(-0.5, 0.5);
      for (let i = 0; i < 5; i++) this.add('coin', Math.max(-WIDE, Math.min(WIDE, x + s * i)), y + i * 0.8);
    }
    for (let y = 22; y < end - 8; y += this.between(30, 45)) this.add('shield', this.between(-2, 2), y);
    this.add('chest', 0, end + 0.4);
  }
  steer(x) {
    this.aim = Math.max(-WIDE, Math.min(WIDE, x));
  }
  pay(coins) {
    this.extra += coins;
    this.earned += coins;
  }
  get base() {
    return worth(zoneAt(this.depth()) * 2, this.up);
  }
  back(why) {
    this.phase = 'turn';
    this.turn = 0.55;
    this.best = this.depth();
    this.v = 0;
    this.events.push({ type: 'turn', why, best: this.best });
  }
  update(dt) {
    if (this.phase === 'done') return;
    this.time += dt;
    this.safe = Math.max(0, this.safe - dt);
    if (this.chain && (this.chainT -= dt) <= 0) this.chain = 0;
    this.x += (this.aim - this.x) * Math.min(1, dt * 11);
    if (this.phase === 'turn') {
      if ((this.turn -= dt) <= 0) {
        this.phase = 'up';
        this.safe = 1;
        this.events.push({ type: 'up' });
      }
    } else {
      const down = this.phase === 'down',
        goal = down ? FALL + Math.min(2.2, this.lungs * 0.12) : RISE * (this.full ? FULL_SPEED : 1);
      this.v += (goal - this.v) * Math.min(1, dt * 4);
      const zone = zoneAt(this.depth());
      this.y += (down ? 1 : -1) * this.v * dt;
      if (down && zoneAt(this.depth()) > zone) this.events.push({ type: 'zone', zone: zone + 1 });
    }
    for (const o of this.items) {
      if (o.gone) continue;
      const dy = o.y - this.y;
      if (Math.abs(dy) > 9) continue;
      if (o.speed) o.x = Math.max(-WIDE, Math.min(WIDE, o.bx + Math.sin(this.time * o.speed + o.phase) * o.wave));
      this.meet(o, dt);
    }
    if (this.phase === 'down' && this.y >= this.length) this.back('deep');
    if (this.phase === 'up' && this.y <= 0) this.finish();
  }
  meet(o, dt) {
    const down = this.phase === 'down',
      // The mouth is ahead of the body, whichever way it swims.
      ahead = this.y + (down ? 0.45 : -0.45),
      d = Math.hypot(o.x - this.x, o.y - ahead);
    if (o.type === 'coin') {
      if (d < 0.75 + (this.reach - 0.62)) {
        o.gone = true;
        const coins = Math.max(1, Math.round(this.base * 0.4));
        this.pay(coins);
        this.events.push({ type: 'coin', o, coins });
      }
    } else if (o.type === 'shield') {
      if (d < 0.9 && !this.shield) {
        o.gone = true;
        this.shield = 1;
        this.events.push({ type: 'shield', o });
      }
    } else if (o.type === 'chest') {
      if (this.phase !== 'up' && d < 3 && this.y >= this.length - 0.2) {
        o.gone = true;
        const coins = Math.round(this.base * 9);
        this.pay(coins);
        this.events.push({ type: 'chest', o, coins });
      }
    } else if (o.type === 'jelly') this.sting(o, d, down);
    else if (this.phase === 'up') {
      const reach = this.full ? 1.7 : this.reach;
      if (d < reach) this.scoop(o);
      else if (d < reach * 1.9) {
        // Fish close to the open beak are drawn in.
        const k = Math.min(1, dt * 5);
        o.bx += (this.x - o.x) * k;
        o.y += (ahead - o.y) * k;
      }
    }
  }
  sting(o, d, down) {
    if (this.full && d < 1.2) {
      // Nothing stops a pelican with a full beak.
      o.gone = true;
      this.events.push({ type: 'pop', o });
    } else if (d < 0.72 && !this.safe && this.phase !== 'turn') {
      o.gone = true;
      this.safe = 1.2;
      if (this.shield) {
        this.shield = 0;
        this.events.push({ type: 'saved', o });
      } else if (down) {
        this.events.push({ type: 'sting', o, lost: 0 });
        this.back('sting');
      } else {
        const lost = Math.min(3, this.beak);
        this.beak -= lost;
        this.chain = 0;
        const loss = Math.round((this.earned - this.extra) * (lost / Math.max(1, this.beak + lost)));
        this.earned -= loss;
        this.events.push({ type: 'sting', o, lost });
      }
    } else if (down && !o.near && d < 1.25 && this.y > o.y) {
      o.near = true;
      const coins = Math.max(2, Math.round(this.base * 1.2));
      this.pay(coins);
      this.events.push({ type: 'close', o, coins });
    }
  }
  scoop(o) {
    o.gone = true;
    this.chain = this.chainT > 0 ? this.chain + 1 : 1;
    this.chainT = CHAIN;
    const many = Math.min(3, 1 + Math.floor(this.chain / 5) * 0.25),
      coins = Math.max(1, Math.round(worth(o.kind, this.up) * many * (o.gold ? 8 : 1) * (this.full ? 0.5 : 1)));
    this.caught[o.kind]++;
    if (o.gold) this.golds++;
    if (this.full) this.pay(coins);
    else {
      this.earned += coins;
      this.beak++;
    }
    this.events.push({ type: 'fish', o, coins, chain: this.chain, many });
    if (!this.full && this.beak >= this.room) {
      this.full = true;
      this.events.push({ type: 'full' });
    }
  }
  finish() {
    this.phase = 'done';
    this.y = 0;
    this.events.push({ type: 'done', earned: this.earned, best: this.best });
  }
}

/** Where an automatic player steers. `see` is how far ahead it looks, `miss` how sloppy it is. */
export function bot(d, see = 5, miss = 0) {
  const down = d.phase === 'down';
  let best = d.x,
    score = -1e9;
  for (let x = -WIDE; x <= WIDE; x += 0.3) {
    let s = -Math.abs(x - d.x) * 0.12;
    for (const o of d.items) {
      const ahead = down ? o.y - d.y : d.y - o.y;
      if (o.gone || ahead < -0.3 || ahead > see) continue;
      const side = Math.abs(o.x - x);
      if (o.type === 'jelly' && side < 1.05 && !d.full) s -= (1.1 - side) * 9;
      if (o.type === (down ? 'coin' : 'fish') && side < 0.7) s += (o.gold ? 5 : 1) * (1 - ahead / see / 2);
      if (o.type === 'shield' && down && side < 0.7) s += 3;
    }
    if (s > score) [best, score] = [x, s];
  }
  return best + (miss ? Math.sin(d.time * 1.7) * miss : 0);
}
