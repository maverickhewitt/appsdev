// The rules of Dough Rush, without any drawing. x goes right, z comes towards
// the player; the ovens are at the back (z = -7) and guests walk in at the front.
export const ROOM = { left: -5.4, right: 5.4, back: -7.2, front: 8 };
const rnd = Math.random;

// ---------------------------------------------------------------- the shop floor
export const OVENS = [
  { x: -3.3, z: -6.3 },
  { x: -0.5, z: -6.3 },
];
export const TABLES = [
  { x: 1.7, z: 1.1 },
  { x: 4.1, z: 1.1 },
  { x: 1.7, z: 4.3 },
  { x: 4.1, z: 4.3 },
];
export const COUNTER = { x: -2.6, z: -1.7, w: 3.6, d: 0.8 };
export const CHUTE = { x: 3.4, z: -6.4 };
export const WINDOW = { x: 5.4, z: -3.4 };
export const LANE = 7.9;
export const DOOR = { x: 0, z: 9.4 };
const queueAt = (i) => ({ x: -2.6, z: -0.75 + i * 1.05 });
const carAt = (i) => -3.4 + i * 3.7;

/** Everything there is to buy in one shop, in the order it is offered. */
export const PLAN = [
  { id: 'table1', name: 'Table', cost: 40, ...TABLES[0] },
  { id: 'register', name: 'Fast till', cost: 70, x: -4.6, z: 1 },
  { id: 'oven2', name: 'Oven', cost: 130, x: -0.5, z: -4.9 },
  { id: 'table2', name: 'Table', cost: 160, ...TABLES[1] },
  { id: 'drive', name: 'Drive-thru', cost: 240, x: 4.3, z: -3.4 },
  { id: 'shoes', name: 'Sneakers', cost: 260, x: -4.6, z: 3 },
  { id: 'carry1', name: 'Carry more', cost: 320, x: -4.6, z: 5 },
  { id: 'runner', name: 'Hire runner', cost: 450, x: -4.6, z: 1 },
  { id: 'table3', name: 'Table', cost: 420, ...TABLES[2] },
  { id: 'cleaner', name: 'Hire cleaner', cost: 550, x: -4.6, z: 3 },
  { id: 'heat', name: 'Hot ovens', cost: 650, x: -4.6, z: 5 },
  { id: 'carry2', name: 'Carry more', cost: 700, x: -4.6, z: 1 },
  { id: 'table4', name: 'Table', cost: 650, ...TABLES[3] },
  { id: 'runner2', name: 'Hire runner', cost: 900, x: -4.6, z: 3 },
  { id: 'grand', name: 'New shop', cost: 1500, x: 0, z: 6.6 },
];
/** How many offers are on the floor at once. */
export const OFFERS = 3;
export const THEMES = ['Corner Slice', 'Beach Boardwalk', 'Rooftop Oven'];
/** Later shops cost more, and their pizza sells for more. */
export const costOf = (item, shop) => Math.round((item.cost * (1 + shop * 1.15)) / 10) * 10;
export const priceIn = (shop) => Math.round(6 * (1 + shop * 0.75));

// ---------------------------------------------------------------- finding a way
const CELL = 0.5,
  W = 22,
  H = 34,
  cellOf = (x, z) => [Math.max(0, Math.min(W - 1, Math.floor((x + 5.5) / CELL))), Math.max(0, Math.min(H - 1, Math.floor((z + 7.5) / CELL)))],
  spot = (i) => ({ x: (i % W) * CELL - 5.25, z: Math.floor(i / W) * CELL - 7.25 });
