// Everything at the stall. Food sits on y = 0; customers and the chef face +z.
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

// ---------------------------------------------------------------- food: raw, done or burnt
const tint = (look, raw, done) => (look === 'raw' ? raw : look === 'done' ? done : '#2b2329');
const satay = (look) =>
  [-0.24, 0, 0.24].map((x, i) => [
    part(cyl(0.022, 0.022, 1.15, 5), look === 'burnt' ? '#3a2c28' : '#e8c48a', { rotate: [Math.PI / 2, 0, 0], at: [x, 0.1, 0.12] }),
    ...[-0.33, -0.13, 0.07].map((z, j) =>
      part(ball(0.13, 9, 6), tint(look, ['#ff9f8f', '#ffb3a0'][(i + j) % 2], ['#b5601f', '#cf7a2a'][(i + j) % 2]), { scale: [0.95, 0.75, 0.85], at: [x, 0.11, z] }),
    ),
    ...(look === 'done' ? [-0.28, 0.02].map((z) => part(box(0.17, 0.03, 0.035, 0.01), '#6b3410', { rotate: [0, 0.4, 0], at: [x, 0.205, z] })) : []),
  ]);
const corn = (look) => [
  part(cyl(0.16, 0.2, 0.72, 12), tint(look, '#fff09a', '#ffc61f'), { rotate: [Math.PI / 2, 0, 0], at: [0, 0.18, -0.08] }),
  part(ball(0.16, 12, 7), tint(look, '#fff09a', '#ffc61f'), { at: [0, 0.18, -0.44] }),
  ...[-0.36, -0.22, -0.08, 0.06, 0.2].flatMap((z, i) =>
    row(9, (j, a) => part(ball(0.052, 5, 4), look === 'done' && (i * 3 + j) % 5 === 0 ? '#8a4a12' : tint(look, '#fff6b8', '#ffd84a'), { at: [Math.cos(a + i) * (0.165 + i * 0.008), 0.18 + Math.sin(a + i) * (0.165 + i * 0.008), z] })),
  ),
  ...[-0.5, 0, 0.5].map((r) => part(ball(0.2, 8, 5), look === 'burnt' ? '#3a332a' : '#6fce5a', { scale: [0.42, 0.3, 1.2], rotate: [0.25, r, 0], at: [r * 0.24, 0.13, 0.36] })),
];
const fish = (look) => [
  part(box(0.98, 0.04, 0.8, 0.02), look === 'burnt' ? '#38402c' : '#46b35a', { at: [0, 0.03, 0] }),
  part(box(0.96, 0.02, 0.05, 0.01), look === 'burnt' ? '#2b3022' : '#8fdc70', { at: [0, 0.055, 0] }),
  part(ball(0.3, 14, 9), tint(look, '#8fb8e0', '#e8622a'), { scale: [1.15, 0.45, 0.72], at: [-0.06, 0.17, 0] }),
  part(cone(0.2, 0.26, 4), tint(look, '#6f9ccc', '#c9481c'), { rotate: [0, 0, Math.PI / 2], scale: [1, 0.35, 1], at: [0.36, 0.17, 0] }),
  part(ball(0.05, 7, 5), '#ffffff', { at: [-0.28, 0.26, 0.07] }),
  part(ball(0.026, 5, 4), DARK, { at: [-0.29, 0.3, 0.08] }),
  ...(look === 'done' ? [-0.1, 0.03, 0.16].map((x) => part(box(0.035, 0.03, 0.26, 0.01), '#7a2a10', { rotate: [0, 0.3, 0], at: [x, 0.302 - Math.abs(x) * 0.22, 0] })) : []),
  part(cyl(0.11, 0.11, 0.035, 12), '#c9f06a', { at: [0.3, 0.07, 0.26] }),
];
const glass = (h, liquid, extra) => [
  part(cyl(0.27, 0.21, h, 18), liquid, { at: [0, h / 2, 0] }),
  part(ring(0.27, 0.03, 20), '#ffffff', { rotate: [Math.PI / 2, 0, 0], at: [0, h + 0.03, 0] }),
  part(cyl(0.23, 0.23, 0.05, 18), '#ffffff', { at: [0, 0.02, 0] }),
  ...extra,
];
const teh = () =>
  glass(0.52, '#d98a4a', [
    part(cyl(0.255, 0.255, 0.1, 18), '#fff0d8', { at: [0, 0.52, 0] }),
    ...row(6, (i, a) => B(0.075, '#fffaf0', [Math.cos(a) * 0.13, 0.58, Math.sin(a) * 0.13])),
    part(ring(0.14, 0.036, 14), '#ffffff', { scale: [1, 1.1, 1], at: [0.32, 0.28, 0] }),
  ]);
