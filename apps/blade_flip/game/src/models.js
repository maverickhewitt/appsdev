// Things to cut, the twelve blades, the tables and the pillar.
import * as THREE from 'three';
import { B, DARK, ball, box, cone, cyl, merge, outline, pair, part, ring, slab, words } from './kit.js';
import { KINDS, PILLAR, THICK } from './core.js';

// ---------------------------------------------------------------- cutting a shape in two
/**
 * Cuts parts along z = 0 and keeps one side. Each part is closed, so the cut
 * gets a flat face: `inside` colored, with an optional `rind` around it.
 */
export function half(parts, side) {
  const pos = [],
    nor = [],
    col = [],
    c = new THREE.Color();
  const put = (p, n, k) => {
    pos.push(...p);
    nor.push(...n);
    col.push(...k);
  };
  // Both ends of a round shape's seam have to be exactly on the cut.
  const snap = (z) => (Math.abs(z) < 1e-6 ? 0 : z);
  parts.forEach(({ g, inside, rind }, index) => {
    const P = g.attributes.position,
      N = g.attributes.normal,
      C = g.attributes.color,
      cuts = [];
    for (let i = 0; i < P.count; i += 3) {
      const v = [0, 1, 2].map((k) => ({
          p: [P.getX(i + k), P.getY(i + k), snap(P.getZ(i + k))],
          n: [N.getX(i + k), N.getY(i + k), N.getZ(i + k)],
          c: [C.getX(i + k), C.getY(i + k), C.getZ(i + k)],
        })),
        poly = [],
        edge = [];
      for (let k = 0; k < 3; k++) {
        const a = v[k],
          b = v[(k + 1) % 3],
          za = a.p[2] * side,
          zb = b.p[2] * side;
        if (za >= 0) poly.push(a);
        if (za >= 0 !== zb >= 0) {
          const f = za / (za - zb),
            mix = (q, r) => q.map((x, j) => x + (r[j] - x) * f),
            m = { p: mix(a.p, b.p), n: mix(a.n, b.n), c: a.c };
          poly.push(m);
          edge.push(m.p);
        }
      }
      for (let k = 1; k + 1 < poly.length; k++) [poly[0], poly[k], poly[k + 1]].forEach((q) => put(q.p, q.n, q.c));
      if (edge.length === 2) cuts.push(edge);
    }
    if (!inside || cuts.length < 3) return;
    const mid = [0, 0];
    cuts.forEach(([a, b]) => ((mid[0] += (a[0] + b[0]) / 2 / cuts.length), (mid[1] += (a[1] + b[1]) / 2 / cuts.length)));
    const face = (color, size, lift) => {
      c.set(color);
      const z = -side * (0.002 * index + lift),
        k = c.toArray(),
        at = (q) => [mid[0] + (q[0] - mid[0]) * size, mid[1] + (q[1] - mid[1]) * size, z];
      for (const [a, b] of cuts) {
        const turn = (a[0] - mid[0]) * (b[1] - mid[1]) - (a[1] - mid[1]) * (b[0] - mid[0]),
          [p, q] = turn * -side > 0 ? [a, b] : [b, a];
        [[mid[0], mid[1], z], at(p), at(q)].forEach((x) => put(x, [0, 0, -side], k));
      }
    };
    if (rind) face(rind, 1, 0);
    face(inside, rind ? 0.86 : 1, rind ? 0.001 : 0);
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return g;
}

// ---------------------------------------------------------------- things to cut
const p = (g, inside, rind) => ({ g, inside, rind }),
  seed = (x, y) => p(B(0.032, '#3a2030', [x, y, 0], [0.7, 1.2, 1]), '#3a2030');
/** Each thing stands on y = 0 and is cut along its middle. */
export const THINGS = {
  melon: () => [
    p(part(ball(0.48, 24, 16), '#2f9a4a', { at: [0, 0.475, 0] }), '#ff5468', '#eaffd0'),
    ...[0, 1, 2, 3, 4, 5].map((i) => p(part(new THREE.SphereGeometry(0.488, 3, 16, i * 1.047, 0.36), '#8fe07a', { rotate: [Math.PI / 2, 0, 0], at: [0, 0.475, 0] }))),
    ...[[0.2, 0.55], [-0.2, 0.55], [0.12, 0.3], [-0.14, 0.3], [0, 0.66]].map(([x, y]) => seed(x, y)),
  ],
  pineapple: () => [
    p(part(ball(0.31, 18, 14), '#ffb52e', { scale: [1, 1.35, 1], at: [0, 0.42, 0] }), '#ffe978', '#ffcf5a'),
    ...Array.from({ length: 28 }, (_, i) => {
      const y = 1 - ((i + 0.5) / 28) * 2,
        r = Math.sqrt(1 - y * y),
        a = i * 2.4;
      return p(B(0.055, '#e08a1f', [Math.cos(a) * r * 0.3, 0.42 + y * 0.4, Math.sin(a) * r * 0.3], [1, 1, 1]));
    }),
    ...[0, 1, 2, 3, 4, 5, 6].map((i) => p(part(cone(0.09, i ? 0.42 : 0.5, 5), i % 2 ? '#3fae55' : '#6fd66a', { at: [0, 0.2, 0], rotate: [i ? 0.55 : 0, i * 1.047, 0] }).translate(0, 0.76, 0), '#a5f08a')),
  ],
  log: () => [
    p(part(cyl(0.31, 0.31, 1.06, 20), '#9a6238', { rotate: [0, 0, Math.PI / 2], at: [0, 0.31, 0] }), '#f2c88f', '#c48a52'),
    ...pair((k) => p(part(cyl(0.27, 0.27, 0.03, 20), '#f2c88f', { rotate: [0, 0, Math.PI / 2], at: [k * 0.53, 0.31, 0] }))),
    ...pair((k) => p(part(ring(0.15, 0.015, 18), '#c48a52', { rotate: [0, Math.PI / 2, 0], at: [k * 0.548, 0.31, 0] }))),
    p(B(0.07, '#7a4a28', [0.2, 0.5, 0.2])),
  ],
  ice: () => [
    p(part(box(0.7, 0.7, 0.7, 0.09), '#a8e8ff', { at: [0, 0.36, 0] }), '#e6fbff', '#c4f2ff'),
    p(part(box(0.4, 0.06, 0.02, 0.01), '#ffffff', { at: [-0.05, 0.56, 0.352], rotate: [0, 0, 0] })),
    p(part(box(0.06, 0.24, 0.02, 0.01), '#ffffff', { at: [-0.24, 0.44, 0.352] })),
  ],
  pencils: () =>
    [[-0.3, 0.13, '#ff5c6d'], [0, 0.13, '#ffc93c'], [0.3, 0.13, '#3fb4ff'], [-0.15, 0.37, '#58d06c'], [0.15, 0.37, '#8f7bff'], [0, 0.6, '#ff8a3c']].flatMap(([x, y, c]) => [
      p(part(cyl(0.145, 0.145, 0.95, 6), c, { rotate: [Math.PI / 2, 0, 0], at: [x, y, -0.05] }), '#f7d6a4', c),
      p(part(cone(0.14, 0.22, 6), '#f7d6a4', { rotate: [Math.PI / 2, 0, 0], at: [x, y, 0.53] })),
      p(part(cone(0.055, 0.085, 6), c, { rotate: [Math.PI / 2, 0, 0], at: [x, y, 0.605] })),
      p(B(0.03, '#3a2a35', [x, y, 0], [1, 1, 0.4]), '#3a2a35'),
    ]),
  candy: () => [
    p(part(box(0.95, 0.22, 0.6, 0.05), '#7a4526', { at: [0, 0.12, 0] }), '#c98a4f', '#7a4526'),
    ...[-0.36, -0.12, 0.12, 0.36].flatMap((x) => pair((k) => p(part(box(0.2, 0.12, 0.24, 0.05), '#8f5630', { at: [x, 0.26, k * 0.14] })))),
    p(part(box(0.44, 0.26, 0.64, 0.04), '#ff5c8a', { at: [-0.27, 0.13, 0] }), '#ffb0c8'),
    p(part(box(0.46, 0.1, 0.65, 0.04), '#ffe14d', { at: [-0.27, 0.16, 0] })),
  ],
  duck: () => [
    p(part(ball(0.36, 18, 12), '#ffd23c', { scale: [1.12, 0.78, 0.95], at: [-0.04, 0.28, 0] }), '#fff0a0', '#ffc21f'),
    p(part(ball(0.23, 16, 12), '#ffd23c', { at: [0.17, 0.64, 0] }), '#fff0a0', '#ffc21f'),
    p(B(0.1, '#ff8a1f', [0.4, 0.6, 0], [1.2, 0.5, 1.2]), '#ffb060'),
    p(part(cone(0.13, 0.26, 8), '#ffc61f', { rotate: [0, 0, 0.9], at: [-0.42, 0.42, 0] }), '#fff0a0'),
    ...pair((k) => p(B(0.038, DARK, [0.29, 0.72, k * 0.15]))),
    ...pair((k) => p(B(0.17, '#ffc21f', [-0.08, 0.32, k * 0.3], [1.3, 0.8, 0.5]))),
  ],
  cake: () => [
    p(part(box(0.82, 0.2, 0.7, 0.04), '#f7c88a', { at: [0, 0.1, 0] }), '#ffe0ae'),
    p(part(box(0.84, 0.1, 0.72, 0.04), '#ffffff', { at: [0, 0.23, 0] }), '#ff7f9f'),
    p(part(box(0.82, 0.2, 0.7, 0.04), '#f7c88a', { at: [0, 0.36, 0] }), '#ffe0ae'),
    p(part(box(0.88, 0.14, 0.76, 0.06), '#ff9ac4', { at: [0, 0.52, 0] }), '#ffd0e4'),
    ...[-0.3, 0, 0.3].map((x) => p(B(0.085, '#ffffff', [x, 0.61, 0.2]))),
    p(B(0.09, '#f0344f', [0, 0.66, 0]), '#ff9aa8'),
  ],
  orange: () => [
    p(part(ball(0.27, 20, 14), '#ff9a2b', { at: [0, 0.27, 0] }), '#ffb94d', '#fff3d8'),
    ...[0, 1, 2, 3].map((i) => p(part(box(0.4, 0.012, 0.012, 0.004), '#fff3d8', { rotate: [0, 0, (i * Math.PI) / 4], at: [0, 0.27, 0] }), '#fff3d8')),
    p(B(0.06, '#4fc05f', [0.06, 0.55, 0], [1.6, 0.4, 0.8])),
  ],
  bread: () => [
    p(part(box(1.08, 0.5, 0.62, 0.2), '#d98f45', { at: [0, 0.27, 0] }), '#fff0cf', '#e8b06a'),
    ...[-0.3, 0, 0.3].map((x) => p(part(box(0.09, 0.05, 0.44, 0.02), '#ffdca0', { rotate: [0, 0.4, 0], at: [x, 0.52, 0] }))),
  ],
  cheese: () => [
    p(part(slab(outline([[-0.4, 0], [0.42, 0], [0.42, 0.5], [-0.4, 0.14]]), 0.6, 0.02), '#ffcf3f', { at: [0, 0.02, -0.3] }), '#ffe38a', '#ffc02a'),
    ...[[0.2, 0.2, 0.09], [-0.1, 0.13, 0.06], [0.3, 0.38, 0.05]].map(([x, y, r]) => p(B(r, '#f0a81f', [x, y, 0.3], [1, 1, 0.3]))),
    ...[[0.18, 0.18, 0.08], [-0.12, 0.12, 0.05]].map(([x, y, r]) => p(B(r, '#f0a81f', [x, y, 0]), '#f0b83a')),
  ],
  steel: () => [
    p(part(box(0.7, 1.08, 0.9, 0.06), '#59607a', { at: [0, 0.54, 0] }), '#59607a'),
    p(part(box(0.76, 0.16, 0.96, 0.05), '#3a4058', { at: [0, 0.98, 0] }), '#3a4058'),
    ...[0.2, 0.44, 0.68].map((y, i) => p(part(box(0.73, 0.12, 0.93, 0.03), i % 2 ? '#3a4058' : '#ffc93c', { at: [0, y, 0] }), '#3a4058')),
    ...pair((k) => pair((j) => p(B(0.045, '#c9d2ea', [k * 0.24, 0.98, 0.48 * j])))),
  ],
};
/** Colors of the bits that fly out of a cut. */
export const JUICE = {
  melon: ['#ff5468', '#ff8a96', '#3a2030'], pineapple: ['#ffe978', '#ffb52e'], log: ['#f2c88f', '#c48a52'], ice: ['#e6fbff', '#a8e8ff', '#ffffff'],
  pencils: ['#ff5c6d', '#ffc93c', '#3fb4ff', '#58d06c'], candy: ['#8f5630', '#c98a4f'], duck: ['#ffd23c', '#fff0a0'], cake: ['#ff9ac4', '#ffffff', '#ffe0ae'],
  orange: ['#ffb94d', '#ff9a2b'], bread: ['#fff0cf', '#e8b06a'], cheese: ['#ffe38a', '#ffcf3f'], steel: ['#ffe9a0', '#ffffff'],
};
/** How a cut sounds: juicy, dry or crisp. */
export const FEEL = { melon: 'wet', pineapple: 'wet', orange: 'wet', cake: 'soft', bread: 'soft', cheese: 'soft', duck: 'soft', log: 'dry', pencils: 'dry', candy: 'dry', ice: 'ice' };
const cache = new Map(),
  once = (key, make) => cache.get(key) || cache.set(key, make()).get(key);
export const thing = (kind) => once(kind, () => merge(THINGS[kind]().flat(Infinity).map((x) => x.g)));
export const halves = (kind) => once(`${kind}/`, () => { const x = THINGS[kind]().flat(Infinity); return [half(x, 1), half(x, -1)]; });
export { KINDS };

// ---------------------------------------------------------------- blades
// A blade lies along +x with its edge towards -y. The handle is on the left.
const dense = (points) => {
  const out = [];
  points.forEach((a, i) => {
    const b = points[(i + 1) % points.length],
      n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.04));
    for (let k = 0; k < n; k++) out.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]);
  });
  return out;
};
const plate = (points, color, z = 0.07, bevel = 0.02) => part(slab(outline(points), z, bevel), color, { at: [0, 0, -z / 2] });
/** A blade of an outline, with a bright cutting edge. */
const steel = (points, color, bright = '#ffffff', z = 0.07) => {
  const low = Math.min(...points.map((q) => q[1])),
    edge = dense(points).map(([x, y]) => [x, Math.min(y, low + 0.075)]);
  return [plate(points, color, z), plate(edge, bright, z + 0.03, 0)];
};
const bands = (points, colors) => {
  const d = dense(points),
    x1 = Math.max(...points.map((q) => q[0]));
  return colors.map((c, i) => plate(d.map(([x, y]) => [Math.min(Math.max(x, (x1 * i) / colors.length), (x1 * (i + 1)) / colors.length), y]), c, 0.09, 0));
};
const grip = (color, dot = '#ffe9b0', guard = '#4a4560') => [
  part(box(0.66, 0.2, 0.17, 0.08), color, { at: [-0.37, 0, 0] }),
  part(box(0.09, 0.32, 0.2, 0.04), guard, { at: [-0.02, 0, 0] }),
  ...[-0.55, -0.37, -0.19].map((x) => part(cyl(0.032, 0.032, 0.2, 10), dot, { rotate: [Math.PI / 2, 0, 0], at: [x, 0, 0] })),
];
const CLEAVER = [[0, 0.16], [1.1, 0.2], [1.15, 0.14], [1.15, -0.3], [0.06, -0.3], [0, -0.22]],
  CHEF = [[0, 0.13], [0.65, 0.13], [0.95, 0.04], [1.15, -0.13], [0.95, -0.19], [0, -0.21]],
  LONG = [[0, 0.07], [0.6, 0.12], [1.0, 0.1], [1.2, 0.0], [1.0, -0.05], [0.5, -0.07], [0, -0.1]],
  MOON = [[0, 0.1], [0.4, 0.02], [0.8, 0.1], [1.15, 0.34], [1.08, 0.0], [0.8, -0.24], [0.4, -0.3], [0, -0.16]],
  LEAF = [[0, 0.05], [0.25, 0.2], [0.6, 0.23], [1.15, 0], [0.6, -0.25], [0.25, -0.22], [0, -0.07]];