const inside = (r, x, z, pad) => Math.abs(x - r.x) < r.w / 2 + pad && Math.abs(z - r.z) < r.d / 2 + pad;
export class Floor {
  constructor(blocks) {
    this.blocks = blocks;
    this.shut = Array.from({ length: W * H }, (_, i) => {
      const p = spot(i);
      return blocks.some((b) => inside(b, p.x, p.z, 0.32));
    });
  }
  open(x, z) {
    return !this.blocks.some((b) => inside(b, x, z, 0.3));
  }
  /** Nothing in the way between two points. */
  clear(a, b) {
    const n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.2);
    for (let i = 1; i < n; i++) if (!this.open(a.x + ((b.x - a.x) * i) / n, a.z + ((b.z - a.z) * i) / n)) return false;
    return true;
  }
  /** Points to walk through, ending at `to`. */
  path(from, to) {
    if (this.clear(from, to)) return [to];
    const near = ({ x, z }) => {
        const [cx, cz] = cellOf(x, z);
        let best = -1,
          far = 1e9;
        for (let j = Math.max(0, cz - 3); j < Math.min(H, cz + 4); j++)
          for (let i = Math.max(0, cx - 3); i < Math.min(W, cx + 4); i++) {
            const k = j * W + i,
              p = spot(k),
              d = Math.hypot(p.x - x, p.z - z);
            if (!this.shut[k] && d < far) [best, far] = [k, d];
          }
        return best;
      },
      start = near(from),
      goal = near(to),
      came = new Int32Array(W * H).fill(-1);
    if (start < 0 || goal < 0) return [to];
    const list = [start];
    came[start] = start;
    for (let q = 0; q < list.length && came[goal] < 0; q++) {
      const k = list[q],
        cx = k % W,
        cz = Math.floor(k / W);
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
        const x = cx + dx,
          z = cz + dz,
          n = z * W + x;
        if (x < 0 || z < 0 || x >= W || z >= H || this.shut[n] || came[n] >= 0) continue;
        if (dx && dz && (this.shut[cz * W + x] || this.shut[z * W + cx])) continue;
        came[n] = k;
        list.push(n);
      }
    }
    if (came[goal] < 0) return [to];
    const way = [to];
    for (let k = goal; k !== start; k = came[k]) way.unshift(spot(k));
    // Cut the corners that can be cut.
    const out = [];
    let at = from;
    while (way.length) {
      let i = way.length - 1;
      while (i > 0 && !this.clear(at, way[i])) i--;
      at = way[i];
      out.push(at);
      way.splice(0, i + 1);
    }
    return out;
  }
}

// ---------------------------------------------------------------- the shop
export class Shop {
  constructor({ shop = 0, cash = 0, floor = 0, bought = [], paid = {} } = {}) {
    this.shop = Math.max(0, Math.floor(shop));
    this.price = priceIn(this.shop);
    this.cash = Math.max(0, cash);
    this.bought = new Set(PLAN.map((p) => p.id).filter((id) => bought.includes(id)));
    this.paid = {};
    for (const p of PLAN) if (paid[p.id] > 0) this.paid[p.id] = Math.min(costOf(p, this.shop) - 1, paid[p.id]);
    this.time = 0;
    this.boost = { cash: 0, turbo: 0 };
    this.events = [];
    this.piles = [
      { id: 'counter', x: 0.1, z: -2.6, n: Math.max(0, floor) },
      { id: 'drive', x: 4.3, z: -1.5, n: 0 },
      ...TABLES.map((t, i) => ({ id: `table${i + 1}`, x: t.x, z: t.z + 1.15, n: 0 })),
    ];
    this.ovens = OVENS.map((o) => ({ ...o, n: 3, t: 0 }));
    this.counter = { id: 'counter', x: COUNTER.x, z: COUNTER.z - 0.95, n: 0, max: 24 };
    this.drive = { id: 'drive', x: WINDOW.x - 1.05, z: WINDOW.z, n: 0, max: 16 };
    this.tables = TABLES.map((t, i) => ({ ...t, i, trash: 0, seats: [null, null] }));
    this.guests = [];
    this.cars = [];
    this.come = 0.5;
    this.comeCar = 2;
    this.serveT = 0;
    this.driveT = 0;
    this.streak = 0;
    this.lastServed = -99;
    this.served = 0;
    this.earned = 0;
    this.player = { x: 0.6, z: -3.4, dx: 0, dz: 0, holds: 'box', n: 0, t: 0, a: 0, moving: false };
    this.staff = [];
    this.done = false;
    this.rebuild();
    if (this.has('runner')) this.hire('runner');
    if (this.has('cleaner')) this.hire('cleaner');
    if (this.has('runner2')) this.hire('runner');
  }
  has(id) {
    return this.bought.has(id);
  }
  /** What the phone remembers. */
  save() {
    return { shop: this.shop, cash: Math.floor(this.cash), floor: Math.floor(this.piles.reduce((n, p) => n + p.n, 0)), bought: [...this.bought], paid: { ...this.paid } };
  }
  rebuild() {
    const b = [
      { x: 0, z: -7.4, w: 12, d: 0.6 },
      { x: -5.75, z: 0, w: 0.6, d: 18 },
      { x: 5.75, z: 0, w: 0.6, d: 18 },
      { ...COUNTER },
      { x: CHUTE.x, z: CHUTE.z, w: 1.3, d: 1 },
    ];
    OVENS.forEach((o, i) => (i === 0 || this.has('oven2')) && b.push({ x: o.x, z: o.z, w: 2, d: 1.5 }));
    TABLES.forEach((t, i) => this.has(`table${i + 1}`) && b.push({ x: t.x, z: t.z, w: 1.15, d: 1.15 }));
    this.floor = new Floor(b);
  }
  offers() {
    return PLAN.filter((p) => !this.has(p.id) && (p.id !== 'grand' || this.bought.size === PLAN.length - 1)).slice(0, OFFERS);
  }
  left(item) {
    return costOf(item, this.shop) - (this.paid[item.id] || 0);
  }
  progress() {
    return this.bought.size / PLAN.length;
  }
  capacity() {
    return 4 + (this.has('carry1') ? 3 : 0) + (this.has('carry2') ? 4 : 0) + (this.boost.turbo > 0 ? 5 : 0);
  }
  speed() {
    return 4 * (this.has('shoes') ? 1.22 : 1) * (this.boost.turbo > 0 ? 1.35 : 1);
  }
  hire(kind, time = Infinity) {
    this.staff.push({ kind, time, x: kind === 'cleaner' ? 3 : 0.8, z: -4.6, holds: 'box', n: 0, t: 0, a: 0, way: null, job: null, moving: false });
  }
  emit(type, data) {
    this.events.push({ type, ...data });
  }