const bandung = () =>
  glass(0.6, '#ff86b8', [
    ...[-0.09, 0.09].map((x, i) => part(box(0.15, 0.15, 0.15, 0.03), '#e8f8ff', { rotate: [0.3, i, 0.3], at: [x, 0.62, 0.04 - i * 0.12] })),
    part(cyl(0.028, 0.028, 0.62, 6), '#ff3f6c', { rotate: [0, 0, -0.25], at: [0.13, 0.72, -0.05] }),
  ]);
const kacang = () => [
  part(cyl(0.38, 0.2, 0.26, 20), '#7fd3f7', { at: [0, 0.17, 0] }),
  part(cyl(0.2, 0.24, 0.05, 16), '#5cb8e6', { at: [0, 0.03, 0] }),
  part(ball(0.34, 16, 10), '#fffafc', { scale: [1, 1.15, 1], at: [0, 0.38, 0] }),
  part(ball(0.25, 14, 8), '#ff5f86', { scale: [1, 0.8, 1], at: [-0.1, 0.55, 0.06] }),
  part(ball(0.2, 12, 8), '#5fd07a', { scale: [1, 0.8, 1], at: [0.14, 0.55, 0.04] }),
  ...row(6, (i, a) => B(0.05, ['#a8322c', '#ffd23c', '#4a2f28'][i % 3], [Math.cos(a) * 0.32, 0.36, Math.sin(a) * 0.32])),
  B(0.075, '#ff3030', [0, 0.8, 0.03]),
];
/** In the order of FOODS in core.js. */
const MAKE = [satay, teh, corn, bandung, fish, kacang];
export const food = (i, look = 'done') => merge(MAKE[i](look));

