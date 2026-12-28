// Everything in the sea. Fish swim towards +x and are seen from +z; faces look towards +z.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
export function part(geometry, color, { at, scale, rotate } = {}) {
  const g = geometry.index ? geometry.toNonIndexed() : geometry;
  if (scale) g.scale(...(Array.isArray(scale) ? scale : [scale, scale, scale]));
  if (rotate) g.rotateX(rotate[0]).rotateY(rotate[1]).rotateZ(rotate[2]);
  if (at) g.translate(...at);
  const c = new THREE.Color(color),
    n = g.attributes.position.count,
    colors = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.toArray(colors, i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  g.deleteAttribute('uv');
  return g;
}
export const merge = (p) => mergeGeometries(p.flat(Infinity));
export const vinyl = (extra = {}) =>
  new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.36, envMapIntensity: 0.5, ...extra });
const ball = (r, w = 12, h = 8) => new THREE.SphereGeometry(r, w, h);
const cyl = (a, b, h, n = 14) => new THREE.CylinderGeometry(a, b, h, n);
const cone = (r, h, n = 12) => new THREE.ConeGeometry(r, h, n);
const box = (x, y, z, r = 0.06) => new RoundedBoxGeometry(x, y, z, 2, r);
const ring = (R, r, n = 18) => new THREE.TorusGeometry(R, r, 6, n);
// Small parts need fewer triangles.
const B = (r, c, at, scale, rotate) => part(r < 0.07 ? ball(r, 7, 5) : ball(r), c, { at, scale, rotate });
const pair = (f) => [-1, 1].map(f);
const DARK = '#35202f';

const row = (n, f) => Array.from({ length: n }, (_, i) => f(i, (i / n) * 6.2832));
const eyes = (y, z, gap, r = 0.06) =>
  pair((k) => [
    part(ball(r, 9, 7), DARK, { scale: [0.9, 1.25, 0.6], at: [k * gap, y, z] }),
    part(ball(r * 0.38, 5, 4), '#ffffff', { at: [k * gap - r * 0.3, y + r * 0.5, z + r * 0.5] }),
  ]);
const cheeks = (y, z, gap, c = '#ff9fa8') => pair((k) => part(ball(0.065, 7, 5), c, { scale: [1.2, 0.7, 0.4], at: [k * gap, y, z] }));
const smile = (y, z, s = 1, c = '#5a2a3c') =>
  part(new THREE.TorusGeometry(0.075 * s, 0.018 * s, 5, 8, Math.PI), c, { rotate: [Math.PI, 0, 0], at: [0, y, z] });

// ---------------------------------------------------------------- the pelican
const WHITE = '#fffaf0',
  BEAK = '#ff9a1f',
  POUCH = '#ffc04a',
  goggles = (y, z, s = 1) => [
    ...pair((k) => [
      part(ring(0.155 * s, 0.045 * s, 18), '#ff5a5f', { at: [k * 0.17 * s, y, z] }),
      part(ball(0.15 * s, 14, 9), '#ffffff', { scale: [1, 1, 0.45], at: [k * 0.17 * s, y, z - 0.01] }),
      part(ball(0.075 * s, 9, 7), DARK, { scale: [1, 1.2, 0.5], at: [k * 0.15 * s, y, z + 0.055 * s] }),
      part(ball(0.028 * s, 5, 4), '#ffffff', { at: [k * 0.15 * s - 0.025 * s, y + 0.04 * s, z + 0.09 * s] }),
    ]),
  ];
