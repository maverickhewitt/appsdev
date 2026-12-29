// Everything in the shop: people, ovens, furniture, boxes, cars and the three places.
import * as THREE from 'three';
import { B, box, cone, cyl, eyes, merge, pair, part, ring } from './kit.js';
import { COUNTER } from './core.js';

const V = Math.PI / 2;
/** A round little person looking along +z, with the arms down or held out. */
function person({ shirt, skin = '#ffd0a8', hair = '#6b4226', legs = '#4a5a8a', extra = [], long }, carry) {
  return merge([
    ...pair((k) => [part(cyl(0.1, 0.1, 0.3, 9), legs, { at: [k * 0.13, 0.17, 0] }), B(0.12, '#ffffff', [k * 0.13, 0.06, 0.05], [1, 0.6, 1.4])]),
    part(new THREE.CapsuleGeometry(0.27, 0.26, 6, 16), shirt, { at: [0, 0.6, 0] }),
    B(0.29, skin, [0, 1.13, 0], [1, 0.96, 0.96]),
    B(0.305, hair, [0, 1.2, -0.05], [1, 0.86, 0.95]),
    long ? B(0.2, hair, [0, 1.0, -0.2], [1.25, 1.2, 0.6]) : [],
    eyes(1.13, 0.265, 0.105, 0.04),
    ...pair((k) => B(0.045, '#ff9d8f', [k * 0.18, 1.05, 0.225], [1, 0.7, 0.4])),
    ...pair((k) =>
      carry
        ? [part(new THREE.CapsuleGeometry(0.075, 0.28, 4, 8), shirt, { rotate: [V, 0, 0], at: [k * 0.27, 0.62, 0.22] }), B(0.085, skin, [k * 0.25, 0.62, 0.43])]
        : [part(new THREE.CapsuleGeometry(0.075, 0.24, 4, 8), shirt, { rotate: [0, 0, k * 0.35], at: [k * 0.33, 0.62, 0] }), B(0.085, skin, [k * 0.4, 0.44, 0.02])],
    ),
    extra,
  ]);
}
const apron = (c) => part(new THREE.CapsuleGeometry(0.275, 0.16, 6, 16, 1), c, { at: [0, 0.54, 0.02], scale: [0.86, 1, 1.02] }),
  toque = [part(cyl(0.21, 0.2, 0.2, 18), '#ffffff', { at: [0, 1.42, -0.02] }), ...[0, 1, 2, 3, 4].map((i) => B(0.14, '#ffffff', [Math.cos(i * 1.257) * 0.13, 1.56, Math.sin(i * 1.257) * 0.13 - 0.02])), B(0.16, '#ffffff', [0, 1.6, -0.02])],
  cap = (c) => [B(0.31, c, [0, 1.23, -0.02], [1, 0.75, 1]), part(cyl(0.2, 0.2, 0.04, 16), c, { at: [0, 1.25, 0.26], scale: [1, 1, 0.9] })],
  scarf = (c) => part(ring(0.2, 0.06, 16), c, { rotate: [V, 0, 0], at: [0, 0.88, 0.01] });
export const CREW = {
  chef: { shirt: '#ffffff', hair: '#5a3220', legs: '#4a4a6a', extra: [toque, scarf('#f0445f'), apron('#ffe9e0')] },
  runner: { shirt: '#ff8a2e', hair: '#3a2a4a', extra: [cap('#ff5a3c'), scarf('#ffd23c')] },
  cleaner: { shirt: '#38b6a8', hair: '#c46a2e', extra: [cap('#2f8f9c'), scarf('#ffffff'), apron('#d8fff4')] },
};
export const crew = (kind, carry) => person(CREW[kind], carry);
const GUESTS = [
  { shirt: '#4f9bff', hair: '#5a3420' },
  { shirt: '#ff6f9a', hair: '#ffcf5a', skin: '#ffdcbc', long: true },
  { shirt: '#58c46a', hair: '#2f2430', skin: '#b97a50' },
  { shirt: '#a47bff', hair: '#d9602e', long: true },
  { shirt: '#ffc02e', hair: '#e8e4ea', skin: '#ffd8bf' },
  { shirt: '#20b8c8', hair: '#2a1f2a', skin: '#8a5636', long: true },
  { shirt: '#ff7a4a', hair: '#7a4a2a', skin: '#e0a578' },
];
export const GUEST_KINDS = GUESTS.length;
export const guest = (i) => person(GUESTS[i % GUESTS.length], false);

