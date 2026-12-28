// Everything in the garden. Plants stand on y = 0; faces look towards +z.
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


// ---------------------------------------------------------------- flowers, one shape and colour for each kind
export const FLOWERS = [
  { name: 'tulips', color: '#ff4668', light: '#ffb3c0' },
  { name: 'sunflowers', color: '#ffc21a', light: '#ffe9a0' },
  { name: 'bluebells', color: '#3f8cff', light: '#b5d3ff' },
  { name: 'daisies', color: '#ffffff', light: '#ffffff' },
  { name: 'lavender', color: '#9a58f0', light: '#dcc4ff' },
  { name: 'marigolds', color: '#ff7a1f', light: '#ffcfa0' },
];
const LEAF = '#3fae4e',
  leaves = (s = 1) => [
    part(cyl(0.035, 0.045, 0.34, 6), LEAF, { at: [0, 0.17, 0] }),
    ...pair((k) => part(ball(0.17, 8, 5), k > 0 ? '#56c562' : LEAF, { scale: [1.15 * s, 0.22, 0.55], rotate: [0, 0, k * 0.45], at: [k * 0.17, 0.13, 0.04] })),
  ],
  // Heads lean back towards the player, who looks down from the front.
  head = (g, y = 0.42, tip = 0.62) => g.flat(Infinity).map((p) => p.rotateX(-tip).translate(0, y, 0.02)),
  petals = (n, r, size, scale, color, turn = 0, z = 0) =>
    row(n, (i, a) => part(ball(size, 8, 5), Array.isArray(color) ? color[i % color.length] : color, { scale }).rotateZ(a + turn).translate(Math.cos(a + turn) * r, Math.sin(a + turn) * r, z)),
  face = (z, s = 1, eye = DARK) => [
    ...pair((k) => part(ball(0.03 * s, 6, 5), eye, { scale: [0.9, 1.3, 0.6], at: [k * 0.065 * s, 0.02 * s, z] })),
    part(new THREE.TorusGeometry(0.03 * s, 0.009 * s, 4, 6, Math.PI), eye, { rotate: [Math.PI, 0, 0], at: [0, -0.02 * s, z] }),
  ];
const BLOOMS = [
  () => [leaves(1.1), head([
    part(ball(0.25, 14, 10), '#ff4668', { scale: [1, 1.1, 0.85], at: [0, 0.02, 0] }),
    ...[-0.17, 0, 0.17].map((x) => part(ball(0.13, 8, 7), x ? '#ff6f88' : '#ff8ba0', { scale: [0.85, 1.5, 0.8], rotate: [0, 0, -x * 1.6], at: [x, 0.15, x ? 0.02 : 0.08] })),
    face(0.225, 1.15),
  ], 0.44, 0.35)],
  () => [leaves(), head([
    petals(12, 0.24, 0.12, [1.25, 0.6, 0.35], ['#ffc21a', '#ffd84a']),
    part(ball(0.2, 14, 8), '#8a4f24', { scale: [1, 1, 0.45], at: [0, 0, 0.04] }),
    face(0.13, 1.25, '#ffffff'),
  ])],
  () => [leaves(0.9), head([
    petals(5, 0.17, 0.17, [1.15, 0.85, 0.4], ['#3f8cff', '#5aa0ff']),
    petals(5, 0.1, 0.1, [1.1, 0.7, 0.4], '#8fc0ff', 0.63, 0.06),
    part(ball(0.095, 10, 7), '#fff3b0', { scale: [1, 1, 0.6], at: [0, 0, 0.09] }),
    face(0.148, 0.8),
  ])],
  () => [leaves(), head([
    petals(9, 0.22, 0.125, [1.3, 0.62, 0.35], ['#ffffff', '#f3efff']),
    part(ball(0.155, 12, 8), '#ffb52e', { scale: [1, 1, 0.55], at: [0, 0, 0.05] }),
    face(0.138, 1.05),
  ])],
  () => [leaves(0.9), [0, 1, 2, 3, 4].map((j) =>
    row(6 - (j > 2 ? j - 2 : 0), (i, a) => part(ball(0.085 - j * 0.007, 7, 5), (i + j) % 2 ? '#9a58f0' : '#b98aff', { at: [Math.cos(a + j * 0.5) * (0.15 - j * 0.026), 0.3 + j * 0.105, Math.sin(a + j * 0.5) * (0.15 - j * 0.026)] }))),
    B(0.06, '#d5b8ff', [0, 0.82, 0]),
    ...pair((k) => B(0.03, DARK, [k * 0.055, 0.46, 0.195])),
  ],
  () => [leaves(), head([
    petals(10, 0.2, 0.12, [1, 0.95, 0.45], ['#ff7a1f', '#ff932e']),
    petals(7, 0.12, 0.11, [1, 0.95, 0.5], '#ffab3f', 0.3, 0.07),
    part(ball(0.1, 10, 7), '#ffd23c', { scale: [1, 1, 0.7], at: [0, 0, 0.12] }),
    face(0.185, 0.85),
  ])],
];
export const flower = (k) => merge(BLOOMS[k]());
/** A young plant; its bud is a separate piece, tinted in the colour of the flower to come. */
export const sprout = () => merge(leaves(1.15));
export const bud = () => merge([part(ball(0.12, 10, 7), '#ffffff', { scale: [1, 1.2, 1], at: [0, 0.4, 0.02] })]);