/** Swimming, seen from above its back: the beak points to +y. */
export const swimmer = () =>
  merge([
    part(ball(0.52, 20, 14), WHITE, { scale: [0.98, 1.3, 0.85], at: [0, -0.4, 0] }),
    part(ball(0.3, 14, 10), WHITE, { scale: [1, 1.3, 1], at: [0, 0.28, 0.03] }),
    part(ball(0.4, 18, 12), WHITE, { scale: [1.05, 0.95, 0.95], at: [0, 0.6, 0.05] }),
    goggles(0.62, 0.4, 1.05),
    cheeks(0.42, 0.36, 0.3, '#ff9f8f'),
    part(ring(0.3, 0.085, 18), '#ff4668', { rotate: [Math.PI / 2, 0, 0], scale: [1, 0.9, 1], at: [0, 0.16, 0.03] }),
    part(box(0.14, 0.42, 0.06, 0.03), '#ff4668', { rotate: [0, 0, 0.35], at: [0.2, -0.1, 0.42] }),
    // The top of the beak lies behind the pouch.
    part(ball(0.2, 14, 10), BEAK, { scale: [1.15, 4.4, 0.55], at: [0, 1.38, -0.12] }),
    part(ball(0.1, 9, 7), '#ff5a3c', { scale: [1.1, 1.2, 0.9], at: [0, 2.2, -0.1] }),
    ...pair((k) => [
      part(ball(0.15, 9, 6), BEAK, { scale: [1, 1.5, 0.35], rotate: [0, 0, k * 0.35], at: [k * 0.24, -1.1, 0] }),
      part(cone(0.13, 0.35, 5), '#dfe6f5', { rotate: [0, 0, Math.PI], scale: [1, 1, 0.5], at: [k * 0.1, -1.12, -0.05] }),
    ]),
  ]);
/** Pivot at the throat; it swells as the beak fills. */
export const pouch = () =>
  merge([part(ball(0.3, 18, 12), POUCH, { scale: [0.95, 1.95, 0.75], at: [0, 0.52, 0] }), part(ring(0.24, 0.045, 18), BEAK, { rotate: [Math.PI / 2, 0, 0], scale: [1, 1, 0.8], at: [0, 0.94, 0] })]);
/** Pivot at the shoulder, reaching to +x. */
export const wing = () =>
  merge([
    part(ball(0.4, 14, 9), WHITE, { scale: [1.35, 0.72, 0.28], at: [0.42, -0.08, 0] }),
    ...[0, 1, 2].map((i) => part(ball(0.22, 10, 7), i % 2 ? '#56678f' : '#465680', { scale: [1.5, 0.5, 0.3], rotate: [0, 0, -0.5 - i * 0.32], at: [0.86 - i * 0.16, -0.2 - i * 0.13, -0.03] })),
  ]);
/** Standing and proud, with a fish in its beak. */
export const stander = () =>
  merge([
    part(ball(0.72, 24, 16), WHITE, { scale: [1.02, 1.08, 0.9], at: [0, 0.92, -0.05] }),
    part(ball(0.33, 16, 10), WHITE, { scale: [1, 1.2, 1], at: [0, 1.6, 0] }),
    part(ball(0.5, 22, 15), WHITE, { scale: [1.1, 0.95, 0.95], at: [0, 2.05, 0] }),
    ...[-0.12, 0, 0.12].map((x) => part(cone(0.07, 0.3, 6), '#ffe9a0', { rotate: [-0.3, 0, -x * 3], at: [x, 2.58, -0.08] })),
    goggles(2.15, 0.46, 1.25),
    part(ring(0.5, 0.05, 24), '#ff5a5f', { rotate: [Math.PI / 2, 0, 0], at: [0, 2.17, 0] }),
    cheeks(1.86, 0.43, 0.4, '#ff9f8f'),
    // the big beak, hanging down in front
    part(ball(0.42, 22, 15), POUCH, { scale: [1.12, 1.1, 0.95], at: [0, 1.36, 0.62] }),
    part(ball(0.2, 16, 10), BEAK, { scale: [1.7, 3.1, 0.8], rotate: [-0.42, 0, 0], at: [0, 1.62, 0.82] }),
    part(ball(0.09, 9, 7), '#ff5a3c', { at: [0, 1.06, 1.14] }),
    ...pair((k) => part(ball(0.13, 8, 6), '#3f9dff', { scale: [1.3, 0.55, 0.35], rotate: [0, 0, k * 0.5], at: [0.62, 1.66 + k * 0.08, 0.62] })),
    part(ball(0.15, 10, 7), '#5fb4ff', { scale: [1.4, 0.8, 0.6], at: [0.42, 1.66, 0.64] }),
    part(ring(0.38, 0.1, 22), '#ff4668', { rotate: [Math.PI / 2, 0, 0], at: [0, 1.6, 0] }),
    ...pair((k) => [
      part(ball(0.4, 14, 9), WHITE, { scale: [0.42, 1.35, 0.8], rotate: [0, 0, k * 0.28], at: [k * 0.76, 0.95, -0.02] }),
      part(ball(0.24, 10, 7), '#465680', { scale: [0.45, 1.3, 0.8], rotate: [0, 0, k * 0.2], at: [k * 0.9, 0.52, -0.04] }),
      part(cyl(0.05, 0.05, 0.3, 7), BEAK, { at: [k * 0.27, 0.16, 0.05] }),
      part(ball(0.2, 10, 6), BEAK, { scale: [1, 0.3, 1.35], at: [k * 0.27, 0.05, 0.16] }),
    ]),
  ]);

