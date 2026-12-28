// Chess: the rules, and an opponent that can think in small steps.
// Squares count from 0 (a1) to 63 (h8). Pieces are 1 to 6 for the light army
// and 9 to 14 for the dark one.
export const P = 1,
  N = 2,
  B = 3,
  R = 4,
  Q = 5,
  K = 6,
  KIND = ['', 'pawn', 'knight', 'bishop', 'rook', 'queen', 'king'],
  VALUE = [0, 100, 320, 330, 500, 900, 0],
  START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
  file = (s) => s & 7,
  rank = (s) => s >> 3,
  kind = (p) => p & 7,
  side = (p) => p >> 3, // 0 light, 1 dark
  name = (s) => 'abcdefgh'[file(s)] + (rank(s) + 1),
  square = (n) => 'abcdefgh'.indexOf(n[0]) + (n[1] - 1) * 8;
const LETTER = ' PNBRQK  pnbrqk',
  STEP = { 2: [[1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1], [-2, 1], [-1, 2]], 3: [[1, 1], [1, -1], [-1, 1], [-1, -1]], 4: [[1, 0], [-1, 0], [0, 1], [0, -1]] };
STEP[5] = STEP[6] = [...STEP[3], ...STEP[4]];
/** For every kind and square, the squares it reaches in each direction. */
const RAYS = {};
for (const k of [N, B, R, Q, K])
  RAYS[k] = Array.from({ length: 64 }, (_, s) =>
    STEP[k]
      .map(([dx, dy]) => {
        const ray = [];
        for (let x = file(s) + dx, y = rank(s) + dy; x >= 0 && x < 8 && y >= 0 && y < 8; x += dx, y += dy) {
          ray.push(y * 8 + x);
          if (k === N || k === K) break;
        }
        return ray;
      })
      .filter((r) => r.length),
  );
/** Which castling rights are left after a piece leaves or takes this square. */
const KEEP = new Uint8Array(64).fill(15);
for (const [s, v] of [[0, 13], [7, 14], [4, 12], [56, 7], [63, 11], [60, 3]]) KEEP[s] = v;
// Random numbers that name every position, to notice repetition.
let seed = 99;
const rnd = () => (seed = (seed * 16807) % 2147483647),
  ZOB = Array.from({ length: 15 }, () => Array.from({ length: 64 }, () => rnd() * 4194304 + rnd() % 4194304)),
  ZSIDE = rnd() * 4194304,
  mix = (a, b) => {
    // Exclusive or, for numbers of up to 53 bits.
    const h = 67108864;
    return ((Math.floor(a / h) ^ Math.floor(b / h)) >>> 0) * h + (((a % h) ^ (b % h)) >>> 0);
  };

// A move is one number: from, to, promotion kind, and a mark for special moves.
export const from = (m) => m & 63,
  to = (m) => (m >> 6) & 63,
  promo = (m) => (m >> 12) & 7,
  mark = (m) => m >> 15; // 1 castling, 2 en passant, 3 two squares
const move = (a, b, p = 0, k = 0) => a | (b << 6) | (p << 12) | (k << 15);

