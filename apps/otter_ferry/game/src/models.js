// Everything in the harbour. Animals stand on y = 0 and face +z; boats point to -z.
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
// Small parts need fewer triangles: there can be a hundred animals on screen.
const B = (r, c, at, scale, rotate) => part(r < 0.07 ? ball(r, 7, 5) : ball(r), c, { at, scale, rotate });
const pair = (f) => [-1, 1].map(f);
const DARK = '#35202f';

// ---------------------------------------------------------------- the animals
/** One kind of animal per colour, so colours are never the only clue. */
export const KINDS = [
  { name: 'fox', color: '#ff5b3f', deck: '#ffb39a' },
  { name: 'duck', color: '#ffc61f', deck: '#ffe99a' },
  { name: 'frog', color: '#3fc455', deck: '#a9ecac' },
  { name: 'penguin', color: '#2f86ff', deck: '#a5cdff' },
  { name: 'pig', color: '#ff7fbe', deck: '#ffcbe4' },
  { name: 'hippo', color: '#8a55f0', deck: '#cdb6ff' },
  { name: 'bunny', color: '#fbf7ff', deck: '#cfc4ea' },
];
const eyes = (y, z, gap = 0.1, r = 0.036) =>
  pair((k) => [
    part(ball(r, 7, 5), DARK, { scale: [0.9, 1.25, 0.6], at: [k * gap, y, z] }),
    part(ball(r * 0.4, 4, 3), '#ffffff', { at: [k * gap - r * 0.3, y + r * 0.5, z + r * 0.5] }),
  ]);
/** Heads are 0.21 round, centred on the origin. */
const HEADS = [
  () => [
    B(0.21, '#ff6a42', [0, 0, 0], [1.08, 0.95, 1]),
    B(0.14, '#fff3e6', [0, -0.07, 0.1], [1.25, 0.75, 0.9]),
    B(0.035, DARK, [0, -0.02, 0.225]),
    ...pair((k) => part(cone(0.095, 0.2, 6), '#ff5b3f', { rotate: [0, 0, -k * 0.35], at: [k * 0.14, 0.2, 0] })),
    ...pair((k) => part(cone(0.05, 0.12, 5), DARK, { rotate: [0, 0, -k * 0.35], at: [k * 0.15, 0.215, 0.04] })),
    eyes(0.045, 0.185),
  ],
  () => [
    B(0.21, '#ffd23c', [0, 0, 0]),
    B(0.1, '#ff8a1f', [0, -0.05, 0.2], [1.25, 0.45, 1]),
    ...[-0.06, 0, 0.06].map((x) => B(0.05, '#ffc61f', [x, 0.22 - Math.abs(x) * 0.5, -0.02], [0.6, 1.5, 0.6])),
    eyes(0.055, 0.18, 0.1),
  ],
  () => [
    B(0.21, '#4fcf5f', [0, -0.02, 0], [1.18, 0.88, 1]),
    ...pair((k) => B(0.095, '#4fcf5f', [k * 0.13, 0.15, 0.05])),
    ...pair((k) => B(0.066, '#ffffff', [k * 0.13, 0.17, 0.1])),
    ...pair((k) => B(0.036, DARK, [k * 0.13, 0.18, 0.152])),
    part(new THREE.TorusGeometry(0.1, 0.014, 4, 8, Math.PI), '#1f6a38', { rotate: [Math.PI, 0, 0], at: [0, -0.02, 0.19] }),
    ...pair((k) => B(0.04, '#ff9fb4', [k * 0.18, -0.05, 0.14], [1, 0.6, 0.6])),
  ],
  () => [
    B(0.21, '#2f86ff', [0, 0, 0]),
    ...pair((k) => B(0.12, '#ffffff', [k * 0.07, -0.01, 0.115], [0.9, 1.1, 0.8])),
    part(cone(0.05, 0.12, 6), '#ff9a2b', { rotate: [Math.PI / 2, 0, 0], at: [0, -0.04, 0.24] }),
    eyes(0.04, 0.2, 0.085),
  ],
  () => [
    B(0.21, '#ff9acb', [0, 0, 0], [1.06, 0.96, 1]),
    part(cyl(0.08, 0.08, 0.08, 12), '#ff6fb0', { rotate: [Math.PI / 2, 0, 0], at: [0, -0.04, 0.215] }),
    ...pair((k) => B(0.018, '#a03468', [k * 0.03, -0.04, 0.255])),
    ...pair((k) => part(cone(0.085, 0.13, 4), '#ff7fbe', { rotate: [0.5, 0, -k * 0.5], at: [k * 0.14, 0.19, 0.03] })),
    eyes(0.06, 0.18, 0.11),
  ],
  () => [
    B(0.2, '#9a6bff', [0, 0.03, -0.02]),
    B(0.17, '#b492ff', [0, -0.07, 0.12], [1.2, 0.75, 0.9]),
    ...pair((k) => B(0.022, '#4a2590', [k * 0.06, -0.01, 0.255])),
    ...pair((k) => B(0.06, '#8a55f0', [k * 0.15, 0.2, -0.03])),
    ...pair((k) => B(0.034, '#ffb9dc', [k * 0.15, 0.2, 0.015])),
    eyes(0.1, 0.145, 0.09),
  ],
  () => [
    B(0.2, '#ffffff', [0, 0, 0]),
    ...pair((k) => B(0.075, '#ffffff', [k * 0.09, 0.29, -0.01], [0.75, 2.1, 0.6], [0, 0, 0])),
    ...pair((k) => B(0.045, '#ffa9c8', [k * 0.09, 0.29, 0.03], [0.7, 2.2, 0.4])),
    B(0.03, '#ff7fa8', [0, -0.02, 0.2], [1.2, 0.8, 0.8]),
    ...pair((k) => B(0.04, '#ffc3d8', [k * 0.13, -0.05, 0.13], [1, 0.6, 0.6])),
    eyes(0.05, 0.175, 0.095),
  ],
];
const BODY = ['#ff6a42', '#ffd23c', '#4fcf5f', '#2f86ff', '#ff9acb', '#9a6bff', '#ffffff'],
  BELLY = ['#fff3e6', '#fff0b0', '#dcffc9', '#ffffff', '#ffd3e8', '#d9c8ff', '#ffe6f0'];