// ---------------------------------------------------------------- twelve fish, each with its own shape as well as colour
// Eyes and mouths are on both sides, because fish turn round.
const eye = (x, y, z, r = 0.07) => pair((k) => [part(ball(r, 9, 7), '#ffffff', { scale: [1, 1, 0.5], at: [x, y, k * z] }), part(ball(r * 0.6, 7, 5), DARK, { scale: [1, 1.1, 0.5], at: [x + r * 0.2, y, k * (z + r * 0.35)] })]);
const tail = (x, c, s = 1) => pair((k) => part(ball(0.13 * s, 9, 6), c, { scale: [1.25, 0.6, 0.3], rotate: [0, 0, -k * 0.6], at: [x - 0.08 * s, k * 0.075 * s, 0] }));
const grin = (x, y, z) => pair((k) => part(new THREE.TorusGeometry(0.04, 0.012, 4, 6, Math.PI), DARK, { rotate: [Math.PI, 0, 0], at: [x, y, k * z] }));
const plain = (c, d, { l = 0.32, h = 0.22, stripes = [], fin = true, belly } = {}) => [
  part(ball(1, 16, 10), c, { scale: [l, h, h * 0.62] }),
  belly && part(ball(1, 12, 8), belly, { scale: [l * 0.86, h * 0.7, h * 0.6], at: [0.02, -h * 0.28, 0.012] }),
  ...stripes.map((x) => part(ball(1, 10, 8), d, { scale: [0.035, h * Math.sqrt(1 - (x / l) ** 2) * 1.03, h * 0.66 * Math.sqrt(1 - (x / l) ** 2)], at: [x, 0, 0] })),
  tail(-l, d),
  fin && part(ball(0.12, 8, 6), d, { scale: [1.2, 0.8, 0.3], rotate: [0, 0, 0.4], at: [-0.04, h * 0.95, 0] }),
  part(ball(0.08, 7, 5), d, { scale: [1.2, 0.6, 0.4], rotate: [0, 0, 0.5], at: [-0.03, -h * 0.25, h * 0.62] }),
  eye(l * 0.55, h * 0.2, h * 0.5),
  grin(l * 0.72, -h * 0.25, h * 0.36),
].filter(Boolean);
const SHAPES = [
  () => plain('#ff8f70', '#ff5f52', { belly: '#ffd9bd' }),
  () => plain('#ffd93c', '#ff9f1f', { l: 0.27, h: 0.29, belly: '#fff0a8' }),
  () => plain('#3fd8a4', '#138f78', { stripes: [-0.14, 0, 0.12] }),
  () => [part(ball(0.29, 16, 11), '#b4dc3c'), part(ball(0.24, 12, 8), '#f2ffc0', { at: [0.03, -0.08, 0.05] }), ...row(9, (i, a) => part(cone(0.045, 0.14, 5), '#6d9a1c', { at: [0, 0.34, 0] }).rotateZ(a)), tail(-0.3, '#6d9a1c', 0.9), eye(0.15, 0.07, 0.24, 0.08), grin(0.2, -0.06, 0.24)],
  () => [part(ball(1, 14, 9), '#ffab2e', { scale: [0.36, 0.3, 0.1] }), ...pair((k) => part(cone(0.24, 0.34, 4), '#ff8a1f', { scale: [1, 1, 0.3], rotate: [0, 0, k > 0 ? 0.25 : Math.PI - 0.25], at: [-0.05, k * 0.28, -0.01] })), part(box(0.46, 0.04, 0.04, 0.015), '#d9651a', { at: [-0.5, 0, 0] }), B(0.05, '#fff0b8', [-0.1, 0.1, 0.09]), B(0.05, '#fff0b8', [-0.12, -0.1, 0.09]), eye(0.2, 0.08, 0.08), grin(0.25, -0.05, 0.08)],
  () => plain('#ff3f5a', '#ffffff', { l: 0.36, h: 0.2, stripes: [-0.08, 0.1] }),
  () => [part(ball(1, 14, 12), '#8a5cf0', { scale: [0.2, 0.36, 0.13] }), ...pair((k) => part(ball(0.16, 9, 6), '#5b35c4', { scale: [0.6, 1.5, 0.3], rotate: [0, 0, k * 0.5], at: [-0.12, k * 0.38, 0] })), part(ball(1, 9, 8), '#ffd84a', { scale: [0.04, 0.33, 0.135], at: [-0.02, 0, 0] }), tail(-0.2, '#5b35c4'), eye(0.1, 0.1, 0.1), grin(0.13, -0.05, 0.11)],
  () => [part(ball(1, 14, 8), '#39b8ff', { scale: [0.5, 0.11, 0.1] }), part(cone(0.035, 0.32, 6), '#ffe14d', { rotate: [0, 0, -Math.PI / 2], at: [0.6, 0, 0] }), part(ball(1, 10, 6), '#e4f8ff', { scale: [0.42, 0.06, 0.09], at: [0, -0.05, 0.02] }), part(ball(0.13, 8, 6), '#1f6fd0', { scale: [1.2, 1, 0.3], rotate: [0, 0, 0.5], at: [-0.1, 0.13, 0] }), tail(-0.48, '#1f6fd0', 1.1), eye(0.33, 0.03, 0.07, 0.055)],
  () => [part(ball(0.3, 16, 11), '#7f9cf5', { scale: [1.05, 0.95, 0.75] }), part(ball(0.2, 10, 7), '#4d63c9', { scale: [1.1, 0.5, 0.8], at: [0.15, -0.09, 0.05] }), ...[0.07, 0.16, 0.25].map((x) => part(cone(0.025, 0.07, 4), '#ffffff', { at: [x, -0.04, 0.2 - x * 0.2] })), part(cyl(0.014, 0.014, 0.34, 5), '#4d63c9', { rotate: [0, 0, -0.7], at: [0.2, 0.38, 0] }), B(0.09, '#fff27a', [0.33, 0.52, 0]), tail(-0.32, '#4d63c9'), eye(0.1, 0.1, 0.19, 0.08)],
  () => [...Array.from({ length: 7 }, (_, i) => part(ball(0.13 - i * 0.012, 10, 7), i % 2 ? '#2ff0c8' : '#1ab8d8', { at: [0.32 - i * 0.14, Math.sin(i * 1.1) * 0.1, 0] })), ...pair((k) => part(ball(0.07, 7, 5), '#ff7fd0', { scale: [1.2, 0.6, 0.4], at: [0.2, k * 0.14, 0] })), eye(0.36, 0.05, 0.1, 0.06)],
  () => [plain('#c4f4ff', '#6fd0ff', { l: 0.38, h: 0.23, fin: false }), ...[-0.18, -0.04, 0.1].map((x, i) => part(cone(0.07, 0.24, 4), i % 2 ? '#a98bff' : '#ff9fe0', { rotate: [0, 0, 0.3], at: [x, 0.25, 0] }))],
  () => [part(ball(1, 18, 12), '#4f6bff', { scale: [0.48, 0.34, 0.28] }), part(ball(1, 14, 9), '#dfe6ff', { scale: [0.42, 0.22, 0.27], at: [0.04, -0.12, 0.02] }), ...[[-0.2, 0.14], [0, 0.2], [0.15, 0.14], [-0.08, 0.04]].map(([x, y]) => part(ball(0.035, 6, 4), '#fff27a', { at: [x, y, 0.23] })), tail(-0.48, '#3247c8', 1.6), eye(0.3, 0.02, 0.21, 0.06), ...pair((k) => part(ball(0.07, 7, 5), '#aee6ff', { scale: [0.7, 1.3, 0.6], rotate: [0, 0, k * 0.7], at: [0.1 - k * 0.08, 0.42, 0] }))],
];
export const fish = (k) => merge(SHAPES[k]()).scale(1.18, 1.18, 1.18);
export const halo = () => merge([part(ring(0.52, 0.035, 26), '#ffe14d'), ...row(4, (i, a) => B(0.06, '#fff6b8', [Math.cos(a + 0.6) * 0.52, Math.sin(a + 0.6) * 0.52, 0.03]))]);

