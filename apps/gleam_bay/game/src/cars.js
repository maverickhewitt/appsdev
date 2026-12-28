// Cars, made from a few curves. One unit is a metre, the front looks to +z.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { canvas, noise } from './textures.js';
import { dice } from './wash.js';

const PI = Math.PI,
  V = (x, y, z) => new THREE.Vector3(x, y, z),
  lerp = (a, b, t) => a + (b - a) * t,
  clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)),
  soft = (a, b, v) => ((v = clamp((v - a) / (b - a))), v * v * (3 - 2 * v));

/** A curve through [z, value] points with rounded corners. */
function curve(pts, round = 0.14) {
  const line = (z) => {
    if (z <= pts[0][0]) return pts[0][1];
    for (let i = 1; i < pts.length; i++) if (z <= pts[i][0]) return lerp(pts[i - 1][1], pts[i][1], (z - pts[i - 1][0]) / (pts[i][0] - pts[i - 1][0] || 1e-6));
    return pts[pts.length - 1][1];
  };
  return (z) => {
    let s = 0;
    for (let i = -4; i <= 4; i++) s += line(z + (i / 4) * round) * (5 - Math.abs(i));
    return s / 25;
  };
}

// L length, W half width, y0 floor, belt and top along z, roof: half width up there,
// ws/rw: front and rear window along z, panes: side windows, doors: along z.
export const TYPES = {
  hatch: {
    name: 'Hatchback',
    L: 3.9,
    W: 0.86,
    y0: 0.2,
    wheel: [0.31, -1.22, 1.24],
    belt: [[-1.95, 0.93], [-0.5, 0.9], [0.9, 0.86], [1.95, 0.74]],
    top: [[-1.95, 1.05], [-1.86, 1.2], [-1.6, 1.43], [-1.1, 1.5], [0.15, 1.49], [0.92, 1.0], [1.05, 0.96], [1.7, 0.86], [1.95, 0.76]],
    roof: 0.6,
    ws: [0.2, 0.98],
    back: [1.0, 1.4],
    panes: [[-1.42, -0.82], [-0.76, 0.02], [0.08, 0.72]],
    doors: [[-0.79, 0.05], [0.05, 0.98]],
    round: 0.16,
  },
  saloon: {
    name: 'Saloon',
    L: 4.6,
    W: 0.9,
    y0: 0.2,
    wheel: [0.33, -1.42, 1.42],
    belt: [[-2.3, 0.9], [-0.8, 0.92], [0.8, 0.88], [2.3, 0.72]],
    top: [[-2.3, 0.9], [-2.1, 1.0], [-1.55, 1.02], [-0.95, 1.4], [-0.6, 1.45], [0.2, 1.44], [0.95, 0.99], [1.1, 0.95], [1.95, 0.86], [2.3, 0.74]],
    roof: 0.6,
    ws: [0.26, 1.02],
    rw: [-1.52, -0.92],
    panes: [[-1.15, -0.45], [-0.38, 0.36], [0.42, 0.78]],
    doors: [[-1.12, -0.4], [-0.4, 0.66]],
    round: 0.18,
  },
  pickup: {
    name: 'Pickup truck',
    L: 4.8,
    W: 0.95,
    y0: 0.34,
    wheel: [0.39, -1.45, 1.45],
    belt: [[-2.4, 1.08], [-0.5, 1.08], [0.8, 1.06], [2.4, 0.98]],
    top: [[-2.4, 1.1], [-0.62, 1.12], [-0.56, 1.2], [-0.42, 1.74], [-0.3, 1.78], [0.5, 1.76], [1.05, 1.22], [1.2, 1.16], [2.1, 1.1], [2.4, 1.0]],
    roof: 0.68,
    ws: [0.56, 1.12],
    rw: [-0.56, -0.42],
    panes: [[-0.32, 0.12], [0.18, 0.86]],
    doors: [[-0.32, 0.92]],
    round: 0.08,
    bed: [-2.28, -0.66],
  },
  van: {
    name: 'Van',
    L: 4.5,
    W: 0.92,
    y0: 0.24,
    wheel: [0.33, -1.4, 1.42],
    belt: [[-2.25, 1.12], [1.2, 1.12], [2.25, 0.96]],
    top: [[-2.25, 1.86], [-2.1, 1.95], [-1.8, 2.0], [1.05, 2.0], [1.3, 1.92], [1.86, 1.18], [2.0, 1.1], [2.25, 0.98]],
    roof: 0.76,
    ws: [1.32, 1.88],
    back: [1.18, 1.72],
    panes: [[-1.85, -0.75], [-0.65, 0.4], [0.5, 1.36]],
    doors: [[-0.7, 0.45], [0.45, 1.5]],
    round: 0.16,
  },
  bubble: {
    name: 'Bubble car',
    L: 3.0,
    W: 0.76,
    y0: 0.2,
    wheel: [0.27, -0.92, 0.94],
    belt: [[-1.5, 0.72], [-0.5, 0.82], [0.6, 0.82], [1.5, 0.66]],
    top: [[-1.5, 0.74], [-1.3, 0.92], [-0.95, 1.18], [-0.45, 1.42], [0.0, 1.46], [0.35, 1.38], [0.86, 0.98], [0.98, 0.93], [1.32, 0.82], [1.5, 0.68]],
    roof: 0.5,
    ws: [0.3, 0.92],
    rw: [-1.0, -0.5],
    panes: [[-0.72, -0.2], [-0.13, 0.62]],
    doors: [[-0.18, 0.7]],
    round: 0.24,
  },
  limo: {
    name: 'Limousine',
    L: 5.7,
    W: 0.92,
    y0: 0.2,
    wheel: [0.33, -1.95, 1.95],
    belt: [[-2.85, 0.9], [-1, 0.92], [1.3, 0.88], [2.85, 0.74]],
    top: [[-2.85, 0.9], [-2.65, 1.0], [-2.15, 1.02], [-1.6, 1.42], [-1.25, 1.46], [0.75, 1.45], [1.5, 1.0], [1.65, 0.96], [2.5, 0.87], [2.85, 0.76]],
    roof: 0.62,
    ws: [0.82, 1.57],
    rw: [-2.12, -1.57],
    panes: [[-1.75, -1.1], [-1.03, -0.42], [-0.35, 0.26], [0.33, 0.93], [1.0, 1.32]],
    doors: [[-1.72, -1.06], [-0.38, 0.29], [0.29, 1.22]],
    round: 0.18,
  },
  sport: {
    name: 'Sports car',
    L: 4.4,
    W: 0.95,
    y0: 0.15,
    wheel: [0.32, -1.32, 1.36],
    belt: [[-2.2, 0.86], [-1.2, 0.88], [-0.2, 0.76], [0.9, 0.78], [1.45, 0.8], [2.2, 0.54]],
    top: [[-2.2, 0.88], [-2.0, 0.95], [-1.3, 0.98], [-0.5, 1.17], [-0.15, 1.2], [0.1, 1.18], [0.94, 0.86], [1.06, 0.83], [1.5, 0.82], [1.95, 0.68], [2.2, 0.56]],
    roof: 0.52,
    ws: [0.12, 1.0],
    rw: [-1.28, -0.48],
    panes: [[-0.8, -0.42], [-0.34, 0.66]],
    doors: [[-0.52, 0.82]],
    round: 0.2,
  },
};
const FX = 2048,
  ROW = 512;

