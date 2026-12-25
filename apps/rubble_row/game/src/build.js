// Everything that can be built, block by block.
import * as W from './core.js';
const { World, NX, NZ, NY, dice, at, inside, BRICK, CONCRETE, GLASS, PLASTER, STEEL, WOOD, SLAB, BARREL, TILE, SAFE, STONE } = W;
const M = NX / 2; // the middle

/** Paints a storey building. `skin(side, i, y, n)` can change single wall blocks. */
function storeys(w, R, { x = 0, z = 0, w: a = 10, d: b = 10, floors = 4, y0 = 0, wall = BRICK, tint = 0, win = 2, post = CONCRETE, open = false, own = 0, roof = true, room = 4, trim = 4, h = 3 } = {}) {
  const X = M + x - (a >> 1),
    Z = M + z - (b >> 1),
    H = floors * h;
  for (let y = 0; y < H; y++)
    for (let i = 0; i < a; i++)
      for (let k = 0; k < b; k++) {
        const ex = i === 0 || i === a - 1,
          ez = k === 0 || k === b - 1,
          top = y % h === h - 1;
        let t = 0,
          c = tint;
        if (ex || ez) {
          const n = ex ? k : i,
            len = ex ? b : a,
            corner = (ex && ez) || n === 0,
            pier = Math.min(n, len - 1 - n) % win === 0;
          if (open) t = top ? CONCRETE : corner || Math.min(n, len - 1 - n) % 3 === 0 ? post : 0;
          else if (y % h === 1 && !pier && !corner) t = GLASS;
          else t = corner ? post : wall;
          if (top || corner) c = trim;
          if (y === 0 && ez && k === 0 && Math.abs(n - len / 2) < 1 && !corner) t = open ? t : WOOD; // the door
        } else if (top) (t = SLAB), (c = 4);
        else if (i % room === 0 && k % room === 0) (t = post), (c = 4);
        if (t) w.set(X + i, y0 + y, Z + k, t, c, own);
      }
  if (roof)
    for (let i = 0; i < a; i++)
      for (let k = 0; k < b; k++) if (i === 0 || k === 0 || i === a - 1 || k === b - 1) w.set(X + i, y0 + H, Z + k, open ? CONCRETE : wall, trim, own);
  return { X, Z, H: y0 + H, a, b, h, y0, floors };
}
/** Barrels and safes on the floors. */
function hide(w, R, r, barrels, safes, own = 0) {
  for (let n = 0, tries = 0; n < barrels + safes && tries < 300; tries++) {
    const f = Math.floor(R() * r.floors),
      x = r.X + 1 + Math.floor(R() * (r.a - 2)),
      z = r.Z + 1 + Math.floor(R() * (r.b - 2)),
      y = r.y0 + f * r.h;
    if (w.type[at(x, y, z)] || (y && !w.type[at(x, y - 1, z)])) continue;
    w.set(x, y, z, n < barrels ? BARREL : SAFE, 0, own);
    n++;
  }
}
function round(w, { x = 0, z = 0, r = 3, y0 = 0, y1 = 20, type = BRICK, tint = 0, band = 0, slim = 0, wall = 1.1, own = 0, floor = 0 }) {
  for (let y = y0; y < y1; y++) {
    const q = r - slim * ((y - y0) / (y1 - y0));
    for (let i = -Math.ceil(r); i <= r + 1; i++)
      for (let k = -Math.ceil(r); k <= r + 1; k++) {
        const d = Math.hypot(i, k);
        if (d > q + 0.35) continue;
        const ring = d > q - wall + 0.35;
        if (ring) w.set(M + x + i, y, M + z + k, type, band && Math.floor(y / band) % 2 ? 5 : tint, own);
        else if (floor && (y - y0) % floor === floor - 1) w.set(M + x + i, y, M + z + k, SLAB, 4, own);
      }
  }
}
function gable(w, { X, Z, H, a, b }, type = TILE, tint = 6, own = 0) {
  for (let l = 0; l <= Math.ceil(b / 2); l++)
    for (let i = -1; i <= a; i++) {
      const lo = Z - 1 + l,
        hi = Z + b - l;
      if (lo > hi) break;
      w.set(X + i, H + l, lo, type, tint, own);
      w.set(X + i, H + l, hi, type, tint, own);
      if (lo + 1 < hi) w.set(X + i, H + l, lo + 1, type, tint, own), w.set(X + i, H + l, hi - 1, type, tint, own);
      if (i === 0 || i === a - 1) for (let z = lo + 1; z < hi; z++) w.set(X + i, H + l, z, PLASTER, 1, own);
    }
}

