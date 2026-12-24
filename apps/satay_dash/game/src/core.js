// The rules, with no graphics: customers with orders, a grill, drink stands and a
// warm tray. A night has a fixed list of customers and a number of coins to earn.
/** `day` is the night a food joins the menu. Stand foods fill up by themselves. */
export const FOODS = [
  { id: 'satay', name: 'Satay', price: 6, time: 4.5, day: 1, grill: true },
  { id: 'teh', name: 'Teh tarik', price: 4, time: 2.6, day: 2 },
  { id: 'corn', name: 'Grilled corn', price: 8, time: 6.5, day: 4, grill: true },
  { id: 'bandung', name: 'Bandung', price: 5, time: 3, day: 7 },
  { id: 'fish', name: 'Ikan bakar', price: 11, time: 8.5, day: 10, grill: true },
  { id: 'ice', name: 'Ais kacang', price: 9, time: 5, day: 14 },
];
export const KINDS = 6, // sorts of customer
  HOLD = 7, // seconds cooked food stays good on the grill
  CHAIN = 2.6, // seconds to keep a serving streak going
  EXTRA = 5; // customers brought by a second chance
export const UPGRADES = {
  grill: { name: 'Bigger grill', text: 'one more place to cook', max: 3, cost: [90, 260, 600] },
  coals: { name: 'Hotter coals', text: 'food cooks faster', max: 4, cost: [70, 170, 360, 680] },
  tray: { name: 'Warm tray', text: 'keeps more food from burning', max: 2, cost: [80, 300] },
  stools: { name: 'Comfy stools', text: 'customers wait longer', max: 4, cost: [70, 180, 380, 700] },
  recipe: { name: 'Secret sauce', text: 'every order pays more', max: 5, cost: [100, 220, 450, 800, 1300] },
};
export const price = (up, key) => UPGRADES[key].cost[up[key] || 0] ?? null;