export const head = (k) => merge(HEADS[k]());
export const animal = (k) =>
  merge([
    ...HEADS[k]().flat(Infinity).map((g) => g.translate(0, 0.5, 0.01)),
    B(0.17, BODY[k], [0, 0.2, 0], [1, 1.15, 0.92]),
    B(0.12, BELLY[k], [0, 0.2, 0.065], [0.95, 1.1, 0.9]),
    ...pair((s) => B(0.06, k === 1 || k === 3 ? '#ff9a2b' : BODY[k], [s * 0.085, 0.04, 0.05], [1, 0.6, 1.5])),
    ...pair((s) => B(0.055, BODY[k], [s * 0.17, 0.25, 0.03], [0.7, 1.5, 0.8], [0, 0, s * 0.4])),
  ]);

// ---------------------------------------------------------------- boats
const hullShape = (w, l, bow) => {
  const s = new THREE.Shape(),
    x = w / 2,
    y = l / 2;
  s.moveTo(-x + 0.12, -y);
  s.lineTo(x - 0.12, -y);
  s.quadraticCurveTo(x, -y, x, -y + 0.12);
  s.lineTo(x, y - bow);
  s.quadraticCurveTo(x, y - bow * 0.3, 0, y);
  s.quadraticCurveTo(-x, y - bow * 0.3, -x, y - bow);
  s.lineTo(-x, -y + 0.12);
  s.quadraticCurveTo(-x, -y, -x + 0.12, -y);
  return s;
};
const slab = (shape, depth, bevel, y, color) =>
  part(
    new THREE.ExtrudeGeometry(shape, {
      depth,
      bevelEnabled: true,
      bevelSize: bevel,
      bevelThickness: bevel,
      bevelSegments: 2,
      curveSegments: 10,
    }),
    color,
    { rotate: [-Math.PI / 2, 0, 0], at: [0, y, 0] },
  );