// ---------------------------------------------------------------- customers: feet at y = 0, about 2 high
const bodyOf = (c, belly, arm = c) => [
  part(ball(0.42, 16, 12), c, { scale: [1, 1.15, 0.85], at: [0, 0.6, 0] }),
  part(ball(0.31, 14, 10), belly, { scale: [0.95, 1.15, 0.8], at: [0, 0.6, 0.14] }),
  ...pair((k) => part(ball(0.13, 10, 7), arm, { scale: [0.8, 1.9, 0.9], rotate: [0, 0, k * 0.35], at: [k * 0.42, 0.68, 0.08] })),
  ...pair((k) => B(0.15, arm, [k * 0.19, 0.08, 0.1], [1, 0.6, 1.4])),
];
const skull = (c, s = [1.08, 0.96, 1]) => part(ball(0.44, 20, 14), c, { scale: s, at: [0, 1.4, 0] });
const GUESTS = [
  // cat
  () => [
    bodyOf('#ff9d3f', '#fff1dc'),
    skull('#ff9d3f'),
    ...pair((k) => part(cone(0.17, 0.3, 4), '#ff9d3f', { rotate: [0, 0, -k * 0.3], at: [k * 0.28, 1.8, 0] })),
    ...pair((k) => part(cone(0.1, 0.19, 4), '#ffb9c4', { rotate: [0, 0, -k * 0.3], at: [k * 0.28, 1.79, 0.07] })),
    B(0.2, '#fff1dc', [0, 1.27, 0.32], [1.3, 0.75, 0.7]),
    B(0.045, '#ff6f86', [0, 1.36, 0.46]),
    ...[-0.12, 0, 0.12].map((x) => part(box(0.05, 0.2, 0.05, 0.02), '#d9731c', { rotate: [-0.5, 0, 0], at: [x, 1.74 - Math.abs(x) * 0.3, 0.27] })),
    eyes(1.46, 0.41, 0.2),
    smile(1.27, 0.47),
  ],
  // orangutan
  () => [
    bodyOf('#d9602b', '#f0884a'),
    skull('#d9602b'),
    B(0.35, '#ffc9a0', [0, 1.36, 0.17], [1.1, 0.95, 0.85]),
    B(0.22, '#ffdcbf', [0, 1.21, 0.36], [1.25, 0.8, 0.7]),
    ...row(7, (i, a) => B(0.12, '#c9501f', [Math.cos(a) * 0.17, 1.8, Math.sin(a) * 0.17 - 0.03], [0.8, 1.4, 0.8])),
    ...pair((k) => B(0.022, '#8a4a30', [k * 0.05, 1.3, 0.51])),
    eyes(1.45, 0.43, 0.15),
    smile(1.21, 0.52, 1.1),
  ],
  // hornbill
  () => [
    bodyOf('#2f2b45', '#ffffff'),
    skull('#2f2b45', [1, 1, 0.98]),
    part(cone(0.17, 0.62, 10), '#ffb52e', { rotate: [1.75, 0, 0], at: [0, 1.32, 0.62] }),
    part(ball(0.17, 12, 8), '#ff6a3a', { scale: [0.7, 0.75, 1.5], at: [0, 1.62, 0.4] }),
    ...pair((k) => B(0.13, '#ffffff', [k * 0.22, 1.46, 0.31])),
    eyes(1.47, 0.42, 0.22, 0.052),
    ...pair((k) => part(ball(0.2, 10, 6), '#211d33', { scale: [0.4, 1.4, 1], at: [k * 0.45, 0.65, 0] })),
    B(0.13, '#2f2b45', [0, 1.85, -0.12], [0.6, 1.2, 1.2], [-0.5, 0, 0]),
  ],
  // sun bear
  () => [
    bodyOf('#4a3640', '#5c4650'),
    skull('#4a3640', [1.12, 0.95, 1]),
    ...pair((k) => B(0.13, '#4a3640', [k * 0.38, 1.74, 0])),
    ...pair((k) => B(0.075, '#8a6a70', [k * 0.38, 1.74, 0.07])),
    B(0.22, '#ffdba0', [0, 1.29, 0.3], [1.15, 0.85, 0.85]),
    B(0.06, DARK, [0, 1.37, 0.49], [1.3, 0.9, 0.7]),
    part(new THREE.TorusGeometry(0.2, 0.065, 6, 14, Math.PI), '#ffc23c', { rotate: [Math.PI, 0, 0], scale: [1, 1, 0.6], at: [0, 0.94, 0.32] }),
    ...pair((k) => B(0.09, '#6a525c', [k * 0.18, 1.5, 0.36])),
    eyes(1.5, 0.425, 0.18, 0.052),
    smile(1.27, 0.48, 0.9),
  ],
  // elephant
  () => [
    bodyOf('#7fa6d8', '#a9c6ea'),
    skull('#7fa6d8', [1.05, 1, 1]),
    ...pair((k) => part(ball(0.32, 14, 9), '#7fa6d8', { scale: [0.95, 1.1, 0.28], rotate: [0, -k * 0.35, 0], at: [k * 0.58, 1.45, -0.06] })),
    ...pair((k) => part(ball(0.23, 12, 8), '#ffbdd0', { scale: [0.95, 1.1, 0.25], rotate: [0, -k * 0.35, 0], at: [k * 0.58, 1.44, 0] })),
    ...[0, 1, 2, 3].map((i) => part(ball(0.125 - i * 0.012, 10, 7), '#8fb4e2', { at: [0, 1.3 - i * 0.12, 0.44 + Math.sin(i * 0.9) * 0.1] })),
    eyes(1.5, 0.405, 0.2),
    cheeks(1.3, 0.38, 0.27),
  ],
  // proboscis monkey
  () => [
    bodyOf('#e0a35a', '#fff0d6', '#c9c0c4'),
    skull('#e0a35a'),
    B(0.33, '#ffb98a', [0, 1.36, 0.18], [1.08, 0.95, 0.85]),
    B(0.3, '#c9732e', [0, 1.68, -0.02], [1.25, 0.6, 1.1]),
    B(0.12, '#ff9a72', [0, 1.29, 0.52], [0.85, 1.5, 0.85]),
    ...pair((k) => B(0.09, '#ffb98a', [k * 0.46, 1.4, 0])),
    eyes(1.47, 0.43, 0.16),
    smile(1.1, 0.4, 0.9),
  ],
];
export const guest = (i) => merge(GUESTS[i]());