export class Board {
  constructor(fen = START) {
    const [rows, turn, rights, ep, half = 0] = fen.split(' ');
    this.at = new Uint8Array(64);
    rows.split('/').forEach((row, i) => {
      let x = 0;
      for (const c of row)
        if (c > '0' && c < '9') x += +c;
        else this.at[(7 - i) * 8 + x++] = LETTER.indexOf(c);
    });
    this.turn = turn === 'b' ? 1 : 0;
    this.rights = ['K', 'Q', 'k', 'q'].reduce((a, c, i) => a | (rights.includes(c) ? 1 << i : 0), 0);
    this.ep = ep === '-' ? -1 : square(ep);
    this.half = +half;
    this.kings = [this.at.indexOf(K), this.at.indexOf(K + 8)];
    this.past = [];
    this.key = this.turn ? ZSIDE : 0;
    for (let s = 0; s < 64; s++) if (this.at[s]) this.key = mix(this.key, ZOB[this.at[s]][s]);
  }
  /** Is this square attacked by that side? */
  hit(s, by) {
    return this.attackers(s, by, true).length > 0;
  }
  attackers(s, by, one = false) {
    const { at } = this,
      c = by << 3,
      out = [],
      x = file(s),
      y = s + (by ? 8 : -8);
    if (y >= 0 && y < 64) {
      if (x > 0 && at[y - 1] === P + c) out.push(y - 1);
      if (x < 7 && at[y + 1] === P + c) out.push(y + 1);
    }
    if (one && out.length) return out;
    for (const [k, l] of [[N, [N]], [B, [B, Q]], [R, [R, Q]], [K, [K]]])
      for (const ray of RAYS[k][s])
        for (const t of ray) {
          const p = at[t];
          if (!p) continue;
          if (side(p) === by && l.includes(kind(p))) {
            out.push(t);
            if (one) return out;
          }
          break;
        }
    return out;
  }
  check(who = this.turn) {
    return this.hit(this.kings[who], 1 - who);
  }
  /** Every move a piece can make, before asking whether the king is safe. */
  loose(takes = false) {
    const { at, turn } = this,
      c = turn << 3,
      up = turn ? -8 : 8,
      out = [];
    for (let s = 0; s < 64; s++) {
      const p = at[s];
      if (!p || side(p) !== turn) continue;
      const k = kind(p);
      if (k === P) {
        const last = rank(s) === (turn ? 1 : 6),
          add = (t, m = 0) => {
            if (last) for (const q of takes ? [Q] : [Q, R, B, N]) out.push(move(s, t, q));
            else out.push(move(s, t, 0, m));
          };
        if (!at[s + up] && (!takes || last)) {
          add(s + up);
          if (rank(s) === (turn ? 6 : 1) && !at[s + up * 2] && !takes) add(s + up * 2, 3);
        }
        for (const d of [-1, 1]) {
          const x = file(s) + d,
            t = s + up + d;
          if (x < 0 || x > 7) continue;
          if (at[t] && side(at[t]) !== turn) add(t);
          else if (t === this.ep) add(t, 2);
        }
        continue;
      }
      for (const ray of RAYS[k][s])
        for (const t of ray) {
          if (!at[t]) {
            if (!takes) out.push(move(s, t));
            continue;
          }
          if (side(at[t]) !== turn) out.push(move(s, t));
          break;
        }
      if (k === K && !takes && this.rights & (3 << (turn * 2)) && !this.check()) {
        const r = this.rights >> (turn * 2);
        if (r & 1 && !at[s + 1] && !at[s + 2] && at[s + 3] === R + c && !this.hit(s + 1, 1 - turn)) out.push(move(s, s + 2, 0, 1));
        if (r & 2 && !at[s - 1] && !at[s - 2] && !at[s - 3] && at[s - 4] === R + c && !this.hit(s - 1, 1 - turn)) out.push(move(s, s - 2, 0, 1));
      }
    }
    return out;
  }
  /** The moves that are allowed. */
  moves() {
    return this.loose().filter((m) => {
      const ok = this.make(m);
      this.undo();
      return ok;
    });
  }
  put(s, p) {
    if (this.at[s]) this.key = mix(this.key, ZOB[this.at[s]][s]);
    this.at[s] = p;
    if (p) this.key = mix(this.key, ZOB[p][s]);
  }
  /** Plays a move. False when it leaves the own king in check: then take it back. */
  make(m) {
    const { at, turn } = this,
      a = from(m),
      b = to(m),
      k = mark(m),
      p = at[a],
      up = turn ? -8 : 8,
      prey = k === 2 ? b - up : b;
    this.past.push([m, at[prey], this.rights, this.ep, this.half, this.key]);
    this.half = at[prey] || kind(p) === P ? 0 : this.half + 1;
    if (k === 2) this.put(prey, 0);
    this.put(a, 0);
    this.put(b, promo(m) ? promo(m) + (turn << 3) : p);
    if (k === 1) {
      const [r, t] = b > a ? [b + 1, b - 1] : [b - 2, b + 1];
      this.put(t, at[r]);
      this.put(r, 0);
    }
    if (kind(p) === K) this.kings[turn] = b;
    this.rights &= KEEP[a] & KEEP[b];
    this.ep = k === 3 ? a + up : -1;
    this.turn = 1 - turn;
    this.key = mix(this.key, ZSIDE);
    return !this.check(turn);
  }
  undo() {
    const [m, prey, rights, ep, half, key] = this.past.pop(),
      { at } = this,
      turn = 1 - this.turn,
      a = from(m),
      b = to(m),
      k = mark(m);
    at[a] = promo(m) ? P + (turn << 3) : at[b];
    at[b] = 0;
    at[k === 2 ? b - (turn ? -8 : 8) : b] = prey;
    if (k === 1) {
      const [r, t] = b > a ? [b + 1, b - 1] : [b - 2, b + 1];
      at[r] = at[t];
      at[t] = 0;
    }
    if (kind(at[a]) === K) this.kings[turn] = a;
    Object.assign(this, { rights, ep, half, key, turn });
    return m;
  }
  /** How often this position has been on the board before. */
  repeats() {
    let n = 0;
    for (let i = this.past.length - 2; i >= 0 && i >= this.past.length - this.half; i -= 2) if (this.past[i][5] === this.key) n++;
    return n;
  }
  /** Too few pieces left for a checkmate. */
  bare() {
    const l = [...this.at].filter((p) => p && kind(p) !== K);
    return l.length === 0 || (l.length === 1 && [N, B].includes(kind(l[0])));
  }
  /** 'mate', 'stalemate', 'draw', or nothing while the game goes on. */
  end() {
    if (!this.moves().length) return this.check() ? 'mate' : 'stalemate';
    return this.half >= 100 || this.repeats() >= 2 || this.bare() ? 'draw' : '';
  }
}