/** Worn by golden flowers: a ring on the soil and a little crown. */
export const crown = () =>
  merge([
    part(ring(0.4, 0.05, 28), '#ffc61a', { rotate: [Math.PI / 2, 0, 0], at: [0, 0.05, 0] }),
    part(cyl(0.15, 0.13, 0.1, 12), '#ffc61a', { rotate: [-0.35, 0, 0], at: [0, 0.8, -0.1] }),
    ...row(5, (i, a) => [part(cone(0.055, 0.14, 5), '#ffd84a', { at: [Math.cos(a) * 0.12, 0.1, Math.sin(a) * 0.12] }).rotateX(-0.35).translate(0, 0.8, -0.1)]),
    B(0.04, '#ff4668', [0, 0.8, 0.04]),
  ]);

// ---------------------------------------------------------------- helpers
const can = () => [
  part(cyl(0.24, 0.27, 0.4, 16), '#38b6f0', { at: [0, 0.24, 0] }),
  part(ring(0.245, 0.03, 18), '#ffffff', { rotate: [Math.PI / 2, 0, 0], at: [0, 0.44, 0] }),
  part(cyl(0.215, 0.215, 0.02, 16), '#d8f6ff', { at: [0, 0.44, 0] }),
  part(ring(0.17, 0.035, 14), '#1f86c4', { at: [-0.26, 0.3, 0] }),
  part(cyl(0.035, 0.055, 0.42, 8), '#38b6f0', { rotate: [0, 0, -0.85], at: [0.33, 0.36, 0] }),
  part(cyl(0.11, 0.05, 0.08, 10), '#ffffff', { rotate: [0, 0, -0.85], at: [0.49, 0.5, 0] }),
  ...pair((k) => B(0.035, DARK, [k * 0.08, 0.28, 0.255])),
];
const hive = () => [
  ...[0.27, 0.32, 0.27, 0.17].map((r, i) => part(new THREE.TorusGeometry(r - 0.11, 0.115, 8, 20), i % 2 ? '#ffc93c' : '#ffb01f', { rotate: [Math.PI / 2, 0, 0], at: [0, 0.12 + i * 0.16, 0] })),
  part(ball(0.2, 12, 8), '#ffb01f', { at: [0, 0.38, 0] }),
  part(ball(0.09, 10, 6), '#5a3520', { scale: [1, 1, 0.4], at: [0, 0.2, 0.28] }),
  bee(0.3, 0.68, 0.1),
  bee(-0.32, 0.5, 0.16),
];
const bee = (x, y, z, s = 1) => [
  part(ball(0.1 * s, 9, 7), '#ffd23c', { scale: [1.25, 1, 1], at: [x, y, z] }),
  part(cyl(0.102 * s, 0.102 * s, 0.045 * s, 10), DARK, { rotate: [0, 0, Math.PI / 2], at: [x, y, z] }),
  ...pair((k) => part(ball(0.075 * s, 7, 5), '#ffffff', { scale: [0.8, 0.25, 1.1], at: [x, y + 0.1 * s, z + k * 0.07 * s] })),
];
const sun = () => [
  ...row(8, (i, a) => part(cone(0.085, 0.2, 5), '#ff9a1f', { rotate: [0, 0, -Math.PI / 2] }).rotateZ(a).translate(Math.cos(a) * 0.36, Math.sin(a) * 0.36, 0)),
  part(ball(0.27, 18, 12), '#ffd23c', { scale: [1, 1, 0.75] }),
  ...pair((k) => B(0.045, DARK, [k * 0.1, 0.04, 0.195], [0.9, 1.3, 0.6])),
  ...pair((k) => B(0.045, '#ff8a6a', [k * 0.17, -0.05, 0.155], [1.2, 0.7, 0.5])),
  part(new THREE.TorusGeometry(0.055, 0.015, 5, 8, Math.PI), DARK, { rotate: [Math.PI, 0, 0], at: [0, -0.03, 0.205] }),
].map((g) => g.rotateX(-0.6).translate(0, 0.42, 0));
export const HELPER = { can: () => merge(can()), bees: () => merge(hive()), sun: () => merge(sun()) };
export const beeMesh = () => merge(bee(0, 0, 0, 1.5));
export const wing = () =>
  merge([
    part(ball(0.3, 12, 7), '#ff7fd0', { scale: [1, 0.08, 0.8], at: [0.3, 0, -0.16] }),
    part(ball(0.21, 10, 6), '#ffb52e', { scale: [1, 0.09, 0.9], at: [0.24, 0, 0.2] }),
    part(ball(0.12, 8, 5), '#ffffff', { scale: [1, 0.2, 0.9], at: [0.33, 0.01, -0.16] }),
  ]);
