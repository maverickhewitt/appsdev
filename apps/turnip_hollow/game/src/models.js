// Everything in the valley. Things stand on y = 0; faces look towards +z.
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
const WOOD = '#b97a45',
  WOOD2 = '#9a6036',
  LEAF = '#4fb553',
  LEAF2 = '#6fce63',
  STONE = '#aab0c0';
const leafy = (n, r, len, y = 0.02, up = 0.7, c = [LEAF, LEAF2]) => row(n, (i, a) => part(ball(len, 7, 5), c[i % 2], { scale: [1.1, 0.2, 0.45], rotate: [0, 0, up], at: [r + len * 0.6, y + len * 0.65, 0] }).rotateY(a + 0.3));

// ---------------------------------------------------------------- food and finds: about one unit tall, used on the ground and as pictures
const BALLS = (n, r, y, size, c, scale) => row(n, (i, a) => B(size, Array.isArray(c) ? c[i % c.length] : c, [Math.cos(a) * r, y + (i % 2) * size * 0.8, Math.sin(a) * r], scale));
const fishy = (c, d, o = {}) => {
  const { l = 0.42, h = 0.24, dots, whisk } = o;
  return [
    part(ball(1, 14, 9), c, { scale: [l, h, h * 0.6], at: [0, 0.4, 0] }),
    part(ball(1, 12, 7), '#fff4e0', { scale: [l * 0.8, h * 0.55, h * 0.58], at: [0.03, 0.34, 0.01] }),
    ...pair((k) => part(ball(0.15, 8, 6), d, { scale: [1.2, 0.6, 0.3], rotate: [0, 0, -k * 0.6], at: [-l - 0.08, 0.4 + k * 0.09, 0] })),
    part(ball(0.13, 8, 6), d, { scale: [1.4, 0.8, 0.3], at: [-0.03, 0.4 + h * 0.95, 0] }),
    B(0.06, '#ffffff', [l * 0.58, 0.44, h * 0.5], [1, 1, 0.6]),
    B(0.035, DARK, [l * 0.62, 0.44, h * 0.58]),
    ...(dots ? [-0.15, 0.02].map((x) => B(0.05, dots, [x, 0.45, h * 0.56])) : []),
    ...(whisk ? pair((k) => part(cyl(0.012, 0.012, 0.3, 4), d, { rotate: [0, 0, 1.2 + k * 0.35], at: [l + 0.05, 0.33 + k * 0.05, 0.05] })) : []),
  ];
};
const bloom = (c, mid, n = 6) => [part(cyl(0.03, 0.03, 0.5, 6), LEAF, { at: [0, 0.25, 0] }), leafy(3, 0, 0.14), ...row(n, (i, a) => part(ball(0.13, 8, 5), c, { scale: [1.2, 0.7, 0.4] }).rotateZ(a).translate(Math.cos(a) * 0.16, 0.62 + Math.sin(a) * 0.16, 0.02)), B(0.1, mid, [0, 0.62, 0.07])];
const THINGS = {
  turnip: () => [part(ball(0.3, 16, 11), '#fff1f6', { scale: [1, 0.95, 1], at: [0, 0.3, 0] }), part(ball(0.29, 16, 9), '#d765b0', { scale: [1.02, 0.66, 1.02], at: [0, 0.41, 0] }), part(cone(0.06, 0.2, 7), '#fff1f6', { rotate: [Math.PI, 0, 0], at: [0, 0, 0] }), leafy(5, 0.02, 0.2, 0.55, 1.1)],
  potato: () => [part(ball(0.3, 14, 10), '#d9a463', { scale: [1.2, 0.85, 0.9], at: [0, 0.27, 0] }), ...[[-0.15, 0.36, 0.22], [0.14, 0.24, 0.26], [0.22, 0.4, 0.14]].map((p) => B(0.035, '#a8733c', p)), leafy(3, 0, 0.13, 0.46, 1)],
  strawberry: () => [part(ball(0.27, 14, 11), '#ff3f55', { scale: [1, 1.2, 0.95], at: [0, 0.34, 0] }), ...Array.from({ length: 9 }, (_, i) => B(0.024, '#ffe08a', [Math.sin(i * 2.4) * 0.2, 0.18 + i * 0.045, 0.2 + Math.cos(i * 2.4) * 0.03])), leafy(6, 0, 0.15, 0.56, 0.1)],
  tomato: () => [part(ball(0.31, 16, 11), '#ff5238', { scale: [1.08, 0.92, 1.05], at: [0, 0.32, 0] }), leafy(5, 0, 0.13, 0.54, 0.15)],
  corn: () => [part(ball(0.2, 12, 12), '#ffd43a', { scale: [1, 2, 1], at: [0, 0.45, 0] }), ...Array.from({ length: 12 }, (_, i) => B(0.05, '#ffe88a', [((i % 3) - 1) * 0.1, 0.32 + Math.floor(i / 3) * 0.12, 0.17])), ...pair((k) => part(ball(0.2, 9, 7), LEAF2, { scale: [0.6, 1.5, 0.7], rotate: [0, 0, -k * 0.35], at: [k * 0.17, 0.25, 0] }))],
  melon: () => [part(ball(0.38, 18, 12), '#4fb553', { scale: [1.1, 0.95, 1], at: [0, 0.36, 0] }), ...row(8, (i, a) => part(ball(0.385, 5, 10), '#2f8f45', { scale: [0.11, 0.95, 0.2], at: [0, 0.36, 0.33] }).rotateY(a)), part(cyl(0.03, 0.04, 0.12, 6), '#8fbf4f', { at: [0, 0.75, 0] })],
  carrot: () => [part(cone(0.21, 0.72, 14), '#ff8a2b', { rotate: [Math.PI, 0, 0], at: [0, 0.36, 0] }), part(ball(0.21, 14, 6), '#ff9a40', { scale: [1, 0.4, 1], at: [0, 0.72, 0] }), leafy(6, 0, 0.18, 0.72, 1.2)],
  eggplant: () => [part(ball(0.24, 14, 11), '#7a3fb0', { scale: [1, 1.5, 1], at: [0, 0.36, 0] }), part(ball(0.08, 6, 5), '#b98aff', { scale: [0.6, 1.8, 0.4], at: [-0.1, 0.46, 0.18] }), leafy(5, 0, 0.13, 0.67, 0.2)],
  pumpkin: () => [...row(8, (i, a) => part(ball(0.27, 9, 8), i % 2 ? '#ff8a2b' : '#ff9f43', { scale: [0.75, 1.1, 0.75], at: [Math.cos(a) * 0.2, 0.31, Math.sin(a) * 0.2] })), part(cyl(0.045, 0.07, 0.2, 7), '#3f9b5f', { rotate: [0, 0, 0.3], at: [0, 0.65, 0] })],
  leek: () => [part(cyl(0.1, 0.12, 0.5, 12), '#fffbe8', { at: [0, 0.25, 0] }), part(cyl(0.12, 0.1, 0.2, 12), '#c8f08a', { at: [0, 0.56, 0] }), leafy(5, 0, 0.26, 0.6, 1.15, ['#3f9b5f', '#56b568'])],
  snowcabbage: () => [part(ball(0.28, 14, 10), '#e8fff4', { at: [0, 0.3, 0] }), ...row(7, (i, a) => part(ball(0.24, 9, 6), i % 2 ? '#b8f0dc' : '#d4fbee', { scale: [1, 0.95, 0.3], rotate: [-0.5, 0, 0], at: [0, 0.26, 0.24] }).rotateY(a))],
  frostberry: () => [BALLS(5, 0.15, 0.2, 0.14, ['#5fb8ff', '#8fd4ff']), B(0.14, '#a8e4ff', [0, 0.46, 0]), leafy(4, 0, 0.14, 0.52, 0.3, ['#3f8f8f', '#5fb0a8'])],
  wood: () => [[-0.17, 0.16, 0], [0.17, 0.16, 0], [0, 0.44, 0]].map(([x, y, z]) => [part(cyl(0.16, 0.16, 0.7, 12), WOOD2, { rotate: [Math.PI / 2, 0, 0], at: [x, y, z] }), part(cyl(0.125, 0.125, 0.72, 12), '#f0c890', { rotate: [Math.PI / 2, 0, 0], at: [x, y, z] })]),
  stone: () => [part(new THREE.IcosahedronGeometry(0.3, 0), STONE, { scale: [1.1, 0.85, 1], at: [-0.08, 0.25, 0] }), part(new THREE.IcosahedronGeometry(0.19, 0), '#c5cad8', { at: [0.25, 0.16, 0.14] })],
  ore: () => [part(new THREE.IcosahedronGeometry(0.32, 0), '#8a8fa3', { at: [0, 0.29, 0] }), ...[[0.12, 0.42, 0.22], [-0.18, 0.3, 0.24], [0.05, 0.16, 0.3], [0.27, 0.25, 0.1]].map((p) => part(new THREE.IcosahedronGeometry(0.09, 0), '#ff9a50', { at: p }))],
  gem: () => [part(new THREE.CylinderGeometry(0.3, 0.02, 0.4, 6), '#ff6fd0', { at: [0, 0.24, 0] }), part(new THREE.CylinderGeometry(0.18, 0.3, 0.15, 6), '#ffb0ea', { at: [0, 0.51, 0] })],
  daffodil: () => bloom('#ffe04a', '#ff9a2b'),
  garlic: () => [part(ball(0.23, 12, 9), '#fff8ff', { at: [0, 0.22, 0] }), part(cone(0.12, 0.26, 9), '#f0e0ff', { at: [0, 0.48, 0] }), leafy(3, 0, 0.16, 0.5, 1.2)],
  raspberry: () => [BALLS(6, 0.13, 0.22, 0.1, ['#ff4a7f', '#ff6f9a']), BALLS(4, 0.08, 0.42, 0.1, '#ff5a8c'), B(0.09, '#ff7fa5', [0, 0.12, 0]), leafy(5, 0, 0.12, 0.55, 0.2)],
  poppy: () => bloom('#ff4a3f', '#3a2440', 5),
  mushroom: () => [part(cyl(0.1, 0.13, 0.32, 12), '#fff3de', { at: [0, 0.16, 0] }), part(new THREE.SphereGeometry(0.32, 16, 8, 0, 6.2832, 0, Math.PI / 2), '#ff6a4d', { scale: [1, 0.85, 1], at: [0, 0.3, 0] }), ...[[0, 0.55, 0.1], [0.18, 0.44, 0.15], [-0.18, 0.44, 0.14], [0.05, 0.42, 0.27]].map((p) => B(0.045, '#fff8ea', p))],
  acorn: () => [part(ball(0.21, 12, 10), '#c98a45', { scale: [1, 1.25, 1], at: [0, 0.26, 0] }), part(ball(0.24, 12, 7), '#7a4a2a', { scale: [1, 0.6, 1], at: [0, 0.44, 0] }), part(cyl(0.025, 0.025, 0.14, 5), '#7a4a2a', { at: [0, 0.62, 0] })],
  pinecone: () => Array.from({ length: 5 }, (_, j) => row(8 - j, (i, a) => part(ball(0.09, 6, 4), j % 2 ? '#a06a3c' : '#8a5630', { scale: [1, 0.6, 1], at: [Math.cos(a + j) * (0.22 - j * 0.045), 0.1 + j * 0.11, Math.sin(a + j) * (0.22 - j * 0.045)] }))),
  snowbell: () => bloom('#dff2ff', '#8fc8ff', 5),
  apple: () => [part(ball(0.3, 16, 11), '#ff4a4a', { scale: [1.05, 0.95, 1.05], at: [0, 0.31, 0] }), part(cyl(0.025, 0.03, 0.16, 5), '#7a4a2a', { at: [0, 0.64, 0] }), part(ball(0.1, 7, 5), LEAF2, { scale: [1.4, 0.3, 0.7], rotate: [0, 0, 0.4], at: [0.13, 0.66, 0] })],
  minnow: () => fishy('#c5d4e8', '#8fa4c8', { h: 0.17 }),
  perch: () => fishy('#ffd04a', '#ff8f2b'),
  bluefin: () => fishy('#4fa8ff', '#2f6fd8', { l: 0.46, h: 0.2 }),
  carp: () => fishy('#ff7f4a', '#c94a2b', { h: 0.28 }),
  icefish: () => fishy('#a8ecff', '#6fb8f0'),
  catfish: () => fishy('#6a5a9a', '#463a70', { h: 0.27, whisk: true }),
  koi: () => fishy('#ffcf2e', '#ff9a1f', { h: 0.27, dots: '#ff5a3c' }),
  egg: () => [part(ball(0.27, 14, 11), '#fff2df', { scale: [0.95, 1.22, 0.95], at: [0, 0.33, 0] })],
  milk: () => [part(cyl(0.2, 0.22, 0.46, 14), '#ffffff', { at: [0, 0.24, 0] }), part(cyl(0.1, 0.2, 0.14, 14), '#ffffff', { at: [0, 0.53, 0] }), part(cyl(0.12, 0.12, 0.1, 12), '#4fa8ff', { at: [0, 0.64, 0] }), part(cyl(0.213, 0.22, 0.17, 14), '#8fd0ff', { at: [0, 0.24, 0] })],
  bread: () => [part(ball(0.32, 14, 9), '#e8a050', { scale: [1.25, 0.75, 0.85], at: [0, 0.24, 0] }), ...[-0.18, 0, 0.18].map((x) => part(box(0.05, 0.05, 0.36, 0.02), '#ffd9a0', { rotate: [0, 0.3, 0], at: [x, 0.47 - Math.abs(x) * 0.25, 0.02] }))],
  pie: () => [part(cyl(0.38, 0.3, 0.18, 18), '#e8a050', { at: [0, 0.12, 0] }), part(cyl(0.33, 0.33, 0.06, 18), '#ff5a8c', { at: [0, 0.22, 0] }), ...[-0.15, 0.05, 0.22].map((x) => part(box(0.07, 0.05, 0.6, 0.02), '#ffcf8a', { at: [x, 0.26, 0] })), ...[-0.12, 0.12].map((z) => part(box(0.6, 0.05, 0.07, 0.02), '#ffcf8a', { at: [0, 0.27, z] }))],
  sprinkler: () => [part(cyl(0.05, 0.07, 0.42, 8), STONE, { at: [0, 0.21, 0] }), B(0.1, '#ffb83c', [0, 0.45, 0]), ...row(4, (i, a) => part(cyl(0.03, 0.03, 0.25, 6), '#ffb83c', { rotate: [0, 0, Math.PI / 2 - 0.3], at: [0.14, 0.47, 0] }).rotateY(a))],
  hen: () => hen(),
  cow: () => cow().flat(Infinity).map((g) => g.scale(0.6, 0.6, 0.6)),
  seed: () => [part(box(0.5, 0.62, 0.16, 0.05), '#f6e2b8', { at: [0, 0.32, 0] }), part(box(0.52, 0.13, 0.18, 0.04), '#e8a050', { at: [0, 0.6, 0] })],
};
export const thing = (id) => merge(THINGS[id]());
export const hasThing = (id) => id in THINGS;