// ---------------------------------------------------------------- the opponent
// What a square is worth to each kind, seen from the light side, first row first.
const row = (s) => s.split(' ').map(Number),
  PLACE = {
    1: row('0 0 0 0 0 0 0 0 5 10 10 -20 -20 10 10 5 5 -5 -10 0 0 -10 -5 5 0 0 0 22 22 0 0 0 5 5 10 26 26 10 5 5 12 12 20 30 30 20 12 12 50 50 50 50 50 50 50 50 0 0 0 0 0 0 0 0'),
    2: row('-50 -40 -30 -30 -30 -30 -40 -50 -40 -20 0 5 5 0 -20 -40 -30 5 10 15 15 10 5 -30 -30 0 15 20 20 15 0 -30 -30 5 15 20 20 15 5 -30 -30 0 10 15 15 10 0 -30 -40 -20 0 0 0 0 -20 -40 -50 -40 -30 -30 -30 -30 -40 -50'),
    3: row('-20 -10 -10 -10 -10 -10 -10 -20 -10 5 0 0 0 0 5 -10 -10 10 10 10 10 10 10 -10 -10 0 10 10 10 10 0 -10 -10 5 5 10 10 5 5 -10 -10 0 5 10 10 5 0 -10 -10 0 0 0 0 0 0 -10 -20 -10 -10 -10 -10 -10 -10 -20'),
    4: row('0 0 0 5 5 0 0 0 -5 0 0 0 0 0 0 -5 -5 0 0 0 0 0 0 -5 -5 0 0 0 0 0 0 -5 -5 0 0 0 0 0 0 -5 -5 0 0 0 0 0 0 -5 5 10 10 10 10 10 10 5 0 0 0 0 0 0 0 0'),
    5: row('-20 -10 -10 -5 -5 -10 -10 -20 -10 0 5 0 0 0 0 -10 -10 5 5 5 5 5 0 -10 0 0 5 5 5 5 0 -5 -5 0 5 5 5 5 0 -5 -10 0 5 5 5 5 0 -10 -10 0 0 0 0 0 0 -10 -20 -10 -10 -5 -5 -10 -10 -20'),
    6: row('20 30 10 0 0 10 30 20 20 20 0 0 0 0 20 20 -10 -20 -20 -20 -20 -20 -20 -10 -20 -30 -30 -40 -40 -30 -30 -20 -30 -40 -40 -50 -50 -40 -40 -30 -30 -40 -40 -50 -50 -40 -40 -30 -30 -40 -40 -50 -50 -40 -40 -30 -30 -40 -40 -50 -50 -40 -40 -30'),
  },
  MIDDLE = Array.from({ length: 64 }, (_, s) => 30 - 10 * (Math.abs(file(s) - 3.5) + Math.abs(rank(s) - 3.5)));