// ---------------------------------------------------------------- things to meet
export const jelly = () =>
  merge([
    part(new THREE.SphereGeometry(0.5, 20, 10, 0, 6.2832, 0, Math.PI / 2), '#ff5cc0', { scale: [1.1, 1.05, 0.9] }),
    part(cyl(0.55, 0.5, 0.08, 20), '#ffa3e0', { scale: [1, 1, 0.82], at: [0, -0.01, 0] }),
    ...row(9, (i, a) => B(0.1, '#ff8ad4', [Math.cos(a) * 0.47, -0.06, Math.sin(a) * 0.38])),
    ...[-0.3, -0.1, 0.1, 0.3].map((x, i) => Array.from({ length: 5 }, (_, j) => part(ball(0.065 - j * 0.006, 6, 5), i % 2 ? '#c93fa0' : '#ff8ad4', { scale: [1, 1.5, 1], at: [x + Math.sin(j * 1.3 + i) * 0.055, -0.17 - j * 0.14, 0] }))),
    ...pair((k) => [
      part(ball(0.095, 9, 7), '#ffffff', { scale: [1, 1.1, 0.5], at: [k * 0.17, 0.2, 0.4] }),
      part(ball(0.05, 7, 5), DARK, { at: [k * 0.15, 0.18, 0.44] }),
      part(box(0.2, 0.05, 0.05, 0.02), '#8f1f6f', { rotate: [0, 0, k * 0.45], at: [k * 0.18, 0.33, 0.4] }),
    ]),
    part(new THREE.TorusGeometry(0.06, 0.018, 5, 8, Math.PI), '#8f1f6f', { at: [0, 0.03, 0.45] }),
  ]);
