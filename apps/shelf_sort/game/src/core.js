// The rules of Shelf Sort, without any drawing. Every shelf has three slots at
// the front and more rows waiting behind them.
export const SLOTS = 3,
  COMBO_TIME = 4,
  MAX_COMBO = 5;
export const TYPES = ['milk', 'soda', 'donut', 'ramen', 'jam', 'cupcake', 'juice', 'mug', 'plush', 'cereal', 'honey', 'orange', 'bread', 'duck', 'boba', 'ball'];
export const AISLES = [
  { name: 'Supermarket', types: ['milk', 'soda', 'cereal', 'jam', 'orange', 'juice', 'honey', 'ramen', 'bread', 'mug', 'cupcake', 'ball'] },
  { name: 'Sweet Bakery', types: ['donut', 'cupcake', 'bread', 'honey', 'mug', 'jam', 'milk', 'orange', 'boba', 'juice', 'plush', 'cereal'] },
  { name: 'Toy Corner', types: ['duck', 'plush', 'ball', 'soda', 'donut', 'juice', 'cereal', 'cupcake', 'orange', 'mug', 'boba', 'milk'] },
  { name: 'Night Market', types: ['ramen', 'boba', 'soda', 'orange', 'plush', 'donut', 'ball', 'juice', 'duck', 'honey', 'mug', 'jam'] },
];
export const aisleOf = (level) => Math.floor((level - 1) / 10) % AISLES.length;