  update(dt) {
    if (this.done) return;
    this.time += dt;
    for (const k in this.boost) this.boost[k] = Math.max(0, this.boost[k] - dt);
    this.bake(dt);
    this.walk(dt);
    this.handle(this.player, this.capacity(), dt);
    this.money(dt);
    this.pads(dt);
    for (const s of this.staff) this.work(s, dt);
    this.staff = this.staff.filter((s) => s.time > 0 || s.n > 0);
    this.visit(dt);
    this.drivers(dt);
  }

  bake(dt) {
    const every = this.has('heat') ? 0.95 : 1.55;
    this.ovens.forEach((o, i) => {
      if ((i && !this.has('oven2')) || o.n >= 14) return;
      if ((o.t += dt) >= every) {
        o.t = 0;
        o.n++;
        this.emit('baked', { oven: i });
      }
    });
  }
  /** The player walks where the thumb points and slides along walls. */
  walk(dt) {
    const p = this.player,
      l = Math.hypot(p.dx, p.dz);
    p.moving = l > 0.08;
    if (p.moving) {
      const v = (this.speed() * Math.min(1, l) * dt) / l;
      p.x += p.dx * v;
      p.z += p.dz * v;
      p.a = Math.atan2(p.dx, p.dz);
    }
    for (const b of this.floor.blocks) {
      const px = b.w / 2 + 0.3 - Math.abs(p.x - b.x),
        pz = b.d / 2 + 0.3 - Math.abs(p.z - b.z);
      if (px <= 0 || pz <= 0) continue;
      if (px < pz) p.x += p.x < b.x ? -px : px;
      else p.z += p.z < b.z ? -pz : pz;
    }
    p.x = Math.max(ROOM.left + 0.3, Math.min(ROOM.right - 0.3, p.x));
    p.z = Math.max(ROOM.back + 0.3, Math.min(ROOM.front, p.z));
  }