export const seatAt = (len, i) => [(i % 2 ? 1 : -1) * 0.19, 0.3, -0.12 + (len === 3 ? -0.33 : 0) + Math.floor(i / 2) * 0.43];
export function boat(len, k) {
  const c = k < 0 ? '#8d93a8' : KINDS[k].color,
    deck = k < 0 ? '#b9bfd0' : KINDS[k].deck,
    ink = new THREE.Color(c).multiplyScalar(k === 6 ? 0.36 : 0.6),
    l = len - 0.16,
    g = [
      slab(hullShape(0.74, l - 0.08, 0.5), 0.12, 0.05, 0.02, ink),
      slab(hullShape(0.76, l - 0.06, 0.5), 0.14, 0.05, 0.2, c),
      slab(hullShape(0.6, l - 0.24, 0.42), 0.01, 0.02, 0.37, deck),
    ];
  for (let i = 0; i < len * 2; i++) {
    const [x, , z] = seatAt(len, i);
    g.push(part(cyl(0.155, 0.155, 0.03, 14), ink, { at: [x, 0.405, z] }));
  }
  g.push(arrowMark(ink).translate(0, 0.425, l / 2 - 0.2));
  // The figurehead shows who the boat is for. It lies back, to be seen from above.
  if (k >= 0)
    g.push(
      ...HEADS[k]()
        .flat(Infinity)
        .map((p) => p.scale(1.12, 1.12, 1.12).rotateX(-0.75).translate(0, 0.52, -l / 2 + 0.38)),
    );
  return merge(g);
}
const arrowMark = (color) => {
  const s = new THREE.Shape();
  s.moveTo(0, 0.2);
  s.lineTo(0.2, -0.04);
  s.lineTo(0, 0.05);
  s.lineTo(-0.2, -0.04);
  return part(new THREE.ShapeGeometry(s), color, { rotate: [-Math.PI / 2, 0, 0] });
};
export const balloon = () =>
  merge([
    part(ball(0.5, 18, 14), '#ff5c8a', { scale: [1, 1.12, 1], at: [0, 1.95, 0] }),
    ...[0, 1, 2].map((i) =>
      part(ring(0.5, 0.045, 26), ['#ffffff', '#ffd23c', '#ffffff'][i], { scale: [1, 1.12, 1], rotate: [0, (i * Math.PI) / 3, 0], at: [0, 1.95, 0] }),
    ),
    ...pair((k) => part(cyl(0.015, 0.015, 1, 4), '#5a3a4f', { rotate: [0, 0, k * 0.16], at: [k * 0.2, 0.95, 0] })),
  ]);
export const iceBlock = (len) => box(0.92, 0.72, len - 0.06, 0.12).translate(0, 0.36, 0);

// ---------------------------------------------------------------- the harbour master
export const otter = () =>
  merge([
    B(0.4, '#a5673f', [0, 0.45, 0], [1, 1.2, 0.9]),
    B(0.29, '#f3d3a6', [0, 0.45, 0.15], [1, 1.2, 0.85]),
    B(0.36, '#a5673f', [0, 1.12, 0], [1.1, 0.95, 1]),
    B(0.2, '#f7dfba', [0, 1.02, 0.22], [1.35, 0.85, 0.95]),
    B(0.062, DARK, [0, 1.09, 0.41], [1.3, 0.85, 0.8]),
    ...pair((k) => B(0.09, '#8a5230', [k * 0.35, 1.32, -0.02])),
    ...pair((k) => B(0.05, '#ff9fa8', [k * 0.27, 1.0, 0.27], [1.2, 0.7, 0.5])),
    ...[-1, 1].flatMap((k) =>
      [0, 1].map((i) =>
        part(cyl(0.008, 0.008, 0.2, 3), '#5a3520', { rotate: [0, 0, Math.PI / 2 + k * (0.15 - i * 0.3)], at: [k * 0.3, 1.03 - i * 0.05, 0.33] }),
      ),
    ),
    eyes(1.2, 0.315, 0.15, 0.058),
    // vest, scarf and cap
    B(0.42, '#2f86ff', [0, 0.6, -0.03], [1, 0.72, 0.9]),
    B(0.2, '#ffffff', [0, 0.6, 0.23], [0.8, 1.2, 0.8]),
    ...pair((k) => B(0.035, '#ffd23c', [k * 0.23, 0.56, 0.31])),
    part(ring(0.25, 0.075, 18), '#ff4f5e', { rotate: [Math.PI / 2, 0, 0], at: [0, 0.83, 0.02] }),
    B(0.09, '#ff4f5e', [0.1, 0.74, 0.27], [0.9, 1.4, 0.6]),
    part(cyl(0.33, 0.27, 0.2, 20), '#ffffff', { at: [0, 1.52, -0.02] }),
    part(cyl(0.285, 0.285, 0.1, 20), '#24407a', { at: [0, 1.4, -0.01] }),
    part(cyl(0.3, 0.3, 0.035, 20), '#24407a', { scale: [0.95, 1, 0.8], at: [0, 1.37, 0.16] }),
    B(0.055, '#ffd23c', [0, 1.44, 0.28], [1, 1, 0.5]),
    ...pair((k) => B(0.12, '#8a5230', [k * 0.18, 0.06, 0.14], [1, 0.5, 1.5])),
    B(0.14, '#8a5230', [0.05, 0.14, -0.42], [0.8, 0.7, 2.2]),
    B(0.105, '#a5673f', [-0.4, 0.5, 0.06], [0.8, 1.9, 0.9], [0, 0, -0.35]),
  ]);
/** The waving arm turns around its shoulder. */
export const otterArm = () => merge([B(0.105, '#a5673f', [0.05, 0.2, 0], [0.85, 2, 0.9]), B(0.09, '#8a5230', [0.05, 0.4, 0.02])]);