// ---------------------------------------------------------------- boxes and money
// There can be hundreds of these at once, so they are as simple as possible.
const slabOf = (x, y, z) => new THREE.BoxGeometry(x, y, z);
export const pizzaBox = () =>
  merge([
    part(slabOf(0.58, 0.075, 0.58), '#e0ad6c', { at: [0, -0.012, 0] }),
    part(slabOf(0.6, 0.035, 0.6), '#f6d9a6', { at: [0, 0.035, 0] }),
    part(cyl(0.18, 0.18, 0.012, 14), '#e8384f', { at: [0, 0.056, 0] }),
    part(cyl(0.11, 0.11, 0.014, 10), '#ffd23c', { at: [0, 0.058, 0] }),
  ]);
export const trashBox = () =>
  merge([part(slabOf(0.5, 0.09, 0.46), '#cfa873', { rotate: [0.08, 0.3, 0.1] }), part(slabOf(0.44, 0.03, 0.4), '#a97f4e', { at: [0.06, 0.07, 0.03], rotate: [0.25, 0.5, -0.15] }), B(0.06, '#c4452e', [-0.1, 0.08, 0.1], [1.4, 0.4, 1])]);
export const bills = () => merge([part(slabOf(0.46, 0.085, 0.26), '#46b862'), part(slabOf(0.1, 0.09, 0.265), '#f2ffe8'), part(cyl(0.07, 0.07, 0.095, 9), '#c8f5c0', { at: [0.15, 0, 0] })]);
/** A pizza on a plate, for guests at a table. */
export const pizza = () =>
  merge([
    part(cyl(0.27, 0.25, 0.03, 20), '#ffffff'),
    part(cyl(0.22, 0.22, 0.05, 20), '#e0a04f', { at: [0, 0.03, 0] }),
    part(cyl(0.19, 0.19, 0.055, 20), '#ffd45a', { at: [0, 0.035, 0] }),
    ...[0, 1, 2, 3, 4].map((i) => part(cyl(0.04, 0.04, 0.02, 9), '#e0452e', { at: [Math.cos(i * 1.257) * 0.11, 0.065, Math.sin(i * 1.257) * 0.11] })),
  ]);

// ---------------------------------------------------------------- furniture
export function oven(t) {
  const bricks = [];
  for (let r = 0; r < 3; r++)
    for (let i = 0; i < 9; i++) {
      const a = Math.PI * (0.06 + (i + (r % 2) * 0.5) * 0.105);
      if (a < Math.PI * 0.98) bricks.push(part(box(0.24, 0.13, 0.04, 0.02), i % 2 ? '#e8825a' : '#c9583c', { rotate: [0, 0, a + V], at: [Math.cos(a) * (0.72 + r * 0.13), 0.88 + Math.sin(a) * (0.66 + r * 0.12), 0.68 - r * 0.13] }));
    }
  return merge([
    part(box(2, 0.86, 1.5, 0.12), t.trim, { at: [0, 0.43, 0] }),
    part(box(2.12, 0.14, 1.62, 0.06), '#fff3e0', { at: [0, 0.88, 0] }),
    B(0.99, '#d9694a', [0, 0.92, -0.1], [1, 0.98, 0.72]),
    part(cyl(0.22, 0.28, 1.2, 14), '#d9694a', { at: [0, 2.05, -0.3] }),
    part(cyl(0.31, 0.31, 0.14, 14), '#fff3e0', { at: [0, 2.65, -0.3] }),
    ...bricks,
    part(cyl(0.6, 0.6, 0.5, 26), '#40201c', { rotate: [V, 0, 0], at: [0, 0.92, 0.42] }),
    part(box(1.25, 0.09, 0.75, 0.04), '#c8d2dc', { at: [0, 0.98, 0.72] }),
    ...pair((k) => part(cyl(0.05, 0.05, 0.9, 8), '#9aa8b8', { at: [k * 0.5, 0.45, 0.98] })),
  ]);
}
export const fire = () => merge([B(0.34, '#ff7a1f', [0, 1.02, 0.55], [1.3, 0.9, 0.3]), B(0.22, '#ffd23c', [0, 1, 0.62], [1.4, 0.9, 0.3])]);
export function counter(t) {
  const { w } = COUNTER;
  return merge([
    part(box(w, 0.8, 0.72, 0.1), t.trim, { at: [0, 0.4, 0] }),
    ...Array.from({ length: 7 }, (_, i) => part(box(0.2, 0.6, 0.05, 0.02), '#fff3e0', { at: [-w / 2 + 0.3 + i * 0.5, 0.4, 0.36] })),
    part(box(w + 0.16, 0.12, 0.9, 0.05), '#fff8ec', { at: [0, 0.86, 0] }),
    // The till
    part(box(0.5, 0.26, 0.4, 0.06), '#f0445f', { at: [w / 2 - 0.45, 1.05, 0] }),
    part(box(0.42, 0.24, 0.05, 0.03), '#7fe0ff', { at: [w / 2 - 0.45, 1.27, -0.05], rotate: [0.4, 0, 0] }),
    B(0.07, '#ffd23c', [-w / 2 + 0.3, 0.98, 0.1]),
  ]);
}
export function table(t) {
  return merge([
    part(cyl(0.62, 0.62, 0.09, 28), '#fff8ec', { at: [0, 0.76, 0] }),
    part(cyl(0.64, 0.6, 0.06, 28), t.accent, { at: [0, 0.69, 0] }),
    part(cyl(0.09, 0.09, 0.7, 12), '#8a5a3a', { at: [0, 0.35, 0] }),
    part(cyl(0.34, 0.38, 0.07, 20), '#8a5a3a', { at: [0, 0.04, 0] }),
    ...pair((k) => [part(cyl(0.27, 0.27, 0.12, 18), t.trim, { at: [k * 0.98, 0.42, 0] }), part(cyl(0.06, 0.06, 0.4, 8), '#8a5a3a', { at: [k * 0.98, 0.2, 0] }), part(cyl(0.2, 0.2, 0.04, 14), '#8a5a3a', { at: [k * 0.98, 0.02, 0] })]),
  ]);
}
export const chute = () =>
  merge([
    part(box(1.2, 1, 0.9, 0.12), '#4fae7a', { at: [0, 0.5, 0] }),
    part(box(1.3, 0.14, 1, 0.06), '#eafff2', { at: [0, 1.02, 0] }),
    part(box(0.8, 0.5, 0.08, 0.05), '#235a42', { at: [0, 0.66, 0.43] }),
    part(box(0.5, 0.06, 0.06, 0.03), '#ffffff', { at: [0, 0.36, 0.47] }),
    part(new THREE.CylinderGeometry(0.36, 0.42, 1.2, 14), '#4fae7a', { at: [0, 1.6, -0.15] }),
    part(ring(0.38, 0.06, 18), '#eafff2', { rotate: [V, 0, 0], at: [0, 1.6, -0.15] }),
    ...[0, 1, 2].map((i) => part(cone(0.09, 0.15, 3), '#ffffff', { rotate: [V, 0, (i * Math.PI * 2) / 3], at: [Math.sin((i * Math.PI * 2) / 3) * -0.16, 0.7 + Math.cos((i * Math.PI * 2) / 3) * 0.16, 0.48] })),
  ]);
