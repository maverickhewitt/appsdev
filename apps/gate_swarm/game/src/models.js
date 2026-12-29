// Runners, cannons, gates, the lane and the rival tower.
import * as THREE from 'three';
import { B, DARK, ball, box, cone, cyl, merge, outline, pair, part, ring, slab } from './kit.js';
import { LONG, WIDE } from './core.js';

let smooth = 0;
/** Makes a runner with more detail, for the big ones and for pictures. */
export const fine = (make) => {
  smooth = 1;
  const g = make();
  smooth = 0;
  return g;
};
/** A jelly bean with a face, looking along +z. Its feet are at y = 0. */
function bean(c, extra = []) {
  // Up to 460 of these are on the lane, so each one has few triangles.
  return merge([
    part(new THREE.CapsuleGeometry(0.2, 0.2, smooth ? 8 : 3, smooth ? 24 : 11), c, { at: [0, 0.38, 0] }),
    part(smooth ? ball(0.13, 20, 14) : ball(0.13, 9, 5), '#ffffff', { at: [0, 0.32, 0.1], scale: [1, 1.1, 1] }),
    ...pair((k) => part(ball(0.075, smooth ? 12 : 6, smooth ? 9 : 4), c, { at: [k * 0.1, 0.06, 0.03], scale: [1, 0.8, 1.4] })),
    ...pair((k) => part(ball(0.06, smooth ? 12 : 5, smooth ? 9 : 4), c, { at: [k * 0.22, 0.38, 0.05] })),
    ...pair((k) => [part(ball(0.034, smooth ? 12 : 6, smooth ? 9 : 4), DARK, { scale: [0.9, 1.25, 0.6], at: [k * 0.08, 0.52, 0.18] }), part(new THREE.OctahedronGeometry(0.015), '#ffffff', { at: [k * 0.08 - 0.01, 0.537, 0.199] })]),
    extra,
  ]);
}
const ears = (c, inner) => pair((k) => [B(0.07, c, [k * 0.09, 0.78, 0], [0.9, 2.3, 0.7]), B(0.04, inner, [k * 0.09, 0.78, 0.035], [0.9, 2.6, 0.6])]);
export const SQUADS = [
  { name: 'Blue Beans', price: 0, color: '#2f8dff', make: () => bean('#2f8dff') },
  { name: 'Mint Sprouts', price: 150, color: '#2fcf8f', make: () => bean('#2fcf8f', [part(cyl(0.015, 0.02, 0.16, 5), '#2c8a4a', { at: [0, 0.74, 0] }), ...pair((k) => B(0.09, '#8df06a', [k * 0.09, 0.83, 0], [1.1, 0.35, 0.7], [0, 0, k * 0.5]))]) },
  { name: 'Bunny Hop', price: 300, color: '#c58bff', make: () => bean('#c58bff', ears('#c58bff', '#ffd6f0')) },
  { name: 'Party Pals', price: 500, color: '#ff62b0', make: () => bean('#ff62b0', [part(cone(0.13, 0.28, 9), '#ffd83c', { at: [0, 0.8, 0] }), B(0.05, '#ffffff', [0, 0.95, 0])]) },
  { name: 'Bot Buddies', price: 750, color: '#19c8d8', make: () => bean('#19c8d8', [part(cyl(0.012, 0.012, 0.18, 5), '#5a6a8a', { at: [0, 0.76, 0] }), B(0.055, '#ffdf3c', [0, 0.87, 0]), part(cyl(0.2, 0.2, 0.05, 12), '#ffffff', { at: [0, 0.63, 0] })]) },
  { name: 'Bee Team', price: 1000, color: '#ffc928', make: () => bean('#ffc928', [part(cyl(0.207, 0.207, 0.05, 12), '#4a3426', { at: [0, 0.32, 0] }), part(cyl(0.207, 0.207, 0.05, 12), '#4a3426', { at: [0, 0.43, 0] }), ...pair((k) => B(0.12, '#ffffff', [k * 0.15, 0.5, -0.2], [1, 1.3, 0.3], [0, 0, -k * 0.6])), ...pair((k) => B(0.035, '#4a3426', [k * 0.09, 0.76, 0.03]))]) },
];
export const RIVAL = '#ff5a4d';
export const rival = () => bean(RIVAL, pair((k) => part(cone(0.05, 0.13, 6), '#ffe0b8', { at: [k * 0.1, 0.71, 0], rotate: [0, 0, -k * 0.35] })));
export const brute = () =>
  bean(RIVAL, [
    ...pair((k) => part(cone(0.07, 0.24, 8), '#ffe0b8', { at: [k * 0.17, 0.68, 0], rotate: [0, 0, -k * 0.7] })),
    ...pair((k) => part(box(0.12, 0.03, 0.03, 0.01), DARK, { at: [k * 0.08, 0.6, 0.18], rotate: [0, 0, k * 0.4] })),
  ]);