// ---------------------------------------------------------------- scenery
export const plank = (w, d, light = '#e3aa6d', dark = '#cf9257') => {
  const n = Math.round(w / 0.5),
    g = [];
  for (let i = 0; i < n; i++)
    g.push(part(box(w / n - 0.03, 0.18, d, 0.03), i % 2 ? light : dark, { at: [-w / 2 + (w / n) * (i + 0.5), 0, 0] }));
  return merge(g);
};
export const post = () =>
  merge([
    part(cyl(0.11, 0.11, 0.8, 10), '#a5673f', { at: [0, 0.1, 0] }),
    part(ring(0.115, 0.03, 12), '#ffffff', { rotate: [Math.PI / 2, 0, 0], at: [0, 0.32, 0] }),
    B(0.12, '#ff6a5a', [0, 0.5, 0], [1, 0.6, 1]),
  ]);
export const buoy = () =>
  merge([
    B(0.13, '#ff5b4a', [0, 0.06, 0], [1, 0.9, 1]),
    part(ring(0.128, 0.028, 14), '#ffffff', { rotate: [Math.PI / 2, 0, 0], at: [0, 0.07, 0] }),
  ]);
export const lighthouse = () =>
  merge([
    ...[0, 1, 2, 3].map((i) => part(cyl(0.52 - i * 0.06, 0.58 - i * 0.06, 0.55, 18), i % 2 ? '#ffffff' : '#ff5c6d', { at: [0, 0.27 + i * 0.55, 0] })),
    part(cyl(0.48, 0.42, 0.12, 18), '#43324f', { at: [0, 2.25, 0] }),
    part(cyl(0.25, 0.25, 0.4, 12), '#ffe98a', { at: [0, 2.5, 0] }),
    part(cone(0.42, 0.42, 16), '#3f9bff', { at: [0, 2.9, 0] }),
  ]);
export const palm = () =>
  merge([
    ...[0, 1, 2, 3].map((i) => part(cyl(0.09, 0.12, 0.42, 8), i % 2 ? '#b97a48' : '#a5673f', { rotate: [0, 0, -0.1], at: [i * 0.05, 0.2 + i * 0.36, 0] })),
    ...Array.from({ length: 7 }, (_, i) =>
      part(ball(0.5, 8, 5), i % 2 ? '#3fbf62' : '#57d676', { scale: [1, 0.12, 0.34], rotate: [0, 0, -0.35], at: [0.45, 0, 0] })
        .rotateY((i / 7) * 6.283)
        .translate(0.2, 1.62, 0),
    ),
    ...pair((k) => B(0.09, '#8a5230', [0.2 + k * 0.08, 1.5, 0.08])),
  ]);
export const hut = (wall, top) =>
  merge([
    part(box(1.15, 0.8, 0.9, 0.06), wall, { at: [0, 0.4, 0] }),
    part(cone(0.98, 0.62, 4), top, { rotate: [0, Math.PI / 4, 0], scale: [1, 1, 0.9], at: [0, 1.08, 0] }),
    part(box(0.3, 0.46, 0.06, 0.03), '#8a5230', { at: [0, 0.25, 0.45] }),
    ...pair((k) => part(box(0.22, 0.22, 0.05, 0.03), '#a9e4ff', { at: [k * 0.37, 0.48, 0.45] })),
  ]);
export const rock = () => merge([B(0.4, '#b7a99c', [0, 0.05, 0], [1.2, 0.7, 1]), B(0.25, '#cbbfb2', [0.35, 0.02, 0.15])]);

/** A new harbour every ten levels. */
export const HARBOURS = [
  { name: 'Sunny Cove', sea: ['#37bfe6', '#7fe3f2'], basin: '#2aa3d4', land: '#ffe3a6', grass: '#8fdc70', sky: '#7fdcf5', sun: '#fff0dc', power: 1.25 },
  { name: 'Coral Lagoon', sea: ['#25c7b4', '#8df2dc'], basin: '#17a79d', land: '#ffd9c2', grass: '#ff9fb8', sky: '#7ff0dc', sun: '#fff3e2', power: 1.25 },
  { name: 'Sunset Bay', sea: ['#ff9a7a', '#ffd0a0'], basin: '#e8786f', land: '#ffe0a8', grass: '#e8b04a', sky: '#ffb99a', sun: '#ffd9b0', power: 1.3 },
  { name: 'Moonlit Harbour', sea: ['#3f56b8', '#7c93ee'], basin: '#32449c', land: '#b9b3e0', grass: '#5f8fc0', sky: '#5a6fd0', sun: '#dfe4ff', power: 1.1 },
];