export const BLADES = [
  { name: 'Chef Cleaver', price: 0, make: () => [...steel(CLEAVER, '#c4d0e4'), part(cyl(0.06, 0.06, 0.1, 14), '#6b7694', { rotate: [Math.PI / 2, 0, 0], at: [1.0, 0.08, 0] }), ...grip('#e8564f')] },
  { name: 'Classic', price: 80, make: () => [...steel(CHEF, '#d4deee'), ...grip('#4a3a55')] },
  { name: 'Rainbow', price: 140, make: () => [...bands(CHEF, ['#ff5c6d', '#ff9f3c', '#ffe14d', '#58d06c', '#3fb4ff', '#8f7bff']), ...grip('#ffffff', '#ff8fc4', '#ff8fc4')] },
  { name: 'Leaf', price: 200, make: () => [...steel(LEAF, '#58c96a', '#d5ffb8'), part(box(1.0, 0.03, 0.12, 0.01), '#2f8a45', { at: [0.5, 0, 0] }), ...grip('#8a5a35', '#d5ffb8', '#2f8a45')] },
  { name: 'Crystal Edge', price: 280, make: () => [...steel(LEAF, '#7af0ff', '#eaffff', 0.12), part(new THREE.OctahedronGeometry(0.12), '#ffffff', { at: [0.42, 0, 0], scale: [1.4, 1, 1] }), ...grip('#5a4fd0', '#7af0ff', '#b8f6ff')] },
  { name: 'Bread Saw', price: 360, make: () => [plate([[0, 0.12], [1.05, 0.12], [1.16, 0.02], [1.16, -0.1], [0, -0.1]], '#dfe6f2'), ...Array.from({ length: 11 }, (_, i) => part(cone(0.055, 0.1, 4), '#ffffff', { rotate: [Math.PI, 0, 0], at: [0.08 + i * 0.105, -0.14, 0] })), ...grip('#ffb52e', '#8a4a1f', '#8a4a1f')] },
  { name: 'Pixel Blade', price: 450, make: () => [...Array.from({ length: 8 }, (_, i) => part(new THREE.BoxGeometry(0.14, 0.14, 0.14), i % 2 ? '#4fe0c0' : '#7affdc', { at: [0.1 + i * 0.14, 0.05, 0] })), ...Array.from({ length: 7 }, (_, i) => part(new THREE.BoxGeometry(0.14, 0.14, 0.14), i % 2 ? '#ffffff' : '#c8fff0', { at: [0.1 + i * 0.14, -0.09, 0] })), ...[-0.62, -0.48, -0.34, -0.2].map((x, i) => part(new THREE.BoxGeometry(0.14, 0.14, 0.14), i % 2 ? '#7a4a2a' : '#9a6238', { at: [x, 0, 0] })), ...[-0.2, -0.06, 0.08, 0.2].map((y) => part(new THREE.BoxGeometry(0.14, 0.14, 0.16), '#3a4a6b', { at: [-0.06, y, 0] }))] },
  { name: 'Candy Cane', price: 550, make: () => [...bands([[0, 0.1], [1.0, 0.1], [1.16, 0], [1.0, -0.14], [0, -0.14]], ['#ffffff', '#ff4f6d', '#ffffff', '#ff4f6d', '#ffffff', '#ff4f6d', '#ffffff', '#ff4f6d']), ...grip('#58d06c', '#ffffff', '#ff4f6d')] },
  { name: 'Moon Curve', price: 680, make: () => [...steel(MOON, '#8f7bff', '#ffe27a'), B(0.06, '#ffe27a', [0.6, -0.08, 0], [1, 1, 1.1]), ...grip('#2f2370', '#ffe27a', '#ffe27a')] },
  { name: 'Pizza Wheel', price: 820, make: () => [part(cyl(0.44, 0.44, 0.06, 32), '#dfe6f2', { rotate: [Math.PI / 2, 0, 0], at: [0.7, -0.02, 0] }), part(ring(0.44, 0.03, 32), '#ffffff', { at: [0.7, -0.02, 0] }), part(cyl(0.08, 0.08, 0.16, 14), '#f0445f', { rotate: [Math.PI / 2, 0, 0], at: [0.7, -0.02, 0] }), part(box(0.7, 0.08, 0.12, 0.03), '#6b7694', { at: [0.34, 0, 0] }), ...grip('#f0445f', '#fff0cf', '#58c96a')] },
  { name: 'Neon Edge', price: 1000, make: () => [plate(CHEF, '#2b2350'), ...steel(CHEF.map(([x, y]) => [x * 0.98 + 0.01, y]), '#3a2f6b', '#4dfff0', 0.05), part(box(0.7, 0.035, 0.11, 0.01), '#ff4fd8', { at: [0.4, 0.02, 0] }), ...grip('#2b2350', '#4dfff0', '#ff4fd8')] },
  { name: 'Golden Katana', price: 1300, make: () => [...steel(LONG, '#ffc93c', '#fff6c4'), part(cyl(0.2, 0.2, 0.06, 20), '#e08a1f', { rotate: [0, 0, Math.PI / 2], at: [0, 0, 0] }), part(box(0.68, 0.16, 0.15, 0.06), '#c4344f', { at: [-0.38, 0, 0] }), ...[-0.62, -0.46, -0.3, -0.14].map((x) => part(box(0.05, 0.18, 0.17, 0.02), '#ffe9b0', { rotate: [0, 0, 0.5], at: [x, 0, 0] }))] },
];
export const blade = (i) => once(`blade${i}`, () => merge(BLADES[i].make()));