/** How good the position is for the side to move, in hundredths of a pawn. */
export function score(b) {
  let v = 0,
    big = 0;
  const { at } = b;
  for (let s = 0; s < 64; s++) if (at[s] && kind(at[s]) > P && kind(at[s]) < K) big += VALUE[kind(at[s])];
  const late = big < 2600;
  for (let s = 0; s < 64; s++) {
    const p = at[s];
    if (!p) continue;
    const k = kind(p),
      w = side(p) ? s ^ 56 : s,
      x = VALUE[k] + (k === K && late ? MIDDLE[s] : k === P && late ? PLACE[1][w] + rank(w) * 8 : PLACE[k][w]);
    v += side(p) ? -x : x;
  }
  if (late && Math.abs(v) > 300) {
    // Won endings: drive the lonely king to the edge, and come closer.
    const [l, d] = b.kings,
      lose = v > 0 ? d : l,
      near = 14 - Math.abs(file(l) - file(d)) - Math.abs(rank(l) - rank(d));
    v += Math.sign(v) * (near * 5 - MIDDLE[lose] * 1.2);
  }
  return b.turn ? -v : v;
}
const order = (b, l, first) => {
  const w = new Map(l.map((m) => [m, m === first ? 1e6 : b.at[to(m)] ? 1e4 + VALUE[kind(b.at[to(m)])] * 10 - VALUE[kind(b.at[from(m)])] : promo(m) ? 9e3 : 0]));
  return l.sort((x, y) => w.get(y) - w.get(x));
};
const MATE = 30000;
/**
 * Looks for a good move. It is a generator, so the game can let it think a few
 * milliseconds per picture: call next() until done, the value is the move.
 * `slip` is the chance to overlook something, for friendly opponents.
 */
export function* think(b, { depth = 3, nodes = 60000, slip = 0, spread = 0 }, rand = Math.random) {
  let count = 0;
  function* quiet(a, z, ply) {
    if (++count % 400 === 0) yield;
    const stand = score(b);
    if (stand >= z || ply > 6) return stand;
    a = Math.max(a, stand);
    for (const m of order(b, b.loose(true))) {
      if (stand + VALUE[kind(b.at[to(m)])] + 200 < a && !promo(m)) continue;
      const v = b.make(m) ? -(yield* quiet(-z, -a, ply + 1)) : -Infinity;
      b.undo();
      if (v >= z) return v;
      a = Math.max(a, v);
    }
    return a;
  }
  function* deep(d, a, z, ply) {
    if (++count % 400 === 0) yield;
    if (b.half >= 100 || b.repeats()) return 0;
    const check = b.check();
    if (check && ply < 12) d++;
    if (d <= 0) return yield* quiet(a, z, 0);
    let any = false,
      best = -Infinity;
    for (const m of order(b, b.loose())) {
      if (!b.make(m)) {
        b.undo();
        continue;
      }
      any = true;
      const v = -(yield* deep(d - 1, -z, -a, ply + 1));
      b.undo();
      best = Math.max(best, v);
      a = Math.max(a, v);
      if (a >= z || count > nodes * 1.5) break;
    }
    return any ? best : check ? ply - MATE : 0;
  }
  const list = b.moves();
  if (list.length < 2) return list[0];
  let found = list.map((m) => ({ m, v: 0 }));
  for (let d = 1; d <= depth && count < nodes; d++) {
    const now = [];
    let best = -Infinity;
    order(b, list, found[0].m);
    for (const m of list) {
      b.make(m);
      // Moves within `spread` need their true value, the others only "worse".
      const v = -(yield* deep(d - 1, -Infinity, -(best - spread - 1), 1));
      b.undo();
      now.push({ m, v });
      best = Math.max(best, v);
      if (count > nodes) break;
    }
    // A search that was cut short only counts when it looked at the best move first.
    if (now.length === list.length || now.length > 3) found = now.sort((x, y) => y.v - x.v);
    if (found[0].v > MATE - 50) break;
  }
  if (rand() < slip && found[0].v < MATE - 50) {
    // Overlooks something, but does not give up on purpose.
    const soft = found.filter((f) => f.v > found[0].v - 350);
    return soft[Math.floor(rand() * soft.length)].m;
  }
  const near = found.filter((f) => f.v >= found[0].v - spread);
  return near[Math.floor(rand() * near.length)].m;
}
/** Thinks without a break. */
export function choose(b, o, rand) {
  const g = think(b, o, rand);
  for (;;) {
    const r = g.next();
    if (r.done) return r.value;
  }
}

