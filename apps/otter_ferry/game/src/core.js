// The rules, with no graphics: a crowded harbour, a few docks and a queue of
// animals. Tap a boat and it sails out the way it points. Animals board boats of
// their own colour, strictly in queue order. A full boat leaves and frees its dock.
export const SPEED = 13, // cells a second
  BOARD = 0.085, // seconds between two animals boarding
  DOCKS = 4, // open docks at the start of a level
  SPOTS = 6, // docks there is room for
  COLORS = 7;
export const DIRS = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
];
export const SEATS = { 2: 4, 3: 6 };

export function seeded(a) {
  a = Math.imul(a + 11, 2654435761) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** What a level is made of. Difficulty climbs to level 40, with an easier level after each hard one. */
export function spec(level) {
  const hard = level > 5 && level % 5 === 0,
    calm = level > 6 && level % 5 === 1,
    k = Math.min(1, (level - 1) / 39);
  const boats = Math.round(Math.min(21, 4 + (level - 1) * 0.95) * (calm ? 0.75 : 1)) + (hard ? 1 : 0);
  const side = Math.min(7, Math.max(4, Math.ceil(Math.sqrt(boats * 3.1))));
  return {
    hard,
    boats,
    w: side,
    h: Math.min(8, side + (boats > 9 ? 1 : 0)),
    colors: Math.min(COLORS, level < 3 ? 1 + level : 3 + Math.floor(level / 4)),
    // How many boats the solution needs at the docks at the same time.
    window: level < 3 ? 1 : hard ? 4 : level < 8 || calm ? 2 : 3,
    run: 3 - k * 1.2, // average animals of one colour in a row
    ice: level < 9 ? 0 : Math.min(4, 1 + Math.floor((level - 9) / 6)),
    mystery: level < 14 ? 0 : Math.min(6, 1 + Math.floor((level - 14) / 4)),
  };
}

export const cellsOf = (b) =>
  Array.from({ length: b.len }, (_, i) => (b.dir % 2 ? [b.x + i, b.y] : [b.x, b.y + i]));

/** Places boats last-to-leave first, so leaving in the reverse order always works. */
function layout(s, rand) {
  const grid = new Set(),
    key = (x, y) => y * 20 + x,
    placed = [];
  for (let tries = 0; placed.length < s.boats && tries < 4000; tries++) {
    const len = rand() < 0.62 ? 2 : 3,
      dir = Math.floor(rand() * 4),
      flat = dir % 2,
      x = Math.floor(rand() * (s.w - (flat ? len - 1 : 0))),
      y = Math.floor(rand() * (s.h - (flat ? 0 : len - 1))),
      b = { len, dir, x, y },
      mine = cellsOf(b);
    if (x < 0 || y < 0 || mine.some(([cx, cy]) => grid.has(key(cx, cy)))) continue;
    let [px, py] = dir === 1 || dir === 2 ? mine[len - 1] : mine[0],
      open = true;
    const [dx, dy] = DIRS[dir];
    for (px += dx, py += dy; px >= 0 && py >= 0 && px < s.w && py < s.h; px += dx, py += dy)
      if (grid.has(key(px, py))) open = false;
    if (!open) continue;
    mine.forEach(([cx, cy]) => grid.add(key(cx, cy)));
    placed.push(b);
  }
  return placed.reverse();
}

function fill(s, plan, rand) {
  // Every colour is used before one repeats, in a shuffled order.
  let bag = [];
  plan.forEach((b, i) => {
    if (!bag.length) bag = Array.from({ length: s.colors }, (_, c) => c).sort(() => rand() - 0.5);
    Object.assign(b, { id: i, color: bag.pop(), seats: SEATS[b.len], ice: 0, mystery: false });
  });
  const open = [],
    queue = [];
  let next = 0;
  while (next < plan.length || open.length) {
    while (open.length < s.window && next < plan.length) open.push({ b: plan[next], left: plan[next++].seats });
    const o = open[Math.floor(rand() * open.length)],
      n = Math.min(o.left, Math.max(1, Math.round(s.run * (0.5 + rand()))));
    for (let i = 0; i < n; i++) queue.push(o.b.color);
    o.left -= n;
    if (!o.left) open.splice(open.indexOf(o), 1);
  }
  const later = plan.slice(3).sort(() => rand() - 0.5);
  later.slice(0, s.ice).forEach((b) => (b.ice = Math.min(b.id, 4 + Math.floor(rand() * 6))));
  later.slice(s.ice, s.ice + s.mystery).forEach((b) => (b.mystery = true));
  return queue;
}

/** Every level is made from its number, and is only used once its own solution has been played through. */
export function makeLevel(level) {
  const s = spec(level);
  for (let t = 0; t < 200; t++) {
    const rand = seeded(level * 977 + t),
      plan = layout(s, rand);
    if (plan.length < s.boats && t < 150) continue;
    const queue = fill(s, plan, rand),
      made = { ...s, level, plan, queue };
    if (solves(made)) return made;
  }
  throw new Error(`No level ${level}`);
}
function solves(made) {
  const g = new Game(1, made);
  let next = 0;
  for (let t = 0; t < 9000 && !g.over; t++) {
    if (next < g.boats.length && g.freeDock() >= 0 && g.tap(g.boats[next])) next++;
    g.update(1 / 30);
  }
  return g.over === 'won';
}

export class Game {
  constructor(level = 1, made) {
    this.load(level, made);
  }
  load(level, made = makeLevel(level)) {
    Object.assign(this, {
      level,
      w: made.w,
      h: made.h,
      hard: made.hard,
      boats: made.plan.map((b) => ({ ...b, on: 0, state: 'grid', dock: -1, t: 0, time: 0, path: null })),
      queue: [...made.queue],
      docks: Array.from({ length: SPOTS }, (_, i) => ({ open: i < DOCKS, boat: null })),
      left: 0,
      wait: 0,
      over: null,
      events: [],
    });
    this.total = this.queue.length;
    this.reveal();
  }
  dockAt = (i) => [(i - (SPOTS - 1) / 2) * 1.36, -3.25];
  /** Middle of a boat in world units: x to the right, z towards the player, row 0 at z = 0. */
  middle(b) {
    const c = cellsOf(b),
      a = c[0],
      z = c[b.len - 1];
    return [(a[0] + z[0]) / 2 - (this.w - 1) / 2, (a[1] + z[1]) / 2];
  }
  at(x, y) {
    return this.boats.find((b) => b.state === 'grid' && cellsOf(b).some(([a, c]) => a === x && c === y));
  }
  /** Free cells in front of a boat, and the boat in the way, if any. */
  ahead(b) {
    const c = cellsOf(b),
      [dx, dy] = DIRS[b.dir];
    let [x, y] = b.dir === 1 || b.dir === 2 ? c[b.len - 1] : c[0],
      free = 0;
    for (x += dx, y += dy; x >= 0 && y >= 0 && x < this.w && y < this.h; x += dx, y += dy) {
      const hit = this.at(x, y);
      if (hit) return { free, hit };
      free++;
    }
    return { free, hit: null };
  }
  freeDock() {
    return this.docks.findIndex((d) => d.open && !d.boat);
  }
  frozen = (b) => b.ice > this.left;
  movable(b) {
    return b.state === 'grid' && !this.frozen(b) && !this.ahead(b).hit;
  }
  reveal() {
    for (const b of this.boats)
      if (b.mystery && this.movable(b)) {
        b.mystery = false;
        this.events.push({ type: 'reveal', boat: b });
      }
  }
  /** Returns true when the boat sets off. */
  tap(b) {
    if (this.over || b.state !== 'grid') return false;
    if (this.frozen(b)) {
      this.events.push({ type: 'frozen', boat: b });
      return false;
    }
    const { free, hit } = this.ahead(b);
    if (hit) {
      this.events.push({ type: 'bump', boat: b, free, hit });
      return false;
    }
    const dock = this.freeDock();
    if (dock < 0) {
      this.events.push({ type: 'full', boat: b });
      return false;
    }
    this.docks[dock].boat = b;
    const iced = this.boats.filter((o) => o.state === 'grid' && this.frozen(o));
    Object.assign(b, { state: 'sail', dock, t: 0, path: this.route(b, dock) });
    b.time = b.path.length / SPEED;
    this.left++;
    this.events.push({ type: 'sail', boat: b });
    for (const o of iced) this.events.push({ type: this.frozen(o) ? 'crack' : 'thaw', boat: o });
    this.reveal();
    return true;
  }
  /** Out of the harbour, round the outside channel, and up into the dock. */
  route(b, dock) {
    const [x, z] = this.middle(b),
      [dx, dz] = this.dockAt(dock),
      edge = this.w / 2 + 0.75,
      top = -1.25,
      low = this.h + 0.4,
      p = [[x, z]];
    if (b.dir === 0) p.push([x, top]);
    else if (b.dir === 2) {
      const s = x + dx / 9 < 0 ? -edge : edge;
      p.push([x, low], [s, low], [s, top]);
    } else p.push([b.dir === 1 ? edge : -edge, z], [b.dir === 1 ? edge : -edge, top]);
    p.push([dx, top], [dx, dz]);
    let length = 0;
    const at = p.map((q, i) => (length += i ? Math.hypot(q[0] - p[i - 1][0], q[1] - p[i - 1][1]) : 0));
    return { points: p, at, length };
  }
  /** A docked boat for this colour: the one that has waited longest. */
  match(color) {
    return this.boats
      .filter((b) => b.state === 'dock' && b.color === color && b.on < b.seats)
      .sort((a, b) => a.order - b.order)[0];
  }
  update(dt) {
    if (this.over) return;
    for (const b of this.boats)
      if (b.state === 'sail' && (b.t += dt) >= b.time) {
        b.state = 'dock';
        b.order = this.order = (this.order || 0) + 1;
        this.events.push({ type: 'dock', boat: b });
      }
    this.wait -= dt;
    if (this.wait <= 0 && this.queue.length) {
      const b = this.match(this.queue[0]);
      if (b) {
        this.wait = BOARD;
        this.events.push({ type: 'board', boat: b, seat: b.on++, color: this.queue.shift() });
        if (b.on === b.seats) {
          b.state = 'gone';
          this.docks[b.dock].boat = null;
          this.events.push({ type: 'leave', boat: b });
          if (!this.queue.length) this.end('won');
        }
      } else if (this.freeDock() < 0 && !this.boats.some((o) => o.state === 'sail')) this.end('stuck');
    }
  }
  end(how) {
    this.over = how;
    this.events.push({ type: how });
  }
  canAddDock() {
    return this.docks.some((d) => !d.open);
  }
  /** Opens one more dock, also after getting stuck. */
  addDock() {
    const i = this.docks.findIndex((d) => !d.open);
    if (i < 0 || this.over === 'won') return false;
    this.docks[i].open = true;
    this.over = null;
    this.events.push({ type: 'extra', dock: i });
    return true;
  }
  /** Brings the animals that the docked boats are waiting for to the front. */
  sort() {
    if (this.over === 'won') return false;
    const need = {};
    for (const { boat: b } of this.docks) if (b) need[b.color] = (need[b.color] || 0) + b.seats - b.on;
    const first = [],
      rest = [];
    for (const c of this.queue) need[c] > 0 ? (first.push(c), need[c]--) : rest.push(c);
    if (!first.length || first.every((c, i) => c === this.queue[i])) return false;
    // Same colours together, so each boat fills in one go.
    first.sort((a, b) => a - b);
    this.queue = [...first, ...rest];
    this.over = null;
    this.events.push({ type: 'sorted' });
    return true;
  }
}

/** A player that looks `see` animals ahead, and taps the boat needed soonest. */
export function bot(g, see, rand = Math.random) {
  const free = g.docks.filter((d) => d.open && !d.boat).length;
  if (!free) return null;
  const spare = {};
  for (const { boat: b } of g.docks) if (b) spare[b.color] = (spare[b.color] || 0) + b.seats - b.on;
  const need = [];
  for (const c of g.queue.slice(0, see)) spare[c] > 0 ? spare[c]-- : need.push(c);
  const go = g.boats.filter((b) => g.movable(b));
  for (const c of need) {
    const b = go.filter((o) => o.color === c);
    if (b.length) return b[Math.floor(rand() * b.length)];
    if (free > 1) break; // the boat it needs is boxed in: open a way for it
  }
  if (need.length && free > 1) {
    const goal = g.boats.find((b) => b.state === 'grid' && b.color === need[0]);
    let b = goal;
    for (let i = 0; b && i < 30; i++) {
      if (g.movable(b)) return b;
      const { hit } = g.ahead(b);
      if (!hit) break;
      b = hit;
    }
    return go[Math.floor(rand() * go.length)] || null;
  }
  if (!need.length && g.queue.length > see) return null;
  return go[Math.floor(rand() * go.length)] || null;
}
