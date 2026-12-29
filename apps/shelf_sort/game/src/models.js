// The goods and the shelves. Goods stand on y = 0, face +z and are about
// 0.8 wide and 0.95 high, so three fit next to each other.
import * as THREE from 'three';
import { B, DARK, ball, box, cone, createBits, cyl, eyes, merge, outline, pair, part, ring, slab } from './kit.js';
const flat = [Math.PI / 2, 0, 0];
const heart = (() => {
  const s = new THREE.Shape();
  s.moveTo(0, -0.11);
  s.bezierCurveTo(-0.2, 0.03, -0.1, 0.16, 0, 0.06);
  s.bezierCurveTo(0.1, 0.16, 0.2, 0.03, 0, -0.11);
  return s;
})();
const star = (r) => outline(Array.from({ length: 10 }, (_, i) => { const a = (i * Math.PI) / 5 + Math.PI / 2, d = i % 2 ? r * 0.5 : r; return [Math.cos(a) * d, Math.sin(a) * d]; }));
const lathe = (pts, c, n = 22) => part(new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), n), c);
export const GOODS = {
  milk: () => [
    part(box(0.52, 0.6, 0.5, 0.04), '#ffffff', { at: [0, 0.3, 0] }),
    part(box(0.54, 0.24, 0.52, 0.03), '#3fa4ff', { at: [0, 0.24, 0] }),
    part(slab(outline([[-0.25, 0], [0.25, 0], [0.06, 0.24], [-0.06, 0.24]]), 0.46, 0.01), '#dff0ff', { rotate: [0, Math.PI / 2, 0], at: [-0.23, 0.6, 0] }),
    part(box(0.5, 0.12, 0.08, 0.02), '#3fa4ff', { at: [0, 0.88, 0] }),
    part(slab(heart, 0.02, 0), '#ff5c8a', { at: [0, 0.46, 0.25], scale: 0.9 }),
    B(0.05, '#ffffff', [0, 0.24, 0.255], [2.6, 1, 0.3]),
  ],
  soda: () => [
    part(cyl(0.27, 0.27, 0.66, 24), '#f0344f', { at: [0, 0.42, 0] }),
    part(cyl(0.21, 0.27, 0.07, 24), '#dfe6f2', { at: [0, 0.785, 0] }),
    part(cyl(0.27, 0.21, 0.07, 24), '#dfe6f2', { at: [0, 0.055, 0] }),
    part(cyl(0.275, 0.275, 0.17, 24), '#ffffff', { at: [0, 0.42, 0] }),
    part(ring(0.055, 0.018, 12), '#aab4c8', { rotate: flat, at: [0, 0.83, 0.05] }),
    ...[-0.1, 0, 0.1].map((x, i) => B(0.035 + (i % 2) * 0.015, '#ffc93c', [x, 0.42 + (i % 2) * 0.03, 0.262], [1, 1, 0.4])),
  ],
  donut: () => [
    part(ring(0.26, 0.15, 26), '#e0a05f', { at: [0, 0.42, 0] }),
    part(ring(0.26, 0.145, 26), '#ff7fbe', { at: [0, 0.42, 0.045] }),
    ...Array.from({ length: 11 }, (_, i) => part(box(0.075, 0.028, 0.028, 0.01), ['#ffffff', '#ffe14d', '#6fe0ff', '#8fe87a'][i % 4], { rotate: [0, 0, i * 1.7], at: [Math.cos(i * 0.571) * 0.26, 0.42 + Math.sin(i * 0.571) * 0.26, 0.19] })),
  ],
  ramen: () => [
    lathe([[0, 0], [0.24, 0], [0.33, 0.52], [0.36, 0.54], [0.36, 0.6], [0, 0.6]], '#ff8a3c'),
    part(new THREE.CylinderGeometry(0.325, 0.27, 0.22, 24, 1, true), '#fff5dc', { at: [0, 0.3, 0] }),
    ...Array.from({ length: 9 }, (_, i) => part(ring(0.09, 0.03, 12), i % 2 ? '#ffe08a' : '#ffd05a', { rotate: [1.2, i, 0], at: [Math.cos(i * 0.9) * 0.17, 0.62, Math.sin(i * 0.9) * 0.17] })),
    ...pair((k) => part(cyl(0.018, 0.022, 0.62, 6), '#8a4a2a', { rotate: [0.25, 0, -0.45 - k * 0.07], at: [0.18 + k * 0.045, 0.76, -0.02] })),
    B(0.09, '#ffffff', [-0.13, 0.65, 0.17], [1, 0.6, 1]),
    B(0.045, '#ffb52e', [-0.13, 0.69, 0.18], [1, 0.8, 1]),
    B(0.07, '#f0344f', [0, 0.3, 0.3], [1, 1, 0.3]),
  ],
  jam: () => [
    lathe([[0, 0], [0.26, 0], [0.3, 0.05], [0.3, 0.48], [0.22, 0.58], [0, 0.58]], '#d92f5c'),
    part(cyl(0.27, 0.27, 0.13, 22), '#ffffff', { at: [0, 0.66, 0] }),
    ...[0, 1, 2, 3, 4, 5, 6, 7].map((i) => part(box(0.1, 0.135, 0.02, 0.005), '#ff8fa8', { at: [0, 0.66, 0.265] }).rotateY((i * Math.PI) / 4)),
    part(box(0.34, 0.26, 0.03, 0.03), '#fff5dc', { at: [0, 0.28, 0.295] }),
    B(0.07, '#f0344f', [0, 0.27, 0.315], [1, 1.15, 0.4]),
    part(cone(0.05, 0.05, 5), '#4fc05f', { rotate: [0, 0, Math.PI], at: [0, 0.355, 0.325] }),
  ],
  cupcake: () => [
    lathe([[0, 0], [0.2, 0], [0.31, 0.36], [0, 0.36]], '#6fc8f5', 16),
    ...[0.12, 0.24].map((y) => part(ring(0.23 + y * 0.25, 0.012, 18), '#ffffff', { rotate: flat, at: [0, y, 0] })),
    part(ball(0.33, 20, 10), '#ff9ac4', { scale: [1, 0.5, 1], at: [0, 0.42, 0] }),
    part(ball(0.25, 18, 10), '#ffb4d4', { scale: [1, 0.55, 1], at: [0, 0.57, 0] }),
    part(ball(0.16, 16, 10), '#ffcfe4', { scale: [1, 0.7, 1], at: [0, 0.7, 0] }),
    B(0.085, '#f0344f', [0, 0.84, 0]),
    ...Array.from({ length: 8 }, (_, i) => B(0.025, ['#ffe14d', '#ffffff', '#6fe0ff'][i % 3], [Math.cos(i * 0.8) * 0.27, 0.5 + (i % 2) * 0.07, Math.sin(i * 0.8) * 0.27])),
  ],
  juice: () => [
    part(box(0.5, 0.74, 0.36, 0.04), '#58c95f', { at: [0, 0.37, 0] }),
    part(box(0.51, 0.16, 0.37, 0.03), '#ffe14d', { at: [0, 0.1, 0] }),
    B(0.13, '#ff5c4a', [0, 0.45, 0.17], [1, 0.95, 0.4]),
    B(0.045, '#2f8a45', [0.05, 0.59, 0.18], [1.4, 0.6, 0.5], [0, 0, 0.5]),
    part(cyl(0.025, 0.025, 0.26, 8), '#ffffff', { at: [0.13, 0.84, 0] }),
    part(cyl(0.025, 0.025, 0.15, 8), '#ff5c8a', { rotate: [0, 0, 1.1], at: [0.19, 0.97, 0] }),
  ],
  mug: () => [
    lathe([[0, 0], [0.26, 0], [0.28, 0.04], [0.28, 0.56], [0.24, 0.56], [0.23, 0.48], [0, 0.48]], '#8a6bff'),
    part(ring(0.14, 0.045, 16), '#8a6bff', { at: [0.31, 0.3, 0], scale: [0.95, 1.15, 1] }),
    part(cyl(0.235, 0.235, 0.02, 20), '#7a4526', { at: [0, 0.5, 0] }),
    part(slab(star(0.15), 0.02, 0.005), '#ffe14d', { at: [-0.02, 0.29, 0.27] }),
    ...pair((k) => B(0.05, '#ffffff', [k * 0.06, 0.66 + k * 0.05, 0], [0.7, 1.5, 0.7])),
  ],
  plush: () => [
    part(box(0.6, 0.6, 0.52, 0.17), '#ffb08a', { at: [0, 0.34, 0] }),
    ...pair((k) => B(0.13, '#ffb08a', [k * 0.23, 0.68, 0])),
    ...pair((k) => B(0.075, '#ff7f8f', [k * 0.23, 0.69, 0.08])),
    part(ball(0.13, 14, 10), '#fff0dc', { scale: [1.2, 0.85, 0.6], at: [0, 0.29, 0.24] }),
    B(0.04, DARK, [0, 0.33, 0.32], [1.3, 0.9, 0.8]),
    eyes(0.44, 0.25, 0.14, 0.045),
    ...pair((k) => B(0.05, '#ff8fa0', [k * 0.22, 0.33, 0.235], [1.1, 0.7, 0.4])),
    ...pair((k) => B(0.1, '#ff9f78', [k * 0.18, 0.07, 0.2], [1, 0.8, 1])),
  ],
  cereal: () => [
    part(box(0.62, 0.86, 0.28, 0.03), '#ffb52e', { at: [0, 0.44, 0] }),
    part(box(0.63, 0.2, 0.29, 0.02), '#e8443f', { at: [0, 0.7, 0] }),
    ...[-0.18, -0.06, 0.06, 0.18].map((x) => part(ring(0.035, 0.016, 10), '#ffffff', { at: [x, 0.7, 0.148] })),
    lathe([[0, 0], [0.1, 0], [0.2, 0.14], [0, 0.14]], '#ffffff').translate(0, 0, 0).scale(1, 1, 0.35).translate(0, 0.16, 0.14),
    ...Array.from({ length: 7 }, (_, i) => part(ring(0.045, 0.02, 10), ['#e8443f', '#58c95f', '#8a6bff'][i % 3], { at: [-0.13 + (i % 4) * 0.09, 0.35 + (i > 3 ? 0.08 : 0), 0.155] })),
  ],
  honey: () => [
    part(ball(0.31, 20, 14), '#ffa51f', { scale: [1, 0.98, 1], at: [0, 0.31, 0] }),
    ...[0.17, 0.31, 0.45].map((y) => part(ring(Math.sqrt(0.31 ** 2 - (y - 0.31) ** 2), 0.028, 24), '#ffc93c', { rotate: flat, at: [0, y, 0] })),
    part(cyl(0.2, 0.2, 0.12, 20), '#8a5230', { at: [0, 0.63, 0] }),
    part(ball(0.2, 18, 8), '#a5673f', { scale: [1, 0.4, 1], at: [0, 0.69, 0] }),
    B(0.075, '#ffe14d', [0, 0.32, 0.3], [1.25, 1, 0.6]),
    ...[-0.03, 0.04].map((x) => part(box(0.022, 0.13, 0.05, 0.005), DARK, { at: [x, 0.32, 0.325] })),
    ...pair((k) => B(0.05, '#ffffff', [k * 0.04, 0.42, 0.29], [0.8, 1.2, 0.5], [0, 0, 0])),
  ],
  orange: () => [
    part(ball(0.34, 22, 16), '#ff8a1f', { scale: [1, 0.96, 1], at: [0, 0.33, 0] }),
    B(0.05, '#ffb95a', [-0.12, 0.46, 0.27], [1.6, 1, 0.5]),
    part(cyl(0.02, 0.025, 0.09, 6), '#7a4a28', { at: [0, 0.69, 0] }),
    B(0.11, '#4fc05f', [0.12, 0.72, 0], [1.4, 0.35, 0.8], [0, 0, 0.3]),
  ],
  bread: () => [
    part(slab((() => { const s = outline([[-0.26, 0], [0.26, 0], [0.26, 0.36]]); s.bezierCurveTo(0.46, 0.42, 0.36, 0.7, 0.16, 0.66); s.lineTo(-0.16, 0.66); s.bezierCurveTo(-0.36, 0.7, -0.46, 0.42, -0.26, 0.36); return s; })(), 0.34, 0.04), '#c47a3a', { at: [0, 0.05, -0.18] }),
    part(slab((() => { const s = outline([[-0.21, 0.05], [0.21, 0.05], [0.21, 0.36]]); s.bezierCurveTo(0.37, 0.42, 0.3, 0.61, 0.14, 0.59); s.lineTo(-0.14, 0.59); s.bezierCurveTo(-0.3, 0.61, -0.37, 0.42, -0.21, 0.36); return s; })(), 0.02, 0.01), '#ffe6b4', { at: [0, 0.05, 0.19] }),
    eyes(0.36, 0.22, 0.1, 0.03),
    part(ring(0.05, 0.012, 10, Math.PI), DARK, { rotate: [0, 0, Math.PI], at: [0, 0.32, 0.225] }),
  ],
  duck: () => [
    part(ball(0.3, 18, 12), '#ffd83c', { scale: [1.1, 0.8, 1], at: [0, 0.25, 0] }),
    part(ball(0.23, 18, 12), '#ffd83c', { at: [0, 0.62, 0.03] }),
    B(0.1, '#ff8a1f', [0, 0.58, 0.25], [1.3, 0.45, 1]),
    eyes(0.68, 0.225, 0.1, 0.038),
    ...pair((k) => B(0.13, '#ffc21f', [k * 0.3, 0.29, 0], [0.5, 0.9, 1.3])),
    B(0.06, '#ffc21f', [0, 0.87, 0], [0.6, 1.3, 0.6]),
  ],
  boba: () => [
    lathe([[0, 0], [0.2, 0], [0.28, 0.6], [0, 0.6]], '#e8b98a'),
    part(cyl(0.292, 0.285, 0.05, 22), '#ffffff', { at: [0, 0.61, 0] }),
    part(ball(0.27, 18, 8), '#e8f8ff', { scale: [1, 0.42, 1], at: [0, 0.63, 0] }),
    part(cyl(0.035, 0.035, 0.46, 10), '#ff5c8a', { rotate: [0, 0, -0.15], at: [0.05, 0.82, 0] }),
    ...Array.from({ length: 15 }, (_, i) => B(0.048, '#3a2430', [Math.cos(i * 0.42 * 2) * (0.2 + (i % 3) * 0.012), 0.06 + (i % 3) * 0.075, Math.sin(i * 0.42 * 2) * (0.2 + (i % 3) * 0.012)])),
    eyes(0.4, 0.245, 0.08, 0.03),
  ],
  ball: () => Array.from({ length: 6 }, (_, i) => part(new THREE.SphereGeometry(0.35, 6, 16, (i * Math.PI) / 3, Math.PI / 3), ['#3fa4ff', '#ffffff', '#ffd83c', '#ffffff', '#ff5c6d', '#ffffff'][i], { rotate: [0.9, 0.2, 0.3], at: [0, 0.35, 0] })),
};