  /** Whoever stands next to something picks up or puts down, one box at a time. */
  handle(who, most, dt) {
    if ((who.t -= dt) > 0) return;
    const near = (o, r) => (who.x - o.x) ** 2 + (who.z - o.z) ** 2 < r * r,
      go = (type, data) => {
        who.t = 0.085;
        this.emit(type, { who, ...data });
      },
      kind = who.n ? who.holds : null;
    if (kind !== 'trash' && who.n < most)
      for (const [i, o] of this.ovens.entries())
        if (o.n > 0 && (i === 0 || this.has('oven2')) && near({ x: o.x, z: o.z + 1.3 }, 0.95) && who.takes !== 'trash') {
          o.n--;
          this.load(who, 'box');
          return go('take', { x: o.x, y: 0.9 + o.n * 0.13, z: o.z + 0.55 });
        }
    if (kind === 'box')
      for (const s of [this.counter, this.drive])
        if (s.n < s.max && (s !== this.drive || this.has('drive')) && near(s, 0.95)) {
          who.n--;
          s.n++;
          return go('give', { to: s.id });
        }
    if (kind !== 'box' && who.n < most && who.takes !== 'box')
      for (const t of this.tables)
        if (t.trash > 0 && near(t, 1.35)) {
          t.trash--;
          this.load(who, 'trash');
          if (!t.trash) this.emit('clean', { x: t.x, z: t.z });
          return go('take', { x: t.x, y: 0.95, z: t.z });
        }
    if (kind === 'trash' && near(CHUTE, 1.55)) {
      who.n--;
      return go('toss', {});
    }
  }
  load(who, kind) {
    who.n++;
    who.holds = kind;
  }
  money(dt) {
    const p = this.player;
    for (const m of this.piles) {
      if (m.n <= 0 || (p.x - m.x) ** 2 + (p.z - m.z) ** 2 > 1.45) continue;
      const got = Math.min(m.n, Math.max(1, Math.ceil((m.n * 7 + 60) * dt)));
      m.n -= got;
      this.cash += got;
      this.earned += got;
      this.emit('cash', { x: m.x, z: m.z, n: got, last: m.n <= 0 });
    }
  }
  pads(dt) {
    const p = this.player;
    this.on = null;
    for (const item of this.offers()) {
      if ((p.x - item.x) ** 2 + (p.z - item.z) ** 2 > 0.72) continue;
      this.on = item.id;
      const left = this.left(item),
        pay = Math.min(left, Math.floor(this.cash), Math.max(1, Math.ceil((costOf(item, this.shop) / 1.3) * dt)));
      if (pay <= 0) return;
      this.cash -= pay;
      this.paid[item.id] = (this.paid[item.id] || 0) + pay;
      this.emit('pay', { x: item.x, z: item.z });
      if (pay < left) return;
      delete this.paid[item.id];
      this.bought.add(item.id);
      this.rebuild();
      if (item.id.startsWith('runner')) this.hire('runner');
      if (item.id === 'cleaner') this.hire('cleaner');
      this.emit('bought', { item });
      if (item.id === 'grand') this.done = true;
      return;
    }
  }

  // -------------------------------------------------------------- staff
  /** Walks along `who.way`. True when it is there. */
  go(who, speed, dt) {
    let step = speed * dt;
    who.moving = false;
    while (who.way?.length && step > 0) {
      const to = who.way[0],
        dx = to.x - who.x,
        dz = to.z - who.z,
        d = Math.hypot(dx, dz);
      if (d > 0.01) who.a = Math.atan2(dx, dz);
      if (d > step) {
        who.x += (dx / d) * step;
        who.z += (dz / d) * step;
        who.moving = true;
        return false;
      }
      who.x = to.x;
      who.z = to.z;
      who.way.shift();
      step -= d;
      who.moving = true;
    }
    return !who.way?.length;
  }
  send(who, to) {
    who.way = this.floor.path(who, to);
    who.job = to;
  }
  work(s, dt) {
    s.time -= dt;
    const most = 4 + (this.has('carry2') ? 2 : 0);
    s.takes = s.kind === 'cleaner' ? 'trash' : 'box';
    this.handle(s, most, dt);
    if (!this.go(s, 2.7, dt)) return;
    const far = (a) => Math.hypot(a.x - s.x, a.z - s.z),
      dirty = this.tables.filter((t) => t.trash > 0).sort((a, b) => far(a) - far(b))[0];
    if (s.kind === 'cleaner') {
      const beside = (t) => ({ x: t.x + (t.x < 3 ? -0.95 : 0.02), z: t.z + (t.x < 3 ? 0 : -0.95) });
      if (s.n >= most || (s.n && !dirty)) {
        if (far(CHUTE) > 1.3) this.send(s, { x: CHUTE.x, z: CHUTE.z + 1 });
      } else if (dirty) {
        if (far(dirty) > 1.2) this.send(s, beside(dirty));
      } else if (far({ x: 3, z: -4.6 }) > 0.5) this.send(s, { x: 3, z: -4.6 });
      return;
    }
    const spots = this.has('drive') ? [this.counter, this.drive] : [this.counter],
      others = (o) => this.staff.filter((w) => w !== s && w.goal === o.id).length,
      // Bring boxes to the place that needs them most.
      need = spots.sort((a, b) => a.n / a.max + others(a) * 0.3 - (b.n / b.max + others(b) * 0.3))[0];
    if (s.n >= most || (s.n && s.wait > 1.4)) {
      if (s.goal !== need.id || far(need) > 0.6) {
        s.goal = need.id;
        this.send(s, { x: need.x, z: need.z });
      }
      if (far(need) < 0.7 && need.n >= need.max) s.wait = 2;
      return;
    }
    // Still putting boxes down.
    if (s.n && s.goal && far(this[s.goal]) < 0.9 && this[s.goal].n < this[s.goal].max) return;
    const ovens = this.ovens.filter((_, i) => !i || this.has('oven2')).sort((a, b) => b.n - a.n),
      at = this.ovens.find((o) => Math.hypot(o.x - s.x, o.z + 1.3 - s.z) < 0.6);
    s.goal = null;
    if (at && (at.n > 0 || s.n)) s.wait = (s.wait || 0) + dt;
    else {
      s.wait = 0;
      this.send(s, { x: ovens[0].x + 0.25, z: ovens[0].z + 1.35 });
    }
  }