export const flyBody = () => merge([part(ball(0.075, 8, 7), '#5a2a7a', { scale: [1, 1, 3.4] }), B(0.095, '#5a2a7a', [0, 0.02, -0.28]), ...pair((k) => B(0.03, '#ffd23c', [k * 0.09, 0.09, -0.4]))]);

// ---------------------------------------------------------------- the gardener: a hedgehog in a straw hat
export const hedgehog = () =>
  merge([
    part(ball(0.52, 18, 13), '#8a5a44', { scale: [1.05, 1.1, 0.9], at: [0, 0.62, -0.12] }),
    ...Array.from({ length: 34 }, (_, i) => {
      const y = 1 - (i / 33) * 1.5,
        a = i * 2.4,
        r = Math.sqrt(Math.max(0, 1 - y * y));
      return Math.sin(a) * r > 0.45 ? [] : [part(cone(0.1, 0.27, 5), i % 2 ? '#6f4434' : '#a06c50', { rotate: [Math.PI / 2, 0, 0], at: [0, 0, 0.56] }).applyMatrix4(new THREE.Matrix4().lookAt(new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r), new THREE.Vector3(), new THREE.Vector3(0.01, 1, 0))).translate(0, 0.66, -0.14)];
    }),
    part(ball(0.42, 18, 12), '#ffe3c4', { scale: [1, 1.12, 0.75], at: [0, 0.52, 0.17] }),
    part(ball(0.4, 20, 14), '#ffe3c4', { scale: [1.08, 0.92, 0.95], at: [0, 1.14, 0.1] }),
    part(ball(0.17, 12, 8), '#ffeedb', { scale: [1.1, 0.8, 1], at: [0, 1.05, 0.43] }),
    B(0.075, DARK, [0, 1.12, 0.59], [1.2, 0.9, 0.8]),
    eyes(1.24, 0.43, 0.18, 0.06),
    cheeks(1.06, 0.4, 0.28, '#ff9f8f'),
    smile(1.0, 0.565, 0.8),
    ...pair((k) => B(0.12, '#8a5a44', [k * 0.4, 1.32, 0], [1, 1, 0.6])),
    // dungarees, boots and hat
    part(ball(0.44, 20, 12), '#3f9b5f', { scale: [1, 0.68, 0.8], at: [0, 0.38, 0.17] }),
    ...pair((k) => part(box(0.09, 0.4, 0.05, 0.02), '#3f9b5f', { rotate: [-0.1, 0, 0], at: [k * 0.2, 0.72, 0.44] })),
    ...pair((k) => B(0.045, '#ffd23c', [k * 0.2, 0.62, 0.5])),
    ...pair((k) => B(0.16, '#ff7a59', [k * 0.2, 0.09, 0.18], [1, 0.75, 1.35])),
    ...pair((k) => part(ball(0.12, 9, 7), '#ffe3c4', { scale: [0.8, 1.7, 0.9], rotate: [0, 0, k * 0.5], at: [k * 0.47, 0.62, 0.18] })),
    part(cyl(0.66, 0.7, 0.05, 28), '#ffd98a', { rotate: [-0.16, 0, 0], at: [0, 1.48, 0.02] }),
    part(cyl(0.29, 0.38, 0.3, 22), '#ffe2a0', { rotate: [-0.16, 0, 0], at: [0, 1.62, 0] }),
    part(cyl(0.375, 0.395, 0.09, 22), '#ff5c7a', { rotate: [-0.16, 0, 0], at: [0, 1.52, 0.015] }),
    ...[[0.28, '#ffffff'], [0.02, '#ffd23c'], [-0.24, '#ff9fc8']].map(([x, c]) => [
      ...row(5, (i, a) => B(0.06, c, [x + Math.cos(a) * 0.075, 1.56 + Math.sin(a) * 0.075, 0.37 - Math.abs(x) * 0.35])),
      B(0.045, c === '#ffd23c' ? '#ff7a1f' : '#ffb52e', [x, 1.56, 0.41 - Math.abs(x) * 0.35]),
    ]),
  ]);