// ---------------------------------------------------------------- plants in the field
export const sprout = () => merge([part(cyl(0.025, 0.03, 0.14, 5), LEAF, { at: [0, 0.07, 0] }), leafy(2, 0, 0.13, 0.1, 0.6)]);
export const young = () => merge([leafy(6, 0.02, 0.2, 0, 0.75), leafy(4, 0, 0.16, 0.12, 1.15)]);
const BUSH = { strawberry: '#ff3f55', tomato: '#ff5238', eggplant: '#7a3fb0', frostberry: '#6fc0ff' };
export function ripe(id) {
  if (id === 'corn') return merge([part(cyl(0.045, 0.06, 1, 7), LEAF, { at: [0, 0.5, 0] }), leafy(4, 0.02, 0.28, 0.25, 0.8), leafy(3, 0.02, 0.22, 0.65, 1), ...pair((k) => part(ball(0.12, 10, 9), '#ffd43a', { scale: [1, 1.8, 1], rotate: [0, 0, -k * 0.4], at: [k * 0.17, 0.62, 0.08] }))]);
  if (BUSH[id]) return merge([part(ball(0.27, 10, 7), LEAF, { scale: [1.1, 1, 1.1], at: [0, 0.3, 0] }), leafy(6, 0.1, 0.2, 0.1, 0.7), ...row(6, (i, a) => B(0.105, BUSH[id], [Math.cos(a) * 0.29, 0.2 + (i % 3) * 0.15, Math.sin(a) * 0.29], id === 'eggplant' ? [0.9, 1.5, 0.9] : 1))]);
  return merge([leafy(5, 0.1, 0.18, 0, 0.45), THINGS[id]()]);
}

