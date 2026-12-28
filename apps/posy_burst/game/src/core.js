// The rules, with no graphics. A garden that never ends: plants keep growing, and
// tapping a ripe one bursts every ripe neighbour of the same kind. Big groups leave
// a helper behind. There is no way to lose.
export const W = 6,
  H = 7,
  KINDS = 6,
  RUSH_TIME = 7,
  CHAIN = 2.6, // seconds to keep a streak going
  FLY_TIME = 7; // seconds a butterfly stays
export const HELPERS = { can: 5, bees: 8, sun: 11 }; // smallest group that leaves each one
export const GIFTS = ['rain', 'gold', 'coins', 'helpers', 'rush'];
export const UPGRADES = {
  soil: { name: 'Rich soil', text: 'plants grow faster', max: 12, base: 150, step: 2.15 },
  market: { name: 'Flower market', text: 'every flower pays more', max: Infinity, base: 200, step: 1.5 },
  gold: { name: 'Golden seeds', text: 'more golden flowers', max: 10, base: 300, step: 2.5 },
  rush: { name: 'Longer rush', text: 'one more second of rush', max: 6, base: 500, step: 3.6 },
  hive: { name: 'Beehive', text: 'bees pick for you, even while away', max: 12, base: 400, step: 2.25 },
};
export const price = (up, key) => {
  const u = UPGRADES[key],
    n = up[key] || 0;
  return n >= u.max ? null : Math.round((u.base * u.step ** n) / 10) * 10;
};
/** Flowers needed to finish a level: quick at first, then about a minute and a half each. */
export const need = (level) => Math.min(1300, 110 + (level - 1) * 95);
export const kindsAt = (level) => (level < 3 ? 3 : level < 7 ? 4 : level < 14 ? 5 : 6);
export const worth = (level, up) => (1 + (level - 1) * 0.08) * 1.16 ** (up.market || 0);
export const levelPrize = (level, up) => Math.round(120 * worth(level, up) * (1 + Math.min(level, 20) * 0.1));
/** What the bees earn while the game is closed: up to four hours. */
export const awayCoins = (seconds, level, up) =>
  seconds < 600 ? 0 : Math.round((Math.min(seconds, 4 * 3600) / 60) * (up.hive || 0) * 1.5 * worth(level, up));