// ---------------------------------------------------------------- the garden itself, and what it gains with every few levels
export const tile = () => merge([part(box(0.94, 0.2, 0.94, 0.09), '#ffffff', { at: [0, -0.1, 0] })]);
export const frame = (w, h) =>
  merge([
    part(box(w + 0.1, 0.24, h + 0.1, 0.05), '#6b4030', { at: [0, -0.17, 0] }),
    ...pair((k) => part(box(w + 0.62, 0.34, 0.26, 0.1), '#d98f55', { at: [0, -0.05, k * (h / 2 + 0.17)] })),
    ...pair((k) => part(box(0.26, 0.34, h + 0.3, 0.1), '#e8a468', { at: [k * (w / 2 + 0.17), -0.05, 0] })),
    ...pair((k) => pair((j) => part(box(0.4, 0.5, 0.4, 0.1), '#c97a42', { at: [k * (w / 2 + 0.17), 0, j * (h / 2 + 0.17)] }))),
  ]);
export const fence = (n = 26) =>
  merge([
    ...Array.from({ length: n }, (_, i) => [
      part(box(0.3, 0.85, 0.09, 0.04), '#ffffff', { at: [(i - (n - 1) / 2) * 0.46, 0.42, 0] }),
      part(cone(0.21, 0.2, 4), '#ffffff', { rotate: [0, Math.PI / 4, 0], scale: [1, 1, 0.3], at: [(i - (n - 1) / 2) * 0.46, 0.92, 0] }),
    ]),
    ...[0.25, 0.62].map((y) => part(box(n * 0.46, 0.1, 0.06, 0.02), '#e6eef5', { at: [0, y, -0.05] })),
  ]);
export const tree = (a, b) =>
  merge([part(cyl(0.16, 0.24, 1.2, 9), '#a2643c', { at: [0, 0.6, 0] }), part(ball(0.85, 14, 10), a, { at: [0, 1.75, 0] }), ...[[-0.5, 2, 0.1], [0.5, 1.95, 0], [0, 2.45, 0]].map((p) => part(ball(0.55, 12, 8), b, { at: p }))]);