// ---------------------------------------------------------------- the wild
export const trunk = () => merge([part(cyl(0.13, 0.2, 0.9, 9), WOOD2, { at: [0, 0.45, 0] }), ...row(4, (i, a) => part(ball(0.11, 6, 5), WOOD2, { scale: [1.5, 0.5, 0.7], at: [0.18, 0.04, 0] }).rotateY(a))]);
/** White, so that it can take the colour of the season. */
export const crown = () => merge([part(ball(0.62, 14, 10), '#ffffff', { at: [0, 1.35, 0] }), ...row(5, (i, a) => part(ball(0.4, 10, 8), i % 2 ? '#f0f0f0' : '#ffffff', { at: [Math.cos(a) * 0.42, 1.25 + (i % 2) * 0.2, Math.sin(a) * 0.42] })), part(ball(0.4, 10, 8), '#ffffff', { at: [0.05, 1.85, 0] })]);
export const pine = () => merge([0, 1, 2].map((i) => part(cone(0.72 - i * 0.17, 0.85, 10), i % 2 ? '#f2f2f2' : '#ffffff', { at: [0, 0.95 + i * 0.5, 0] })));
export const stump = () => merge([part(cyl(0.2, 0.25, 0.22, 10), WOOD2, { at: [0, 0.11, 0] }), part(cyl(0.16, 0.16, 0.24, 10), '#f0c890', { at: [0, 0.11, 0] })]);
export const apples = () => merge(row(7, (i, a) => B(0.11, '#ff4a4a', [Math.cos(a) * 0.66, 1.2 + (i % 3) * 0.25, Math.sin(a) * 0.66])));
export const weed = () => merge([leafy(7, 0.03, 0.2, 0, 1, ['#5f9f3f', '#8fc24a']), leafy(4, 0, 0.16, 0.1, 1.3, ['#8fc24a', '#5f9f3f']), B(0.06, '#ffe04a', [0.1, 0.35, 0.1])]);
export const boulder = () => merge([part(new THREE.IcosahedronGeometry(0.43, 0), STONE, { scale: [1.05, 0.9, 1], rotate: [0.3, 0.4, 0], at: [0, 0.32, 0] }), part(new THREE.IcosahedronGeometry(0.2, 0), '#c5cad8', { at: [0.28, 0.12, 0.2] })]);
export const veins = (c) => merge([[0.12, 0.52, 0.24], [-0.24, 0.36, 0.25], [0.05, 0.25, 0.38], [0.33, 0.38, 0.1]].map((p) => part(new THREE.IcosahedronGeometry(0.095, 0), c, { at: p })));
export const log = () => merge([part(cyl(0.19, 0.19, 0.85, 12), WOOD2, { rotate: [0, 0, Math.PI / 2], at: [0, 0.19, 0] }), part(cyl(0.145, 0.145, 0.87, 12), '#f0c890', { rotate: [0, 0, Math.PI / 2], at: [0, 0.19, 0] }), B(0.1, LEAF2, [0.1, 0.36, 0.05], [1.5, 0.5, 1])]);
export const tuft = () => merge(leafy(4, 0, 0.1, 0, 1.2, ['#ffffff', '#eeeeee']));
export const blossom = () => merge([...row(5, (i, a) => B(0.055, '#ffffff', [Math.cos(a) * 0.07, 0.12, Math.sin(a) * 0.07], [1, 0.5, 1])), B(0.045, '#ffc93c', [0, 0.14, 0])]);
export const slab = () => merge([part(box(0.96, 0.1, 0.96, 0.05), '#ffffff', { at: [0, -0.02, 0] })]);
export const soil = () => merge([part(box(0.95, 0.16, 0.95, 0.07), '#ffffff', { at: [0, 0.0, 0] }), ...[-0.27, 0, 0.27].map((z) => part(ball(0.1, 8, 5), '#ffffff', { scale: [4, 0.6, 0.9], at: [0, 0.07, z] }))]);