export const coin = () => merge([part(cyl(0.25, 0.25, 0.08, 20), '#ffc21a', { rotate: [Math.PI / 2, 0, 0] }), part(cyl(0.18, 0.18, 0.1, 18), '#ffdf5a', { rotate: [Math.PI / 2, 0, 0] }), part(box(0.06, 0.18, 0.12, 0.02), '#f29a0a')]);
export const bubble = () => merge([part(ball(0.5, 20, 14), '#ffffff')]);
export const shine = () => merge([part(ball(0.1, 8, 6), '#ffffff', { scale: [1.5, 0.8, 0.5], rotate: [0, 0, 0.7], at: [-0.24, 0.27, 0.3] }), part(ring(0.5, 0.025, 28), '#e4fbff')]);
export const chest = () =>
  merge([
    part(box(1.3, 0.62, 0.8, 0.08), '#a5602f', { at: [0, 0.31, 0] }),
    part(cyl(0.4, 0.4, 1.3, 16), '#bd7338', { rotate: [0, 0, Math.PI / 2], at: [0, 0.8, -0.32] }),
    ...pair((k) => part(box(0.14, 0.7, 0.86, 0.04), '#ffc93c', { at: [k * 0.42, 0.33, 0] })),
    ...Array.from({ length: 13 }, (_, i) => B(0.12, ['#ffd23c', '#ffe88a', '#ff5c7a', '#5fd8ff'][i % 4], [-0.48 + (i % 7) * 0.16, 0.66 + (i % 3) * 0.07, 0.05 + (i % 2) * 0.17])),
    part(box(0.2, 0.24, 0.1, 0.04), '#ffc93c', { at: [0, 0.45, 0.42] }),
  ]);