export const bush = (c, dot) => merge([part(ball(0.5, 12, 8), c, { scale: [1.2, 0.85, 1], at: [0, 0.28, 0] }), part(ball(0.35, 10, 7), c, { at: [0.5, 0.2, 0.1] }), ...row(6, (i, a) => B(0.08, dot, [Math.cos(a) * 0.4, 0.5 + (i % 2) * 0.12, 0.2 + Math.sin(a) * 0.25]))]);
const gnome = () => [
  part(cyl(0.2, 0.3, 0.5, 14), '#3f8cff', { at: [0, 0.25, 0] }), B(0.2, '#ffd9bd', [0, 0.6, 0.02]), B(0.17, '#ffffff', [0, 0.46, 0.12], [1.1, 1.3, 0.8]), B(0.06, '#ff9f8f', [0, 0.6, 0.22]),
  part(cone(0.25, 0.6, 14), '#ff4658', { at: [0, 1, 0] }), eyes(0.66, 0.185, 0.08, 0.026),
];
const birdhouse = () => [
  part(cyl(0.06, 0.08, 1.1, 8), '#a2643c', { at: [0, 0.55, 0] }), part(box(0.55, 0.5, 0.45, 0.05), '#7fd3f7', { at: [0, 1.3, 0] }), part(cone(0.52, 0.36, 4), '#ff6f61', { rotate: [0, Math.PI / 4, 0], at: [0, 1.72, 0] }),
  part(cyl(0.11, 0.11, 0.05, 12), '#3b2350', { rotate: [Math.PI / 2, 0, 0], at: [0, 1.33, 0.22] }), B(0.12, '#ffd23c', [0.12, 1.98, 0.05]),
];
const fountain = () => [
  part(cyl(0.72, 0.62, 0.28, 24), '#cfd6e6', { at: [0, 0.14, 0] }), part(cyl(0.62, 0.62, 0.04, 24), '#5fc8f5', { at: [0, 0.28, 0] }), part(cyl(0.09, 0.13, 0.6, 10), '#cfd6e6', { at: [0, 0.55, 0] }),
  part(cyl(0.36, 0.2, 0.13, 18), '#dfe5f2', { at: [0, 0.85, 0] }), part(cyl(0.3, 0.3, 0.03, 18), '#5fc8f5', { at: [0, 0.92, 0] }), B(0.13, '#c8f0ff', [0, 1.05, 0], [0.8, 1.5, 0.8]),
];
const windmill = () => [
  part(cyl(0.36, 0.55, 1.4, 16), '#fff3e2', { at: [0, 0.7, 0] }), part(cone(0.46, 0.5, 16), '#ff6f61', { at: [0, 1.65, 0] }), part(box(0.28, 0.4, 0.08, 0.04), '#8a5230', { at: [0, 0.2, 0.52] }),
  ...row(4, (i, a) => part(box(0.22, 0.78, 0.05, 0.02), '#ffd23c', { at: [0, 0.46, 0] }).rotateZ(a + 0.4).translate(0, 1.32, 0.48)), B(0.09, '#ff7a1f', [0, 1.32, 0.52]),
];
const pumpkin = () => [...row(7, (i, a) => part(ball(0.32, 9, 7), i % 2 ? '#ff8a2b' : '#ff9f43', { scale: [0.75, 1, 0.75], at: [Math.cos(a) * 0.24, 0.3, Math.sin(a) * 0.24] })), part(cyl(0.05, 0.08, 0.25, 7), '#3f9b5f', { rotate: [0, 0, 0.3], at: [0, 0.66, 0] })];
const glasshouse = () => [
  part(box(1.5, 0.9, 0.8, 0.06), '#c8f4ec', { at: [0, 0.45, 0] }), part(cyl(0.45, 0.45, 1.5, 3), '#e6fffa', { rotate: [Math.PI / 2, 0, Math.PI / 2], scale: [1, 0.7, 1], at: [0, 1.06, 0] }),
  ...[-0.75, -0.25, 0.25, 0.75].map((x) => part(box(0.06, 0.95, 0.86, 0.02), '#ffffff', { at: [x, 0.47, 0] })), ...[-0.5, 0, 0.5].map((x, i) => B(0.14, ['#ff4668', '#ffc21a', '#9a58f0'][i], [x, 0.4, 0.38])),
];
/** Decorations, each with the level it arrives at and its place behind the garden. */
export const DECOR = [
  { level: 2, name: 'a garden gnome', make: gnome, at: [-2.75, -4.75, 1.05] },
  { level: 4, name: 'a birdhouse', make: birdhouse, at: [2.9, -5.3, 0.95] },
  { level: 6, name: 'a fountain', make: fountain, at: [-1.55, -5.35, 0.85] },
  { level: 8, name: 'giant pumpkins', make: pumpkin, at: [1.7, -4.75, 0.9] },
  { level: 10, name: 'a windmill', make: windmill, at: [-3.35, -6.5, 1.25] },
  { level: 12, name: 'a glasshouse', make: glasshouse, at: [1.2, -6.4, 1.15] },
].map((d) => ({ ...d, geometry: () => merge(d.make()) }));

/** A new place every five levels. */
export const GARDENS = [
  { name: 'Spring Meadow', grass: '#62b444', dark: '#56a63a', soil: ['#a86a48', '#9b5f3f'], sky: ['#7fd8ff', '#dff7ff'], tree: ['#4fc463', '#7ade83'] },
  { name: 'Blossom Valley', grass: '#8fcf74', dark: '#80c166', soil: ['#a5647a', '#97586d'], sky: ['#ffb8d8', '#fff0f5'], tree: ['#ff9fc8', '#ffc4de'] },
  { name: 'Golden Autumn', grass: '#cfa945', dark: '#c09a38', soil: ['#8f5a3c', '#835034'], sky: ['#ffb877', '#fff0cf'], tree: ['#ff8a3d', '#ffb04f'] },
  { name: 'Moonlight Garden', grass: '#4f8f9f', dark: '#437f90', soil: ['#5a4a80', '#4f4073'], sky: ['#2f3f94', '#8f86dc'], tree: ['#5f7fd0', '#8fa8f0'] },
];