// ---------------------------------------------------------------- buildings. (x, z) is the middle of the tiles they cover
const win = (x, y, z, s = 1) => [x, y, z, s];
const frame = ([x, y, z, s]) => [part(box(0.5 * s, 0.56 * s, 0.08, 0.03), '#ffffff', { at: [x, y, z - 0.02] }), part(box(0.6 * s, 0.09, 0.16, 0.03), WOOD, { at: [x, y - 0.32 * s, z + 0.02] })];
const door = (x, z, c = '#8a5230') => [part(box(0.72, 1.12, 0.1, 0.05), '#ffffff', { at: [x, 0.56, z] }), part(box(0.56, 1, 0.12, 0.05), c, { at: [x, 0.5, z + 0.02] }), B(0.05, '#ffd23c', [x + 0.17, 0.5, z + 0.1])];
/** A gable roof with a round overhang and rows of tiles. */
const roof = (w, d, y, h, c, c2) => {
  const a = Math.atan2(h, d / 2 + 0.25),
    l = Math.hypot(h, d / 2 + 0.25);
  return pair((k) => Array.from({ length: 4 }, (_, i) => part(box(w + 0.5, 0.16, l / 4 + 0.1, 0.06), i % 2 ? c2 : c, { rotate: [k * a, 0, 0], at: [0, y + h - ((i + 0.5) / 4) * h + 0.05, k * ((i + 0.5) / 4) * (d / 2 + 0.25)] }))).concat([part(cyl(0.11, 0.11, w + 0.55, 10), c2, { rotate: [0, 0, Math.PI / 2], at: [0, y + h + 0.08, 0] })]);
};
const gable = (w, d, y, h, c) => {
  const s = new THREE.Shape();
  s.moveTo(-d / 2, 0);
  s.lineTo(d / 2, 0);
  s.lineTo(0, h);
  return part(new THREE.ExtrudeGeometry(s, { depth: w, bevelEnabled: false }), c, { rotate: [0, Math.PI / 2, 0], at: [-w / 2, y, 0] });
};
const hut = ({ w, d, h = 1.5, wall, r, r2, rh = 1.25, doorAt = 0, doorC, windows, extra = [] }) => ({
  body: [part(box(w - 0.3, h, d - 0.3, 0.08), wall, { at: [0, h / 2, 0] }), gable(w - 0.35, d - 0.35, h - 0.05, rh - 0.05, wall), part(box(w - 0.18, 0.22, d - 0.18, 0.06), STONE, { at: [0, 0.1, 0] }), roof(w - 0.2, d - 0.3, h, rh, r, r2), door(doorAt, d / 2 - 0.16, doorC), windows.map(frame), extra],
  windows,
});
const pot = (x, z, c) => [part(cyl(0.16, 0.12, 0.22, 10), '#d9774a', { at: [x, 0.11, z] }), BALLS(5, 0.09, 0.28, 0.075, [c, '#ffffff']).map((g) => g.translate(x, 0, z)), B(0.12, LEAF, [x, 0.24, z])];
const sign = (x, y, z, c, icon) => [part(box(0.95, 0.5, 0.1, 0.06), WOOD, { at: [x, y, z] }), part(box(0.8, 0.36, 0.12, 0.05), c, { at: [x, y, z] }), icon.flat(Infinity).map((g) => g.scale(0.42, 0.42, 0.2).translate(x, y - 0.14, z + 0.08))];
const awning = (w, y, z, a, b) => Array.from({ length: 7 }, (_, i) => part(box(w / 7 + 0.01, 0.08, 0.7, 0.03), i % 2 ? a : b, { rotate: [0.45, 0, 0], at: [(i - 3) * (w / 7), y, z] }));
const HOUSES = {
  house: () => hut({ w: 4, d: 3, wall: '#fff0d6', r: '#e8624f', r2: '#d24d40', doorAt: 0.5, windows: [win(-1.05, 0.95, 1.36), win(1.45, 0.95, 1.36, 0.85)], extra: [part(box(0.42, 1.2, 0.42, 0.06), '#c98a6a', { at: [-1.1, 2.7, -0.4] }), part(box(0.52, 0.14, 0.52, 0.05), STONE, { at: [-1.1, 3.3, -0.4] }), pot(-0.2, 1.62, '#ff7fa5'), pot(1.2, 1.62, '#ffd23c')] }),
  shop: () => hut({ w: 3, d: 3, wall: '#ffe3b0', r: '#3fa58f', r2: '#338f7c', windows: [win(-0.88, 0.95, 1.36, 0.85), win(0.88, 0.95, 1.36, 0.85)], extra: [awning(2.7, 1.62, 1.6, '#ffffff', '#3fc0a0'), sign(0, 2.15, 1.42, '#fff6dc', THINGS.turnip()), pot(-1.15, 1.6, '#c98aff')] }),
  bakery: () => hut({ w: 3, d: 3, wall: '#ffd2c4', r: '#a86ad0', r2: '#955ac0', doorC: '#c94a6a', windows: [win(-0.88, 0.95, 1.36, 0.85), win(0.88, 0.95, 1.36, 0.85)], extra: [awning(2.7, 1.62, 1.6, '#ffffff', '#ff7f9f'), sign(0, 2.15, 1.42, '#fff6dc', THINGS.bread()), part(cyl(0.2, 0.24, 1.1, 10), '#e8d0c0', { at: [0.9, 2.7, -0.4] })] }),
  coop: () => hut({ w: 2, d: 2, h: 1, rh: 0.85, wall: '#ffd98a', r: '#e8624f', r2: '#d24d40', doorAt: -0.25, windows: [win(0.5, 0.62, 0.86, 0.6)], extra: [part(box(0.5, 0.05, 0.8, 0.02), WOOD, { rotate: [0.2, 0, 0], at: [-0.25, 0.08, 1.2] })] }),
  barn: () => hut({ w: 3, d: 3, h: 1.6, rh: 1.4, wall: '#e8564a', r: '#7a5a4a', r2: '#6a4c3e', doorC: '#fff0d6', windows: [win(-0.95, 1, 1.36, 0.7), win(0.95, 1, 1.36, 0.7)], extra: [...pair((k) => part(box(0.08, 1.2, 0.06, 0.02), '#ffffff', { rotate: [0, 0, k * 0.52], at: [0, 0.55, 1.5] })), part(ball(0.42, 12, 8), '#f6d060', { scale: [1.2, 0.8, 1], at: [1.35, 0.3, 1.5] })] }),
  greenhouse: () => ({ body: [part(box(2.7, 1.25, 2.7, 0.1), '#c8f4ec', { at: [0, 0.62, 0] }), part(new THREE.CylinderGeometry(1.36, 1.36, 2.7, 20, 1, false, 0, Math.PI), '#e0fff8', { rotate: [0, 0, Math.PI / 2], scale: [1, 0.75, 1], at: [0, 1.22, 0] }), ...[-1.35, -0.45, 0.45, 1.35].map((x) => [part(box(0.09, 1.3, 2.8, 0.03), '#ffffff', { at: [x, 0.65, 0] }), part(new THREE.TorusGeometry(1.38, 0.05, 6, 16, Math.PI), '#ffffff', { rotate: [0, Math.PI / 2, 0], scale: [1, 0.76, 1], at: [x, 1.25, 0] })]), door(0, 1.36, '#3fa58f'), ...[-1, 1].map((x) => [B(0.2, '#ff7fa5', [x, 0.5, 1.3]), B(0.17, '#ffd23c', [x * 0.85, 0.75, 1.3]), B(0.2, LEAF, [x, 0.3, 1.33])])], windows: [win(-0.9, 1.0, 1.4, 0.4), win(0.9, 1.0, 1.4, 0.4)] }),
  mill: () => ({ body: [part(cyl(0.62, 0.92, 2.5, 18), '#fff3e2', { at: [0, 1.25, 0] }), part(cone(0.82, 0.9, 18), '#e8624f', { at: [0, 2.9, 0] }), part(cyl(0.95, 1, 0.24, 18), STONE, { at: [0, 0.12, 0] }), door(0, 0.86)], windows: [win(0, 1.75, 0.76, 0.6)] }),
  tower: () => ({ body: [part(cyl(0.55, 0.85, 3.4, 18), '#fff6ea', { at: [0, 1.7, 0] }), ...[0.8, 2.1].map((y) => part(cyl(0.79 - y * 0.088, 0.85 - y * 0.088, 0.55, 18), '#4f7fe0', { at: [0, y, 0] })), part(cyl(0.85, 0.7, 0.16, 18), WOOD, { at: [0, 3.45, 0] }), part(cyl(0.42, 0.42, 0.7, 12), '#fff3a0', { at: [0, 3.9, 0] }), part(cone(0.66, 0.62, 16), '#4f7fe0', { at: [0, 4.55, 0] }), part(cyl(0.95, 1, 0.24, 18), STONE, { at: [0, 0.12, 0] }), door(0, 0.8)], windows: [win(0, 1.6, 0.7, 0.55)] }),
  crate: () => ({ body: [part(box(0.86, 0.55, 0.7, 0.06), WOOD, { at: [0, 0.29, 0] }), ...[0.18, 0.42].map((y) => part(box(0.92, 0.09, 0.76, 0.03), WOOD2, { at: [0, y, 0] })), [B(0.17, '#ff5238', [-0.2, 0.6, 0]), B(0.16, '#ffd43a', [0.15, 0.6, 0.1]), B(0.15, '#7a3fb0', [0.05, 0.6, -0.15]), B(0.13, LEAF2, [0.28, 0.6, -0.12])]], windows: [] }),
  board: () => ({ body: [...pair((k) => part(cyl(0.06, 0.07, 1.3, 8), WOOD2, { at: [k * 0.42, 0.65, 0] })), part(box(1.05, 0.7, 0.1, 0.04), '#e0b070', { at: [0, 0.95, 0] }), roof(0.9, 0.3, 1.32, 0.2, '#3fa58f', '#338f7c'), part(box(0.3, 0.36, 0.03, 0.01), '#ffffff', { rotate: [0, 0, 0.08], at: [-0.22, 0.97, 0.07] }), part(box(0.28, 0.3, 0.03, 0.01), '#fff0a8', { rotate: [0, 0, -0.1], at: [0.2, 0.93, 0.07] }), B(0.04, '#ff4a4a', [-0.22, 1.1, 0.1]), B(0.04, '#4fa8ff', [0.2, 1.05, 0.1])], windows: [] }),
  well: () => ({ body: [part(cyl(0.46, 0.5, 0.5, 16), STONE, { at: [0, 0.25, 0] }), part(cyl(0.36, 0.36, 0.52, 16), '#4fc0e8', { at: [0, 0.25, 0] }), ...pair((k) => part(cyl(0.05, 0.05, 1.1, 7), WOOD2, { at: [k * 0.4, 0.85, 0] })), roof(0.8, 0.7, 1.35, 0.42, '#e8624f', '#d24d40')], windows: [] }),
};
export const building = (id) => {
  const { body, windows } = HOUSES[id]();
  return { body: merge(body), windows: windows.length ? merge(windows.map(([x, y, z, s]) => part(box(0.38 * s, 0.44 * s, 0.1, 0.02), '#ffffff', { at: [x, y, z] }))) : null };
};
/** Blades of the mill, turning around z. */
export const blades = () => merge([...row(4, (i, a) => [part(box(0.07, 1.5, 0.06, 0.02), WOOD2, { at: [0, 0.78, 0] }).rotateZ(a), part(box(0.38, 1.05, 0.04, 0.02), i % 2 ? '#ffd23c' : '#fff6dc', { at: [0.2, 0.95, 0.02] }).rotateZ(a)]), B(0.14, '#ff7a1f', [0, 0, 0.06])]);
/** What is left of an old place, as wide as `w` by `d` tiles, with a sign that asks for help. */
export const ruin = (w, d) =>
  merge([
    part(box(w - 0.2, 0.14, d - 0.2, 0.05), '#b8a890', { at: [0, 0.05, 0] }),
    ...pair((k) => part(box(0.22, 0.7 + (k > 0 ? 0.5 : 0), 0.22, 0.05), WOOD2, { rotate: [0, 0, k * 0.08], at: [k * (w / 2 - 0.3), 0.45, -d / 2 + 0.35] })),
    part(box(w * 0.55, 0.45, 0.2, 0.05), STONE, { at: [-w * 0.12, 0.25, -d / 2 + 0.3] }),
    part(box(w * 0.7, 0.13, 0.2, 0.03), WOOD, { rotate: [0, 0.5, 0.12], at: [0.1, 0.24, 0] }),
    part(box(w * 0.5, 0.13, 0.2, 0.03), WOOD, { rotate: [0, -0.6, -0.05], at: [-0.1, 0.2, 0.2] }),
    leafy(5, 0, 0.2, 0.1, 0.9).map((g) => g.translate(w / 2 - 0.4, 0, 0)),
    part(cyl(0.05, 0.05, 0.8, 7), WOOD2, { at: [0, 0.4, d / 2 - 0.3] }),
    part(box(0.75, 0.42, 0.08, 0.04), '#ffe9a0', { at: [0, 0.82, d / 2 - 0.27] }),
    part(box(0.09, 0.2, 0.1, 0.02), '#e8564a', { at: [0, 0.87, d / 2 - 0.25] }),
    B(0.05, '#e8564a', [0, 0.7, d / 2 - 0.21]),
  ]);