// ---------------------------------------------------------------- the course
export const LOOKS = [
  { top: '#ffd08a', side: '#e0964f', leg: '#ff8f7a', sky: ['#aeeaff', '#ffe3ec'], far: ['#ffb8cc', '#ffd9a0'] },
  { top: '#c4a07a', side: '#8f6a4a', leg: '#5a8fc4', sky: ['#ffe0a8', '#fff3dc'], far: ['#ffc27a', '#a8d8e8'] },
  { top: '#ffffff', side: '#ff9ac4', leg: '#8fe8d4', sky: ['#ffc4e0', '#fff0f6'], far: ['#c9b8ff', '#ffd0a8'] },
  { top: '#b8a0ff', side: '#6f55d0', leg: '#ffc93c', sky: ['#9a8bff', '#ffd0ea'], far: ['#ff9ad0', '#7ad8ff'] },
];
export const DEEP = 2.3;
export function table({ x0, x1 }, look) {
  const w = x1 - x0,
    n = Math.max(2, Math.round(w / 1.4)),
    m = Math.max(1, Math.round(w / 5));
  return merge([
    ...Array.from({ length: n }, (_, i) => part(box(w / n - 0.025, 0.24, DEEP, 0.05), i % 2 ? look.top : new THREE.Color(look.top).multiplyScalar(0.93), { at: [(w / n) * (i + 0.5), -0.12, 0] })),
    part(box(w - 0.06, THICK - 0.2, DEEP - 0.14, 0.08), look.side, { at: [w / 2, -THICK / 2 - 0.06, 0] }),
    ...Array.from({ length: m }, (_, i) => part(cyl(0.34, 0.5, 9, 12), look.leg, { at: [(w * (i + 0.5)) / m, -5, 0] })),
    ...Array.from({ length: m }, (_, i) => part(cyl(0.6, 0.4, 0.3, 14), look.side, { at: [(w * (i + 0.5)) / m, -0.66, 0] })),
  ]);
}
export const mat = () =>
  merge([
    part(box(0.9, 0.1, DEEP - 0.3, 0.04), '#f0344f', { at: [0, 0.05, 0] }),
    ...[-0.3, 0, 0.3].flatMap((x) => [-0.8, -0.4, 0, 0.4, 0.8].map((z) => part(cone(0.075, 0.17, 6), '#ffd6dc', { at: [x, 0.17, z] }))),
  ]);