export const buoy = () =>
  merge([
    part(cyl(0.95, 1.1, 0.34, 28), '#ff5a5f', { at: [0, -0.17, 0] }),
    part(cyl(1.02, 1.06, 0.12, 28), '#ffffff', { at: [0, -0.16, 0] }),
    part(cyl(0.82, 0.9, 0.1, 28), '#ffe3c4', { at: [0, 0.02, 0] }),
    part(cyl(0.7, 0.3, 0.9, 18), '#c93f52', { at: [0, -0.75, 0] }),
  ]);

// ---------------------------------------------------------------- the sea, zone by zone
export const rock = () => merge([part(new THREE.IcosahedronGeometry(1, 1), '#ffffff', { scale: [1, 1.25, 0.8] }), part(new THREE.IcosahedronGeometry(0.6, 1), '#e8e8f0', { at: [0.55, -0.7, 0.35] })]);
const DECOR = [
  () => [...row(7, (i) => part(ball(0.16, 8, 6), i % 2 ? '#ff7f9f' : '#ff9fb8', { scale: [0.7, 2.2, 0.7], rotate: [0, 0, (i - 3) * 0.25], at: [(i - 3) * 0.13, 0.35 - Math.abs(i - 3) * 0.05, (i % 2) * 0.1] })), B(0.2, '#ffd23c', [0.45, 0.05, 0.2]), B(0.13, '#ffe88a', [0.6, 0, 0.3])],
  () => [-0.3, 0, 0.3].map((x, j) => Array.from({ length: 9 }, (_, i) => part(ball(0.17, 7, 5), (i + j) % 2 ? '#3fae62' : '#2c8f55', { scale: [1.5, 0.75, 0.35], rotate: [0, 0, (i % 2 ? 1 : -1) * 0.5], at: [x + Math.sin(i * 0.8 + j) * 0.12 + (i % 2 ? 0.14 : -0.14), i * 0.27, j * 0.1] }))),
  () => [[0, 0.8, '#ff8a3d'], [0.34, 0.55, '#ffb52e'], [-0.32, 0.6, '#e85aa8'], [0.12, 0.35, '#4fd0c0']].map(([x, h, c], i) => [part(cyl(0.17, 0.12, h, 12), c, { at: [x, h / 2, i * 0.1] }), part(ring(0.16, 0.045, 14), '#fff0d8', { rotate: [Math.PI / 2, 0, 0], at: [x, h, i * 0.1] }), part(cyl(0.12, 0.12, 0.02, 10), '#7a2f5a', { at: [x, h, i * 0.1] })]),
  () => [part(cyl(0.34, 0.34, 0.7, 14), '#a5703f', { rotate: [0, 0, 0.35], at: [0, 0.35, 0] }), ...[-0.2, 0.2].map((y) => part(cyl(0.36, 0.36, 0.07, 14), '#56607a', { at: [0, y, 0] }).rotateZ(0.35).translate(0, 0.35, 0)), part(box(0.16, 1.5, 0.12, 0.03), '#8a5a34', { rotate: [0, 0, -0.5], at: [0.45, 0.4, 0.1] }), part(ring(0.3, 0.08, 16), '#ff5a5f', { at: [-0.45, 0.2, 0.3] })],
  () => [[0, 0.7, '#5ff0ff'], [0.36, 0.42, '#c88bff'], [-0.34, 0.5, '#7dffb0']].map(([x, h, c]) => [part(cyl(0.05, 0.08, h, 8), '#d9e4ff', { at: [x, h / 2, 0.1] }), part(new THREE.SphereGeometry(0.24, 14, 7, 0, 6.2832, 0, Math.PI / 2), c, { at: [x, h, 0.1] }), ...row(5, (i, a) => B(0.035, '#ffffff', [x + Math.cos(a) * 0.14, h + 0.17, 0.1 + Math.sin(a) * 0.14]))]),
  () => [[0, 1.1, 0, '#8fe8ff'], [0.28, 0.75, -0.4, '#d4a8ff'], [-0.28, 0.8, 0.4, '#ff9fe0'], [0.5, 0.45, -0.8, '#b8fff0']].map(([x, h, r, c]) => part(new THREE.CylinderGeometry(0.02, 0.17, h, 5), c, { rotate: [0, 0, r], at: [x, h / 2, 0.1] })),
];
export const decor = (z) => merge(DECOR[z]());
/** Water at the start of each zone, colour of the rocks, and whether its plants glow. */
export const SEA = [
  { water: '#35c9e8', rock: '#e0b48a' },
  { water: '#1fa88f', rock: '#7f9a6a' },
  { water: '#3a86d8', rock: '#c07a9a' },
  { water: '#2a5fae', rock: '#6f7f9f' },
  { water: '#1d2f7a', rock: '#46509a' },
  { water: '#3a1f78', rock: '#7a5fc0' },
];
export const seabed = () =>
  merge([
    part(ball(1, 28, 12), '#ffe0a3', { scale: [9, 1.5, 3], at: [0, -1.5, -0.5] }),
    ...[[-2.4, 0.4], [2.1, 0.7]].map(([x, z], j) => [...row(5, (i, a) => part(ball(0.16, 8, 5), j ? '#ff8a5c' : '#ff6f9f', { scale: [1.7, 0.7, 0.6] }).rotateZ(a + 0.3).translate(x + Math.cos(a + 0.3) * 0.22, 0.12 + Math.sin(a + 0.3) * 0.22, z)), B(0.15, '#ffd0b0', [x, 0.12, z + 0.05])]),
    part(ball(0.3, 12, 8), '#fff0dc', { scale: [1.2, 0.7, 0.8], at: [-1.3, 0.05, 1] }),
  ]);
