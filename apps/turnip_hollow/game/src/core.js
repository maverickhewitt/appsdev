// The rules of the valley, with no graphics: the map, the days, and everything a
// farmer can do. One tile is one unit; y grows towards the player.
import { CROPS, DAYS, HEART, HEARTS, ITEMS, PEOPLE, PROJECTS, SEASONS, TOOL_COST, base, goalAt, item, worth } from './data.js';
export * from './data.js';
export const W = 32,
  H = 32,
  DAWN = 360,
  DUSK = 1440,
  PACE = 5.2, // minutes in the valley for each second
  SPEED = 4.1;
const MAX_FORAGE = 6;

// ---------------------------------------------------------------- the map
/** Letters: # edge, . grass, , path, s farm soil, q quarry floor, ~ water, d dock, H building. */
export const MAP = (() => {
  const m = Array.from({ length: H }, () => Array(W).fill('.')),
    fill = (x0, y0, x1, y1, c) => {
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) m[y][x] = c;
    };
  fill(0, 0, W - 1, H - 1, '#');
  fill(2, 3, W - 3, H - 3, '.');
  fill(4, 9, 12, 16, 's');
  fill(18, 4, 18, 21, ',');
  fill(7, 8, 18, 8, ',');
  fill(18, 15, 28, 15, ',');
  fill(21, 14, 21, 15, ',');
  fill(26, 14, 26, 15, ',');
  fill(18, 5, 21, 5, ',');
  fill(22, 21, 22, 21, ',');
  fill(18, 21, 22, 21, ',');
  fill(14, 18, 18, 18, ',');
  fill(22, 3, 29, 9, 'q');
  fill(2, 22, 15, 23, '~');
  fill(16, 23, 29, 29, '~');
  fill(15, 24, 15, 29, '~');
  fill(22, 22, 22, 25, 'd');
  return m;
})();
/** Buildings: the tiles they cover, and the tile in front of the door. */
export const PLACES = {
  house: { x: 5, y: 5, w: 4, h: 3, door: [7, 8] },
  crate: { x: 10, y: 7, w: 1, h: 1, door: [10, 8] },
  coop: { x: 11, y: 4, w: 2, h: 2, door: [12, 6] },
  barn: { x: 14, y: 4, w: 3, h: 3, door: [15, 7] },
  greenhouse: { x: 14, y: 10, w: 3, h: 3, door: [15, 13] },
  shop: { x: 20, y: 11, w: 3, h: 3, door: [21, 14] },
  bakery: { x: 25, y: 11, w: 3, h: 3, door: [26, 14] },
  board: { x: 19, y: 14, w: 1, h: 1, door: [19, 15] },
  well: { x: 24, y: 17, w: 1, h: 1, door: [24, 18] },
  mill: { x: 27, y: 18, w: 2, h: 2, door: [27, 20] },
  tower: { x: 25, y: 21, w: 2, h: 2, door: [25, 20] },
  bridge: { x: 8, y: 22, w: 2, h: 2, door: [8, 21] },
};
for (const [id, p] of Object.entries(PLACES)) if (id !== 'bridge') for (let y = p.y; y < p.y + p.h; y++) for (let x = p.x; x < p.x + p.w; x++) MAP[y][x] = 'H';
export const at = (x, y) => y * W + x;
export const spot = (i) => [i % W, Math.floor(i / W)];
const FARM = [],
  QUARRY = [],
  FOREST = [],
  ORCHARD = [];
for (let y = 0; y < H; y++)
  for (let x = 0; x < W; x++) {
    if (MAP[y][x] === 's') FARM.push(at(x, y));
    if (MAP[y][x] === 'q') QUARRY.push(at(x, y));
    if (MAP[y][x] === '.' && y >= 18 && y <= 21 && x < 17) FOREST.push(at(x, y));
    if (MAP[y][x] === '.' && y >= 24 && x < 15) ORCHARD.push(at(x, y));
  }
/** Trees that are part of the valley. They grow back a few days after they are cut. */
export const TREES = [
  [2, 18], [4, 19], [6, 18], [3, 21], [7, 20], [10, 19], [12, 21], [13, 19], [5, 21], [11, 17], [2, 12], [2, 15], [2, 8], [3, 4], [13, 16], [15, 20], [16, 16], [20, 18], [21, 7], [29, 11], [29, 16], [20, 9], [16, 3], [9, 4],
].map(([x, y]) => at(x, y));
export const APPLES = [[4, 26], [8, 26], [12, 26], [6, 28], [10, 28]].map(([x, y]) => at(x, y));
export const LAMPS = [[17, 5], [17, 11], [23, 14], [28, 14], [19, 18], [15, 21]].map(([x, y]) => at(x, y));
/** Where each neighbour spends the day: [from hour, x, y]. */
const ROUNDS = {
  odette: [[6, 22, 14], [17, 23, 16], [21, 21, 14]],
  tobin: [[6, 17, 17], [12, 19, 16], [16, 15, 19], [21, 23, 14]],
  mira: [[6, 27, 14], [11, 25, 17], [14, 27, 14], [19, 25, 16]],
  fenn: [[6, 22, 24], [13, 23, 19], [16, 22, 24]],
  juno: [[6, 23, 6], [13, 20, 13], [15, 25, 7], [20, 25, 19]],
};
export const FISH = Object.keys(ITEMS).filter((k) => ITEMS[k].kind === 'fish');
const dist = (a, b, c, d) => Math.hypot(a - c, b - d);