/** The drive-thru window, standing in the right wall and open to the lane. */
export const hatch = (t) =>
  merge([
    part(box(0.75, 0.85, 1.9, 0.08), t.trim, { at: [0, 0.42, 0] }),
    part(box(0.95, 0.12, 2.05, 0.05), '#fff8ec', { at: [0, 0.88, 0] }),
    ...pair((k) => part(cyl(0.07, 0.07, 1.7, 9), '#ffffff', { at: [0.2, 1.6, k * 0.95] })),
    ...Array.from({ length: 6 }, (_, i) => part(box(0.95, 0.09, 0.36, 0.03), i % 2 ? '#ffffff' : '#f0445f', { rotate: [0, 0, -0.35], at: [0.45, 2.35, -0.9 + i * 0.36] })),
  ]);
export const CARS = ['#ff6b5a', '#4fa8ff', '#ffc93c', '#58c98a', '#b48aff'];
/** Drives along -z. */
export const car = (i) => {
  const c = CARS[i % CARS.length],
    van = i % 3 === 2;
  return merge([
    part(box(1.5, 0.6, 2.8, 0.22), c, { at: [0, 0.62, 0] }),
    part(box(1.3, van ? 0.95 : 0.66, van ? 2.1 : 1.45, 0.2), van ? c : '#ffffff', { at: [0, van ? 1.25 : 1.12, 0.15] }),
    part(box(1.34, 0.4, van ? 1.9 : 1.2, 0.08), '#5a7898', { at: [0, van ? 1.38 : 1.14, 0.15] }),
    part(box(1.1, 0.4, van ? 2.14 : 1.5, 0.08), '#5a7898', { at: [0, van ? 1.38 : 1.14, 0.15] }),
    ...pair((k) => pair((j) => [part(cyl(0.33, 0.33, 0.24, 18), '#3a3444', { rotate: [0, 0, V], at: [k * 0.72, 0.33, j * 0.88] }), part(cyl(0.16, 0.16, 0.26, 12), '#f0f0f4', { rotate: [0, 0, V], at: [k * 0.72, 0.33, j * 0.88] })])),
    ...pair((k) => [B(0.13, '#fff6c0', [k * 0.48, 0.68, -1.38], [1, 1, 0.5]), B(0.11, '#ff4a4a', [k * 0.5, 0.68, 1.38], [1, 1, 0.5])]),
    part(box(0.9, 0.14, 0.1, 0.04), '#ffffff', { at: [0, 0.42, -1.4] }),
  ]);
};
export const arrow = () => merge([part(cone(0.3, 0.42, 20), '#ffd23c', { rotate: [Math.PI, 0, 0] }), part(cyl(0.13, 0.13, 0.4, 14), '#ffd23c', { at: [0, 0.38, 0] })]);