  // -------------------------------------------------------------- guests
  visit(dt) {
    const line = this.guests.filter((g) => g.state === 'line');
    if ((this.come -= dt) <= 0 && line.length < 6) {
      const seats = this.bought.size;
      this.come = Math.max(1.5, 3.8 - seats * 0.17) * (0.8 + rnd() * 0.4);
      this.guests.push({ x: -2.6 + (rnd() - 0.5), z: 9.6, a: Math.PI, look: Math.floor(rnd() * 1e6), state: 'line', want: 1 + Math.floor(rnd() * Math.min(4, 2 + seats * 0.2)), got: 0, way: null, moving: false });
    }
    let i = 0;
    for (const g of this.guests) {
      if (g.state === 'line') {
        const to = queueAt(i);
        g.first = i++ === 0 && Math.hypot(g.x - to.x, g.z - to.z) < 0.2;
        g.way = [to];
        this.go(g, 3.1, dt);
        if (!g.moving) g.a = Math.PI;
      } else if (g.state === 'eat') {
        g.t -= dt;
        if (g.t > 0) continue;
        const t = this.tables[g.table];
        t.seats[g.seat] = null;
        t.trash += Math.min(3, g.want);
        const tip = this.pay(Math.ceil(g.want * this.price * 0.6), `table${g.table + 1}`);
        this.emit('tip', { x: t.x, z: t.z, n: tip });
        g.state = 'leave';
        g.way = this.floor.path(g, DOOR);
      } else if (this.go(g, 2.9, dt)) {
        if (g.state === 'sit') {
          g.state = 'eat';
          g.t = 6 + rnd() * 3;
          g.a = g.seat ? -Math.PI / 2 : Math.PI / 2;
        } else g.gone = true;
      }
    }
    this.guests = this.guests.filter((g) => !g.gone);
    this.serveT -= dt;
    const g = line[0];
    if (!g?.first || this.counter.n <= 0 || this.serveT > 0) return;
    this.serveT = this.has('register') ? 0.2 : 0.42;
    this.counter.n--;
    g.got++;
    this.emit('serve', { x: g.x, z: g.z });
    if (g.got < g.want) return;
    // Guests served quickly one after the other leave better tips.
    this.streak = this.time - this.lastServed < 7 ? Math.min(5, this.streak + 1) : 0;
    this.lastServed = this.time;
    this.served++;
    const n = this.pay(Math.round(g.want * this.price * (1 + this.streak * 0.1)), 'counter');
    this.emit('paid', { x: g.x, z: g.z, n, streak: this.streak });
    const free = this.tables.find((t) => this.has(`table${t.i + 1}`) && !t.trash && t.seats.includes(null));
    if (free) {
      g.state = 'sit';
      g.table = free.i;
      g.seat = free.seats.indexOf(null);
      free.seats[g.seat] = g;
      g.way = this.floor.path(g, { x: free.x + (g.seat ? 0.86 : -0.86), z: free.z });
    } else {
      g.state = 'leave';
      g.way = this.floor.path(g, DOOR);
    }
  }
  pay(n, pile) {
    const sum = Math.round(n * (this.boost.cash > 0 ? 2 : 1));
    this.piles.find((p) => p.id === pile).n += sum;
    return sum;
  }
  drivers(dt) {
    if (!this.has('drive')) return;
    if ((this.comeCar -= dt) <= 0 && this.cars.filter((c) => !c.served).length < 4) {
      this.comeCar = 6 + rnd() * 3;
      this.cars.push({ z: 17, look: Math.floor(rnd() * 1e6), want: 2 + Math.floor(rnd() * 4), got: 0, v: 0 });
    }
    let i = 0;
    for (const c of this.cars) {
      const to = c.served ? -26 : carAt(i++),
        gap = c.z - to,
        v = Math.min(8, Math.max(0, gap) * 2.4 + 0.2);
      c.v += (v - c.v) * Math.min(1, dt * 6);
      c.z = Math.max(to, c.z - c.v * dt);
      c.first = !c.served && i === 1 && gap < 0.15;
    }
    this.cars = this.cars.filter((c) => c.z > -25);
    this.driveT -= dt;
    const c = this.cars.find((k) => !k.served);
    if (!c?.first || this.drive.n <= 0 || this.driveT > 0) return;
    this.driveT = this.has('register') ? 0.22 : 0.4;
    this.drive.n--;
    c.got++;
    this.emit('serve', { x: LANE, z: c.z, car: true });
    if (c.got < c.want) return;
    c.served = true;
    this.served++;
    this.emit('paid', { x: LANE - 1, z: c.z, n: this.pay(Math.round(c.want * this.price * 1.5), 'drive'), streak: 0, car: true });
  }
}