/** The chef: a tapir with an apron, a scarf and a paper hat. */
export const chef = () =>
  merge([
    part(ball(0.46, 18, 13), '#3a3550', { scale: [1, 1.1, 0.88], at: [0, 0.62, 0] }),
    part(ball(0.475, 18, 13), '#f6f2fa', { scale: [1.02, 1.02, 0.9], at: [0, 0.57, -0.02] }),
    part(ball(0.4, 24, 16), '#ff5a5f', { scale: [0.84, 1, 0.78], at: [0, 0.55, 0.185] }),
    part(box(0.34, 0.2, 0.05, 0.03), '#ffd23c', { rotate: [-0.05, 0, 0], at: [0, 0.48, 0.488] }),
    part(ball(0.44, 20, 14), '#3a3550', { scale: [1.05, 0.98, 1], at: [0, 1.42, 0] }),
    part(ball(0.23, 14, 10), '#4c4668', { scale: [1.05, 0.95, 1.2], at: [0, 1.3, 0.34] }),
    part(ball(0.13, 12, 8), '#4c4668', { scale: [1.05, 1.2, 1.05], rotate: [0.35, 0, 0], at: [0, 1.22, 0.6] }),
    ...pair((k) => B(0.024, '#211d33', [k * 0.05, 1.21, 0.725])),
    ...pair((k) => B(0.12, '#3a3550', [k * 0.35, 1.78, 0], [0.8, 1.15, 0.6])),
    ...pair((k) => B(0.07, '#f6f2fa', [k * 0.355, 1.83, 0.03], [0.8, 0.8, 0.6])),
    ...pair((k) => B(0.095, '#ffffff', [k * 0.2, 1.51, 0.35])),
    eyes(1.51, 0.43, 0.195, 0.056),
    cheeks(1.35, 0.37, 0.29),
    part(ring(0.3, 0.075, 20), '#ffd23c', { rotate: [Math.PI / 2, 0, 0], at: [0, 1.04, 0.02] }),
    part(cyl(0.3, 0.27, 0.16, 20), '#ffffff', { at: [0, 1.86, -0.02] }),
    ...row(6, (i, a) => B(0.17, '#ffffff', [Math.cos(a) * 0.19, 2.03, Math.sin(a) * 0.19 - 0.02])),
    B(0.17, '#ffffff', [0, 2.1, -0.02]),
    ...pair((k) => B(0.16, '#3a3550', [k * 0.2, 0.08, 0.12], [1, 0.6, 1.4])),
    part(ball(0.14, 10, 8), '#3a3550', { scale: [0.8, 1.8, 0.9], rotate: [0, 0, -0.4], at: [-0.47, 0.72, 0.08] }),
  ]);
/** The arm that holds up a plate of satay; it turns around the shoulder. */
export const chefArm = () => merge([part(ball(0.14, 10, 8), '#3a3550', { scale: [0.85, 1.9, 0.9], at: [0.04, 0.2, 0] }), B(0.12, '#4c4668', [0.06, 0.44, 0.02])]);