/** The skin of a car: half cross-sections along z, closed at both ends. */
function shell(t) {
  const { L, W, y0 } = t,
    belt = curve(t.belt, 0.2),
    top = curve(t.top, t.round),
    [wr, zr, zf] = t.wheel,
    plan = (z) => 1 - 0.07 * Math.abs(z / (L / 2)) ** 3,
    section = (z) => {
      const h2 = top(z),
        h1 = Math.min(belt(z), h2 - 0.03),
        w = W * plan(z),
        k = soft(0.06, 0.35, h2 - h1),
        wt = lerp(w * 0.86, t.roof * plan(z), k),
        P = [[0, y0], [w * 0.9, y0], [w, lerp(y0, h1, 0.5)], [w * 0.965, h1], [wt, h2 - 0.03 * k], [0, h2 + 0.025]],
        rr = [0, 0.09, 0.3, 0.05, 0.13, 0],
        n = [3, 4, 4, 9, 8],
        out = [];
      for (let i = 0; i < 5; i++) {
        const a = P[i],
          b = P[i + 1],
          l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1e-6,
          s = Math.min(rr[i], l * 0.45),
          e = Math.min(rr[i + 1], l * 0.45);
        for (let q = i ? 1 : 0; q <= n[i]; q++) {
          const f = (s + (l - s - e) * (q / n[i])) / l;
          out.push([lerp(a[0], b[0], f), lerp(a[1], b[1], f)]);
        }
        if (i < 4) {
          const c = P[i + 2],
            l2 = Math.hypot(c[0] - b[0], c[1] - b[1]) || 1e-6,
            s2 = Math.min(rr[i + 1], l2 * 0.45),
            A = [lerp(a[0], b[0], (l - e) / l), lerp(a[1], b[1], (l - e) / l)],
            B = [lerp(b[0], c[0], s2 / l2), lerp(b[1], c[1], s2 / l2)];
          for (let q = 1; q <= 5; q++) {
            const u = q / 5;
            out.push([0, 1].map((d) => (1 - u) ** 2 * A[d] + 2 * u * (1 - u) * b[d] + u * u * B[d]));
          }
        }
      }
      return out;
    },
    r = 0.13,
    rows = [],
    add = (z, inset = 0, shrink = 1) => {
      const s = section(clamp(z, -L / 2 + 0.02, L / 2 - 0.02)),
        mid = (s[0][1] + s[s.length - 1][1]) / 2;
      rows.push(
        s.map(([x, y]) => {
          const h = Math.max(0.01, s[s.length - 1][1] - s[0][1]);
          let X = Math.max(0, x - inset * soft(0, 0.3, x)) * shrink,
            Y = mid + (y - mid) * (1 - (2 * inset) / h) * shrink,
            Z = z;
          const end = soft(L / 2 - 0.9, L / 2, Math.abs(z));
          Z -= Math.sign(z) * end * (0.16 * (X / W) ** 2 + (t.rake ?? 0.12) * Math.max(0, (Y - y0 - 0.25) * 0.9) * (z > 0 ? 1 : 0.5));
          // Wheel arches stand out a little.
          for (const c of [zr, zf]) {
            const d = Math.hypot(z - c, Y - wr);
            if (X > W * 0.6) X += 0.035 * Math.exp(-(((d - wr * 1.22) / 0.085) ** 2)) * soft(0.9, 0.5, (Y - y0) / 1.4);
          }
          return V(X, Y, Z);
        }),
      );
    };
  for (const s of [0, 0.2, 0.4, 0.6, 0.8, 0.94]) add(-L / 2, r, s);
  for (let i = 0; i < 6; i++) add(-L / 2 + r * (1 - Math.cos((i / 6) * (PI / 2))) , r * (1 - Math.sin((i / 6) * (PI / 2))));
  const N = Math.round((L - 2 * r) / 0.034);
  for (let i = 0; i <= N; i++) add(-L / 2 + r + ((L - 2 * r) * i) / N);
  for (let i = 5; i >= 0; i--) add(L / 2 - r * (1 - Math.cos((i / 6) * (PI / 2))), r * (1 - Math.sin((i / 6) * (PI / 2))));
  for (const s of [0.94, 0.8, 0.6, 0.4, 0.2, 0]) add(L / 2, r, s);
  // Smooth normals on a shared grid first.
  const M = rows[0].length,
    grid = new THREE.BufferGeometry(),
    pos = [],
    idx = [];
  rows.forEach((row) => {
    for (let i = 0; i < M; i++) pos.push(row[i].x, row[i].y, row[i].z);
    for (let i = M - 2; i > 0; i--) pos.push(-row[i].x, row[i].y, row[i].z);
  });
  const K = 2 * M - 2;
  for (let j = 0; j < rows.length - 1; j++)
    for (let i = 0; i < K; i++) {
      const a = j * K + i,
        b = j * K + ((i + 1) % K);
      idx.push(a, b, a + K, b, b + K, a + K);
    }
  grid.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  grid.setIndex(idx);
  grid.computeVertexNormals();
  const g = grid.toNonIndexed(),
    p = g.attributes.position,
    n = g.attributes.normal,
    uv = new Float32Array(p.count * 2);
  const area = [];
  for (let q = 0; q < p.count; q += 6) {
    let nx = 0,
      ny = 0,
      nz = 0,
      z = 0;
    for (let i = 0; i < 6; i++) {
      nx += n.getX(q + i);
      ny += n.getY(q + i);
      nz += n.getZ(q + i);
      z += p.getZ(q + i) / 6;
    }
    const ax = Math.abs(nx),
      az = Math.abs(nz),
      near = L / 2 - Math.abs(z),
      kind = az > Math.max(ax * 0.9, Math.abs(ny) * 0.9) && near < (z < 0 && t.back ? 0.62 : 0.4) ? (z > 0 ? 3 : 4) : ax > Math.abs(ny) * 0.8 ? (nx > 0 ? 0 : 1) : ny > 0 ? 2 : 5;
    area.push(kind);
    for (let i = 0; i < 6; i++) {
      const [u, v] = place(t, kind, p.getX(q + i), p.getY(q + i), p.getZ(q + i));
      uv[(q + i) * 2] = u / FX;
      uv[(q + i) * 2 + 1] = 1 - v / FX;
    }
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return { geometry: g, belt, top, section, plan };
}
/** Where a point of the car is in the picture of its skin. */
function place(t, kind, x, y, z) {
  const sx = FX / (t.L + 0.1);
  if (kind === 0) return [(z + t.L / 2 + 0.05) * sx, ROW - 6 - y * 245];
  if (kind === 1) return [(-z + t.L / 2 + 0.05) * sx, 2 * ROW - 6 - y * 245];
  if (kind === 2) return [(z + t.L / 2 + 0.05) * sx, 2.5 * ROW + x * 250];
  if (kind === 3) return [512 + x * 490, 4 * ROW - 6 - y * 245];
  if (kind === 4) return [1536 - x * 490, 4 * ROW - 6 - y * 245];
  return [4, 3 * ROW + 6];
}

const GLASS = '#0b0f14',
  LINE = '#060606';
/** Paints the skin: colours, and beside it r: paint, g: glass, b: height. */
function skin(t, s, paint) {
  const color = canvas(FX, FX),
    props = canvas(FX / 2, FX / 2),
    c = color.getContext('2d'),
    q = props.getContext('2d'),
    sx = FX / (t.L + 0.1),
    both = (f) => {
      c.save();
      f(c, true);
      c.restore();
      q.save();
      q.scale(0.5, 0.5);
      f(q, false);
      q.restore();
    };
  c.fillStyle = paint.color;
  c.fillRect(0, 0, FX, FX);
  q.fillStyle = 'rgb(255,0,255)';
  q.fillRect(0, 0, FX, FX);
  c.fillStyle = '#0a0a0a';
  c.fillRect(0, 3 * ROW, 12, 12);
  q.fillStyle = 'rgb(0,0,255)';
  q.fillRect(0, 1.5 * ROW, 6, 6);
  const PAINT = 'rgb(255,0,255)',
    glass = (x, on) => (x.fillStyle = on ? GLASS : 'rgb(0,255,190)'),
    trim = (x, on) => (x.fillStyle = on ? '#0d0d0e' : 'rgb(0,0,215)');
  // Pictures on the paint, drawn in metres.
  const side = (f) => {
      for (const k of [0, 1]) {
        c.save();
        c.beginPath();
        c.rect(0, k * ROW, FX, ROW);
        c.clip();
        if (k) c.transform(-sx, 0, 0, -245, (t.L / 2 + 0.05) * sx, 2 * ROW - 6);
        else c.transform(sx, 0, 0, -245, (t.L / 2 + 0.05) * sx, ROW - 6);
        f(c, k);
        c.restore();
      }
    },
    over = (f) => {
      c.save();
      c.beginPath();
      c.rect(0, 2 * ROW, FX, ROW);
      c.clip();
      c.transform(sx, 0, 0, 250, (t.L / 2 + 0.05) * sx, 2.5 * ROW);
      f(c);
      c.restore();
    },
    ends = (f) => {
      for (const k of [0, 1]) {
        c.save();
        c.beginPath();
        c.rect(k * 1024, 3 * ROW, 1024, ROW);
        c.clip();
        c.transform(k ? -490 : 490, 0, 0, -245, 512 + k * 1024, 4 * ROW - 6);
        f(c, k);
        c.restore();
      }
    };
  paint.art?.({ c, side, over, ends, t, belt: s.belt, top: s.top });
  // Windows and joints.
  const pane = (x, on, z0, z1, k) => {
    const X = (z) => ((k ? -z : z) + t.L / 2 + 0.05) * sx,
      Y = (y) => (k + 1) * ROW - 6 - y * 245,
      lo = (z) => Y(s.belt(z) + 0.045),
      hi = (z) => Y(Math.max(s.belt(z) + 0.05, s.top(z) - 0.115));
    x.beginPath();
    for (let i = 0; i <= 14; i++) x.lineTo(X(lerp(z0, z1, i / 14)), lo(lerp(z0, z1, i / 14)));
    for (let i = 14; i >= 0; i--) x.lineTo(X(lerp(z0, z1, i / 14)), hi(lerp(z0, z1, i / 14)));
    x.closePath();
    x.lineJoin = 'round';
    x.lineWidth = 13;
    trim(x, on);
    x.strokeStyle = x.fillStyle;
    x.stroke();
    glass(x, on);
    x.fill();
    if (on) {
      const g = x.createLinearGradient(0, Y(1.5), 0, Y(0.9));
      g.addColorStop(0, '#2b3b49aa');
      g.addColorStop(1, '#0000');
      x.fillStyle = g;
      x.fill();
    }
  };
  const groove = (x, on) => {
    x.strokeStyle = on ? LINE : 'rgb(0,0,0)';
    x.lineWidth = 4.5;
    x.lineJoin = 'round';
  };
  both((x, on) => {
    for (const k of [0, 1]) {
      const X = (z) => ((k ? -z : z) + t.L / 2 + 0.05) * sx,
        Y = (y) => (k + 1) * ROW - 6 - y * 245;
      groove(x, on);
      for (const [z0, z1] of t.doors) {
        const y = t.y0 + 0.13,
          r = 0.12,
          up = (z) => s.belt(z) + 0.03;
        x.beginPath();
        x.moveTo(X(z0), Y(up(z0)));
        x.lineTo(X(z0), Y(y + r));
        x.quadraticCurveTo(X(z0), Y(y), X(z0 + r), Y(y));
        x.lineTo(X(z1 - r), Y(y));
        x.quadraticCurveTo(X(z1), Y(y), X(z1), Y(y + r));
        x.lineTo(X(z1), Y(up(z1)));
        x.stroke();
      }
      // A long crease and the dark sill.
      if (!on) {
        x.strokeStyle = 'rgb(255,0,205)';
        x.lineWidth = 5;
        x.beginPath();
        for (let i = 0; i <= 20; i++) {
          const z = lerp(-t.L / 2 + 0.25, t.L / 2 - 0.3, i / 20);
          x.lineTo(X(z), Y(s.belt(z) - 0.17));
        }
        x.stroke();
      }
      trim(x, on);
      x.fillRect(0, Y(t.y0 + 0.075), FX, 60);
      for (const [a, b] of t.panes) pane(x, on, a, b, k);
    }
    // From above: windows, bonnet, boot.
    const X = (z) => (z + t.L / 2 + 0.05) * sx,
      Y = (v) => 2.5 * ROW + v * 250,
      wide = (z) => s.section(z)[36][0] - 0.02,
      shape = (z0, z1, inset) => {
        x.beginPath();
        for (let i = 0; i <= 10; i++) x.lineTo(X(lerp(z0, z1, i / 10)), Y(wide(lerp(z0, z1, i / 10)) - inset));
        for (let i = 10; i >= 0; i--) x.lineTo(X(lerp(z0, z1, i / 10)), Y(-wide(lerp(z0, z1, i / 10)) + inset));
        x.closePath();
      };
    x.lineJoin = 'round';
    const front = t.ws[1] + 0.05,
      nose = t.L / 2 - 0.16;
    groove(x, on);
    x.beginPath();
    x.moveTo(X(front), Y(0.74 * t.W));
    x.lineTo(X(nose), Y(0.68 * t.W));
    x.moveTo(X(front), Y(-0.74 * t.W));
    x.lineTo(X(nose), Y(-0.68 * t.W));
    x.moveTo(X(nose), Y(-0.68 * t.W));
    x.quadraticCurveTo(X(nose + 0.05), Y(0), X(nose), Y(0.68 * t.W));
    x.stroke();
    if (!on) {
      x.strokeStyle = 'rgb(255,0,215)';
      x.lineWidth = 6;
      x.beginPath();
      for (const e of [-0.38, 0.38]) {
        x.moveTo(X(front + 0.05), Y(e * t.W * 1.15));
        x.lineTo(X(nose - 0.1), Y(e * t.W * 0.8));
      }
      x.stroke();
    }
    trim(x, on);
    x.fillRect(X(t.ws[1] - 0.02), Y(-0.72 * t.W), 0.08 * sx, 1.44 * t.W * 250);
    for (const w of [t.ws, t.rw].filter(Boolean)) {
      x.lineWidth = 14;
      trim(x, on);
      x.strokeStyle = x.fillStyle;
      shape(w[0], w[1], 0.05);
      x.stroke();
      glass(x, on);
      shape(w[0], w[1], 0.05);
      x.fill();
      if (on) {
        const g = x.createLinearGradient(X(w[0]), 0, X(w[1]), 0);
        g.addColorStop(w === t.ws ? 0 : 1, '#30404eaa');
        g.addColorStop(w === t.ws ? 1 : 0, '#0000');
        x.fillStyle = g;
        x.fill();
      }
    }
    if (t.rw && !t.bed) {
      groove(x, on);
      x.strokeRect(X(-t.L / 2 + 0.12), Y(-0.7 * t.W), (t.rw[0] - 0.08 + t.L / 2 - 0.12) * sx, 1.4 * t.W * 250);
    }
    if (t.bed) {
      trim(x, on);
      x.fillRect(X(t.bed[0]), Y(-0.8 * t.W), (t.bed[1] - t.bed[0]) * sx, 1.6 * t.W * 250);
      x.strokeStyle = on ? '#1c1c1e' : 'rgb(0,0,120)';
      x.lineWidth = 6;
      for (let z = t.bed[0] + 0.2; z < t.bed[1]; z += 0.27) {
        x.beginPath();
        x.moveTo(X(z), Y(-0.78 * t.W));
        x.lineTo(X(z), Y(0.78 * t.W));
        x.stroke();
      }
    }
    // Front and back.
    const E = (k, v) => 512 + k * 1024 + (k ? -v : v) * 490,
      F = (y) => 4 * ROW - 6 - y * 245;
    if (t.back) {
      const w = t.roof * 0.93;
      x.beginPath();
      x.moveTo(E(1, -w - 0.08), F(t.back[0]));
      x.lineTo(E(1, w + 0.08), F(t.back[0]));
      x.lineTo(E(1, w - 0.05), F(t.back[1]));
      x.lineTo(E(1, -w + 0.05), F(t.back[1]));
      x.closePath();
      x.lineWidth = 16;
      trim(x, on);
      x.strokeStyle = x.fillStyle;
      x.stroke();
      glass(x, on);
      x.fill();
    }
    groove(x, on);
    x.beginPath();
    x.moveTo(E(1, -0.72 * t.W), F(s.belt(-t.L / 2) + 0.02));
    x.lineTo(E(1, -0.7 * t.W), F(t.y0 + 0.34));
    x.lineTo(E(1, 0.7 * t.W), F(t.y0 + 0.34));
    x.lineTo(E(1, 0.72 * t.W), F(s.belt(-t.L / 2) + 0.02));
    x.stroke();
    // Number plates.
    for (const k of [0, 1]) {
      const y = k ? t.y0 + 0.47 : t.y0 + 0.2;
      x.fillStyle = on ? '#ece5c8' : 'rgb(60,0,235)';
      x.fillRect(Math.min(E(k, -0.25), E(k, 0.25)), F(y + 0.06), 245, 32);
      if (on) {
        x.fillStyle = '#17171a';
        x.font = '700 27px Fredoka, sans-serif';
        x.textAlign = 'center';
        x.textBaseline = 'middle';
        x.fillText(paint.plate || 'GLM 88', E(k, 0), F(y - 0.005));
      }
    }
  });
  const make = (cv, srgb) => {
    const m = new THREE.CanvasTexture(cv);
    if (srgb) m.colorSpace = THREE.SRGBColorSpace;
    m.anisotropy = 4;
    return m;
  };
  return { color: make(color, true), props: make(props, false) };
}

// ---------------------------------------------------------------- paint jobs, from common to legend
const stripe = (col, w = 0.16, gap = 0.1) => ({ over, t }) =>
  over((c) => {
    c.fillStyle = col;
    for (const e of [-1, 1]) c.fillRect(-t.L / 2 - 0.1, e > 0 ? gap / 2 : -gap / 2 - w, t.L + 0.2, w);
  });
const two = (col) => ({ side, over, ends, t, belt }) => {
  side((c) => {
    c.fillStyle = col;
    c.beginPath();
    for (let i = 0; i <= 20; i++) {
      const z = lerp(-t.L / 2 - 0.1, t.L / 2 + 0.1, i / 20);
      c.lineTo(z, belt(z) - 0.17);
    }
    c.lineTo(t.L, -0.2);
    c.lineTo(-t.L, -0.2);
    c.fill();
  });
  ends((c) => {
    c.fillStyle = col;
    c.fillRect(-2, -1, 4, 1 + belt(t.L / 2) - 0.17);
  });
};
const flames = ({ side, over, ends, t, belt }) => {
  const cols = ['#f2c230', '#f07a18', '#c92a12'];
  cols.reverse().forEach((col, n) => {
    const k = 1 - n * 0.24;
    side((c) => {
      c.fillStyle = col;
      c.beginPath();
      const f = t.L / 2 + 0.1,
        y0 = 0.2,
        y1 = belt(1) + 0.08;
      c.moveTo(f, y0);
      const N = 5;
      for (let i = 0; i < N; i++) {
        const a = lerp(y0, y1, (i + 0.5) / N),
          b = lerp(y0, y1, (i + 1) / N),
          len = (i % 2 ? 2.2 : 1.5) * k + 0.3;
        c.bezierCurveTo(f - len * 0.5, a - 0.12, f - len * 0.7, a + 0.05, f - len, a + 0.08);
        c.bezierCurveTo(f - len * 0.6, a + 0.12, f - len * 0.4, b, f - 0.35 * k, b);
      }
      c.lineTo(f, y1);
      c.fill();
    });
    over((c) => {
      c.fillStyle = col;
      const f = t.L / 2 + 0.1;
      c.beginPath();
      c.moveTo(f, -1.1);
      const N = 5;
      for (let i = 0; i < N; i++) {
        const a = lerp(-1, 1, (i + 0.5) / N),
          b = lerp(-1, 1, (i + 1) / N),
          len = (i % 2 ? 1.05 : 1.45) * k + 0.15;
        c.bezierCurveTo(f - len * 0.5, a - 0.2, f - len * 0.7, a, f - len, a + 0.02);
        c.bezierCurveTo(f - len * 0.6, a + 0.1, f - len * 0.4, b, f - 0.2 * k, b);
      }
      c.lineTo(f, 1.1);
      c.fill();
    });
    ends((c, back) => {
      if (back) return;
      c.fillStyle = cols[2];
      c.fillRect(-2, -1, 4, 4);
    });
  });
};
const checks = ({ side, over, t, belt }) => {
  side((c) => {
    for (let i = 0; i < 2; i++)
      for (let z = -t.L / 2; z < t.L / 2; z += 0.1) {
        c.fillStyle = (Math.round(z / 0.1) + i) % 2 ? '#141414' : '#f2ead2';
        c.fillRect(z, belt(z) - 0.3 - i * 0.08, 0.101, 0.08);
      }
  });
};
const drips = ({ side, over, ends, t, top }) => {
  const r = dice(5);
  over((c) => {
    c.fillStyle = '#f7ead6';
    c.fillRect(-4, -2, 8, 4);
  });
  const run = (c, a, b, y) => {
    c.fillStyle = '#f7ead6';
    c.fillRect(a, y, b - a, 2);
    for (let z = a; z < b; z += 0.17) {
      const l = 0.06 + r() * 0.24;
      c.beginPath();
      c.ellipse(z + 0.08, y, 0.075, l, 0, 0, 7);
      c.fill();
    }
    for (let i = 0; i < 90; i++) {
      c.fillStyle = ['#e8483f', '#3f8fd0', '#f0b52c', '#5aa860', '#9a5bb5'][i % 5];
      c.save();
      c.translate(lerp(a, b, r()), y - 0.12 - r() * 0.75);
      c.rotate(r() * 6);
      c.fillRect(-0.03, -0.009, 0.06, 0.018);
      c.restore();
    }
  };
  side((c) => run(c, -t.L / 2 - 0.1, t.L / 2 + 0.1, 1.0));
  ends((c) => run(c, -1, 1, 0.92));
};
const stars = ({ c }) => {
  const g = c.getImageData(0, 0, FX, FX),
    d = g.data;
  for (let i = 0; i < d.length; i += 4) {
    const px = (i / 4) % FX,
      py = (i / 4 / FX) | 0,
      n = noise(px / 110, py / 80) * 0.6 + noise(px / 36 + 9, py / 27) * 0.4,
      m = noise(px / 170 + 40, py / 120 + 7),
      a = clamp((n - 0.42) * 3.4),
      b = clamp((m - 0.5) * 3.5) * a;
    d[i] = 14 + a * 88 + b * 130;
    d[i + 1] = 12 + a * 26 + b * 70;
    d[i + 2] = 44 + a * 120 + b * 40;
  }
  c.putImageData(g, 0, 0);
  const r = dice(3);
  for (let i = 0; i < 1500; i++) {
    c.fillStyle = `rgba(255,255,255,${0.3 + r() * 0.7})`;
    const s = 1 + r() ** 4 * 5;
    c.beginPath();
    c.ellipse(r() * FX, r() * FX, s, s * 0.7, 0, 0, 7);
    c.fill();
  }
};
const waves = ({ side, over }) => {
  const cols = ['#e9b23a', '#e2692c', '#a8322a'];
  side((c) => {
    cols.forEach((col, i) => {
      c.strokeStyle = col;
      c.lineWidth = 0.085;
      c.beginPath();
      for (let z = -3; z < 3; z += 0.05) c.lineTo(z, 0.62 + i * 0.09 + Math.sin(z * 1.5) * 0.12);
      c.stroke();
    });
  });
  over((c) => {
    c.fillStyle = '#efe3c8';
    c.fillRect(-4, -2, 8, 4);
  });
};
const camo = ({ c }) => {
  const g = c.getImageData(0, 0, FX, FX),
    d = g.data,
    cols = [[62, 70, 42], [96, 92, 58], [40, 44, 30], [120, 108, 74]];
  for (let i = 0; i < d.length; i += 4) {
    const px = (i / 4) % FX,
      py = (i / 4 / FX) | 0,
      n = noise(px / 95, py / 62) * 0.75 + noise(px / 30, py / 22) * 0.25,
      q = cols[n < 0.38 ? 0 : n < 0.5 ? 1 : n < 0.62 ? 2 : 3];
    d[i] = q[0];
    d[i + 1] = q[1];
    d[i + 2] = q[2];
  }
  c.putImageData(g, 0, 0);
};
const spots = ({ side, over, ends, t }) => {
  const dot = (c, x, y, r) => {
    c.fillStyle = '#121212';
    c.beginPath();
    c.ellipse(x, y, r, r, 0, 0, 7);
    c.fill();
  };
  side((c) => [[-1.15, 0.6], [-0.55, 0.5], [0.0, 0.66], [0.5, 0.45], [1.15, 0.6], [-0.85, 0.85]].forEach(([x, y]) => dot(c, x, y, 0.12)));
  over((c) => {
    for (const e of [-1, 1]) [[-1.2, 0.36], [-0.35, 0.28], [0.12, 0.42], [1.15, 0.34]].forEach(([x, y]) => dot(c, x, y * e, 0.13));
    c.fillStyle = '#121212';
    c.fillRect(-t.L, -0.022, 2 * t.L, 0.044);
  });
  ends((c) => [[-0.42, 0.62], [0.42, 0.62]].forEach(([x, y]) => dot(c, x, y, 0.1)));
};
const wood = ({ side, ends, t, belt }) => {
  const r = dice(9),
    plank = (c, a, b, y0, y1) => {
      c.fillStyle = '#7a4a22';
      c.fillRect(a, y0, b - a, y1 - y0);
      for (let i = 0; i < 70; i++) {
        c.fillStyle = r() < 0.5 ? '#5f381855' : '#9a643455';
        c.fillRect(a + r() * (b - a), y0 + r() * (y1 - y0), 0.3 + r() * 0.8, 0.006 + r() * 0.01);
      }
      c.strokeStyle = '#d0a266';
      c.lineWidth = 0.045;
      c.strokeRect(a, y0, b - a, y1 - y0);
    };
  side((c) => {
    c.save();
    c.beginPath();
    c.rect(-t.L / 2 + 0.12, 0.34, t.L - 0.95, belt(0) - 0.41);
    c.clip();
    plank(c, -t.L / 2 + 0.12, t.L / 2 - 0.83, 0.34, belt(0) - 0.07);
    c.restore();
  });
  ends((c, back) => back && plank(c, -0.55, 0.55, 0.56, 0.94));
};
// rank: 0 common, 1 rare, 2 epic, 3 legend
export const FINDS = [
  { id: 'red', name: 'Cherry Runabout', type: 'hatch', rank: 0, color: '#a3150f', plate: 'CHR 1E' },
  { id: 'teal', name: 'Seaside Saloon', type: 'saloon', rank: 0, color: '#1c6a70', art: two('#d9d0b8'), plate: 'SEA 77' },
  { id: 'orange', name: 'Farm Hauler', type: 'pickup', rank: 0, color: '#b4541a', plate: 'HAY 02' },
  { id: 'blue', name: 'Night Shift', type: 'saloon', rank: 0, color: '#16325f', plate: 'NITE 9' },
  { id: 'green', name: 'Garden Hatch', type: 'hatch', rank: 0, color: '#2e5a34', art: stripe('#e6dcc2', 0.13), plate: 'FERN 4' },
  { id: 'cream', name: 'Bakery Van', type: 'van', rank: 0, color: '#c9b48a', art: two('#6d3b24'), plate: 'BUN 12' },
  { id: 'bubble', name: 'Bubble Car', type: 'bubble', rank: 0, color: '#6fa58e', art: two('#e2d8c0'), plate: 'POP 3' },
  { id: 'taxi', name: 'City Taxi', type: 'saloon', rank: 1, color: '#dd9c10', art: checks, sign: 1, plate: 'TAXI 5' },
  { id: 'surf', name: 'Surf Bus', type: 'van', rank: 1, color: '#2f8f92', art: waves, rack: 1, plate: 'WAVE' },
  { id: 'racer', name: 'Midnight Racer', type: 'sport', rank: 1, color: '#0f2c66', art: stripe('#e9e4d8', 0.17), plate: 'FAST 1' },
  { id: 'camo', name: 'Old Ranger', type: 'pickup', rank: 1, color: '#4a5132', art: camo, plate: 'MUD 44' },
  { id: 'chief', name: 'Fire Chief', type: 'pickup', rank: 1, color: '#a8140e', art: two('#e6dfd0'), beacon: 1, plate: 'FIRE 1' },
  { id: 'woody', name: 'Woody Wagon', type: 'hatch', rank: 1, color: '#d6c39a', art: wood, rack: 1, plate: 'OAK 61' },
  { id: 'ice', name: 'Ice Cream Van', type: 'van', rank: 2, color: '#d9698a', art: drips, cone: 1, plate: 'BRRR' },
  { id: 'flames', name: 'Hot Rod', type: 'saloon', rank: 2, color: '#0c0c0e', art: flames, plate: 'HOT 66' },
  { id: 'lime', name: 'Lime Rocket', type: 'sport', rank: 2, color: '#5f9d12', art: stripe('#101010', 0.17), wing: 1, plate: 'ZOOM' },
  { id: 'lady', name: 'Ladybird', type: 'bubble', rank: 2, color: '#b3170f', art: spots, plate: 'DOTS' },
  { id: 'limo', name: 'Movie Star Limo', type: 'limo', rank: 2, color: '#0b0b0d', plate: 'STAR' },
  { id: 'stars', name: 'Stargazer', type: 'sport', rank: 3, color: '#1a1140', art: stars, wing: 1, plate: 'SPACE' },
  { id: 'gold', name: 'The Gold One', type: 'sport', rank: 3, color: '#d99a2a', metal: 1, wing: 1, plate: 'AU 79' },
];
export const RANKS = ['Common', 'Rare', 'Epic', 'Legend'];

// ---------------------------------------------------------------- everything else on the car
function part(g, color, { at, scale, rotate } = {}) {
  g = g.index ? g.toNonIndexed() : g;
  if (scale) g.scale(...(Array.isArray(scale) ? scale : [scale, scale, scale]));
  if (rotate) g.rotateX(rotate[0]).rotateY(rotate[1]).rotateZ(rotate[2]);
  if (at) g.translate(...at);
  const c = new THREE.Color(color),
    n = g.attributes.position.count,
    a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.toArray(a, i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  g.deleteAttribute('uv');
  return g;
}
const ball = (r, w = 18, h = 12) => new THREE.SphereGeometry(r, w, h),
  cyl = (a, b, h, n = 20, open = false) => new THREE.CylinderGeometry(a, b, h, n, 1, open),
  cube = (w, h, d) => new THREE.BoxGeometry(w, h, d),
  lathe = (p, n = 36) => new THREE.LatheGeometry(p.map(([x, y]) => new THREE.Vector2(x, y)), n);
/** A bar along points. */
const sweep = (pts, r, color, flat = 1) => {
  const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), pts.length * 3, r, 8, false);
  const p = g.attributes.position;
  if (flat !== 1) {
    const mid = pts.reduce((s, q) => s + q.y, 0) / pts.length;
    for (let i = 0; i < p.count; i++) p.setY(i, mid + (p.getY(i) - mid) * flat);
  }
  g.computeVertexNormals();
  return part(g, color);
};
function wheel(r, w, kind) {
  const tyre = part(lathe([[r * 0.66, -w / 2], [r * 0.93, -w / 2], [r, -w * 0.36], [r, w * 0.36], [r * 0.93, w / 2], [r * 0.66, w / 2]]), '#121213'),
    metal = [],
    dark = [tyre, part(cyl(r * 0.67, r * 0.67, w * 0.7, 30), '#070707', { at: [0, -w * 0.1, 0] })],
    rim = kind === 'gold' ? '#c98f2e' : kind === 'dark' ? '#3a3b3e' : '#b9bcc0';
  for (let i = 0; i < 4; i++) dark.push(part(new THREE.TorusGeometry(r * 0.996, 0.006, 4, 40), '#050505', { rotate: [PI / 2, 0, 0], at: [0, (i - 1.5) * w * 0.19, 0] }));
  metal.push(part(lathe([[r * 0.6, w * 0.2], [r * 0.7, w * 0.5], [r * 0.655, w * 0.53], [r * 0.58, w * 0.3]]), rim));
  const n = kind === 'steel' ? 0 : 5;
  if (!n) {
    metal.push(part(lathe([[0, w * 0.46], [r * 0.2, w * 0.44], [r * 0.36, w * 0.3], [r * 0.62, w * 0.26]]), rim));
    for (let i = 0; i < 8; i++) dark.push(part(cyl(r * 0.065, r * 0.065, 0.02, 10), '#0a0a0a', { at: [Math.cos((i / 8) * 2 * PI) * r * 0.47, w * 0.29, Math.sin((i / 8) * 2 * PI) * r * 0.47] }));
  }
  for (let i = 0; i < n; i++) metal.push(part(cube(r * 0.17, w * 0.16, r * 0.62), rim, { at: [0, w * 0.34, r * 0.32], rotate: [0, 0, 0] }).rotateY((i / n) * 2 * PI));
  metal.push(part(lathe([[0, w * 0.52], [r * 0.12, w * 0.5], [r * 0.16, w * 0.36]], 20), rim));
  return { dark, metal };
}