/** Plays by itself: where the thumb should point now. */
export function bot(s, mind) {
  const p = s.player,
    far = (o) => Math.hypot(o.x - p.x, o.z - p.z),
    stay = (o, r) => {
      mind.to = { x: o.x, z: o.z, r };
    };
  const pad = s.offers().filter((o) => s.left(o) <= s.cash).sort((a, b) => far(a) - far(b))[0],
    pile = s.piles.filter((m) => m.n > 0 && (m.n > s.price * 3 || far(m) < 2.5)).sort((a, b) => far(a) - b.n / s.price / 4 - (far(b) - a.n / s.price / 4))[0],
    dirty = s.tables.filter((t) => t.trash > 0).sort((a, b) => far(a) - far(b))[0],
    kind = p.n ? p.holds : null,
    spots = s.has('drive') ? [s.counter, s.drive] : [s.counter],
    need = spots.sort((a, b) => a.n / a.max - b.n / b.max)[0],
    oven = s.ovens.filter((_, i) => !i || s.has('oven2')).sort((a, b) => b.n - a.n)[0],
    tray = { x: oven.x, z: oven.z + 1.25 };
  function steer() {
    if (far(mind.to) < mind.to.r) return [0, 0];
    const next = s.floor.path(p, mind.to)[0],
      d = Math.hypot(next.x - p.x, next.z - p.z) || 1;
    return [(next.x - p.x) / d, (next.z - p.z) / d];
  }
  // Finish going somewhere before thinking again.
  const busy = mind.to && far(mind.to) >= mind.to.r && s.time < mind.until;
  if (busy) return steer();
  mind.until = s.time + 4;
  if (pad) stay(pad, 0.4);
  else if (kind === 'trash') dirty && p.n < s.capacity() && far(dirty) < 3 ? stay(dirty, 1.2) : stay({ x: CHUTE.x, z: CHUTE.z + 1.1 }, 0.4);
  else if (pile && pile.n > s.price * 5) stay(pile, 0.5);
  else if (kind === 'box' && (p.n >= s.capacity() || (far(tray) < 1 && oven.n === 0) || far(need) < 1.2 || mind.bring)) {
    mind.bring = need.n < need.max;
    stay(need, 0.5);
  } else if (dirty && !p.n && s.counter.n > 3) stay(dirty, 1.2);
  else if (pile && s.counter.n > 2) stay(pile, 0.5);
  else stay(tray, 0.4);
  if (!p.n) mind.bring = false;
  return steer();
}