export class Game {
  constructor(save = {}, rand = Math.random) {
    this.rand = rand;
    this.level = save.level || 1;
    this.xp = save.xp || 0;
    this.meter = Math.min(0.9, save.meter || 0);
    this.up = save.up || {};
    this.coins = save.coins || 0;
    this.rush = 0;
    this.chain = 0;
    this.chainT = 0;
    this.time = 0;
    this.fly = null;
    this.flyIn = 14;
    this.beeIn = 6;
    this.events = [];
    this.cells = Array.from({ length: W * H }, (_, i) => ({ i, x: i % W, y: Math.floor(i / W), kind: 0, g: 0, rate: 1, gold: false, helper: null, doom: 0 }));
    // Starts half grown, so there is something to pick at once.
    for (const c of this.cells) this.sow(c, 0.45 + rand() * 0.6);
  }
  near(c) {
    return [
      c.x > 0 && this.cells[c.i - 1],
      c.x < W - 1 && this.cells[c.i + 1],
      c.y > 0 && this.cells[c.i - W],
      c.y < H - 1 && this.cells[c.i + W],
    ].filter(Boolean);
  }
  /** Plants a seed. Often the same as a neighbour, so groups form by themselves. */
  sow(c, g = 0) {
    const kinds = kindsAt(this.level),
      by = this.near(c)[Math.floor(this.rand() * this.near(c).length)];
    c.kind = this.rand() < 0.42 && by && by.kind < kinds ? by.kind : Math.floor(this.rand() * kinds);
    c.g = Math.min(1, g);
    c.rate = 1 / (2.6 + this.rand() * 2.4);
    c.gold = this.rand() < 0.012 + (this.up.gold || 0) * 0.006;
    c.helper = null;
    c.doom = 0;
  }
  ripe = (c) => c.g >= 1 && !c.doom;
  group(c) {
    const seen = new Set([c]),
      list = [c];
    for (let n = 0; n < list.length; n++)
      for (const o of this.near(list[n]))
        if (!seen.has(o) && o.kind === c.kind && this.ripe(o) && !o.helper) {
          seen.add(o);
          list.push(o);
        }
    return list;
  }
  get multiplier() {
    return Math.min(3, 1 + Math.max(0, this.chain - 1) * 0.1);
  }
  get rushLength() {
    return RUSH_TIME + (this.up.rush || 0);
  }
  get value() {
    return worth(this.level, this.up);
  }
  /** Marks cells to burst in a wave that starts at `from`. `pay` is the bonus for the group size. */
  wave(from, list, pay, gap = 0.045) {
    for (const c of list) {
      if (c.doom) continue;
      c.doom = this.time + 0.001 + Math.hypot(c.x - from.x, c.y - from.y) * gap;
      c.pay = pay;
    }
  }
  /** A tap. During a rush, dragging calls this for every cell it passes. */
  pick(i, drag = false) {
    const c = this.cells[i];
    if (!c || c.doom) return 0;
    if (c.helper) {
      if (drag && !this.rush) return 0;
      this.streak();
      this.use(c);
      return 1;
    }
    if (c.g < 1) {
      if (!drag) this.events.push({ type: 'young', i });
      return 0;
    }
    const list = this.group(c),
      n = list.length;
    if (n > 1 || this.rush) this.streak();
    const helper = n >= HELPERS.sun ? 'sun' : n >= HELPERS.bees ? 'bees' : n >= HELPERS.can ? 'can' : null;
    this.wave(c, list, 1 + (n - 1) * 0.22);
    // In a rush the garden is one big party, and helpers would only get in the way.
    c.next = this.rush ? null : helper;
    this.events.push({ type: 'pick', i, n, helper: c.next, chain: this.chain, kind: c.kind });
    return n;
  }
  streak() {
    this.chain = this.chainT > 0 ? this.chain + 1 : 1;
    this.chainT = CHAIN;
  }
  use(c) {
    const kind = c.helper;
    let list;
    if (kind === 'can') list = this.cells.filter((o) => o.x === c.x || o.y === c.y);
    else if (kind === 'sun') list = this.cells.filter((o) => Math.hypot(o.x - c.x, o.y - c.y) < 2.9);
    else {
      const count = Array(KINDS).fill(0);
      for (const o of this.cells) if (!o.helper && !o.doom) count[o.kind]++;
      const most = count.indexOf(Math.max(...count));
      list = this.cells.filter((o) => o === c || (!o.helper && o.kind === most));
    }
    c.helper = null;
    c.used = true;
    this.events.push({ type: 'use', i: c.i, helper: kind, cells: list.map((o) => o.i) });
    this.wave(c, list, 1.9, 0.07);
  }
  burst(c) {
    if (c.helper) {
      // A helper caught in a burst goes off as well.
      c.doom = 0;
      this.use(c);
      return;
    }
    const gold = c.gold,
      coins = c.used ? 0 : Math.max(1, Math.round(c.pay * this.multiplier * this.value * (gold ? 8 : 1) * (this.rush ? 2 : 1)));
    this.coins += coins;
    this.events.push({ type: 'burst', i: c.i, kind: c.kind, gold, coins, quiet: !!c.used });
    if (!c.used) {
      this.xp++;
      if (!this.rush) this.meter = Math.min(1, this.meter + 1 / 190);
    }
    const helper = c.next;
    c.next = null;
    c.used = false;
    this.sow(c);
    if (helper) {
      c.helper = helper;
      c.gold = false;
      c.g = 1;
      this.events.push({ type: 'helper', i: c.i, helper });
    }
  }
  startRush() {
    this.rush = this.rushLength;
    this.meter = 1;
    for (const c of this.cells) if (!c.helper) c.rate = Math.max(c.rate, 1.5);
    this.events.push({ type: 'rush' });
  }
  /** The butterfly was caught. */
  catch() {
    if (!this.fly) return null;
    this.fly = null;
    this.flyIn = 16 + this.rand() * 12;
    const kind = GIFTS[Math.floor(this.rand() * (this.rush || this.meter > 0.6 ? 4 : 5))],
      plants = this.cells.filter((c) => !c.helper && !c.doom).sort(() => this.rand() - 0.5);
    let coins = 0;
    if (kind === 'rain') plants.forEach((c) => (c.g = 1));
    if (kind === 'gold') plants.slice(0, 9).forEach((c) => (c.gold = true));
    if (kind === 'coins') this.coins += coins = Math.round(150 * this.value);
    if (kind === 'helpers')
      plants.slice(0, 3).forEach((c, n) => {
        Object.assign(c, { helper: ['can', 'sun', 'bees'][n], g: 1, gold: false });
        this.events.push({ type: 'helper', i: c.i, helper: c.helper });
      });
    if (kind === 'rush') this.meter = Math.min(1, this.meter + 0.4);
    this.events.push({ type: 'gift', kind, coins });
    return kind;
  }
  update(dt) {
    this.time += dt;
    if (this.chain && (this.chainT -= dt) <= 0) this.chain = 0;
    const speed = (1 + (this.up.soil || 0) * 0.09) * (this.rush ? 7 : 1);
    for (const c of this.cells) {
      if (c.doom) {
        if (this.time >= c.doom) this.burst(c);
      } else if (c.g < 1 && (c.g += dt * c.rate * speed) >= 1) {
        c.g = 1;
        this.events.push({ type: 'ripe', i: c.i });
      }
    }
    if (this.rush) {
      this.rush = Math.max(0, this.rush - dt);
      this.meter = this.rush / this.rushLength;
      if (!this.rush) this.events.push({ type: 'calm' });
    } else if (this.meter >= 1) this.startRush();
    if (this.fly) {
      if ((this.fly.t += dt) > FLY_TIME) {
        this.fly = null;
        this.flyIn = 12 + this.rand() * 10;
      }
    } else if ((this.flyIn -= dt) <= 0) {
      this.fly = { t: 0, side: this.rand() < 0.5 ? -1 : 1 };
      this.events.push({ type: 'fly' });
    }
    if (this.up.hive && (this.beeIn -= dt) <= 0) {
      this.beeIn = 7 / (1 + this.up.hive * 0.35);
      const ready = this.cells.filter((c) => this.ripe(c) && !c.helper && this.group(c).length === 1);
      if (ready.length) {
        const c = ready[Math.floor(this.rand() * ready.length)];
        this.wave(c, [c], 1);
        this.events.push({ type: 'bee', i: c.i });
      }
    }
    // A level never ends in the middle of a rush or a wave.
    if (!this.rush && this.xp >= need(this.level) && !this.cells.some((c) => c.doom)) this.levelUp();
  }
  levelUp() {
    this.xp -= need(this.level);
    // What a rush earned on top counts a little, so no level is skipped.
    this.xp = Math.min(this.xp, Math.round(need(this.level + 1) * 0.15));
    const prize = levelPrize(this.level, this.up);
    this.level++;
    this.coins += prize;
    this.events.push({ type: 'level', level: this.level, prize, kinds: kindsAt(this.level) > kindsAt(this.level - 1) ? kindsAt(this.level) - 1 : -1 });
  }
  buy(key) {
    const cost = price(this.up, key);
    if (cost === null || cost > this.coins) return false;
    this.coins -= cost;
    this.up = { ...this.up, [key]: (this.up[key] || 0) + 1 };
    return true;
  }
}

/** The cell a player would tap: the biggest group out of the `see` cells they notice. */
export function bot(g, see = W * H) {
  let best = -1,
    score = 0;
  const order = g.cells.map((c) => c.i).sort(() => g.rand() - 0.5);
  for (const i of order.slice(0, see)) {
    const c = g.cells[i];
    if (!g.ripe(c)) continue;
    const s = c.helper ? 7 : g.group(c).length;
    if (s > score) [best, score] = [i, s];
  }
  return score > 1 || g.rush ? best : -1;
}