/** Builds a find: groups, sample points and the box around it. `mats`: { body, trim, chrome, lamp } */
export function car(find, mats) {
  const t = TYPES[find.type],
    s = shell(t),
    group = new THREE.Group(),
    { L, W, y0 } = t,
    [wr, zr, zf] = t.wheel,
    tex = skin(t, s, find),
    body = new THREE.Mesh(s.geometry, mats.body),
    trim = [],
    chrome = [],
    lamp = [],
    caster = new THREE.Raycaster(),
    test = new THREE.Mesh(s.geometry, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })),
    probe = (from, dir) => {
      caster.set(from, dir);
      return caster.intersectObject(test)[0]?.point;
    },
    front = (x, y) => probe(V(x, y, 9), V(0, 0, -1)) || V(x, y, L / 2 - 0.1),
    rear = (x, y) => probe(V(x, y, -9), V(0, 0, 1)) || V(x, y, -L / 2 + 0.1),
    sideAt = (y, z) => probe(V(9, y, z), V(-1, 0, 0)) || V(W, y, z);
  test.updateMatrixWorld();
  const xs = [-0.92, -0.75, -0.5, -0.25, 0, 0.25, 0.5, 0.75, 0.92],
    bar = (f, y, k = 1) => xs.map((x) => f(x * W * k, y)),
    nose = s.top(L / 2 - 0.25),
    lampY = Math.min(nose - 0.12, y0 + (nose - y0) * 0.72),
    old = find.type === 'pickup' || find.type === 'van' || find.type === 'bubble' || find.type === 'limo' || find.id === 'woody' || find.id === 'teal' || find.id === 'flames';
  // Bumpers.
  for (const f of [front, rear]) (old ? chrome : trim).push(sweep(bar(f, y0 + 0.12), old ? 0.062 : 0.055, old ? '#c4c6c8' : '#101011', 1.15));
  // Grille.
  const gw = find.type === 'sport' ? 0.55 : 0.5,
    gy = find.type === 'sport' ? y0 + 0.2 : lampY - 0.02;
  for (let i = 0; i < 4; i++) {
    const y = gy - 0.05 + i * 0.035;
    chrome.push(sweep([-gw, -gw / 2, 0, gw / 2, gw].map((x) => front(x, y)), 0.009, i % 3 ? '#54575b' : '#c9ccd0'));
  }
  trim.push(sweep([-gw, -gw / 2, 0, gw / 2, gw].map((x) => front(x, gy + 0.002).add(V(0, 0, -0.03))), 0.05, '#050505', 1.5));
  // Lamps.
  for (const e of [-1, 1]) {
    const a = front(e * W * 0.72, lampY),
      wide = find.type === 'sport' || (find.type === 'hatch' && find.id !== 'woody');
    chrome.push(part(ball(0.1), '#c9ccd0', { scale: wide ? [1.5, 0.78, 0.55] : [1.14, 1.14, 0.55], rotate: [0, e * 0.3, 0], at: [a.x, a.y, a.z - 0.012] }));
    lamp.push(part(ball(0.088), '#ffe7b8', { scale: wide ? [1.45, 0.72, 0.6] : [1, 1, 0.62], rotate: [0, e * 0.3, 0], at: [a.x, a.y, a.z + 0.002] }));
    const by = find.type === 'pickup' || find.type === 'van' ? y0 + 0.5 : s.belt(-L / 2) - 0.13,
      b = rear(e * W * 0.74, by),
      tall = find.type === 'pickup' || find.type === 'van' || find.type === 'hatch';
    trim.push(part(cube(tall ? 0.15 : 0.32, tall ? 0.33 : 0.13, 0.07), '#0a0a0a', { rotate: [0, -e * 0.28, 0], at: [b.x, b.y, b.z] }));
    lamp.push(part(cube(tall ? 0.12 : 0.29, tall ? 0.19 : 0.1, 0.08), '#d1140c', { rotate: [0, -e * 0.28, 0], at: [b.x, b.y + (tall ? 0.05 : 0), b.z - 0.004] }));
    if (tall) lamp.push(part(cube(0.12, 0.07, 0.08), '#d9781a', { rotate: [0, -e * 0.28, 0], at: [b.x, b.y - 0.1, b.z - 0.004] }));
    // Mirrors and handles.
    const zm = t.ws[1] - (find.type === 'van' ? 0.3 : 0.25),
      m = sideAt(s.belt(zm) + 0.02, zm);
    trim.push(part(ball(0.1), '#141415', { scale: [0.75, 0.68, 0.5], at: [e * (m.x + 0.13), m.y + 0.09, zm] }), part(cube(0.14, 0.035, 0.05), '#141415', { at: [e * (m.x + 0.05), m.y + 0.03, zm] }));
    chrome.push(part(ball(0.082), '#dfe4ea', { scale: [0.75, 0.66, 0.08], at: [e * (m.x + 0.13), m.y + 0.09, zm - 0.046] }));
    for (const [z0, z1] of t.doors) {
      const z = z0 + Math.min(0.2, (z1 - z0) * 0.25),
        h = sideAt(s.belt(z) - 0.1, z);
      chrome.push(part(new THREE.CapsuleGeometry(0.014, 0.13, 4, 10), old ? '#c9ccd0' : '#8d9094', { rotate: [PI / 2, 0, 0], at: [e * (h.x + 0.02), h.y, z] }));
    }
  }
  // Wipers.
  for (const x of [-0.28, 0.24]) {
    const z = t.ws[1] - 0.05,
      a = V(x, s.top(z) + 0.05, z),
      z2 = lerp(t.ws[1], t.ws[0], 0.45),
      b = V(x + 0.24, s.top(z2) + 0.045, z2);
    trim.push(sweep([a, a.clone().lerp(b, 0.5), b], 0.01, '#050505'));
  }
  // Exhaust and wheel houses.
  chrome.push(part(cyl(0.035, 0.035, 0.18, 14, true), '#9a9c9f', { rotate: [PI / 2, 0, 0], at: [W * 0.55, y0 + 0.01, rear(W * 0.55, y0 + 0.12).z - 0.02] }));
  const kind = { gold: 'gold', bubble: 'steel', lady: 'steel', chief: 'steel', woody: 'steel', ice: 'steel', teal: 'steel', orange: 'steel', cream: 'steel', surf: 'steel', racer: 'dark', stars: 'dark', lime: 'dark' }[find.id] || 'alloy',
    house = [];
  for (const z of [zr, zf])
    for (const e of [-1, 1]) {
      const w = wheel(wr, 0.21, kind);
      for (const [list, into] of [[w.dark, trim], [w.metal, chrome]]) for (const g of list) into.push(g.rotateZ(-e * PI / 2).translate(e * (W - 0.12), wr, z));
      house.push(part(cyl(wr * 1.17, wr * 1.17, 0.42, 26, true), '#020202', { rotate: [0, 0, PI / 2], at: [e * (W - 0.24), wr, z] }), part(cyl(wr * 1.17, wr * 1.17, 0.01, 26), '#020202', { rotate: [0, 0, PI / 2], at: [e * (W - 0.46), wr, z] }));
    }
  // Extras that tell who it is.
  const roofZ = (t.ws[0] + (t.rw ? t.rw[1] : -L / 2 + 0.4)) / 2,
    roofY = s.top(roofZ) + 0.02;
  if (find.sign) {
    trim.push(part(cube(0.42, 0.05, 0.2), '#101010', { at: [0, roofY + 0.03, roofZ] }));
    lamp.push(part(cube(0.38, 0.15, 0.15), '#ffd35a', { at: [0, roofY + 0.12, roofZ] }));
  }
  if (find.beacon) {
    trim.push(part(cube(0.95, 0.05, 0.2), '#17181a', { at: [0, roofY + 0.04, roofZ] }));
    for (const e of [-1, 0, 1]) lamp.push(part(cube(0.27, 0.11, 0.17), e ? '#d1140c' : '#e8dcc0', { at: [e * 0.31, roofY + 0.12, roofZ] }));
  }
  if (find.rack) {
    for (const z of find.type === 'van' ? [-1.2, -0.2, 0.7] : [-1.2, -0.65, -0.1]) chrome.push(sweep([V(-0.7, roofY - 0.05, z), V(-0.6, roofY + 0.08, z), V(0.6, roofY + 0.08, z), V(0.7, roofY - 0.05, z)], 0.016, '#a5a8ab'));
    if (find.type === 'hatch')
      for (const [x, z, w, d, c] of [[-0.25, -0.95, 0.5, 0.42, '#6a3d1e'], [0.3, -0.8, 0.42, 0.62, '#8a6a3a'], [-0.2, -0.4, 0.55, 0.45, '#2f4a52']]) {
        trim.push(part(cube(w, 0.2, d), c, { at: [x, roofY + 0.19, z] }), part(cube(w * 1.02, 0.03, 0.05), '#15110d', { at: [x, roofY + 0.2, z + d * 0.3] }), part(cube(w * 1.02, 0.03, 0.05), '#15110d', { at: [x, roofY + 0.2, z - d * 0.3] }));
      }
    else trim.push(part(ball(0.5, 24, 16), '#d8b56a', { scale: [0.46, 0.06, 2.3], at: [-0.2, roofY + 0.13, -0.25] }), part(ball(0.5, 24, 16), '#a8322a', { scale: [0.06, 0.065, 2.2], at: [-0.2, roofY + 0.131, -0.25] }));
    if (find.type === 'van') trim.push(part(ball(0.5, 24, 16), '#e6e0d0', { scale: [0.42, 0.06, 2.1], at: [0.3, roofY + 0.13, -0.2] }));
  }
  if (find.cone) {
    const z = 0.2;
    trim.push(part(new THREE.ConeGeometry(0.2, 0.55, 20), '#b9793a', { rotate: [PI, 0, 0], at: [0, roofY + 0.29, z] }));
    for (const [y, r, c] of [[0.6, 0.23, '#f3e6cf'], [0.76, 0.18, '#f3e6cf'], [0.89, 0.12, '#f3e6cf']]) trim.push(part(ball(r), c, { scale: [1, 0.62, 1], at: [0, roofY + y, z] }));
    trim.push(part(ball(0.055), '#b3150f', { at: [0, roofY + 1.0, z] }));
  }
  if (find.wing) {
    const z = -L / 2 + 0.22,
      y = s.top(z);
    trim.push(part(cube(W * 1.7, 0.028, 0.26), '#111113', { rotate: [-0.12, 0, 0], at: [0, y + 0.24, z - 0.05] }));
    for (const e of [-1, 1]) trim.push(part(cube(0.03, 0.26, 0.14), '#111113', { at: [e * 0.5, y + 0.11, z] }), part(cube(0.025, 0.14, 0.3), '#111113', { at: [e * W * 0.85, y + 0.24, z - 0.05] }));
  }
  const meshes = [body];
  for (const [list, m] of [[trim, mats.trim], [chrome, mats.chrome], [lamp, mats.lamp]]) meshes.push(new THREE.Mesh(mergeGeometries(list), m));
  const inside = new THREE.Mesh(mergeGeometries(house), mats.house);
  for (const m of meshes) m.castShadow = m.receiveShadow = true;
  group.add(...meshes, inside);
  // Panels: which part of the car a point belongs to.
  const names = ['Bonnet', 'Windscreen', 'Roof', 'Boot', 'Front', 'Back', 'Left front', 'Left middle', 'Left rear', 'Right front', 'Right middle', 'Right rear', 'Wheel', 'Wheel', 'Wheel', 'Wheel'],
    a = t.ws[1] + 0.04,
    b = t.rw ? t.rw[0] : t.bed ? t.bed[1] : -L / 2 + 0.3,
    doorA = t.doors[t.doors.length - 1][1],
    doorB = t.doors[0][0],
    panel = (x, y, z, nx, ny, nz) => {
      if (Math.abs(z) > L / 2 - 0.42 && Math.abs(nz) > 0.6) return z > 0 ? 4 : 5;
      if (Math.abs(nx) > 0.72 || y < 0.5) return (x > 0 ? 6 : 9) + (z > doorA ? 0 : z > doorB ? 1 : 2);
      if (z > a) return 0;
      if (z > t.ws[0]) return 1;
      return z > b || !(t.rw || t.bed) ? 2 : 3;
    };
  const points = [],
    rnd = dice(1),
    tri = [V(), V(), V()],
    nor = V(),
    box = [0, 0, 0];
  group.updateMatrixWorld(true);
  meshes.forEach((m, which) => {
    const p = m.geometry.attributes.position;
    for (let i = 0; i < p.count; i += 3) {
      tri.forEach((v, k) => v.fromBufferAttribute(p, i + k));
      nor.subVectors(tri[1], tri[0]).cross(tri[2].clone().sub(tri[0]));
      const size = nor.length() / 2;
      if (size < 1e-7) continue;
      nor.divideScalar(size * 2);
      const n = size * 2600 + rnd();
      for (let k = 1; k <= n; k++) {
        let u = rnd(),
          v = rnd();
        if (u + v > 1) [u, v] = [1 - u, 1 - v];
        const q = tri[0].clone().addScaledVector(tri[1].clone().sub(tri[0]), u).addScaledVector(tri[2].clone().sub(tri[0]), v),
          rad = Math.min(Math.hypot(q.z - zr, q.y - wr), Math.hypot(q.z - zf, q.y - wr));
        box[0] = Math.max(box[0], Math.abs(q.x));
        box[1] = Math.max(box[1], q.y);
        box[2] = Math.max(box[2], Math.abs(q.z));
        if (!which && (q.y < y0 + 0.03 || (rad < wr * 1.17 && Math.abs(q.x) > W - 0.46))) continue;
        let k2;
        if (which && rad < wr * 1.05 && Math.abs(q.x) > W - 0.3) {
          if (nor.x * q.x < 0.3 * Math.abs(q.x) || Math.abs(q.x) < W - 0.13) continue;
          k2 = 12 + (q.z > 0 ? 0 : 2) + (q.x > 0 ? 0 : 1);
        } else if (which && nor.y < -0.6) continue;
        else k2 = panel(q.x, q.y, q.z, nor.x, nor.y, nor.z);
        points.push([q.x, q.y, q.z, nor.x, nor.y, nor.z, k2]);
      }
    }
  });
  return { group, tex, points, box, panels: names, type: t, shell: s, find, roofY, roofZ, arch: [wr * 1.17, zr, zf, W - 0.46], sideAt, front, rear };
}