export function seeded(n) {
  let s = (Math.imul(n, 2654435761) ^ 0x3c6ef372) >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** How big a level is. Every tenth level is a wide one, and counts as hard. */
export function spec(level) {
  const hard = level % 10 === 0,
    k = 1 - Math.exp(-(level - 1) / 22),
    cols = hard ? 3 : 2,
    rows = level === 1 ? 2 : level < 4 ? 3 : level < 12 ? 4 : hard ? 4 : 5 + (level % 3 === 0 && level > 20 ? 1 : 0),
    shelves = cols * rows,
    triples = level === 1 ? 3 : level === 2 ? 5 : Math.round(shelves * (0.95 + k * 0.75)) + (hard ? 2 : 0);
  return {
    hard,
    cols,
    rows,
    shelves,
    triples,
    types: Math.min(12, triples, Math.round(4 + k * 8)),
    /** Free slots at the front in the beginning. */
    free: Math.max(4, Math.round(shelves * 0.75 * (1 - k * 0.35))),
    seconds: Math.round(45 + triples * (11 - k * 3)),
  };
}
const shuffled = (list, rand) => {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
const same = (row) => row[0] !== null && row[0] === row[1] && row[1] === row[2];

/** One try at a level: shelves as rows of types, front row first. */
function deal(level, rand) {
  const { shelves, triples, types, free } = spec(level),
    kinds = AISLES[aisleOf(level)].types.slice(0, types).map((t) => TYPES.indexOf(t)),
    bag = [];
  for (let i = 0; i < triples; i++) for (let k = 0; k < SLOTS; k++) bag.push(kinds[i % kinds.length]);
  // How many things are in every row.
  const sizes = Array.from({ length: shelves }, () => [SLOTS]);
  let left = bag.length - shelves * SLOTS,
    gaps = Math.max(free, -left);
  left += gaps;
  for (let guard = 0; gaps > 0 && guard < 999; guard++) {
    const s = sizes[Math.floor(rand() * shelves)];
    // Only the easy levels have an empty shelf.
    if (s[0] > (level < 12 ? 0 : 1)) s[0]--, gaps--;
  }
  for (let i = 0, order = shuffled(sizes, rand); left > 0; i++) {
    const n = Math.min(left, left === 4 ? 2 : rand() < 0.75 ? 3 : 2);
    order[i % shelves].push(n);
    left -= n;
  }
  for (let tries = 0; tries < 60; tries++) {
    const mixed = shuffled(bag, rand);
    const out = sizes.map((rows) => rows.filter((n) => n > 0).map((n) => shuffled([...mixed.splice(0, n), ...Array(SLOTS - n).fill(null)], rand)));
    if (!out.some((s) => s.some(same))) return out.map((s) => (s.length ? s : [[null, null, null]]));
  }
  return null;
}

const free = (shelves) => shelves.reduce((n, s) => n + s[0].filter((t) => t === null).length, 0);
/** Takes a move on plain rows of types, as the solver does. */
function shift(shelves, { from, slot, to, into }) {
  shelves[to][0][into] = shelves[from][0][slot];
  shelves[from][0][slot] = null;
  for (const i of [to, from]) {
    const s = shelves[i];
    if (same(s[0])) s[0] = [null, null, null];
    while (s.length > 1 && s[0].every((t) => t === null)) s.shift();
  }
}
/** The next sensible move, or null when nothing helps any more. */
export function think(shelves, rand = () => 0.5) {
  const count = new Map(),
    gaps = free(shelves);
  if (!gaps) return null;
  shelves.forEach((s) => s[0].forEach((t) => t !== null && count.set(t, (count.get(t) || 0) + 1)));
  const gap = (i) => shelves[i][0].indexOf(null),
    away = (from) => {
      // A slot on another shelf, best next to things of the same kind.
      let best = -1,
        good = -1;
      shelves.forEach((s, i) => {
        if (i === from.i || gap(i) < 0) return;
        const v = s[0].filter((t) => t === from.t).length * 2 + (s[0].some((t) => t !== null) ? 1 : 0) + rand() * 0.9;
        if (v > good) [best, good] = [i, v];
      });
      return best;
    };
  let goal = null;
  for (const [t, n] of count) {
    if (n < SLOTS) continue;
    shelves.forEach((s, i) => {
      const k = s[0].filter((x) => x === t).length,
        others = s[0].filter((x) => x !== null && x !== t).length,
        cost = SLOTS - k + others + rand() * 0.5;
      if (k && (!goal || cost < goal.cost)) goal = { t, i, cost };
    });
  }
  if (goal) {
    const { t, i } = goal;
    if (gap(i) >= 0) {
      const from = shelves.findIndex((s, j) => j !== i && s[0].includes(t));
      return { from, slot: shelves[from][0].indexOf(t), to: i, into: gap(i) };
    }
    const slot = shelves[i][0].findIndex((x) => x !== t),
      to = away({ i, t: shelves[i][0][slot] });
    return to < 0 ? null : { from: i, slot, to, into: gap(to) };
  }
  if (gaps < SLOTS) return null;
  // Nothing matches yet: empty a shelf to see what is behind.
  let dig = -1,
    few = 9;
  shelves.forEach((s, i) => {
    const n = s[0].filter((x) => x !== null).length + rand() * 0.5;
    if (s.length > 1 && n < few) [dig, few] = [i, n];
  });
  if (dig < 0) return null;
  const slot = shelves[dig][0].findIndex((x) => x !== null),
    to = away({ i: dig, t: shelves[dig][0][slot] });
  return to < 0 ? null : { from: dig, slot, to, into: gap(to) };
}
export const empty = (shelves) => shelves.every((s) => s.every((r) => r.every((t) => t === null)));
/** Number of moves the automatic player needs, or 0 if it gets stuck. */
export function solve(start, rand) {
  const s = start.map((rows) => rows.map((r) => [...r]));
  for (let n = 1; n < 900; n++) {
    const m = think(s, rand);
    if (!m) return 0;
    shift(s, m);
    if (empty(s)) return n;
  }
  return 0;
}
/** A level is only used after its own solution has been played through. */
export function build(level) {
  for (let i = 0; i < 400; i++) {
    const rand = seeded(level * 1000 + i),
      shelves = deal(level, rand);
    if (shelves && solve(shelves, rand)) return shelves;
  }
  throw new Error(`no level ${level}`);
}

export class Game {
  constructor(level) {
    this.load(level);
  }
  load(level) {
    this.level = level;
    this.spec = spec(level);
    let id = 0;
    this.items = [];
    this.shelves = build(level).map((rows) =>
      rows.map((r) =>
        r.map((type) => {
          if (type === null) return null;
          const item = { id: id++, type };
          this.items.push(item);
          return item;
        }),
      ),
    );
    this.left = this.items.length;
    this.time = this.spec.seconds;
    this.frozen = 0;
    this.combo = 0;
    this.chain = 0;
    this.score = 0;
    this.best = 0;
    this.over = null;
    this.events = [];
    this.rand = seeded(level + 77);
  }

  update(dt) {
    if (this.over) return;
    if (this.chain > 0 && (this.chain -= dt) <= 0) {
      this.chain = this.combo = 0;
      this.events.push({ type: 'cold' });
    }
    if (this.frozen > 0) this.frozen = Math.max(0, this.frozen - dt);
    else if ((this.time -= dt) <= 0) {
      this.time = 0;
      this.over = 'timeout';
      this.events.push({ type: 'timeout' });
    }
  }

  types() {
    return this.shelves.map((s) => s.map((r) => r.map((x) => (x ? x.type : null))));
  }
  /** Where a front item is. */
  find(item) {
    for (let i = 0; i < this.shelves.length; i++) {
      const slot = this.shelves[i][0].indexOf(item);
      if (slot >= 0) return { shelf: i, slot };
    }
    return null;
  }

  /** Puts a front item into a free front slot. */
  move(item, to, into) {
    const at = this.find(item);
    if (this.over || !at || !this.shelves[to] || into < 0 || into >= SLOTS || this.shelves[to][0][into]) return false;
    this.shelves[at.shelf][0][at.slot] = null;
    this.shelves[to][0][into] = item;
    this.events.push({ type: 'move', item, to, into });
    this.settle(to);
    if (at.shelf !== to) this.settle(at.shelf);
    this.finish();
    return true;
  }

  /** Clears three of a kind and brings the next row to the front. */
  settle(i) {
    const s = this.shelves[i];
    for (;;) {
      const [a, b, c] = s[0];
      if (a && b && c && a.type === b.type && b.type === c.type) {
        s[0] = [null, null, null];
        this.match([a, b, c], i);
      } else if (s.length > 1 && s[0].every((x) => !x)) {
        s.shift();
        this.events.push({ type: 'reveal', shelf: i });
      } else return;
    }
  }
  match(items, shelf) {
    this.combo = Math.min(MAX_COMBO, this.combo + 1);
    this.best = Math.max(this.best, this.combo);
    this.chain = COMBO_TIME;
    this.left -= items.length;
    const points = 10 * this.combo;
    this.score += points;
    this.events.push({ type: 'match', items, shelf, combo: this.combo, points });
  }
  finish() {
    if (this.over) return;
    if (this.left === 0) {
      this.over = 'won';
      this.events.push({ type: 'won' });
    } else if (!think(this.types())) {
      // Nothing can help any more, so the shopkeeper takes three things away.
      this.events.push({ type: 'help' });
      this.magnet();
    }
  }

  /** Collects three of a kind from anywhere, best from the front. */
  magnet() {
    if (this.over || !this.left) return false;
    const spots = new Map();
    this.shelves.forEach((s, i) => s.forEach((r, row) => r.forEach((x, slot) => x && (spots.get(x.type) || spots.set(x.type, []).get(x.type)).push({ x, i, row, slot }))));
    let best = null;
    for (const list of spots.values()) {
      list.sort((a, b) => a.row - b.row);
      const cost = list.slice(0, SLOTS).reduce((n, o) => n + o.row, 0);
      if (!best || cost < best.cost) best = { cost, list: list.slice(0, SLOTS) };
    }
    for (const { i, row, slot } of best.list) this.shelves[i][row][slot] = null;
    this.match(best.list.map((o) => o.x), -1);
    this.tidy();
    return true;
  }
  /** Mixes everything up, with three of a kind at the front. */
  shuffle() {
    if (this.over || !this.left) return false;
    const spots = [];
    this.shelves.forEach((s, i) => s.forEach((r, row) => r.forEach((x, slot) => x && spots.push([i, row, slot]))));
    let all = spots.map(([i, row, slot]) => this.shelves[i][row][slot]);
    for (let n = 0; n < 200; n++) {
      all = shuffled(all, this.rand);
      spots.forEach(([i, row, slot], k) => (this.shelves[i][row][slot] = all[k]));
      const t = this.types();
      if (!t.some((s) => s.some(same)) && solve(t, this.rand)) break;
    }
    this.events.push({ type: 'shuffled' });
    this.tidy();
    return true;
  }
  tidy() {
    this.shelves.forEach((s) => {
      for (let r = s.length - 1; r > 0; r--) if (s[r].every((x) => !x)) s.splice(r, 1);
    });
    this.shelves.forEach((_, i) => this.settle(i));
    this.finish();
  }
  freeze(seconds = 15) {
    if (this.over) return false;
    this.frozen += seconds;
    return true;
  }
  /** Goes on after the time ran out. */
  extend(seconds = 45) {
    if (this.over !== 'timeout') return false;
    this.over = null;
    this.time = seconds;
    return true;
  }
}
/** What the automatic player does next. */
export function bot(game) {
  const m = think(game.types());
  return m && { item: game.shelves[m.from][0][m.slot], to: m.to, into: m.into };
}
export const coinsFor = (game) => 15 + Math.floor(game.score / 20) + Math.floor(game.time / 10) + (game.spec.hard ? 25 : 0);