export const bridge = () => merge([...Array.from({ length: 9 }, (_, i) => part(box(2, 0.12, 0.27, 0.04), i % 2 ? WOOD : '#c98a52', { at: [0, 0.03 + Math.sin((i / 8) * Math.PI) * 0.1, (i - 4) * 0.29] })), ...pair((k) => [part(box(0.1, 0.1, 2.7, 0.04), WOOD2, { at: [k * 0.98, 0.62, 0] }), ...[-1.2, 0, 1.2].map((z) => part(cyl(0.07, 0.08, 0.85, 8), WOOD2, { at: [k * 0.98, 0.3, z] }))])]);
export const dock = (n) => merge([...Array.from({ length: n * 4 }, (_, i) => part(box(0.98, 0.1, 0.23, 0.03), i % 2 ? WOOD : '#c98a52', { at: [0, 0, i * 0.25 - 0.38] })), ...Array.from({ length: n }, (_, i) => pair((k) => part(cyl(0.07, 0.07, 0.9, 7), WOOD2, { at: [k * 0.46, -0.25, i] })))]);
export const lamp = () => merge([part(cyl(0.05, 0.08, 1.5, 8), '#4a5570', { at: [0, 0.75, 0] }), part(cyl(0.2, 0.14, 0.05, 8), '#4a5570', { at: [0, 1.5, 0] }), part(cone(0.24, 0.18, 8), '#4a5570', { at: [0, 1.88, 0] })]);
export const bulb = () => merge([part(cyl(0.15, 0.12, 0.3, 8), '#ffffff', { at: [0, 1.66, 0] })]);
export const fence = () => merge([...[-0.3, 0.3].map((x) => part(box(0.13, 0.55, 0.1, 0.04), '#ffffff', { at: [x, 0.27, 0] })), ...[0.2, 0.42].map((y) => part(box(1.02, 0.09, 0.06, 0.03), '#f2ead8', { at: [0, y, 0] }))]);
export const flags = () => merge(Array.from({ length: 12 }, (_, i) => part(cone(0.15, 0.32, 3), ['#ff5a6a', '#ffd23c', '#4fc0e8', '#8fe07a'][i % 4], { rotate: [Math.PI, 0, 0], scale: [1, 1, 0.2], at: [(i - 5.5) * 0.36, -Math.sin((i / 11) * Math.PI) * 0.45, 0] })).concat([part(cyl(0.012, 0.012, 4.4, 4), '#ffffff', { rotate: [0, 0, Math.PI / 2], at: [0, 0.05, 0] })]));