/** The jobs. `n` makes them bigger. */
export const PLANS = {
  house: (w, R, n) => {
    const r = storeys(w, R, { w: 9 + n, d: 8, floors: 2, tint: Math.floor(R() * 3), roof: false, win: 2 });
    gable(w, r);
    hide(w, R, r, 1, 1);
  },
  chimney: (w, R, n) => {
    round(w, { r: 3, y1: 22 + n * 3, slim: 1, band: 5, wall: 1.2 });
    const r = storeys(w, R, { x: 7, w: 7, d: 8, floors: 1, h: 4, wall: BRICK, tint: 1 });
    hide(w, R, r, 2, 1);
  },
  block: (w, R, n) => hide(w, R, storeys(w, R, { w: 11, d: 9, floors: 5 + n, wall: [BRICK, PLASTER][n % 2], tint: Math.floor(R() * 4) }), 3, 1),
  office: (w, R, n) => hide(w, R, storeys(w, R, { w: 10, d: 10, floors: 7 + n, wall: CONCRETE, post: CONCRETE, win: 4, tint: 4, trim: 7 }), 3, 2),
  depot: (w, R, n) => {
    const r = storeys(w, R, { w: 16, d: 11 + n, floors: 1, h: 5, wall: PLASTER, post: STEEL, tint: 3, win: 3, room: 5 });
    round(w, { x: -4, r: 1.6, y0: r.H, y1: r.H + 5, type: BRICK, tint: 0 });
    hide(w, R, r, 5 + n, 1);
  },
  tank: (w, R, n) => {
    const h = 9 + n * 2;
    for (const i of [-3, 3])
      for (const k of [-3, 3]) {
        for (let y = 0; y < h; y++) for (const [p, q] of [[0, 0], [Math.sign(i), 0]]) w.set(M + i + (y < 2 ? p : 0), y, M + k + q, STEEL, 0);
      }
    for (const y of [Math.floor(h / 2), h - 1])
      for (let i = -3; i <= 3; i++) for (const k of [-3, 3]) w.set(M + i, y, M + k, STEEL, 0), w.set(M + k, y, M + i, STEEL, 0);
    for (let i = -3; i <= 3; i++) for (let k = -3; k <= 3; k++) w.set(M + i, h, M + k, STEEL, 0);
    round(w, { r: 4, y0: h + 1, y1: h + 7, type: WOOD, tint: 0, floor: 6 });
    round(w, { r: 3, y0: h + 7, y1: h + 8, type: TILE, tint: 6, floor: 1 });
    round(w, { r: 1.4, y0: h + 8, y1: h + 9, type: TILE, tint: 6, floor: 1 });
  },
  silos: (w, R, n) => {
    for (const x of [-7, 0, 7]) round(w, { x, r: 3, y1: 13 + n + (x ? 0 : 3), type: x ? CONCRETE : STEEL, tint: 4, band: 5, floor: 7 });
    for (const x of [-7, 0, 7]) round(w, { x, r: 3, y0: 13 + n + (x ? 0 : 3), y1: 14 + n + (x ? 0 : 3), type: TILE, tint: 7, floor: 1 });
    for (let x = -4; x <= 4; x++) if (Math.abs(x) > 3) for (const z of [0, 1]) w.set(M + x, 11, M + z, STEEL, 0);
    hide(w, R, { X: M - 9, Z: M - 2, a: 5, b: 5, floors: 1, h: 3, y0: 0 }, 1, 0);
    w.set(M, 0, M, BARREL);
    w.set(M + 7, 0, M, SAFE);
  },
  clock: (w, R, n) => {
    const r = storeys(w, R, { w: 7, d: 7, floors: 6 + n, wall: STONE, post: STONE, tint: 0, win: 3, room: 9, roof: false });
    for (let s = 0; s < 5; s++) {
      const e = 7 - s * 2 + 2,
        o = M - 3 + s - 1;
      for (let i = 0; i < e; i++) for (let k = 0; k < e; k++) if (i < 2 || k < 2 || i > e - 3 || k > e - 3 || !s) w.set(o + i, r.H + s, o + k, s ? TILE : CONCRETE, s ? 6 : 4);
    }
    const y = r.H - 3;
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const s of [-3, 3]) w.set(M + i, y + j, M + s, GLASS, 3), w.set(M + s, y + j, M + i, GLASS, 3);
    hide(w, R, storeys(w, R, { x: 8, w: 9, d: 7, floors: 2, wall: STONE, post: STONE, tint: 1 }), 2, 1);
  },
  parking: (w, R, n) => hide(w, R, storeys(w, R, { w: 15, d: 12, floors: 4 + n, open: true, room: 4, tint: 4, roof: true }), 5, 1),
  bridge: (w, R, n) => {
    const h = 9 + n;
    for (const x of [-13, 0, 13])
      for (let i = -1; i <= 1; i++)
        for (let k = -2; k <= 2; k++) for (let y = 0; y < h; y++) w.set(M + x + i, y, M + k, STONE, x ? 0 : 1);
    for (const c of [-6.5, 6.5])
      for (let i = -6; i <= 6; i++) {
        const top = h - 1 - Math.round((1 - Math.sqrt(Math.max(0, 1 - (i / 6.6) ** 2))) * 6);
        for (let y = top; y < h; y++) for (let k = -2; k <= 2; k++) w.set(M + Math.floor(c + i + 0.5), y, M + k, BRICK, 0);
      }
    for (let x = -15; x <= 15; x++)
      for (let k = -3; k <= 3; k++) w.set(M + x, h, M + k, Math.abs(k) === 3 ? STONE : CONCRETE, 4), Math.abs(k) === 3 && w.set(M + x, h + 1, M + k, STONE, 0);
  },
  tower: (w, R, n) => {
    const r = storeys(w, R, { w: 11, d: 11, floors: 3, wall: STONE, post: CONCRETE, tint: 1, win: 3 }),
      q = storeys(w, R, { w: 7, d: 7, y0: r.H, floors: 5 + n, wall: PLASTER, tint: 2, win: 2, room: 3 });
    hide(w, R, r, 3, 1);
    hide(w, R, q, 2, 1);
  },
  lighthouse: (w, R, n) => {
    round(w, { r: 4, y1: 18 + n * 2, slim: 1.2, band: 4, type: PLASTER, tint: 1, wall: 1.3, floor: 6 });
    const y = 18 + n * 2;
    round(w, { r: 4, y0: y, y1: y + 1, type: CONCRETE, tint: 4, floor: 1 });
    round(w, { r: 2, y0: y + 1, y1: y + 4, type: GLASS, tint: 3 });
    round(w, { r: 3, y0: y + 4, y1: y + 5, type: TILE, tint: 6, floor: 1 });
    round(w, { r: 1.4, y0: y + 5, y1: y + 6, type: TILE, tint: 6, floor: 1 });
    w.set(M, 0, M, SAFE);
  },
  fort: (w, R, n) => {
    const e = 9;
    for (const x of [-e, e]) for (const z of [-7, 7]) round(w, { x, z, r: 3, y1: 11 + n, type: STONE, tint: 0, floor: 5 });
    for (let i = -e + 3; i <= e - 3; i++)
      for (const z of [-7, 7]) for (let y = 0; y < 7; y++) if (!(z < 0 && Math.abs(i) < 2 && y < 4)) w.set(M + i, y, M + z, STONE, 1), w.set(M + i, y, M + z + Math.sign(z), STONE, 1);
    for (let i = -4; i <= 4; i++) for (const x of [-e, e]) for (let y = 0; y < 7; y++) w.set(M + x, y, M + i, STONE, 1);
    hide(w, R, storeys(w, R, { w: 7, d: 5, floors: 4, wall: STONE, post: STONE, tint: 1, win: 3 }), 3, 2);
  },
  duo: (w, R, n) => {
    for (const x of [-7, 6]) hide(w, R, storeys(w, R, { x, w: 8, d: 8, floors: 4 + n + (x > 0 ? 2 : 0), wall: BRICK, tint: x > 0 ? 2 : 0 }), 2, 1);
    for (let x = -3; x < 2; x++) for (const z of [-1, 0, 1]) w.set(M + x, 8, M + z, STEEL, 0), z || w.set(M + x, 9, M + z, GLASS, 0);
  },
};
export const NAMES = {
  house: 'Old House',
  chimney: 'Brick Chimney',
  block: 'Apartment Block',
  office: 'Empty Office',
  depot: 'Paint Depot',
  tank: 'Water Tank',
  silos: 'Grain Silos',
  clock: 'Clock Tower',
  parking: 'Car Park',
  bridge: 'Stone Bridge',
  tower: 'Grand Hotel',
  lighthouse: 'Old Lighthouse',
  fort: 'Ruined Fort',
  duo: 'Linked Houses',
};
/** What has to stay: small things next to the job. */
export const GUARDS = {
  cottage: (w, R, x, z, own) => gable(w, storeys(w, R, { x, z, w: 6, d: 6, floors: 1, wall: PLASTER, tint: 1, roof: false, own, room: 9 }), TILE, 7, own),
  statue: (w, R, x, z, own) => {
    for (let i = -1; i <= 1; i++) for (let k = -1; k <= 1; k++) for (let y = 0; y < 2; y++) w.set(M + x + i, y, M + z + k, STONE, 0, own);
    for (let y = 2; y < 7; y++) w.set(M + x, y, M + z, STEEL, 8, own);
    for (const i of [-1, 1]) w.set(M + x + i, 5, M + z, STEEL, 8, own);
    w.set(M + x + 1, 6, M + z, STEEL, 8, own);
  },
  glasshouse: (w, R, x, z, own) => {
    for (let i = -3; i <= 3; i++)
      for (let k = -2; k <= 2; k++)
        for (let y = 0; y < 4; y++) {
          const e = Math.abs(i) === 3 || Math.abs(k) === 2;
          if (e || y === 3) w.set(M + x + i, y, M + z + k, (Math.abs(i) === 3 && Math.abs(k) === 2) || (y === 3 && e) ? STEEL : GLASS, 0, own);
        }
  },
};