// ---------------------------------------------------------------- the career of the player
export const RIVALS = [
    { name: 'Pip the Page', brain: { depth: 1, slip: 0.6, spread: 60 }, prize: 60, place: 0, says: 'Is this a game? I just carry the helmets.' },
    { name: 'Old Marta', brain: { depth: 1, slip: 0.35, spread: 40 }, prize: 90, place: 0, says: 'I sell onions. And I flatten kings.' },
    { name: 'Bram Two-Beers', brain: { depth: 2, slip: 0.35, spread: 40 }, prize: 130, place: 0, says: 'Hic! Which army is mine again?' },
    { name: 'Sister Olwen', brain: { depth: 2, slip: 0.18, spread: 25 }, prize: 180, place: 1, says: 'I shall pray for your pawns.' },
    { name: 'Captain Rusk', brain: { depth: 2, slip: 0.06, spread: 15 }, prize: 240, place: 1, says: 'My lines do not break.' },
    { name: 'The Widow Vane', brain: { depth: 3, slip: 0.12, spread: 15, nodes: 60000 }, prize: 320, place: 1, says: 'Four kings knelt here. You look tired already.' },
    { name: 'Baron Skarn', brain: { depth: 3, slip: 0.02, spread: 8, nodes: 90000 }, prize: 420, place: 2, says: 'I have already seen how this ends.' },
    { name: 'The Hollow King', brain: { depth: 5, slip: 0, spread: 3, nodes: 160000 }, prize: 600, place: 2, says: 'Kneel. It saves time.' },
  ],
  ARMIES = {
    ivory: { name: 'Ivory Guard', cloth: '#b9ab8d', trim: '#9a7a3a', cost: 0 },
    forest: { name: 'Greenwood', cloth: '#4e6b48', trim: '#a98a45', cost: 300 },
    river: { name: 'River Blues', cloth: '#41668c', trim: '#b9b4a4', cost: 600 },
    sun: { name: 'Sun Legion', cloth: '#b07a28', trim: '#e4d3a2', cost: 1100 },
    frost: { name: 'Frost Court', cloth: '#a9c1cc', trim: '#5c7f9a', cost: 1800 },
  },
  BOUNTY = [0, 2, 6, 6, 10, 18, 0];
/** What is saved on the phone. */
export class Career {
  constructor(s = {}) {
    this.s = { coins: 0, step: 0, wins: 0, played: 0, takes: 0, armies: ['ivory'], army: 'ivory', undos: 3, hints: 3, game: null, ...s };
  }
  get rival() {
    return RIVALS[Math.min(this.s.step, RIVALS.length - 1)];
  }
  /** The match is over: `won` is 1, 0.5 or 0. Returns the coins. */
  finish(won, taken, index = this.s.step) {
    const { s } = this,
      r = RIVALS[Math.min(index, RIVALS.length - 1)],
      loot = taken.reduce((a, k) => a + BOUNTY[k], 0),
      prize = won === 1 ? r.prize : won ? Math.round(r.prize / 3) : 0;
    s.coins += loot + prize;
    s.played++;
    s.game = null;
    const fresh = won === 1 && index >= s.step;
    if (won === 1) s.wins++;
    if (fresh) s.step++;
    return { coins: loot + prize, loot, prize, fresh };
  }
  buyArmy(k) {
    const { s } = this;
    if (!s.armies.includes(k)) {
      if (s.coins < ARMIES[k].cost) return false;
      s.coins -= ARMIES[k].cost;
      s.armies.push(k);
    }
    s.army = k;
    return true;
  }
}