export const cloud = () => merge([part(ball(0.8, 12, 8), '#ffffff'), part(ball(0.6, 12, 8), '#ffffff', { at: [0.8, -0.15, 0] }), part(ball(0.55, 12, 8), '#ffffff', { at: [-0.8, -0.2, 0] })]);
export const island = () =>
  merge([
    part(ball(1, 20, 10), '#ffe0a3', { scale: [2.6, 0.7, 1.2] }),
    part(ball(1, 16, 9), '#74c84c', { scale: [1.9, 0.75, 0.9], at: [0, 0.3, -0.1] }),
    ...Array.from({ length: 6 }, (_, i) => part(cyl(0.1, 0.12, 0.4, 8), i % 2 ? '#a5703f' : '#b98350', { rotate: [0, 0, -0.12], at: [0.3 + i * 0.07, 1.05 + i * 0.34, 0] })),
    ...row(7, (i, a) => part(ball(0.5, 9, 6), i % 2 ? '#3fae4e' : '#56c562', { scale: [1.3, 0.22, 0.5], rotate: [0, 0, -0.35], at: [0.5, 0, 0] }).rotateY(a).translate(0.75, 3.05, 0)),
    ...[0, 1].map((i) => B(0.13, '#8a5230', [0.62 + i * 0.22, 2.88, 0.18])),
  ]);