// ---------------------------------------------------------------- the three places
const plant = (x, z, s = 1) => [part(cyl(0.24 * s, 0.18 * s, 0.36 * s, 14), '#f08a5a', { at: [x, 0.18 * s, z] }), ...[0, 1, 2, 3, 4].map((i) => B(0.17 * s, i % 2 ? '#4fb85a' : '#6fd06a', [x + Math.cos(i * 1.26) * 0.15 * s, (0.5 + (i % 2) * 0.14) * s, z + Math.sin(i * 1.26) * 0.15 * s], [1, 1.3, 1]))];
const palm = (x, z, s = 1) => [
  ...[0, 1, 2, 3, 4, 5].map((i) => part(cyl(0.13 * s, 0.17 * s, 0.55 * s, 9), i % 2 ? '#b98652' : '#a87342', { at: [x + i * i * 0.018 * s, (0.27 + i * 0.5) * s, z] })),
  ...Array.from({ length: 7 }, (_, i) => B(0.34 * s, i % 2 ? '#3fae5a' : '#58c96a', [x + (0.5 + Math.cos(i * 0.9) * 0.62) * s, (3.1 - Math.abs(Math.sin(i * 0.45)) * 0.1) * s, z + Math.sin(i * 0.9) * 0.62 * s], [1.9, 0.28, 0.75], [0, -i * 0.9, 0])),
];
const tree = (x, z, s = 1) => [part(cyl(0.16 * s, 0.2 * s, 0.9 * s, 10), '#9a6a44', { at: [x, 0.45 * s, z] }), B(0.75 * s, '#58b85a', [x, 1.5 * s, z]), B(0.55 * s, '#74cf68', [x + 0.35 * s, 1.9 * s, z + 0.15 * s])];
const umbrella = (x, z, c) => [part(cyl(0.05, 0.05, 2.2, 8), '#ffffff', { at: [x, 1.1, z] }), ...Array.from({ length: 8 }, (_, i) => part(new THREE.ConeGeometry(1.15, 0.55, 4, 1, false, (i * Math.PI) / 4, Math.PI / 4), i % 2 ? '#ffffff' : c, { at: [x, 2.3, z] }))];
const tower = (x, z, h, c) => {
  const p = [part(new THREE.BoxGeometry(2.6, h, 2.6), c, { at: [x, h / 2 - 9, z] })];
  for (let r = 0; r < 6; r++) for (let k = 0; k < 3; k++) p.push(part(new THREE.BoxGeometry(0.4, 0.55, 0.05), (r * 3 + k * 5) % 4 ? '#ffe08a' : '#7a86b8', { at: [x - 0.75 + k * 0.75, h - 9.8 - r * 1.1, z + 1.31] }));
  return p;
};
export const PLACES = [
  {
    floor: ['#d4ba95', '#c07652'], wall: '#d6be9a', trim: '#d9573c', accent: '#4fae7a', ground: '#78ae66', road: '#666a7a', sky: ['#8fd4ff', '#e6f7ff'], sun: '#fff0dc',
    make: () => [...plant(-4.9, -1.9), ...plant(4.8, 7), ...plant(-4.8, 7.2, 1.2), ...tree(-7.6, -4), ...tree(-8, 2, 1.2), ...tree(-7.4, 7), ...tree(11, -6), ...tree(11.4, 3, 1.2), ...tree(-4, -10.5, 1.2), ...tree(3, -11), ...tree(11.2, 10)],
  },
  {
    floor: ['#dbc8a5', '#4fa4ae'], wall: '#d6ccb3', trim: '#2f9fc0', accent: '#ff7f6a', ground: '#d6bc86', road: '#a88d64', sky: ['#4fc4f0', '#d6f8ff'], sun: '#fff2d0',
    make: () => [...plant(-4.9, -1.9), ...palm(-7.2, -4), ...palm(-7.8, 4, 1.15), ...palm(11, -3, 1.1), ...palm(10.6, 6), ...umbrella(-8.4, 0.4, '#ff6f8f'), ...umbrella(-7.4, 8.6, '#ffc93c'), ...umbrella(11.6, 1.8, '#4fa8ff'), part(new THREE.BoxGeometry(60, 0.1, 16), '#3fbfe8', { at: [0, -0.03, -18] }), part(new THREE.BoxGeometry(60, 0.12, 0.7), '#ffffff', { at: [0, -0.03, -10.2] }), ...palm(2.6, -9.2, 0.9)],
  },
  {
    floor: ['#baa8ce', '#7867ae'], wall: '#ac9acd', trim: '#6b4fc0', accent: '#ffb03c', ground: '#5d548d', road: '#423e5f', sky: ['#3a3488', '#ff9f8a'], sun: '#ffe0d0',
    make: () => [
      ...plant(-4.9, -1.9), ...plant(4.8, 7),
      ...[[-10, -14, 13, '#5a55a0'], [-5.5, -17, 17, '#4d4a96'], [-1, -15, 11, '#6a5fb0'], [4, -18, 18, '#524c9c'], [8.5, -15, 14, '#5f57a8'], [13.5, -17, 16, '#4d4a96'], [-14.5, -10, 10, '#665cb0']].flatMap((a) => tower(...a)),
      // Strings of lights over the terrace.
      ...[-1, 3.4].flatMap((z) => Array.from({ length: 12 }, (_, i) => { const k = i / 11; return B(0.08, ['#ffd23c', '#ff7f9a', '#7fe0ff'][i % 3], [-5.6 + k * 11.2, 3 - Math.sin(k * Math.PI) * 0.6, z]); })),
      ...pair((k) => [-1, 3.4].map((z) => part(cyl(0.06, 0.06, 3.1, 8), '#ffffff', { at: [k * 5.75, 1.5, z] }))).flat(),
    ],
  },
];
/** Floor, walls, lane and what stands around. */
export function place(i) {
  const t = PLACES[i],
    p = [];
  for (let x = 0; x < 11; x++) for (let z = 0; z < 16; z++) p.push(part(new THREE.BoxGeometry(1.02, 0.2, 1.02), t.floor[(x + z) % 2], { at: [-5.1 + x * 1.02, -0.1, -7 + z * 1.02] }));
  p.push(part(box(11.9, 2.5, 0.4, 0.12), t.wall, { at: [0, 1.15, -7.65] }), part(box(12.1, 0.26, 0.6, 0.1), t.trim, { at: [0, 2.45, -7.65] }), part(box(11.6, 0.3, 0.12, 0.04), t.trim, { at: [0, 0.2, -7.42] }));
  // Side walls stay low, so the camera can look in; the right one has the window.
  const side = (x, a, b) => p.push(part(box(0.36, 0.95, b - a, 0.1), t.wall, { at: [x, 0.4, (a + b) / 2] }), part(box(0.5, 0.16, b - a + 0.06, 0.06), t.trim, { at: [x, 0.92, (a + b) / 2] }));
  side(-5.8, -7.6, 8.7);
  side(5.8, -7.6, -4.35);
  side(5.8, -2.45, 8.7);
  p.push(part(box(2.6, 0.06, 1, 0.03), t.trim, { at: [0, 0.03, 8.9] }), part(box(2.3, 0.07, 0.75, 0.03), t.accent, { at: [0, 0.035, 8.9] }));
  p.push(part(new THREE.BoxGeometry(70, 0.1, 60), t.ground, { at: [0, -0.16, 0] }), part(new THREE.BoxGeometry(3, 0.06, 60), t.road, { at: [7.95, -0.09, 0] }));
  for (let z = -24; z < 26; z += 2.4) p.push(part(new THREE.BoxGeometry(0.14, 0.07, 1.1), '#ffffff', { at: [9.2, -0.08, z] }));
  // Pizza signs on the back wall.
  for (const x of [-1.9, 1.35, 4.9]) p.push(part(cyl(0.42, 0.42, 0.07, 24), '#e0a04f', { rotate: [V, 0, 0], at: [x, 1.65, -7.4] }), part(cyl(0.35, 0.35, 0.09, 24), '#ffd45a', { rotate: [V, 0, 0], at: [x, 1.65, -7.4] }), ...[0, 1, 2, 3].map((k) => part(cyl(0.07, 0.07, 0.11, 10), '#e0452e', { rotate: [V, 0, 0], at: [x + Math.cos(k * 1.57 + 0.5) * 0.19, 1.65 + Math.sin(k * 1.57 + 0.5) * 0.19, -7.4] })));
  return merge([...p, ...t.make()]);
}