// ---------------------------------------------------------------- the stall
export const counter = () => merge([part(box(6.6, 0.3, 5.6, 0.1), '#e0a062', { at: [0, -0.15, 0.95] }), ...[-1.75, 3.72].map((z) => part(box(6.7, 0.36, 0.2, 0.08), '#ff6f61', { at: [0, -0.14, z] })),
  ...Array.from({ length: 9 }, (_, i) => part(box(0.03, 0.01, 5.3, 0.004), '#c98849', { at: [-2.9 + i * 0.73, 0.004, 0.95] })),
  ...Array.from({ length: 12 }, (_, i) => part(box(0.55, 1.1, 0.08, 0.03), i % 2 ? '#ffffff' : '#ff6f61', { at: [-3.02 + i * 0.55, -0.8, -1.72] })),
]);
export const grillBox = () =>
  merge([
    part(box(4.7, 0.34, 2.5, 0.1), '#4a4258', { at: [0, 0.13, 0] }),
    part(box(4.44, 0.05, 2.24, 0.02), '#2a2332', { at: [0, 0.3, 0] }),
    ...pair((k) => part(ring(0.2, 0.05, 12), '#c9c4d8', { rotate: [0, Math.PI / 2, 0], scale: [1, 0.8, 1], at: [k * 2.42, 0.17, 0] })),
  ]);
export const coals = () =>
  merge(
    Array.from({ length: 60 }, (_, i) => {
      const r = Math.sin(i * 91.7) * 0.5 + 0.5;
      return part(ball(0.13, 6, 4), ['#ff5a1f', '#ff8a2b', '#c9301a', '#ffb52e'][i % 4], { scale: [1, 0.4, 1], at: [-2.05 + (i % 12) * 0.373 + r * 0.1, 0.32, -0.95 + Math.floor(i / 12) * 0.47 + r * 0.12] });
    }),
  );
export const grate = () =>
  merge([
    ...Array.from({ length: 12 }, (_, i) => part(cyl(0.018, 0.018, 1.02, 5), '#b9b3c9', { rotate: [Math.PI / 2, 0, 0], at: [-2.05 + i * 0.373, 0.42, 0] })),
    ...pair((k) => part(cyl(0.025, 0.025, 4.4, 5), '#d5d0e2', { rotate: [0, 0, Math.PI / 2], at: [0, 0.415, k * 0.5] })),
  ]);
export const lid = () =>
  merge([part(box(1.28, 0.16, 1.02, 0.07), '#8a82a0', { at: [0, 0.42, 0] }), part(box(0.42, 0.1, 0.12, 0.04), '#4a4258', { at: [0, 0.55, 0] })]);
export const crate = (c) =>
  merge([
    part(box(1.36, 0.1, 1.1, 0.04), c, { at: [0, 0.05, 0] }),
    ...pair((k) => part(box(1.4, 0.42, 0.1, 0.04), c, { at: [0, 0.2, k * 0.52] })),
    ...pair((k) => part(box(0.1, 0.42, 1.1, 0.04), c, { at: [k * 0.66, 0.2, 0] })),
    part(box(1.24, 0.06, 0.98, 0.02), '#fff5e0', { at: [0, 0.12, 0] }),
  ]);
export const stand = (c) =>
  merge([
    part(box(0.94, 0.12, 0.96, 0.05), c, { at: [0, 0.06, 0.06] }),
    part(cyl(0.36, 0.36, 0.03, 20), '#fff5e0', { at: [0, 0.13, 0.14] }),
    part(box(0.94, 0.46, 0.14, 0.06), c, { at: [0, 0.24, -0.38] }),
    part(box(0.98, 0.09, 0.2, 0.04), '#fff5e0', { at: [0, 0.49, -0.38] }),
  ]);