export function seeded(a) {
  a = Math.imul(a + 11, 2654435761) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Every night is made from its number, so trying again is the same night. */
export function makeNight(night) {
  const rand = seeded(night * 131),
    k = Math.min(1, (night - 1) / 27),
    busy = night > 4 && night % 5 === 0,
    menu = FOODS.map((f, i) => i).filter((i) => FOODS[i].day <= night),
    fresh = menu.find((i) => FOODS[i].day === night),
    size = Math.min(24, 6 + Math.floor(night * 0.9)) + (busy ? 3 : 0);
  let kind = -1;
  const guests = Array.from({ length: size + EXTRA }, (_, n) => {
    const most = night < 3 ? 1 : night < 9 ? 2 : 3,
      r = rand(),
      many = n < 2 ? 1 : r < 0.42 - k * 0.2 ? 1 : r < 0.85 - k * 0.2 ? Math.min(2, most) : most,
      want = Array.from({ length: many }, () => menu[Math.floor(rand() * menu.length)]);
    // Something new on the menu is ordered straight away.
    if (fresh !== undefined && n % 3 === 0) want[0] = fresh;
    kind = (kind + 1 + Math.floor(rand() * (KINDS - 1))) % KINDS;
    return { kind, want: want.sort((a, b) => a - b) };
  });
  const worth = guests.slice(0, size).reduce((s, g) => s + g.want.reduce((t, i) => t + FOODS[i].price, 0), 0);
  return {
    night,
    busy,
    menu,
    fresh,
    size,
    guests,
    seats: night < 5 ? 3 : 4,
    gap: 3.2 * (busy ? 0.8 : 1) - k * 1.7,
    patience: 18 - k * 8,
    goal: Math.round((worth * (0.95 + k * 1.05)) / 5) * 5,
  };
}

export class Game {
  constructor(night = 1, up = {}) {
    this.load(night, up);
  }
  load(night, up = {}) {
    const lv = (key) => up[key] || 0;
    Object.assign(this, makeNight(night), {
      up: { ...up },
      coins: 0,
      served: 0,
      lost: 0,
      came: 0,
      time: 0,
      wait: 0.6,
      chain: 0,
      chainT: 0,
      over: null,
      rescued: false,
      events: [],
    });
    this.grill = Array(3 + lv('grill')).fill(null);
    this.tray = Array(1 + lv('tray')).fill(null);
    this.speed = 1 + lv('coals') * 0.16;
    this.pay = 1 + lv('recipe') * 0.1;
    this.calm = 1 + lv('stools') * 0.09;
    this.desk = Array(this.seats).fill(null);
    this.stands = this.menu.filter((i) => !FOODS[i].grill).map((food) => ({ food, ready: 1, t: 0 }));
  }
  /** Seconds left in the good time of cooked food, or below 0 when burnt. */
  state(slot) {
    const c = this.grill[slot];
    if (!c) return null;
    const time = FOODS[c.food].time;
    return c.t < time ? 'raw' : c.t < time + HOLD ? 'done' : 'burnt';
  }
  /** The customer who wants this most: the one with the least patience left. */
  who(food) {
    let best = null;
    for (const g of this.desk)
      if (g && g.here && !g.bye && g.want.some((w) => w.food === food && !w.got))
        if (!best || g.left / g.max < best.left / best.max) best = g;
    return best;
  }
  put(food) {
    if (this.over || !this.menu.includes(food)) return false;
    const slot = this.grill.indexOf(null);
    if (slot < 0) {
      this.events.push({ type: 'noRoom' });
      return false;
    }
    this.grill[slot] = { food, t: 0 };
    this.events.push({ type: 'put', slot, food });
    return true;
  }
  take(slot) {
    const c = this.grill[slot],
      state = this.state(slot);
    if (this.over || !c) return false;
    if (state === 'raw') {
      this.events.push({ type: 'raw', slot });
      return false;
    }
    if (state === 'burnt') {
      this.grill[slot] = null;
      this.events.push({ type: 'bin', slot, food: c.food });
      return true;
    }
    if (this.serve(c.food, { from: 'grill', slot })) {
      this.grill[slot] = null;
      return true;
    }
    const room = this.tray.indexOf(null);
    if (room < 0) {
      this.events.push({ type: 'nobody', food: c.food, from: 'grill', slot });
      return false;
    }
    this.grill[slot] = null;
    this.tray[room] = c.food;
    this.events.push({ type: 'keep', slot, room, food: c.food });
    return true;
  }
  fromTray(room) {
    const food = this.tray[room];
    if (this.over || food === null) return false;
    if (!this.serve(food, { from: 'tray', slot: room })) {
      this.events.push({ type: 'nobody', food, from: 'tray', slot: room });
      return false;
    }
    this.tray[room] = null;
    return true;
  }
  pour(i) {
    const s = this.stands[i];
    if (this.over || !s) return false;
    if (!s.ready) {
      this.events.push({ type: 'filling', stand: i });
      return false;
    }
    if (!this.serve(s.food, { from: 'stand', slot: i })) {
      this.events.push({ type: 'nobody', food: s.food, from: 'stand', slot: i });
      return false;
    }
    s.ready = 0;
    s.t = 0;
    return true;
  }
  serve(food, from) {
    const g = this.who(food);
    if (!g) return false;
    g.want.find((w) => w.food === food && !w.got).got = true;
    g.left = Math.min(g.max, g.left + g.max * 0.18);
    this.chain = this.chainT > 0 ? this.chain + 1 : 1;
    this.chainT = CHAIN;
    // From the third dish in a row, each one brings a little extra.
    const bonus = Math.min(3, Math.max(0, this.chain - 2));
    this.coins += bonus;
    this.events.push({ type: 'serve', food, guest: g, chain: this.chain, bonus, ...from });
    if (g.want.every((w) => w.got)) {
      const base = g.want.reduce((s, w) => s + FOODS[w.food].price, 0) * this.pay,
        tip = Math.round(base * 0.4 * (g.left / g.max)),
        coins = Math.round(base) + tip;
      g.bye = 0.001;
      g.happy = true;
      this.coins += coins;
      this.served++;
      this.events.push({ type: 'paid', guest: g, coins, tip });
    }
    return true;
  }
  /** Customers who have not finished yet, at the stall or still to come. */
  get waiting() {
    return this.size - this.came + this.desk.filter((g) => g && !g.bye).length;
  }
  update(dt) {
    if (this.over) return;
    this.time += dt;
    this.chainT -= dt;
    if (this.chainT <= 0) this.chain = 0;
    this.grill.forEach((c, slot) => {
      if (!c) return;
      const before = this.state(slot);
      c.t += dt * (before === 'raw' ? this.speed : 1);
      const now = this.state(slot);
      if (now !== before) this.events.push({ type: now, slot, food: c.food });
    });
    this.stands.forEach((s, stand) => {
      if (s.ready) return;
      s.t += dt * this.speed;
      if (s.t >= FOODS[s.food].time) {
        s.ready = 1;
        this.events.push({ type: 'filled', stand });
      }
    });
    this.desk.forEach((g, seat) => {
      if (!g) return;
      if (g.bye) {
        g.bye += dt;
        if (g.bye > 0.9) this.desk[seat] = null;
        return;
      }
      if (!g.here) {
        g.walk += dt;
        if (g.walk > 0.7) {
          g.here = true;
          this.events.push({ type: 'order', guest: g });
        }
        return;
      }
      g.left -= dt;
      if (g.left <= 0) {
        g.bye = 0.001;
        this.lost++;
        this.events.push({ type: 'left', guest: g });
      }
    });
    this.wait -= dt * (this.desk.some((g) => g && !g.bye) ? 1 : 2.5);
    const seat = this.desk.indexOf(null);
    if (this.wait <= 0 && seat >= 0 && this.came < this.size) {
      const { kind, want } = this.guests[this.came],
        max = this.patience * this.calm * (0.82 + want.length * 0.18);
      this.desk[seat] = { id: this.came, seat, kind, want: want.map((food) => ({ food, got: false })), left: max, max, walk: 0, here: false, bye: 0, happy: false };
      this.came++;
      this.wait = this.gap;
      this.events.push({ type: 'come', guest: this.desk[seat] });
    }
    if (this.came >= this.size && this.desk.every((g) => !g)) {
      this.over = this.coins >= this.goal ? 'won' : 'short';
      this.events.push({ type: this.over });
    }
  }
  /** One to three stars for a night that made its goal. */
  get stars() {
    return this.coins < this.goal ? 0 : this.coins < this.goal * 1.2 ? 1 : this.coins < this.goal * 1.4 ? 2 : 3;
  }
  /** A few more customers after a night that fell short. */
  rescue() {
    if (this.over !== 'short' || this.rescued) return false;
    this.rescued = true;
    this.over = null;
    this.size += EXTRA;
    this.wait = 0.5;
    this.events.push({ type: 'rescue' });
    return true;
  }
}

/** What a good cook would do now: [action, where], or null. */
export function bot(g) {
  const need = {};
  for (const c of g.desk) if (c && c.here && !c.bye) for (const w of c.want) if (!w.got) need[w.food] = (need[w.food] || 0) + 1;
  for (let i = 0; i < g.grill.length; i++) {
    const s = g.state(i);
    if (s === 'burnt' || (s === 'done' && (need[g.grill[i].food] || g.tray.includes(null)))) return ['take', i];
  }
  for (let i = 0; i < g.tray.length; i++) if (g.tray[i] !== null && need[g.tray[i]]) return ['fromTray', i];
  for (let i = 0; i < g.stands.length; i++) if (g.stands[i].ready && need[g.stands[i].food]) return ['pour', i];
  for (const food of [...g.grill.map((c) => c?.food), ...g.tray]) if (need[food]) need[food]--;
  const food = g.menu.filter((f) => FOODS[f].grill && need[f] > 0).sort((a, b) => need[b] - need[a])[0];
  return food !== undefined && g.grill.includes(null) ? ['put', food] : null;
}
