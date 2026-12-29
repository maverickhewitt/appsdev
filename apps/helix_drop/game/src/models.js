// The rings, the twelve ball styles and the colors of the towers.
import * as THREE from 'three';
import { B, DARK, ball, box, cone, eyes, merge, outline, pair, part, ring, slab } from './kit.js';
import { SEGS, STEP } from './core.js';
const WEDGE = (Math.PI * 2) / SEGS,
  INNER = 0.72;
/** How far out a ring reaches, from one side of a wedge (0) to the other (1). */
const EDGES = [
  () => 2.05,
  (k) => 1.86 + 0.26 * Math.sin(k * Math.PI),
  (k) => (k > 0.2 && k < 0.8 ? 2.14 : 1.84),
  (k) => 1.8 + 0.42 * (1 - Math.abs(k * 2 - 1)),
];
/** One wedge of a ring, lying flat with its top at y = 0. */
export function wedge(shape) {
  const edge = EDGES[shape % EDGES.length],
    gap = 0.012,
    pts = [],
    n = 8;
  const put = (r, a) => pts.push([Math.cos(a) * r, Math.sin(a) * r]);
  for (let i = 0; i <= n; i++) {
    const k = i / n;
    put(edge(k), gap + (WEDGE - gap * 2) * k);
  }
  for (let i = n; i >= 0; i -= 4) put(INNER, gap * 2 + (WEDGE - gap * 4) * (i / n));
  const g = slab(outline(pts), STEP - 0.12, 0.03);
  g.rotateX(-Math.PI / 2).translate(0, -(STEP - 0.12) - 0.05, 0);
  g.deleteAttribute('uv');
  return g;
}

/** [bright, deep] for the rings, two sky colors, the pole. */
export const TOWERS = [
  { name: 'Neon Pulse', rings: ['#ff4fa8', '#7a4dff', '#27d8ff'], sky: ['#8f6bff', '#2a1a6b'], pole: '#efe6ff' },
  { name: 'Candy Pop', rings: ['#ff7d8f', '#ffc34f', '#63e6b4'], sky: ['#ffd3e8', '#ff8fb8'], pole: '#ffffff' },
  { name: 'Lava Core', rings: ['#ffd23c', '#ff7a2e', '#f0344f'], sky: ['#ff9a5a', '#6b1a3f'], pole: '#ffe6c4' },
  { name: 'Ocean Glass', rings: ['#7af0e0', '#2fb8f5', '#3a6bff'], sky: ['#a6f0ff', '#1f7fc4'], pole: '#f0ffff' },
  { name: 'Sunset Gold', rings: ['#ffe27a', '#ff9f6b', '#d95fc0'], sky: ['#ffd49a', '#a04fc0'], pole: '#fff3da' },
];
export const towerOf = (stage) => TOWERS[Math.floor((stage - 1) / 3) % TOWERS.length];
export const COAL = '#26222e';

const R = 0.27,
  band = (c, r = R * 1.0, t = 0.035, rot = [0, 0, 0]) => part(ring(r, t, 26), c, { rotate: rot });