export const champion = () =>
  bean('#ffc21f', [
    part(cyl(0.16, 0.13, 0.08, 14), '#ff9414', { at: [0, 0.71, 0] }),
    ...Array.from({ length: 6 }, (_, i) => part(cone(0.045, 0.13, 6), '#ffe27a', { at: [Math.cos(i * 1.047) * 0.13, 0.8, Math.sin(i * 1.047) * 0.13] })),
    B(0.035, '#ff3f6d', [0, 0.71, 0.15]),
    part(box(0.42, 0.5, 0.04, 0.02), '#ff4f6d', { at: [0, 0.32, -0.22], rotate: [0.25, 0, 0] }),
  ]);

/** Cannons point along -z. */
const CANNON = (tube, trim, wheel, extra = []) =>
  merge([
    part(cyl(0.52, 0.4, 1.5, 22), tube, { rotate: [-1.2, 0, 0], at: [0, 0.78, -0.35] }),
    part(ring(0.5, 0.11, 22), trim, { rotate: [-1.2 + Math.PI / 2, 0, 0], at: [0, 1.05, -1.05] }),
    part(ring(0.44, 0.07, 22), trim, { rotate: [-1.2 + Math.PI / 2, 0, 0], at: [0, 0.76, -0.3] }),
    B(0.42, tube, [0, 0.5, 0.38]),
    B(0.13, trim, [0, 0.42, 0.82]),
    part(cyl(0.4, 0.4, 0.05, 18), '#2a2440', { rotate: [-1.2, 0, 0], at: [0, 1.065, -1.06] }),
    ...pair((k) => [
      part(cyl(0.42, 0.42, 0.2, 20), wheel, { rotate: [0, 0, Math.PI / 2], at: [k * 0.66, 0.42, 0.1] }),
      part(cyl(0.2, 0.2, 0.24, 14), trim, { rotate: [0, 0, Math.PI / 2], at: [k * 0.67, 0.42, 0.1] }),
    ]),
    extra,
  ]);
const star = (r, c, at, rotate) =>
  part(slab(outline(Array.from({ length: 10 }, (_, i) => { const a = (i * Math.PI) / 5 + Math.PI / 2, q = i % 2 ? r * 0.48 : r; return [Math.cos(a) * q, Math.sin(a) * q]; })), 0.05, 0.02), c, { at, rotate });
export const CANNONS = [
  { name: 'Classic', price: 0, make: () => CANNON('#3f9bff', '#ffd23c', '#35457e') },
  { name: 'Candy', price: 250, make: () => CANNON('#ff7fb8', '#ffffff', '#8ff0d0', [0, 1, 2].map((i) => part(ring(0.43 + i * 0.03, 0.05, 20), '#fff', { rotate: [-1.2 + Math.PI / 2, 0, 0], at: [0, 0.6 + i * 0.13, 0.05 - i * 0.33] }))) },
  { name: 'Rocket', price: 500, make: () => CANNON('#ffffff', '#ff5a4d', '#4a5a8a', [...pair((k) => part(box(0.1, 0.5, 0.6, 0.04), '#ff5a4d', { at: [k * 0.46, 0.85, 0.35], rotate: [0.4, 0, 0] })), star(0.2, '#ffd23c', [0, 1.27, -0.35], [-1.2 - 0.05 + 0.75, 0, 0])]) },
  { name: 'Royal', price: 900, make: () => CANNON('#8a5cf5', '#ffc21f', '#ffc21f', [star(0.24, '#ffe27a', [0, 1.29, -0.3], [-0.45, 0, 0]), ...pair((k) => B(0.09, '#ff4f8d', [k * 0.5, 0.95, -0.45]))]) },
];