export class Valley {
  constructor(save = {}, rand = Math.random) {
    this.rand = rand;
    this.events = [];
    this.s = {
      day: 1,
      coins: 60,
      energy: 100,
      level: 1,
      xp: 0,
      bag: { turnip_seed: 6, bread: 1 },
      seed: 'turnip',
      plots: {},
      things: {},
      stumps: {},
      tools: { hoe: 0, can: 0, pick: 0 },
      built: [],
      eggs: 0,
      milk: 0,
      hens: 0,
      cows: 0,
      hearts: {},
      met: {},
      quest: null,
      goal: 0,
      count: {},
      found: [],
      rain: false,
      today: 0,
      best: 0,
      ...JSON.parse(JSON.stringify(save)),
    };
    this.time = this.s.time || DAWN;
    this.x = 7.5;
    this.y = 8.6;
    this.dx = 0;
    this.dy = 1;
    this.moving = false;
    this.path = [];
    this.todo = null;
    this.busy = 0;
    this.fishing = null;
    this.people = Object.keys(PEOPLE).map((id) => ({ id, x: ROUNDS[id][0][1] + 0.5, y: ROUNDS[id][0][2] + 0.5, path: [], dx: 0, dy: 1, moving: false }));
    if (!this.s.started) {
      this.s.started = true;
      // An old farm, with weeds, stones and logs to clear.
      const spots = FARM.filter((i) => !(spot(i)[0] > 5 && spot(i)[0] < 10 && spot(i)[1] < 12)).sort(() => rand() - 0.5);
      spots.slice(0, 26).forEach((i, n) => (this.s.things[i] = { k: ['weed', 'stone', 'log'][n % 3], hp: n % 3 ? 2 : 1 }));
      this.grow();
      this.ask();
    }
  }
  // ------------------------------------------------ small answers
  get season() {
    return Math.floor((this.s.day - 1) / DAYS) % 4;
  }
  get dayOf() {
    return ((this.s.day - 1) % DAYS) + 1;
  }
  get year() {
    return Math.floor((this.s.day - 1) / DAYS / 4) + 1;
  }
  get hour() {
    return this.time / 60;
  }
  get maxEnergy() {
    return 100 + (this.s.level - 1) * 4;
  }
  get festival() {
    return this.dayOf === DAYS;
  }
  has = (id) => this.s.built.includes(id);
  bag = (id) => this.s.bag[id] || 0;
  heart = (id) => Math.min(HEARTS, Math.floor((this.s.hearts[id] || 0) / HEART));
  /** The perk of a neighbour, from three hearts. */
  friend = (id) => this.heart(id) >= 3;
  need = (level = this.s.level) => Math.round(55 * level ** 1.55);
  price = (id) => Math.round(worth(id) * (this.has('mill') ? 1.2 : 1) * (this.festival ? 1.5 : 1));
  seedCost = (id) => Math.round(CROPS[id].seed * (this.friend('odette') ? 0.9 : 1));
  /** Seeds in the shop now, with the ones that open at a higher level at the end. */
  seeds() {
    return Object.keys(CROPS)
      .filter((k) => CROPS[k].season === this.season || this.has('greenhouse'))
      .sort((a, b) => (CROPS[a].season === this.season ? 0 : 1) - (CROPS[b].season === this.season ? 0 : 1));
  }
  open = (id) => (CROPS[id].level || 1) <= this.s.level;
  chance = (p) => this.rand() < p;
  pickOne = (list) => list[Math.floor(this.rand() * list.length)];
  solid(x, y) {
    if (x < 0 || y < 0 || x >= W || y >= H) return true;
    const c = MAP[y][x];
    if (c === '#' || c === 'H') return true;
    if (c === '~') return !(this.has('bridge') && (x === 8 || x === 9) && (y === 22 || y === 23));
    const i = at(x, y);
    if (TREES.includes(i) && !this.s.stumps[i]) return true;
    if (APPLES.includes(i) || LAMPS.includes(i)) return true;
    const t = this.s.things[i];
    return !!t && ['stone', 'log', 'rock', 'weed'].includes(t.k);
  }
  // ------------------------------------------------ a new day
  /** Wild things and rocks appear. */
  grow() {
    const s = this.s,
      wild = Object.keys(ITEMS).filter((k) => ITEMS[k].kind === 'wild' && ITEMS[k].season === this.season),
      free = (list) => list.filter((i) => !s.things[i] && !TREES.includes(i) && !APPLES.includes(i) && !LAMPS.includes(i));
    for (const i in s.things) if (item(s.things[i].k)?.kind === 'wild') delete s.things[i];
    for (let n = 0; n < MAX_FORAGE; n++) {
      const i = this.pickOne(free(FOREST));
      s.things[i] = { k: this.pickOne(wild) };
    }
    if (this.has('bridge')) {
      for (const i of APPLES) if (this.chance(0.7)) s.things[i + W] = { k: 'apple' };
      for (let n = 0; n < 3; n++) s.things[this.pickOne(free(ORCHARD))] = { k: this.pickOne(wild) };
    }
    const rocks = Object.values(s.things).filter((t) => t.k === 'rock').length;
    for (let n = rocks; n < 13; n++) {
      const i = this.pickOne(free(QUARRY).filter((q) => spot(q)[0] !== 22));
      s.things[i] = { k: 'rock', hp: 3, ore: this.chance(this.friend('juno') ? 0.4 : 0.2), gem: this.chance(0.04 + s.level * 0.002) };
    }
  }
  /** A neighbour asks for something that can be found this season. */
  ask() {
    const pool = [...this.seeds().filter((k) => this.open(k) && CROPS[k].season === this.season), 'wood', 'stone', ...Object.keys(ITEMS).filter((k) => ['wild', 'fish'].includes(ITEMS[k].kind) && ITEMS[k].season === this.season)],
      id = this.pickOne(pool),
      n = ['wood', 'stone'].includes(id) ? 10 : ITEMS[id].kind === 'crop' ? 3 + Math.floor(this.rand() * 3) : ITEMS[id].kind === 'fish' ? 1 : 2;
    this.s.quest = { who: this.pickOne(Object.keys(PEOPLE)), id, n, coins: Math.round((worth(id) * n * 1.8 + 30) / 5) * 5, until: this.s.day + 3 };
  }
  sleep(late = false) {
    const s = this.s,
      done = { day: s.day, season: this.season, dayOf: this.dayOf, earned: s.today, late };
    s.best = Math.max(s.best, s.today);
    s.today = 0;
    this.add('sleep');
    const old = this.season;
    // Watered crops grow. Sprinklers and rain look after the next day.
    for (const p of Object.values(s.plots)) {
      if (p.c && p.w) p.g++;
      p.w = false;
    }
    s.day++;
    s.rain = this.season !== 3 && s.day > 2 && this.chance(0.2);
    s.energy = late ? Math.round(this.maxEnergy * 0.75) : this.maxEnergy;
    for (const [i, p] of Object.entries(s.plots)) {
      if (s.rain) p.w = true;
      if (p.spr) for (const o of this.around(+i, 2)) if (s.plots[o]) s.plots[o].w = true;
    }
    for (const i in s.stumps) if (--s.stumps[i] <= 0) delete s.stumps[i];
    s.eggs = Math.min(s.hens * 2, s.eggs + s.hens);
    s.milk = Math.min(s.cows * 2, s.milk + s.cows);
    if (this.friend('mira')) this.gain('bread', 1, true);
    this.grow();
    s.met = {};
    if (!s.quest || s.day > s.quest.until) this.ask();
    if (CROPS[s.seed].season !== this.season && !this.bag(`${s.seed}_seed`)) s.seed = this.seeds()[0];
    this.time = DAWN;
    Object.assign(this, { x: 7.5, y: 8.6, dx: 0, dy: 1, path: [], todo: null, busy: 0, fishing: null, moving: false });
    this.people.forEach((p) => Object.assign(p, { x: ROUNDS[p.id][0][1] + 0.5, y: ROUNDS[p.id][0][2] + 0.5, path: [] }));
    this.events.push({ type: 'morning', ...done, newSeason: this.season !== old, rain: s.rain, festival: this.festival });
    return done;
  }
  // ------------------------------------------------ gaining things
  add(key, n = 1) {
    this.s.count[key] = (this.s.count[key] || 0) + n;
    this.goals();
  }
  goals() {
    const g = goalAt(this.s.goal);
    if (this.progress() < g.n) return;
    this.s.goal++;
    this.s.coins += g.coins;
    this.events.push({ type: 'goal', text: g.text, coins: g.coins });
    this.xp(15);
    this.goals();
  }
  progress() {
    const { key } = goalAt(this.s.goal);
    if (key === 'built') return this.s.built.length;
    if (key === 'hearts') return Object.keys(PEOPLE).reduce((n, id) => n + this.heart(id), 0);
    return this.s.count[key] || 0;
  }
  xp(n) {
    this.s.xp += n;
    while (this.s.xp >= this.need()) {
      this.s.xp -= this.need();
      this.s.level++;
      this.s.energy = Math.min(this.maxEnergy, this.s.energy + 25);
      const open = Object.keys(CROPS).filter((k) => CROPS[k].level === this.s.level);
      this.events.push({ type: 'level', level: this.s.level, open });
    }
  }
  gain(id, n = 1, quiet = false) {
    this.s.bag[id] = this.bag(id) + n;
    const fresh = !id.endsWith('_seed') && !this.s.found.includes(base(id));
    if (fresh) this.s.found.push(base(id));
    if (!quiet) this.events.push({ type: 'gain', id, n, fresh });
  }
  lose(id, n = 1) {
    this.s.bag[id] = this.bag(id) - n;
    if (this.s.bag[id] <= 0) delete this.s.bag[id];
  }
  spend(energy) {
    if (this.s.energy < energy) {
      this.events.push({ type: 'tired' });
      return false;
    }
    this.s.energy -= energy;
    return true;
  }
  golden = () => this.chance((0.05 + this.s.level * 0.008) * (this.has('tower') ? 2 : 1));
  // ------------------------------------------------ what can be done where
  /** Tiles a tool reaches: one, three in a row, or nine. */
  around(i, level) {
    const [x, y] = spot(i),
      out = [];
    for (let b = level > 1 ? -1 : 0; b <= (level > 1 ? 1 : 0); b++) for (let a = level > 0 ? -1 : 0; a <= (level > 0 ? 1 : 0); a++) if (MAP[y + b]?.[x + a] === 's') out.push(at(x + a, y + b));
    return out;
  }
  ripe = (p) => !!p?.c && p.g >= CROPS[p.c].days;
  /** What a tap on this tile would do, or null. */
  target(x, y) {
    if (x < 0 || y < 0 || x >= W || y >= H) return null;
    const who = this.people.find((p) => dist(p.x, p.y, x + 0.5, y + 0.5) < 0.8);
    if (who) return { x, y, verb: 'Talk', id: who.id, kind: 'person' };
    const i = at(x, y),
      s = this.s,
      c = MAP[y][x],
      t = s.things[i],
      p = s.plots[i];
    for (const [id, b] of Object.entries(PLACES))
      if (x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h) {
        if (PROJECTS[id] && !this.has(id)) return { x, y, verb: 'Rebuild', id, kind: 'project' };
        const verb = { house: 'Sleep', crate: 'Sell', shop: 'Shop', bakery: 'Bakery', board: 'Read', coop: s.eggs ? 'Collect' : 'Visit', barn: s.milk ? 'Collect' : 'Visit' }[id];
        return verb ? { x, y, verb, id, kind: 'place' } : null;
      }
    if (t) {
      if (item(t.k)) return { x, y, i, verb: 'Pick', kind: 'wild' };
      return { x, y, i, verb: { weed: 'Clear', log: 'Chop', stone: 'Break', rock: 'Mine' }[t.k], kind: 'thing' };
    }
    if (TREES.includes(i) && !s.stumps[i]) return { x, y, i, verb: 'Chop', kind: 'tree' };
    if (c === '~') return { x, y, i, verb: 'Fish', kind: 'water' };
    if (c !== 's') return null;
    if (this.ripe(p)) return { x, y, i, verb: 'Harvest', kind: 'soil' };
    if (!p) return { x, y, i, verb: 'Till', kind: 'soil' };
    if (p.spr) return null;
    if (!p.c) return { x, y, i, verb: this.bag(`${s.seed}_seed`) || this.anySeed() ? 'Plant' : p.w ? 'Seeds?' : 'Seeds?', kind: 'soil' };
    if (!p.w) return { x, y, i, verb: 'Water', kind: 'soil' };
    return null;
  }
  anySeed = () => Object.keys(this.s.bag).find((k) => k.endsWith('_seed'));
  /** The nearest useful thing in front of the farmer: what the big button does. */
  facing() {
    const fx = this.x + this.dx * 0.8,
      fy = this.y + this.dy * 0.8;
    let best = null,
      score = 1.45;
    for (let y = Math.floor(this.y) - 1; y <= Math.floor(this.y) + 1; y++)
      for (let x = Math.floor(this.x) - 1; x <= Math.floor(this.x) + 1; x++) {
        const t = this.target(x, y);
        if (!t || t.verb === 'Visit') continue;
        const d = dist(x + 0.5, y + 0.5, fx, fy) - (t.kind === 'person' ? 0.45 : 0) + (t.verb === 'Till' ? 0.3 : 0);
        if (d < score) [best, score] = [t, d];
      }
    return best;
  }
  /** Does it. Returns false if nothing happened. */
  act(t) {
    if (this.busy > 0 || this.fishing) return false;
    const s = this.s;
    if (Math.abs(t.x + 0.5 - this.x) + Math.abs(t.y + 0.5 - this.y) > 0.3) {
      const d = dist(t.x + 0.5, t.y + 0.5, this.x, this.y) || 1;
      this.dx = (t.x + 0.5 - this.x) / d;
      this.dy = (t.y + 0.5 - this.y) / d;
    }
    if (t.kind === 'person') return this.talk(t.id);
    if (t.kind === 'project' || t.kind === 'place') {
      if (t.id === 'coop' && this.has('coop')) return this.collect('eggs', 'egg');
      if (t.id === 'barn' && this.has('barn')) return this.collect('milk', 'milk');
      this.events.push({ type: 'open', id: t.id });
      return true;
    }
    if (t.kind === 'water') return this.cast(t);
    const now = this.target(t.x, t.y);
    if (!now || now.kind !== t.kind) return false;
    const done = { wild: () => this.forage(t), tree: () => this.chop(t), thing: () => this.hit(t), soil: () => this.farm(now) }[t.kind]();
    if (done) this.busy = done === 'quick' ? 0.2 : 0.38;
    return !!done;
  }
  farm(t) {
    const s = this.s,
      { i, verb } = t;
    if (verb === 'Seeds?') {
      this.events.push({ type: 'noseeds' });
      return false;
    }
    const soil = (level) => this.around(i, level).filter((o) => !s.things[o]);
    if (verb === 'Till') {
      const list = soil(s.tools.hoe).filter((o) => !s.plots[o]);
      if (!this.spend(2)) return false;
      list.forEach((o) => (s.plots[o] = { c: null, g: 0, w: s.rain }));
      this.events.push({ type: 'till', cells: list });
      this.add('till', list.length);
      return true;
    }
    if (verb === 'Plant') {
      if (!this.bag(`${s.seed}_seed`)) s.seed = this.anySeed().replace('_seed', '');
      const list = soil(s.tools.hoe).filter((o) => s.plots[o] && !s.plots[o].c && !s.plots[o].spr);
      let n = 0;
      for (const o of list) {
        if (!this.bag(`${s.seed}_seed`)) break;
        this.lose(`${s.seed}_seed`);
        Object.assign(s.plots[o], { c: s.seed, g: 0 });
        n++;
      }
      this.events.push({ type: 'plant', cells: list.slice(0, n) });
      this.add('plant', n);
      return 'quick';
    }
    if (verb === 'Water') {
      const list = soil(s.tools.can).filter((o) => s.plots[o] && !s.plots[o].w);
      if (!this.spend(1)) return false;
      list.forEach((o) => (s.plots[o].w = true));
      this.events.push({ type: 'water', cells: list });
      this.add('water', list.length);
      return 'quick';
    }
    // Harvest, as wide as the hoe.
    const list = soil(s.tools.hoe).filter((o) => this.ripe(s.plots[o]));
    for (const o of list) {
      const p = s.plots[o],
        c = CROPS[p.c],
        id = p.c + (this.golden() ? '*' : '');
      this.events.push({ type: 'harvest', i: o, id });
      this.gain(id);
      this.xp(4 + c.days * 2);
      if (c.again) p.g = c.days - c.again;
      else Object.assign(p, { c: null, g: 0 });
    }
    this.add('harvest', list.length);
    return 'quick';
  }
  forage(t) {
    const { k } = this.s.things[t.i],
      id = k + (this.golden() ? '*' : '');
    delete this.s.things[t.i];
    this.events.push({ type: 'forage', i: t.i, id });
    this.gain(id);
    this.xp(5);
    this.add('wild');
    return 'quick';
  }
  chop(t) {
    if (!this.spend(2)) return false;
    const hits = (this.cuts ??= {});
    hits[t.i] = (hits[t.i] || 0) + 1;
    const last = hits[t.i] >= 3 - this.s.tools.pick;
    this.events.push({ type: 'chop', i: t.i, last });
    if (last) {
      delete hits[t.i];
      this.s.stumps[t.i] = 3;
      const n = 5 + (this.friend('tobin') ? 2 : 0);
      this.gain('wood', n);
      this.add('wood', n);
      this.xp(6);
    }
    return true;
  }
  hit(t) {
    const o = this.s.things[t.i];
    if (!this.spend(o.k === 'weed' ? 1 : 2)) return false;
    o.hp -= 1 + this.s.tools.pick;
    const last = o.hp <= 0;
    this.events.push({ type: 'hit', i: t.i, k: o.k, last });
    if (!last) return true;
    delete this.s.things[t.i];
    if (o.k === 'weed') {
      if (this.chance(0.3)) this.gain(`${this.pickOne(this.seeds().filter(this.open))}_seed`);
      this.xp(1);
    } else if (o.k === 'log') {
      this.gain('wood', 3);
      this.add('wood', 3);
      this.xp(3);
    } else {
      const n = o.k === 'rock' ? 3 : 2;
      this.gain('stone', n);
      this.add('stone', n);
      if (o.ore) this.gain('ore', 1 + Math.floor(this.rand() * 2));
      if (o.gem) this.gain('gem');
      this.xp(4);
    }
    return true;
  }
  collect(from, id) {
    const n = this.s[from];
    if (!n) {
      this.events.push({ type: 'pet', id });
      return false;
    }
    this.s[from] = 0;
    for (let k = 0; k < n; k++) this.gain(id + (this.golden() ? '*' : ''), 1, k > 0);
    this.xp(4 * n);
    this.busy = 0.3;
    return true;
  }
  // ------------------------------------------------ fishing: tap when the float is in the green
  cast(t) {
    if (!this.spend(4)) return false;
    this.fishing = { x: t.x + 0.5, y: t.y + 0.5, phase: 'wait', t: 0.9 + this.rand() * 1.8, at: 0, dir: 1, hits: 0, slips: 0, fish: null };
    this.path = [];
    this.todo = null;
    this.events.push({ type: 'cast' });
    return true;
  }
  bite() {
    const night = this.hour >= 19 || this.s.rain,
      pool = FISH.filter((k) => (ITEMS[k].season < 0 || ITEMS[k].season === this.season) && (!ITEMS[k].night || night)),
      chances = pool.map((k) => [0, 5, 5, 2, 0.35 + this.s.level * 0.03][ITEMS[k].rare]);
    let r = this.rand() * chances.reduce((a, b) => a + b, 0),
      n = 0;
    while (n < pool.length - 1 && (r -= chances[n]) > 0) n++;
    const { rare } = ITEMS[pool[n]];
    Object.assign(this.fishing, { phase: 'fight', t: 9, fish: pool[n], need: rare > 2 ? 4 : 3, wide: 0.36 - rare * 0.035 + (this.friend('fenn') ? 0.08 : 0), speed: 0.72 + rare * 0.16, zone: 0.32 + this.rand() * 0.36, at: 0 });
    this.events.push({ type: 'bite' });
  }
  /** A tap while fishing. */
  reel() {
    const f = this.fishing;
    if (!f) return;
    if (f.phase === 'wait') {
      this.fishing = null;
      this.events.push({ type: 'early' });
      return;
    }
    const good = Math.abs(f.at - f.zone) < f.wide / 2;
    good ? f.hits++ : f.slips++;
    this.events.push({ type: 'reel', good, hits: f.hits });
    f.zone = 0.2 + this.rand() * 0.6;
    if (f.hits >= f.need) {
      this.fishing = null;
      const id = f.fish + (this.golden() ? '*' : '');
      this.events.push({ type: 'caught', id });
      this.gain(id);
      this.add('fish');
      this.xp(6 + ITEMS[f.fish].rare * 5);
      this.busy = 0.4;
    } else if (f.slips > 2) this.away();
  }
  away() {
    this.fishing = null;
    this.events.push({ type: 'away' });
  }
  // ------------------------------------------------ neighbours
  love(id, n) {
    const old = this.heart(id);
    this.s.hearts[id] = Math.min(HEART * HEARTS, (this.s.hearts[id] || 0) + n);
    if (this.heart(id) > old) {
      this.events.push({ type: 'heart', id, hearts: this.heart(id), perk: this.heart(id) === 3 });
      this.xp(12);
      this.goals();
    }
  }
  talk(id) {
    const first = !this.s.met[id];
    if (first) {
      this.s.met[id] = 1;
      this.love(id, 2);
      this.add('talk');
    }
    this.events.push({ type: 'talk', id, first });
    return true;
  }
  /** One gift a day for each neighbour. */
  canGift = (id) => (this.s.met[id] || 0) < 2;
  gift(id, thing) {
    if (!this.canGift(id) || !this.bag(thing)) return 0;
    this.lose(thing);
    this.s.met[id] = 2;
    const loved = PEOPLE[id].loves.includes(base(thing)),
      n = (loved ? 9 : item(thing).kind === 'material' ? 1 : 4) + (thing.endsWith('*') ? 3 : 0);
    this.love(id, n);
    this.add('gift');
    this.events.push({ type: 'gift', id, loved });
    return n;
  }
  /** Ordinary ones go first; golden ones count too. */
  questHas = (q = this.s.quest) => (q ? this.bag(q.id) + this.bag(`${q.id}*`) : 0);
  help() {
    const q = this.s.quest;
    if (!q || this.questHas() < q.n) return false;
    const plain = Math.min(q.n, this.bag(q.id));
    if (plain) this.lose(q.id, plain);
    if (q.n > plain) this.lose(`${q.id}*`, q.n - plain);
    this.s.coins += q.coins;
    this.s.today += q.coins;
    this.s.quest = null;
    this.events.push({ type: 'quest', who: q.who, coins: q.coins });
    this.love(q.who, 8);
    this.add('quest');
    this.xp(20);
    return true;
  }
  // ------------------------------------------------ buying, selling, building
  sell(id, n = 1) {
    n = Math.min(n, this.bag(id));
    if (!n || id.endsWith('_seed')) return 0;
    const coins = this.price(id) * n;
    this.lose(id, n);
    this.s.coins += coins;
    this.s.today += coins;
    this.events.push({ type: 'sold', id, n, coins });
    this.add('sold', coins);
    return coins;
  }
  /** Everything that is only good for selling. */
  goods = () => Object.keys(this.s.bag).filter((k) => !k.endsWith('_seed') && !['material', 'food', 'tool'].includes(item(k).kind));
  sellAll() {
    return this.goods().reduce((sum, k) => sum + this.sell(k, this.bag(k)), 0);
  }
  pay(coins, more = {}) {
    if (this.s.coins < coins || Object.entries(more).some(([k, n]) => this.bag(k) < n)) return false;
    this.s.coins -= coins;
    for (const [k, n] of Object.entries(more)) if (n) this.lose(k, n);
    return true;
  }
  buySeed(id, n = 1) {
    if (!this.seeds().includes(id) || !this.open(id) || !this.pay(this.seedCost(id) * n)) return false;
    this.gain(`${id}_seed`, n, true);
    this.s.seed = id;
    this.events.push({ type: 'buy' });
    return true;
  }
  toolCost = (key) => TOOL_COST[this.s.tools[key]] || null;
  buyTool(key) {
    const c = this.toolCost(key);
    if (!c || !this.pay(c.coins, { ore: c.ore })) return false;
    this.s.tools[key]++;
    this.events.push({ type: 'buy' });
    this.add('tool');
    this.xp(25);
    return true;
  }
  /** Things with a plain price: food, a sprinkler, more animals. */
  goodsCost = { bread: { coins: 30 }, pie: { coins: 90 }, sprinkler: { coins: 180, ore: 2 }, hen: { coins: 350 }, cow: { coins: 1200 } };
  canBuy(id) {
    if (id === 'hen') return this.has('coop') && this.s.hens < 6;
    if (id === 'cow') return this.has('barn') && this.s.cows < 4;
    return true;
  }
  buy(id) {
    const { coins, ...more } = this.goodsCost[id];
    if (!this.canBuy(id) || !this.pay(coins, more)) return false;
    if (id === 'hen') this.s.hens++;
    else if (id === 'cow') this.s.cows++;
    else this.gain(id, 1, true);
    this.events.push({ type: 'buy' });
    return true;
  }
  eat(id) {
    const e = item(id).eat;
    if (!e || !this.bag(id) || this.s.energy >= this.maxEnergy) return false;
    this.lose(id);
    this.s.energy = Math.min(this.maxEnergy, this.s.energy + e * (id.endsWith('*') ? 2 : 1));
    this.events.push({ type: 'eat', id });
    return true;
  }
  /** Puts a sprinkler on the tilled patch nearest to the farmer. It waters the eight around it every morning. */
  placeSprinkler() {
    const free = FARM.filter((i) => this.s.plots[i] && !this.s.plots[i].c && !this.s.plots[i].spr).sort((a, b) => dist(...spot(a), this.x - 0.5, this.y - 0.5) - dist(...spot(b), this.x - 0.5, this.y - 0.5));
    if (!free.length || dist(...spot(free[0]), this.x - 0.5, this.y - 0.5) > 2.2 || !this.bag('sprinkler')) return false;
    this.lose('sprinkler');
    this.s.plots[free[0]] = { c: null, g: 0, w: true, spr: true };
    for (const o of this.around(free[0], 2)) if (this.s.plots[o]) this.s.plots[o].w = true;
    this.events.push({ type: 'water', cells: this.around(free[0], 2) });
    return true;
  }
  build(id) {
    const { coins, wood, stone, ore } = PROJECTS[id];
    if (this.has(id) || !this.pay(coins, { wood, stone, ore })) return false;
    this.s.built.push(id);
    if (id === 'coop') this.s.hens = this.s.eggs = 2;
    if (id === 'barn') this.s.cows = this.s.milk = 1;
    if (id === 'bridge') for (const i of APPLES) this.s.things[i + W] = { k: 'apple' };
    this.events.push({ type: 'built', id });
    this.xp(60);
    this.goals();
    return true;
  }
  /** The day so far, ready to be saved. */
  toJSON() {
    return { ...this.s, time: Math.floor(this.time) };
  }
  /** Where the goal of the moment can be done: a tile, or null. */
  hint() {
    const s = this.s,
      { key } = goalAt(s.goal),
      near = (list) => {
        const l = list.filter((i) => i != null).sort((a, b) => dist(...spot(a), this.x, this.y) - dist(...spot(b), this.x, this.y));
        return l.length ? spot(l[0]) : null;
      },
      plots = (f) => Object.keys(s.plots).map(Number).filter((i) => f(s.plots[i])),
      things = (f) => Object.keys(s.things).map(Number).filter((i) => f(s.things[i])),
      door = (id) => [PLACES[id].x + Math.floor(PLACES[id].w / 2), PLACES[id].y + PLACES[id].h - 1],
      shop = () => (this.anySeed() ? null : door('shop'));
    if (key === 'till') return near(FARM.filter((i) => !s.plots[i] && !s.things[i]));
    if (key === 'plant') return shop() || near(plots((p) => !p.c && !p.spr)) || near(FARM.filter((i) => !s.plots[i] && !s.things[i]));
    if (key === 'water') return near(plots((p) => !p.w));
    if (key === 'talk' || key === 'gift') return near(this.people.map((p) => at(Math.floor(p.x), Math.floor(p.y))));
    if (key === 'sleep') return door('house');
    if (key === 'wood') return near(TREES.filter((i) => !s.stumps[i]));
    if (key === 'wild') return near(things((t) => item(t.k)));
    if (key === 'harvest') return near(plots((p) => this.ripe(p))) || near(plots((p) => p.c && !p.w));
    if (key === 'sold') return this.goods().length ? door('crate') : null;
    if (key === 'stone') return near(things((t) => t.k === 'rock'));
    if (key === 'fish') return [21, 25];
    if (key === 'quest') return door('board');
    if (key === 'tool') return door('shop');
    if (key === 'built' && !s.built.length) return door('coop');
    return null;
  }
  // ------------------------------------------------ walking
  /** The shortest way to a tile, or next to it if it is solid. */
  route(x, y, near = this.solid(x, y), fx = this.x, fy = this.y) {
    const from = at(Math.floor(fx), Math.floor(fy)),
      goal = (i) => {
        const [a, b] = spot(i);
        return near ? Math.abs(a - x) + Math.abs(b - y) === 1 || (Math.abs(a - x) === 1 && Math.abs(b - y) === 1) : a === x && b === y;
      },
      came = new Map([[from, -1]]),
      line = [from];
    for (let n = 0; n < line.length; n++) {
      const i = line[n];
      if (goal(i)) {
        const out = [];
        for (let k = i; k !== from; k = came.get(k)) out.unshift(spot(k).map((v) => v + 0.5));
        return out;
      }
      const [a, b] = spot(i);
      for (const [dx, dy] of [[0, 1], [1, 0], [0, -1], [-1, 0], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
        const c = a + dx,
          d = b + dy,
          j = at(c, d);
        if (came.has(j) || this.solid(c, d) || (dx && dy && (this.solid(a + dx, b) || this.solid(a, b + dy)))) continue;
        came.set(j, i);
        line.push(j);
      }
    }
    return null;
  }
  /** A tap on the ground: walk there, and do what can be done there. */
  go(x, y) {
    if (this.fishing) return this.reel();
    let t = this.target(x, y);
    const b = t && (t.kind === 'place' || t.kind === 'project') && PLACES[t.id],
      way = b ? this.route(b.door[0], b.door[1], false) : this.route(x, y, !!t || this.solid(x, y));
    if (!way) {
      this.events.push({ type: 'noway' });
      return false;
    }
    this.path = way;
    this.todo = t;
    return true;
  }
  /** Steers by hand: a direction with a length of up to 1. */
  walk(dx, dy, dt) {
    const l = Math.hypot(dx, dy);
    if (l < 0.15 || this.fishing) return;
    this.path = [];
    this.todo = null;
    this.step(dx, dy, dt * Math.min(1, l));
  }
  step(dx, dy, dt) {
    const l = Math.hypot(dx, dy) || 1,
      d = SPEED * dt;
    this.dx = dx / l;
    this.dy = dy / l;
    this.moving = true;
    const r = 0.27,
      free = (x, y) => [[-r, -r], [r, -r], [-r, r], [r, r]].every(([a, b]) => !this.solid(Math.floor(x + a), Math.floor(y + b)));
    if (free(this.x + this.dx * d, this.y)) this.x += this.dx * d;
    if (free(this.x, this.y + this.dy * d)) this.y += this.dy * d;
  }
  follow(o, d) {
    while (o.path.length && d > 0) {
      const [x, y] = o.path[0],
        l = dist(x, y, o.x, o.y);
      if (l > 0.01) {
        o.dx = (x - o.x) / l;
        o.dy = (y - o.y) / l;
      }
      const k = Math.min(1, d / (l || 1));
      o.x += (x - o.x) * k;
      o.y += (y - o.y) * k;
      d -= l;
      if (k === 1) o.path.shift();
      o.moving = true;
    }
  }
  update(dt) {
    this.busy = Math.max(0, this.busy - dt);
    this.time += dt * PACE;
    const f = this.fishing;
    if (f) {
      f.t -= dt;
      if (f.phase === 'wait') {
        if (f.t <= 0) this.bite();
      } else {
        f.at += f.dir * f.speed * dt;
        if (f.at > 1 || f.at < 0) {
          f.dir *= -1;
          f.at = Math.max(0, Math.min(1, f.at));
        }
        if (f.t <= 0) this.away();
      }
    }
    if (this.path.length && !this.busy) this.follow(this, SPEED * dt);
    if (!this.path.length && this.todo && !this.busy) {
      const t = this.todo;
      this.todo = null;
      // Trees and rocks need several swings: go on until it is done.
      const before = JSON.stringify(this.target(t.x, t.y));
      if (this.act(t) && ['tree', 'thing'].includes(t.kind) && JSON.stringify(this.target(t.x, t.y)) === before) this.todo = t;
    }
    for (const p of this.people) {
      p.moving = false;
      const now = ROUNDS[p.id].findLast(([h]) => this.hour >= h) || ROUNDS[p.id][0];
      if (!p.path.length && dist(p.x, p.y, now[1] + 0.5, now[2] + 0.5) > 0.2) p.path = this.route(now[1], now[2], false, p.x, p.y) || [];
      if (dist(p.x, p.y, this.x, this.y) > 0.9) this.follow(p, 1.7 * dt);
    }
    if (this.time >= DUSK) this.sleep(true);
  }
}