// ---------------------------------------------------------------- animals
const hen = () => [part(ball(0.24, 12, 9), '#ffffff', { scale: [0.9, 0.95, 1.15], at: [0, 0.3, 0] }), part(ball(0.15, 10, 8), '#ffffff', { at: [0, 0.55, 0.16] }), part(cone(0.05, 0.12, 6), '#ffa02b', { rotate: [Math.PI / 2, 0, 0], at: [0, 0.54, 0.34] }), ...[0, 1, 2].map((i) => B(0.05, '#ff4a4a', [0, 0.7 - Math.abs(i - 1) * 0.02, 0.08 + i * 0.07])), ...pair((k) => B(0.025, DARK, [k * 0.08, 0.58, 0.28])), ...pair((k) => part(ball(0.13, 8, 6), '#f2ead8', { scale: [0.4, 0.8, 1.2], at: [k * 0.22, 0.32, -0.02] })), part(ball(0.13, 8, 6), '#ffffff', { scale: [0.6, 1.3, 0.6], rotate: [-0.6, 0, 0], at: [0, 0.45, -0.27] }), ...pair((k) => part(cyl(0.02, 0.02, 0.14, 5), '#ffa02b', { at: [k * 0.08, 0.05, 0] }))];
const cow = () => [part(box(0.72, 0.62, 1.1, 0.24), '#ffffff', { at: [0, 0.68, 0] }), part(ball(0.2, 9, 7), '#5a4038', { scale: [0.4, 1.1, 1.3], at: [0.32, 0.75, -0.15] }), part(ball(0.2, 9, 7), '#5a4038', { scale: [0.4, 1, 1], at: [-0.32, 0.7, 0.2] }), part(ball(0.22, 9, 6), '#5a4038', { scale: [1.1, 0.35, 1], at: [-0.05, 0.96, -0.2] }), part(box(0.48, 0.46, 0.4, 0.16), '#ffffff', { at: [0, 1.0, 0.66] }), part(box(0.42, 0.24, 0.2, 0.1), '#ffb8b0', { at: [0, 0.87, 0.86] }), ...pair((k) => [B(0.045, DARK, [k * 0.13, 1.08, 0.86]), B(0.025, '#c9706a', [k * 0.09, 0.88, 0.96]), part(ball(0.11, 8, 6), '#5a4038', { scale: [1.5, 0.7, 0.5], at: [k * 0.33, 1.12, 0.6] }), part(cone(0.05, 0.16, 6), '#f0dcb0', { at: [k * 0.16, 1.3, 0.62] }), ...pair((j) => part(cyl(0.09, 0.08, 0.42, 8), '#ffffff', { at: [k * 0.24, 0.2, j * 0.36] }))]), part(ring(0.2, 0.035, 14), '#4fa8ff', { at: [0, 0.78, 0.62] }), B(0.07, '#ffd23c', [0, 0.6, 0.72])];
export const animal = (id) => merge(id === 'hen' ? hen() : cow());