/** Lane colors, sky and tower for each group of five stages. */
export const ARENAS = [
  { name: 'Sky Park', a: '#97a6c8', b: '#8497c4', rail: '#ffb52e', sky: ['#5fc0ff', '#c9efff'], tower: '#ff7b6b' },
  { name: 'Candy Clouds', a: '#cca0b6', b: '#cc8cab', rail: '#7de0c0', sky: ['#ff9fd0', '#ffe6d6'], tower: '#ff6f8f' },
  { name: 'Sunset Run', a: '#ccad84', b: '#cc9e69', rail: '#ff7d5a', sky: ['#ff8a6b', '#ffd9a0'], tower: '#e85d75' },
  { name: 'Mint Mesa', a: '#90bda6', b: '#79b295', rail: '#5a8dff', sky: ['#35c6b8', '#d6fff0'], tower: '#ff8255' },
  { name: 'Starlight', a: '#8f84c4', b: '#7d70bc', rail: '#ffd23c', sky: ['#4a3aa8', '#b08bf0'], tower: '#ff5f8a' },
];
export function lane({ a, b, rail }) {
  const p = [],
    len = LONG + 6;
  for (let i = 0; i < len / 2; i++) p.push(part(new THREE.BoxGeometry(WIDE * 2 + 0.7, 0.5, 2), i % 2 ? a : b, { at: [0, -0.25, 2 - i * 2] }));
  p.push(part(box(WIDE * 2 + 0.3, 0.7, len - 0.4, 0.2), rail, { at: [0, -0.8, 3 - len / 2] }));
  pair((k) => {
    p.push(part(box(0.24, 0.3, len, 0.1), rail, { at: [k * (WIDE + 0.45), 0.02, 3 - len / 2] }));
    for (let i = 0; i <= len / 6; i++) p.push(B(0.2, '#ffffff', [k * (WIDE + 0.45), 0.25, 2.8 - i * 6]));
  });
  return merge(p);
}
/** The rival castle. Its front is at z = 0 and looks along +z. */
export function castle(c) {
  const light = '#fff1e2',
    roof = '#5a4fc0',
    p = [part(box(5.4, 3.4, 2.6, 0.25), c, { at: [0, 1.7, -1.4] }), part(box(5.8, 0.5, 3, 0.18), light, { at: [0, 3.4, -1.4] }), part(box(5.8, 0.4, 3, 0.15), light, { at: [0, 0.2, -1.4] })];
  for (let i = 0; i < 5; i++) p.push(part(box(0.7, 0.55, 0.6, 0.12), c, { at: [-2.3 + i * 1.15, 3.85, -0.25] }));
  pair((k) => {
    p.push(part(cyl(0.95, 1.05, 5, 22), c, { at: [k * 2.75, 2.5, -1.2] }), part(cyl(1.12, 1.12, 0.45, 22), light, { at: [k * 2.75, 4.9, -1.2] }), part(cone(1.25, 1.9, 22), roof, { at: [k * 2.75, 6.05, -1.2] }), B(0.18, '#ffd23c', [k * 2.75, 7.05, -1.2]));
    p.push(part(cyl(0.28, 0.28, 0.12, 14), '#4a3a6a', { at: [k * 2.75, 3.4, -0.2], rotate: [Math.PI / 2, 0, 0] }));
  });
  p.push(part(box(2.3, 2.1, 0.3, 0.12), light, { at: [0, 1.05, -0.1] }), part(cyl(1.15, 1.15, 0.3, 26), light, { at: [0, 2.05, -0.1], rotate: [Math.PI / 2, 0, 0] }));
  p.push(part(box(1.7, 1.9, 0.3, 0.06), '#4a3a6a', { at: [0, 0.95, 0.03] }), part(cyl(0.85, 0.85, 0.3, 24), '#4a3a6a', { at: [0, 1.95, 0.03], rotate: [Math.PI / 2, 0, 0] }));
  p.push(part(cyl(1.5, 1.6, 2.6, 24), c, { at: [0, 4.6, -1.9] }), part(cyl(1.75, 1.75, 0.45, 24), light, { at: [0, 5.9, -1.9] }), part(cone(1.95, 2.3, 24), roof, { at: [0, 7.2, -1.9] }));
  p.push(part(cyl(0.05, 0.05, 1.5, 6), '#ffffff', { at: [0, 8.9, -1.9] }), part(box(0.95, 0.55, 0.08, 0.04), '#ffd23c', { at: [0.5, 9.3, -1.9] }));
  return merge(p).scale(1, 0.86, 1);
}
/** Posts and beam of a gate `w` wide. */
export const frame = (w, good) => {
  const c = good ? '#1f6fe8' : '#e8344a';
  return merge([
    ...pair((k) => [part(cyl(0.09, 0.09, 2, 12), c, { at: [(k * w) / 2, 1, 0] }), B(0.15, '#ffffff', [(k * w) / 2, 2.02, 0])]),
    part(cyl(0.08, 0.08, w, 10), c, { rotate: [0, 0, Math.PI / 2], at: [0, 1.95, 0] }),
    part(cyl(0.08, 0.08, w, 10), c, { rotate: [0, 0, Math.PI / 2], at: [0, 0.32, 0] }),
  ]);
};
export const paddle = (size) =>
  merge([
    part(box(size * 2, 0.42, 0.32, 0.15), '#ffcf3f', { at: [0, 0.4, 0] }),
    ...[-0.6, -0.2, 0.2, 0.6].map((k) => part(box(size * 0.18, 0.44, 0.34, 0.1), '#ff5a7d', { at: [k * size, 0.4, 0] })),
    ...pair((k) => B(0.24, '#ffffff', [k * size, 0.4, 0])),
    part(cyl(0.26, 0.32, 0.75, 18), '#7a5cf0', { at: [0, 0.37, 0] }),
    B(0.2, '#ffd23c', [0, 0.78, 0]),
  ]);
export const cloud = () => merge([B(1, '#ffffff', [0, 0, 0], [1.5, 0.8, 1]), B(0.8, '#ffffff', [1.3, -0.1, 0.1], [1.2, 0.75, 1]), B(0.75, '#ffffff', [-1.3, -0.1, 0], [1.2, 0.7, 1])]);