/** Twelve balls. The first one is free. */
export const BALLS = [
  { name: 'Comet', price: 0, trail: '#ffe27a', make: () => [B(R, '#ff7a1f', [0, 0, 0]), band('#ffe14d'), band('#ffe14d', R, 0.035, [Math.PI / 2, 0, 0])] },
  { name: 'Beach', price: 60, trail: '#ff8fa0', make: () => Array.from({ length: 6 }, (_, i) => part(new THREE.SphereGeometry(R, 6, 14, (i * Math.PI) / 3, Math.PI / 3), ['#ff5c6d', '#ffffff', '#ffcf3f', '#ffffff', '#3fb4ff', '#ffffff'][i], { rotate: [0.6, 0, 0.4] })) },
  { name: 'Melon', price: 100, trail: '#7df09a', make: () => [B(R, '#3fae55', [0, 0, 0]), ...[0, 1, 2, 3].map((i) => band('#8fe87a', R * 0.985, 0.03, [0, (i * Math.PI) / 4, 0]))] },
  { name: 'Planet', price: 150, trail: '#c4a6ff', make: () => [B(R, '#8a6bff', [0, 0, 0]), part(ring(R * 1.45, 0.05, 30), '#ffd97a', { scale: [1, 1, 0.3], rotate: [1.25, 0, 0.3] })] },
  { name: 'Donut', price: 200, trail: '#ffa9d8', make: () => [part(ring(0.19, 0.12, 24), '#e0a05f', { rotate: [Math.PI / 2, 0, 0] }), part(ring(0.19, 0.118, 24), '#ff8fc4', { rotate: [Math.PI / 2, 0, 0], at: [0, 0.03, 0] }), ...Array.from({ length: 9 }, (_, i) => B(0.025, ['#ffffff', '#ffe14d', '#6fe0ff'][i % 3], [Math.cos(i * 0.7) * 0.19, 0.145, Math.sin(i * 0.7) * 0.19], [1.8, 1, 1], [0, i, 0]))] },
  { name: 'Gem', price: 260, trail: '#7af0ff', make: () => [part(new THREE.IcosahedronGeometry(R * 1.12, 0), '#4fe0f5')] },
  { name: 'Smiley', price: 320, trail: '#ffe14d', make: () => [B(R, '#ffd83c', [0, 0, 0]), eyes(0.07, R * 0.92, 0.09, 0.038), part(ring(0.11, 0.018, 12, Math.PI), DARK, { rotate: [0, 0, Math.PI], at: [0, -0.03, R * 0.9] })] },
  { name: 'Spike', price: 400, trail: '#9dff7a', make: () => [B(R * 0.85, '#6fdc4f', [0, 0, 0]), ...new Array(12).fill(0).map((_, i) => { const a = new THREE.IcosahedronGeometry(1, 0).attributes.position, v = new THREE.Vector3(), seen = []; for (let k = 0; k < a.count && seen.length <= i; k++) { v.fromBufferAttribute(a, k); if (!seen.some((s) => s.distanceTo(v) < 0.1)) seen.push(v.clone()); } const g = cone(0.07, 0.16, 6), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), seen[i].normalize()); g.translate(0, R * 0.95, 0).applyQuaternion(q); return part(g, '#e9ff8a'); })] },
  { name: 'Dice', price: 480, trail: '#ffffff', make: () => [part(box(0.44, 0.44, 0.44, 0.1), '#ffffff'), B(0.05, '#f0445f', [0, 0, 0.21], [1, 1, 0.4]), ...pair((k) => B(0.04, '#2b2350', [0.21, k * 0.1, k * 0.1], [0.4, 1, 1])), ...pair((k) => B(0.04, '#2b2350', [-0.21, k * 0.1, -k * 0.1], [0.4, 1, 1])), ...pair((k) => pair((j) => B(0.04, '#2b2350', [k * 0.1, 0.21, j * 0.1], [1, 0.4, 1])))] },
  { name: 'Atom', price: 560, trail: '#8affea', make: () => [B(R * 0.68, '#ff5c8a', [0, 0, 0]), ...[0, 1, 2].map((i) => part(ring(R * 1.2, 0.022, 30), '#8affea', { rotate: [1.2, 0, (i * Math.PI) / 3] }))] },
  { name: 'Galaxy', price: 700, trail: '#b48aff', make: () => [B(R, '#2f2370', [0, 0, 0]), ...Array.from({ length: 22 }, (_, i) => { const y = 1 - (i / 21) * 2, r = Math.sqrt(1 - y * y), a = i * 2.4; return B(0.018 + (i % 3) * 0.012, ['#ffffff', '#ffe27a', '#ff8fe0', '#7af0ff'][i % 4], [Math.cos(a) * r * R, y * R, Math.sin(a) * r * R]); })] },
  { name: 'Crown', price: 900, trail: '#ffd23c', make: () => [B(R, '#ffcf3f', [0, 0, 0]), part(new THREE.CylinderGeometry(0.2, 0.17, 0.1, 16), '#ff9f1c', { at: [0, 0.24, 0] }), ...Array.from({ length: 6 }, (_, i) => part(cone(0.06, 0.15, 6), '#ffb52e', { at: [Math.cos(i * 1.047) * 0.16, 0.34, Math.sin(i * 1.047) * 0.16] })), B(0.045, '#ff4f6d', [0, 0.24, 0.18])] },
];
export const ballGeo = (i) => merge(BALLS[i].make());
/** Fire around the ball. */
export const flame = () => {
  // A round drop with a tip, and a brighter one in front of it.
  const drop = (r, h, c, z) =>
    part(new THREE.LatheGeometry([[0, -r], [r * 0.7, -r * 0.72], [r, 0], [r * 0.86, r * 0.6], [r * 0.45, h * 0.62], [0, h]].map(([x, y]) => new THREE.Vector2(x, y)), 18), c, { at: [0, 0, z] });
  return merge([drop(0.4, 1.05, '#ff5a1f', -0.05), drop(0.32, 0.78, '#ffb52e', 0.12), ...pair((k) => drop(0.17, 0.62, '#ff7a1f', 0).translate(k * 0.27, 0.12, -0.02))]);
};
export const base = () =>
  merge([
    part(new THREE.CylinderGeometry(2.5, 2.8, 0.7, 40), '#ffffff', { at: [0, -0.35, 0] }),
    ...Array.from({ length: 10 }, (_, i) => part(box(0.75, 0.06, 0.75, 0.03), i % 2 ? '#ffd23c' : '#ff5c8a', { at: [1.75, 0.02, 0], rotate: [0, 0, 0] }).rotateY((i * Math.PI) / 5)),
  ]);