// ---------------------------------------------------------------- people: a body, two arms and two legs that swing
const HAIR = {
  short: (c) => [part(ball(0.33, 16, 11), c, { scale: [1.03, 0.92, 1.02], at: [0, 1.17, -0.05] }), ...[-0.18, 0, 0.18].map((x) => B(0.11, c, [x, 1.34, 0.2], [1.2, 0.7, 0.8]))],
  bun: (c) => [part(ball(0.33, 16, 11), c, { scale: [1.04, 0.96, 1.02], at: [0, 1.16, -0.05] }), B(0.17, c, [0, 1.52, -0.08]), ...pair((k) => B(0.12, c, [k * 0.2, 1.3, 0.2], [1.2, 0.8, 0.7]))],
  long: (c) => [part(ball(0.34, 16, 11), c, { scale: [1.04, 0.95, 1], at: [0, 1.17, -0.05] }), part(ball(0.3, 12, 9), c, { scale: [1.05, 1.3, 0.55], at: [0, 0.92, -0.2] }), ...pair((k) => B(0.13, c, [k * 0.18, 1.31, 0.19], [1.3, 0.8, 0.7]))],
  tails: (c) => [part(ball(0.33, 16, 11), c, { scale: [1.04, 0.94, 1.02], at: [0, 1.17, -0.05] }), ...pair((k) => [part(ball(0.14, 9, 7), c, { scale: [0.8, 1.6, 0.8], rotate: [0, 0, k * 0.4], at: [k * 0.41, 1.02, -0.05] }), B(0.06, '#ff5a6a', [k * 0.34, 1.2, -0.05])]), ...[-0.15, 0.05, 0.2].map((x) => B(0.1, c, [x, 1.34, 0.19], [1.2, 0.7, 0.8]))],
  none: () => [],
};
const HATS = {
  straw: () => [part(cyl(0.46, 0.5, 0.05, 24), '#ffdc8a', { rotate: [-0.42, 0, 0], at: [0, 1.35, -0.1] }), part(cyl(0.25, 0.32, 0.24, 18), '#ffe6a8', { rotate: [-0.42, 0, 0], at: [0, 1.46, -0.15] }), part(cyl(0.315, 0.33, 0.08, 18), '#ff5a6a', { rotate: [-0.42, 0, 0], at: [0, 1.39, -0.12] })],
  cap: () => [part(new THREE.SphereGeometry(0.36, 16, 8, 0, 6.2832, 0, Math.PI / 2), '#4f7fe0', { at: [0, 1.2, -0.03] }), part(ball(0.24, 12, 6), '#3f6acb', { scale: [1.1, 0.2, 1], at: [0, 1.23, 0.32] })],
  captain: () => [part(cyl(0.36, 0.33, 0.16, 18), '#ffffff', { at: [0, 1.42, -0.03] }), part(cyl(0.34, 0.34, 0.1, 18), '#2f4a80', { at: [0, 1.32, -0.03] }), part(ball(0.22, 12, 6), '#2f4a80', { scale: [1.1, 0.2, 0.9], at: [0, 1.28, 0.3] }), B(0.05, '#ffd23c', [0, 1.35, 0.32])],
  helmet: () => [part(new THREE.SphereGeometry(0.37, 16, 8, 0, 6.2832, 0, Math.PI / 2), '#ffb83c', { at: [0, 1.18, -0.03] }), part(cyl(0.42, 0.44, 0.05, 20), '#ffa02b', { at: [0, 1.2, -0.01] }), part(cyl(0.09, 0.09, 0.08, 12), '#fff8c0', { rotate: [Math.PI / 2, 0, 0], at: [0, 1.36, 0.32] })],
  chef: () => [part(cyl(0.3, 0.28, 0.2, 18), '#ffffff', { at: [0, 1.44, -0.05] }), BALLS(6, 0.2, 1.58, 0.16, '#ffffff'), B(0.2, '#ffffff', [0, 1.68, 0])],
};
const LOOKS = {
  farmer: { skin: '#ffd2ad', hair: '#a8562f', style: 'short', hat: 'straw', shirt: '#ff7a5a', pants: '#4f7fe0', bib: true },
  odette: { skin: '#c98a62', hair: '#3a2440', style: 'bun', shirt: '#3fa58f', pants: '#2f7f70', dress: true, apron: '#fff6dc' },
  tobin: { skin: '#ffd2ad', hair: '#e8903f', style: 'short', hat: 'cap', shirt: '#6fae4f', pants: '#8a5a3a', beard: '#e8903f' },
  mira: { skin: '#f0b88f', hair: '#ff8fae', style: 'long', hat: 'chef', shirt: '#a86ad0', pants: '#8a4fb5', dress: true, apron: '#ffffff' },
  fenn: { skin: '#ffd8bd', hair: '#ffffff', style: 'short', hat: 'captain', shirt: '#4f6fa8', pants: '#3a4a70', beard: '#ffffff' },
  juno: { skin: '#8f5f42', hair: '#2f2a4a', style: 'tails', hat: 'helmet', shirt: '#ffb83c', pants: '#6a6f85', bib: true },
};
export function person(id) {
  const o = LOOKS[id],
    limb = (c, end, r, l) => merge([part(cyl(r, r * 0.92, l, 9), c, { at: [0, -l / 2, 0] }), part(ball(r * 1.2, 9, 7), end, { at: [0, -l, 0] })]),
    leg = merge([part(cyl(0.11, 0.1, 0.24, 9), o.dress ? o.skin : o.pants, { at: [0, -0.12, 0] }), part(ball(0.12, 9, 7), '#7a4a32', { scale: [1, 0.75, 1.35], at: [0, -0.24, 0.04] })]);
  return {
    body: merge([
      o.dress ? part(cyl(0.2, 0.36, 0.52, 16), o.shirt, { at: [0, 0.52, 0] }) : [part(ball(0.27, 14, 10), o.shirt, { scale: [1, 1.1, 0.85], at: [0, 0.6, 0] }), part(ball(0.27, 14, 8), o.pants, { scale: [1.01, 0.62, 0.88], at: [0, 0.42, 0] })],
      o.bib ? [part(box(0.3, 0.26, 0.06, 0.03), o.pants, { at: [0, 0.6, 0.21] }), ...pair((k) => [part(box(0.06, 0.24, 0.05, 0.02), o.pants, { rotate: [-0.3, 0, 0], at: [k * 0.12, 0.78, 0.18] }), B(0.03, '#ffd23c', [k * 0.1, 0.7, 0.25])])] : [],
      o.apron ? part(box(0.34, 0.42, 0.05, 0.03), o.apron, { rotate: [-0.24, 0, 0], at: [0, 0.5, 0.27] }) : [],
      part(ball(0.33, 20, 14), o.skin, { scale: [1, 0.93, 0.95], at: [0, 1.12, 0.02] }),
      B(0.04, o.skin, [0, 1.06, 0.34]),
      eyes(1.12, 0.31, 0.13, 0.05),
      cheeks(1.02, 0.285, 0.2, '#ff9f8f'),
      o.beard ? [part(ball(0.2, 12, 8), o.beard, { scale: [1.25, 0.85, 0.7], at: [0, 0.94, 0.2] }), ...pair((k) => B(0.075, o.beard, [k * 0.07, 1.0, 0.33], [1.3, 0.6, 0.7]))] : smile(1.0, 0.32, 0.75),
      HAIR[o.style](o.hair),
      o.hat ? HATS[o.hat]() : [],
    ]),
    arm: limb(o.shirt, o.skin, 0.075, 0.3),
    leg,
  };
}
/** Tools, held by the end of the handle. */
export const TOOL = {
  hoe: () => merge([part(cyl(0.03, 0.03, 0.95, 7), WOOD, { at: [0, 0.35, 0] }), part(box(0.28, 0.06, 0.2, 0.02), STONE, { at: [0, 0.82, 0.1] })]),
  can: () => merge([part(cyl(0.15, 0.17, 0.24, 12), '#4fa8ff', { at: [0, 0, 0.1] }), part(cyl(0.03, 0.04, 0.32, 7), '#4fa8ff', { rotate: [0.9, 0, 0], at: [0, 0.03, 0.34] }), part(cyl(0.07, 0.03, 0.05, 9), '#ffffff', { rotate: [0.9, 0, 0], at: [0, 0.13, 0.46] }), part(ring(0.12, 0.025, 12), '#2f7fd8', { rotate: [0, Math.PI / 2, 0], at: [0, 0.12, 0.05] })]),
  axe: () => merge([part(cyl(0.03, 0.03, 0.8, 7), WOOD, { at: [0, 0.28, 0] }), part(box(0.07, 0.24, 0.32, 0.03), '#dfe6f5', { at: [0, 0.62, 0.12] }), part(box(0.08, 0.16, 0.12, 0.02), '#8a90a5', { at: [0, 0.62, -0.02] })]),
  pick: () => merge([part(cyl(0.03, 0.03, 0.85, 7), WOOD, { at: [0, 0.3, 0] }), part(new THREE.TorusGeometry(0.34, 0.045, 6, 12, 1.9), '#8a90a5', { rotate: [0, Math.PI / 2, 0], at: [0, 0, 0] }).rotateX(-0.62).translate(0, 0.38, 0)]),
  rod: () => merge([part(cyl(0.012, 0.03, 1.5, 6), WOOD, { at: [0, 0.65, 0] }), part(cyl(0.06, 0.06, 0.06, 10), '#ff5a6a', { rotate: [0, 0, Math.PI / 2], at: [0, 0.12, 0.05] })]),
};
export const floaty = () => merge([part(ball(0.1, 10, 8), '#ffffff'), part(new THREE.SphereGeometry(0.104, 10, 5, 0, 6.2832, 0, Math.PI / 2), '#ff4a4a')]);

/** Colours of each season: grass, leaves of the trees, light, and what falls from the sky. */
export const YEAR = [
  { grass: '#7cc653', grass2: '#8fd65f', leaf: ['#ffb0cc', '#7fd06a', '#ffc4da'], flowers: ['#ff9fc4', '#ffffff', '#ffe04a'], fall: '#ffc4da', sky: '#a8e4ff' },
  { grass: '#5fb548', grass2: '#74c652', leaf: ['#4fae4a', '#66c050', '#3f9f50'], flowers: ['#ff5a4a', '#ffd23c', '#c98aff'], fall: null, sky: '#8fd8ff' },
  { grass: '#c9a94a', grass2: '#d8b856', leaf: ['#ff8a3a', '#ffb83c', '#e85a3a'], flowers: ['#ff8a3a', '#fff0d0', '#c94a5a'], fall: '#ff9a40', sky: '#ffd8a8' },
  { grass: '#c9daee', grass2: '#dbe8f7', leaf: ['#d8e8f8', '#c4daf0', '#e8f2fc'], flowers: ['#a8d4ff', '#ffffff', '#c8b8ff'], fall: '#ffffff', sky: '#c8dcf5' },
];