/** One shelf: three slots wide, open at the front. */
export const CELL = { w: 3.12, h: 1.62, slot: 0.94, back: -0.86 };
export const LOOKS = [
  { sky: ['#c4f4e0', '#7fd8bc'], wood: '#ffdca4', edge: '#f0a85a', back: '#fff3dc', roof: ['#ff6f61', '#ffffff'], floor: '#8fd8c0' },
  { sky: ['#ffd6e6', '#f590b8'], wood: '#ffe9d6', edge: '#f2709f', back: '#ffb8d0', roof: ['#f2709f', '#fff0f6'], floor: '#f0a0c0' },
  { sky: ['#c4e8ff', '#7ab8ff'], wood: '#ffe27a', edge: '#ff8a5a', back: '#e4f4ff', roof: ['#ffd83c', '#4fa8ff'], floor: '#9ad0ff' },
  { sky: ['#5a4a9f', '#2a2060'], wood: '#c48a5a', edge: '#8a4f3a', back: '#5f4a8a', roof: ['#ff5c6d', '#ffd87a'], floor: '#40327a' },
];
export function shelf(look) {
  const { w, h, back } = CELL;
  return merge([
    part(box(w, 0.13, 1.5, 0.045), look.wood, { at: [0, -0.065, -0.25] }),
    part(box(w + 0.02, 0.17, 0.08, 0.03), look.edge, { at: [0, -0.07, 0.5] }),
    ...pair((k) => part(box(0.1, h, 1.4, 0.035), look.edge, { at: [(k * w) / 2, h / 2 - 0.12, -0.28] })),
    part(box(w, h, 0.08, 0.01), look.back, { at: [0, h / 2 - 0.1, back - 0.3] }),
    ...[-0.5, 0.5].map((x) => part(box(0.05, 0.05, 0.03, 0.01), look.edge, { at: [x * CELL.slot, -0.06, 0.54] })),
  ]);
}
/** The striped roof over the shelves. */
export function roof(w, look) {
  const n = Math.round(w / 0.62),
    s = w / n;
  return merge([
    ...Array.from({ length: n }, (_, i) => {
      const x = -w / 2 + s * (i + 0.5),
        c = look.roof[i % 2];
      return [part(box(s, 0.1, 1.5, 0.02), c, { rotate: [0.42, 0, 0], at: [x, 0.36, 0.1] }), part(cyl(s / 2, s / 2, 0.09, 16), c, { rotate: flat, at: [x, 0.05, 0.78] })];
    }),
    part(box(w + 0.2, 0.16, 1.5, 0.05), look.edge, { at: [0, 0, -0.35] }),
  ]);
}
/** A little lamp for the night market, a potted plant for the others. */
export const plant = () =>
  merge([
    lathe([[0, 0], [0.34, 0], [0.46, 0.6], [0, 0.6]], '#ff9f6b'),
    ...[0, 1, 2, 3, 4, 5].map((i) => part(ball(0.32, 10, 7), i % 2 ? '#4fc05f' : '#7fdc6f', { scale: [0.5, 1.6, 0.3], at: [0, 0.5, 0], rotate: [0.5, i * 1.05, 0] }).translate(0, 0.7, 0)),
  ]);
export const lantern = () =>
  merge([part(ball(0.4, 16, 10), '#ff5c4a', { scale: [1, 0.85, 1] }), ...[0, 1, 2, 3].map((i) => part(ring(0.4, 0.015, 20), '#ffb08a', { scale: [1, 0.85, 1], rotate: [0, (i * Math.PI) / 4, 0] })), ...pair((k) => part(cyl(0.17, 0.17, 0.09, 14), '#ffd87a', { at: [0, k * 0.34, 0] })), part(cyl(0.03, 0.03, 0.3, 6), '#ffd87a', { at: [0, -0.5, 0] })]);
export const plinth = (w, look) => merge([part(box(w, 0.4, 1.5, 0.05), look.edge), part(box(w + 0.16, 0.1, 1.6, 0.04), look.wood, { at: [0, 0.17, 0] })]);
export const starBits = (scene) => createBits(scene, slab(star(2.4), 0.5, 0.2), 60);