const TINTS = ['#3fc8ff', '#58d06c', '#ffc93c', '#ff8a3c', '#ff4f8a'];
/** The pillar with a price on every part. */
export function pillar() {
  const g = new THREE.Group(),
    vinyl = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.36, envMapIntensity: 0.5 });
  let from = -0.1;
  PILLAR.forEach(({ top, times }, i) => {
    const h = top - from,
      m = new THREE.Mesh(merge([part(box(1.8, h - 0.05, DEEP + 0.2, 0.12), TINTS[i], { at: [0.9, from + h / 2, 0] })]), vinyl),
      sign = new THREE.MeshBasicMaterial({ map: words(`x${times}`, { size: 118, ink: '#2d2a55' }), transparent: true });
    m.castShadow = m.receiveShadow = true;
    g.add(m);
    for (const side of [0, 1]) {
      const s = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 0.85), sign);
      s.position.set(side ? 0.9 : -0.012, from + h / 2, side ? DEEP / 2 + 0.115 : 0);
      s.rotation.y = side ? 0 : -Math.PI / 2;
      g.add(s);
    }
    from = top;
  });
  const cap = new THREE.Mesh(merge([part(box(2.1, 0.3, DEEP + 0.5, 0.12), '#ffffff', { at: [0.9, from + 0.13, 0] }), part(cone(0.5, 0.9, 5), '#ffe14d', { at: [0.9, from + 0.7, 0] })]), vinyl);
  g.add(cap);
  return g;
}
export const cloud = () => merge([B(0.9, '#ffffff', [0, 0, 0], [1.4, 0.8, 0.9]), B(0.7, '#ffffff', [1, -0.1, 0], [1.2, 0.8, 0.9]), B(0.6, '#ffffff', [-1, -0.12, 0.1], [1.2, 0.8, 0.9])]);
export const tower = (c) => merge([part(box(2.4, 14, 2.4, 0.4), c, { at: [0, -7, 0] }), part(box(2.8, 0.5, 2.8, 0.2), '#ffffff', { at: [0, 0.1, 0] })]);