export const plate = () => merge([part(cyl(0.44, 0.34, 0.07, 24), '#ffffff', { at: [0, 0.05, 0] }), part(ring(0.4, 0.03, 26), '#7fd3f7', { rotate: [Math.PI / 2, 0, 0], at: [0, 0.09, 0] })]);
export const trayBase = (n) => part(box(0.62 * n + 0.28, 0.1, 0.92, 0.04), '#ff9f43', { at: [0, 0.02, 0] });
export const bubble = (n) => {
  const w = 0.62 * n + 0.2,
    s = new THREE.Shape();
  s.moveTo(-0.14, -0.4);
  s.lineTo(0, -0.62);
  s.lineTo(0.14, -0.4);
  const tail = (d, c, z) => part(new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }), c, { at: [0, 0, z] });
  return merge([
    part(box(w + 0.1, 0.96, 0.12, 0.055), '#3b2350', { at: [0, 0, -0.06] }),
    part(box(w, 0.86, 0.14, 0.065), '#d8efff', { at: [0, 0, 0] }),
    tail(0.06, '#d8efff', 0),
  ]);
};
export const bulb = () => merge([part(ball(0.13, 10, 8), '#ffffff', { scale: [1, 1.2, 1] })]);
export const lantern = (c) =>
  merge([
    part(ball(0.3, 14, 9), c, { scale: [1, 0.85, 1] }),
    part(cyl(0.14, 0.14, 0.09, 10), '#ffd23c', { at: [0, 0.26, 0] }),
    part(cyl(0.14, 0.14, 0.09, 10), '#ffd23c', { at: [0, -0.26, 0] }),
    part(cyl(0.02, 0.05, 0.24, 5), '#ffd23c', { at: [0, -0.42, 0] }),
  ]);
export const backStall = (a, b, wall) =>
  merge([
    part(box(2.5, 1.1, 1, 0.06), wall, { at: [0, 0.55, 0] }),
    ...pair((k) => part(cyl(0.06, 0.06, 2.6, 6), '#5a4668', { at: [k * 1.15, 1.3, 0.4] })),
    ...Array.from({ length: 7 }, (_, i) => part(box(0.38, 0.09, 1.7, 0.03), i % 2 ? a : b, { rotate: [0.32, 0, 0], at: [-1.14 + i * 0.38, 2.6, 0.25] })),
    ...Array.from({ length: 7 }, (_, i) => part(cyl(0.19, 0.19, 0.09, 12), i % 2 ? a : b, { rotate: [Math.PI / 2, 0, 0], at: [-1.14 + i * 0.38, 2.31, 1.06] })),
    ...[-0.7, 0, 0.7].map((x, i) => B(0.2, ['#ff7a59', '#ffd23c', '#8fdc70'][i], [x, 1.22, 0.1])),
  ]);
export const palm = () =>
  merge([
    ...[0, 1, 2, 3, 4].map((i) => part(cyl(0.12, 0.15, 0.62, 8), i % 2 ? '#7d5a6a' : '#6b4a5c', { rotate: [0, 0, -0.08], at: [i * 0.05, 0.3 + i * 0.56, 0] })),
    ...row(7, (i, a) => part(ball(0.9, 8, 5), i % 2 ? '#2f8f6a' : '#3fa87a', { scale: [1, 0.1, 0.3], rotate: [0, 0, -0.4], at: [0.75, 0, 0] }).rotateY(a).translate(0.25, 3, 0)),
  ]);

/** A new market every seven nights. */
export const MARKETS = [
  { name: 'Kampung Lane', sky: ['#5a3f9e', '#ff8f7a'], ground: '#7a5a94', glow: '#ffd9a0', lamp: '#ff5a5f' },
  { name: 'River Walk', sky: ['#1f4f8f', '#5fd0c4'], ground: '#3f7f9a', glow: '#ffe6b8', lamp: '#ffb52e' },
  { name: 'City Rooftop', sky: ['#2b2a6e', '#c46ad0'], ground: '#565094', glow: '#ffdcc4', lamp: '#4fd6c4' },
  { name: 'Sunset Beach', sky: ['#c4487e', '#ffc46a'], ground: '#e0a878', glow: '#ffe0b0', lamp: '#8f7bff' },
];