// kind, size, [dynamite, balls, rockets], goal in %, place, how hard its feet work, guards [kind, x, z]
const J = (plan, n, [tnt, ball, rocket], goal, place = 0, load = 0.4, guards = []) => ({ plan, n, kit: { tnt, ball, rocket }, goal, place, load, guards });
export const JOBS = [
  J('house', 0, [5, 0, 0], 50, 0, 0.62),
  J('tank', 0, [3, 0, 0], 70),
  J('chimney', 0, [0, 2, 0], 50, 0, 0.45),
  J('block', 0, [4, 0, 0], 60),
  J('depot', 0, [4, 2, 0], 65, 0, 0.5),
  J('lighthouse', 0, [2, 1, 0], 65, 1, 0.34),
  J('clock', 0, [5, 1, 0], 60, 0, 0.46, [['cottage', -14, 2]]),
  J('silos', 0, [4, 0, 2], 60, 0, 0.42),
  J('tower', 0, [4, 0, 1], 60, 0),
  J('block', 1, [3, 1, 0], 65, 1, 0.42, [['statue', 0, -14]]),
  J('chimney', 1, [2, 1, 1], 58, 1, 0.4, [['cottage', -13, 0]]),
  J('parking', 0, [5, 1, 1], 60, 1, 0.62),
  J('bridge', 0, [2, 0, 2], 60, 1, 0.32),
  J('duo', 0, [5, 1, 0], 60, 1),
  J('fort', 0, [8, 1, 2], 40, 1, 0.7),
  J('office', 0, [4, 1, 0], 65, 2, 0.4, [['glasshouse', 13, 4]]),
  J('tank', 2, [1, 1, 1], 72, 2, 0.32, [['cottage', 13, 0]]),
  J('depot', 2, [5, 1, 2], 65, 2, 0.55, [['statue', -14, -6]]),
  J('house', 2, [2, 1, 1], 62, 2, 0.45),
  J('tower', 0, [3, 1, 0], 70, 2, 0.4, [['glasshouse', 0, 13]]),
  J('clock', 1, [4, 0, 1], 65, 2, 0.4, [['glasshouse', -13, 3]]),
  J('block', 3, [3, 0, 1], 70, 2, 0.4, [['cottage', 14, 3]]),
  J('silos', 2, [4, 1, 1], 62, 2, 0.4, [['statue', 0, -12]]),
  J('lighthouse', 2, [0, 1, 2], 66, 3, 0.36, [['cottage', 13, 2]]),
  J('office', 1, [4, 0, 1], 70, 3, 0.4, [['cottage', -14, 0]]),
  J('parking', 1, [6, 1, 1], 62, 3, 0.66, [['glasshouse', 0, -13]]),
  J('chimney', 3, [2, 1, 1], 66, 3, 0.38, [['cottage', -13, -3], ['statue', 0, 13]]),
  J('duo', 1, [5, 0, 1], 62, 3, 0.4, [['statue', 0, 12]]),
  J('bridge', 2, [1, 0, 2], 62, 3, 0.32, [['cottage', 7, 12]]),
  J('fort', 2, [9, 1, 2], 48, 3, 0.7),
];
/** The job with this number. After the list they never end. */
export function job(n) {
  if (n < JOBS.length) return JOBS[n];
  const R = dice(n * 7919 + 13),
    b = JOBS[4 + Math.floor(R() * (JOBS.length - 4))],
    size = b.n + (b.n < 2 ? Math.floor(R() * 2) : 0);
  return { ...b, n: size, place: Math.floor(R() * 4), goal: Math.min(75, b.goal + Math.floor(R() * 6)) };
}
export function site(n, j = job(n)) {
  const w = new World(n * 101 + 7),
    R = dice(n * 31 + 5);
  PLANS[j.plan](w, R, j.n);
  j.guards.forEach(([k, x, z], i) => GUARDS[k](w, R, x, z, i + 1));
  w.job = j;
  return w.ready(j.load);
}
export { inside, NX, NY, NZ };
