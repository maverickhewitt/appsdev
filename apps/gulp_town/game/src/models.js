// Every thing to eat: footprint radius 1, standing on y = 0, facing +z.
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
  new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.36,
    metalness: 0,
    envMapIntensity: 0.5,
    ...extra,
  });
const ball = (r, w = 12, h = 8) => new THREE.SphereGeometry(r, w, h);
const dome = (r, t = Math.PI / 2, w = 16) => new THREE.SphereGeometry(r, w, 6, 0, 6.2832, 0, t);
const cyl = (a, b, h, n = 16) => new THREE.CylinderGeometry(a, b, h, n);
const cone = (r, h, n = 16) => new THREE.ConeGeometry(r, h, n);
const box = (x, y, z, r = 0.1) => new RoundedBoxGeometry(x, y, z, 2, r);
const ring = (R, r, a = 6.2832, n = 20) => new THREE.TorusGeometry(R, r, 6, n, a);
const B = (r, c, at, scale, rotate) => part(ball(r), c, { at, scale, rotate });
/** A flat happy face at height y, on a surface at depth z, tipped up a little. */
function face(y, z, s = 1, tip = -0.3, eye = '#35202f') {
  const g = [];
  for (const k of [-1, 1]) {
    g.push(part(ball(0.15 * s, 8, 6), eye, { scale: [0.85, 1.2, 0.35], at: [k * 0.3 * s, 0, 0] }));
    g.push(part(ball(0.055 * s, 5, 3), '#ffffff', { at: [k * 0.3 * s - 0.04 * s, 0.075 * s, 0.045 * s] }));
    g.push(
      part(ball(0.1 * s, 6, 4), '#ff8fa8', {
        scale: [1.2, 0.7, 0.3],
        at: [k * 0.54 * s, -0.19 * s, -0.02 * s],
      }),
    );
  }
  g.push(
    part(new THREE.TorusGeometry(0.09 * s, 0.028 * s, 4, 6, Math.PI), '#5a2a3c', {
      rotate: [Math.PI, 0, 0],
      at: [0, -0.1 * s, 0.02 * s],
    }),
  );
  return g.map((p) => p.rotateX(tip).translate(0, y, z));
}
const row = (n, f) => Array.from({ length: n }, (_, i) => f(i, (i / n) * 6.2832));
const roof = (w, h, d, y, c) => {
  const s = new THREE.Shape();
  s.moveTo(-w, 0);
  s.lineTo(w, 0);
  s.lineTo(0, h);
  return part(
    new THREE.ExtrudeGeometry(s, {
      depth: d * 2,
      bevelEnabled: true,
      bevelSize: 0.06,
      bevelThickness: 0.06,
      bevelSegments: 2,
    }),
    c,
    { at: [0, y, -d] },
  );
};

const berry = () => [
  B(0.95, '#ff3b55', [0, 0.9, 0]),
  ...row(5, (i, a) =>
    part(ball(0.3, 8, 6), '#3ecb68', { scale: [0.6, 0.3, 1.2], at: [0, 0, 0.35] })
      .rotateY(a)
      .translate(0, 1.78, 0),
  ),
  face(1.05, 0.9, 1.5),
];
const mushroom = () => [
  part(cyl(0.42, 0.55, 1, 14), '#fff1dc', { at: [0, 0.5, 0] }),
  part(dome(1), '#ff5a4d', { scale: [1, 0.85, 1], at: [0, 0.9, 0] }),
  part(cyl(0.98, 0.8, 0.12), '#ffe3c4', { at: [0, 0.88, 0] }),
  ...row(7, (i, a) =>
    part(ball(0.17, 6, 4), '#ffffff', {
      at: [Math.cos(a) * 0.68, 1.48, Math.sin(a) * 0.68],
      scale: [1, 0.6, 1],
    }),
  ),
  B(0.24, '#ffffff', [0, 1.72, 0], [1, 0.5, 1]),
  face(0.5, 0.55, 0.95, -0.1),
];
const cupcake = () => [
  part(cyl(0.95, 0.68, 0.9, 16), '#ff9a3d', { at: [0, 0.45, 0] }),
  ...row(12, (i, a) =>
    part(cyl(0.09, 0.07, 0.86, 5), '#ffc07a', { at: [Math.cos(a) * 0.83, 0.45, Math.sin(a) * 0.83] }),
  ),
  B(1, '#ff9fc8', [0, 1, 0], [1, 0.5, 1]),
  B(0.72, '#ffc4de', [0, 1.4, 0], [1, 0.55, 1]),
  B(0.24, '#ff3355', [0, 1.85, 0]),
  face(0.95, 0.98, 1.1),
];
const sheep = () => [
  ...[
    [-0.35, 0.4],
    [0.35, 0.4],
    [-0.35, -0.4],
    [0.35, -0.4],
  ].map(([x, z]) => part(cyl(0.13, 0.13, 0.5, 8), '#4a3a4f', { at: [x, 0.25, z] })),
  B(0.72, '#fff8ee', [0, 0.95, -0.1], [1, 0.9, 1.15]),
  ...row(9, (i, a) =>
    B(0.34, '#ffffff', [Math.cos(a) * 0.56, 0.95 + (i % 2) * 0.2, Math.sin(a) * 0.68 - 0.1]),
  ),
  B(0.4, '#ffffff', [0, 1.6, -0.1], [1.3, 0.7, 1.3]),
  B(0.46, '#ffd9c4', [0, 1.15, 0.72]),
  ...[-1, 1].map((k) => B(0.17, '#ffb9a0', [k * 0.5, 1.3, 0.62], [1.4, 0.6, 0.6])),
  face(1.25, 1.14, 0.75),
];
const hay = () => [
  part(cyl(0.85, 0.85, 1.4, 20), '#ffcf4a', { rotate: [Math.PI / 2, 0, 0], at: [0, 0.85, 0] }),
  ...[0.71, -0.71].map((z) => [
    part(ring(0.62, 0.06), '#e6a52c', { at: [0, 0.85, z] }),
    part(ring(0.3, 0.06), '#e6a52c', { at: [0, 0.85, z] }),
  ]),
  ...[-0.35, 0.35].map((z) => part(ring(0.86, 0.06), '#e04f5f', { at: [0, 0.85, z] })),
  face(1.0, 0.8, 1, -0.1),
];
const tree = (leaf, light, fruit) => () => [
  part(cyl(0.2, 0.28, 0.9, 10), '#a2643c', { at: [0, 0.45, 0] }),
  B(0.85, leaf, [0, 1.5, 0]),
  B(0.55, light, [-0.45, 1.85, 0.1]),
  B(0.55, light, [0.45, 1.8, -0.1]),
  B(0.55, light, [0, 2.2, 0]),
  ...(fruit
    ? row(6, (i, a) => B(0.13, fruit, [Math.cos(a) * 0.84, 1.4 + (i % 2) * 0.4, Math.sin(a) * 0.84]))
    : []),
  face(1.62, 0.86, 1),
];
const barn = () => [
  part(box(1.6, 1.2, 1.4, 0.08), '#e8485a', { at: [0, 0.6, 0] }),
  roof(0.95, 0.75, 0.76, 1.18, '#7a4fa3'),
  part(box(0.62, 0.62, 0.08, 0.04), '#fff1dc', { at: [0, 0.31, 0.7] }),
  ...[-1, 1].map((k) =>
    part(box(0.07, 0.7, 0.05, 0.02), '#e8485a', { rotate: [0, 0, k * 0.78], at: [0, 0.31, 0.75] }),
  ),
  ...[-1, 1].map((k) => part(box(0.1, 1.15, 0.1, 0.03), '#fff1dc', { at: [k * 0.76, 0.6, 0.68] })),
  face(0.98, 0.76, 0.7, -0.1),
];
const windmill = () => [
  part(cyl(0.5, 0.85, 2, 20), '#fff3e2', { at: [0, 1, 0] }),
  part(cyl(0.88, 0.95, 0.2, 20), '#c98a5c', { at: [0, 0.1, 0] }),
  part(dome(0.62), '#ff6f61', { scale: [1, 1.1, 1], at: [0, 1.98, 0] }),
  ...row(4, (i, a) =>
    [
      part(box(0.13, 1.15, 0.06, 0.03), '#a2643c', { at: [0, 0.6, 0] }),
      part(box(0.36, 0.85, 0.05, 0.03), '#ffd44d', { at: [0.17, 0.74, 0.02] }),
    ].map((g) => g.rotateZ(a + 0.4).translate(0, 2.05, 0.74)),
  ),
  B(0.17, '#ff9a3d', [0, 2.05, 0.76]),
  part(box(0.42, 0.55, 0.1, 0.05), '#8f5bd0', { at: [0, 0.3, 0.8] }),
  face(1.12, 0.74, 0.85, -0.1),
];

const flower = () => [
  part(cyl(0.12, 0.12, 0.9, 6), '#3fb95c', { at: [0, 0.45, 0] }),
  ...row(6, (i, a) => B(0.42, '#ff86c0', [Math.cos(a) * 0.56, 1.05, Math.sin(a) * 0.56], [1, 0.5, 1])),
  B(0.45, '#ffd84a', [0, 1.14, 0], [1, 0.7, 1]),
];
const trafficCone = () => [
  part(box(1.6, 0.2, 1.6, 0.08), '#ff7a2f', { at: [0, 0.1, 0] }),
  part(cyl(0.14, 0.62, 1.9, 16), '#ff8a3d', { at: [0, 1.1, 0] }),
  part(cyl(0.33, 0.45, 0.4, 16), '#ffffff', { at: [0, 1.25, 0] }),
  face(0.72, 0.62, 1, -0.2),
];
const hydrant = () => [
  part(cyl(0.6, 0.66, 1.3), '#ff4658', { at: [0, 0.75, 0] }),
  part(cyl(0.85, 0.85, 0.2), '#d8303f', { at: [0, 0.1, 0] }),
  part(dome(0.66), '#ffd44d', { at: [0, 1.38, 0] }),
  B(0.18, '#ffd44d', [0, 2.05, 0]),
  ...[-1, 1].map((k) =>
    part(cyl(0.25, 0.25, 0.3, 10), '#ffd44d', { rotate: [0, 0, Math.PI / 2], at: [k * 0.72, 0.95, 0] }),
  ),
  face(1.02, 0.65, 1.15, -0.1),
];
const mail = () => [
  part(cyl(0.16, 0.2, 0.9, 8), '#8a6a55', { at: [0, 0.45, 0] }),
  part(box(1.2, 0.95, 1.5, 0.3), '#3f9bff', { at: [0, 1.25, 0] }),
  part(box(0.1, 0.5, 0.12, 0.04), '#ff4658', { at: [0.68, 1.75, -0.2] }),
  part(box(0.1, 0.22, 0.36, 0.04), '#ff4658', { at: [0.68, 1.93, -0.05] }),
  face(1.32, 0.76, 1.1, -0.1),
];
const car = () => [
  part(box(1.25, 0.55, 1.9, 0.2), '#ffc52e', { at: [0, 0.5, 0] }),
  part(box(1.02, 0.55, 1, 0.2), '#fff6e2', { at: [0, 0.98, -0.12] }),
  part(box(0.86, 0.34, 1.04, 0.1), '#7fd4ff', { at: [0, 0.98, -0.1] }),
  part(box(0.94, 0.14, 0.88, 0.06), '#ffc52e', { at: [0, 1.25, -0.12] }),
  ...[
    [-1, 0.6],
    [1, 0.6],
    [-1, -0.6],
    [1, -0.6],
  ].map(([k, z]) =>
    part(cyl(0.26, 0.26, 0.2, 12), '#43324f', { rotate: [0, 0, Math.PI / 2], at: [k * 0.58, 0.27, z] }),
  ),
  face(0.62, 0.96, 0.85, -0.25),
];
const shop = () => [
  part(box(1.5, 1.4, 1.35, 0.08), '#ffd9a0', { at: [0, 0.7, 0] }),
  part(box(1.62, 0.2, 1.48, 0.06), '#ff7fb2', { at: [0, 1.45, 0] }),
  ...row(6, (i) =>
    part(box(0.27, 0.1, 0.5, 0.04), i % 2 ? '#ffffff' : '#ff5c8a', {
      rotate: [0.5, 0, 0],
      at: [-0.675 + i * 0.27, 0.98, 0.82],
    }),
  ),
  part(box(0.36, 0.66, 0.08, 0.03), '#4fb7a5', { at: [0.42, 0.33, 0.68] }),
  part(box(0.72, 0.42, 0.08, 0.03), '#8fdcff', { at: [-0.25, 0.45, 0.68] }),
  part(cyl(0.3, 0.24, 0.3, 12), '#ff9a3d', { at: [0, 1.68, 0.1] }),
  B(0.34, '#fff1dc', [0, 1.95, 0.1], [1, 0.8, 1]),
  face(1.24, 0.72, 0.55, -0.1),
];
const house = (wall, top) => () => [
  part(box(1.5, 1.15, 1.4, 0.08), wall, { at: [0, 0.58, 0] }),
  roof(0.95, 0.8, 0.76, 1.12, top),
  part(box(0.2, 0.6, 0.2, 0.04), '#c9705a', { at: [0.5, 1.75, -0.3] }),
  part(box(0.38, 0.62, 0.08, 0.04), '#a2643c', { at: [0, 0.31, 0.7] }),
  ...[-1, 1].map((k) => part(box(0.32, 0.32, 0.08, 0.04), '#8fdcff', { at: [k * 0.5, 0.45, 0.7] })),
  face(0.9, 0.74, 0.75, -0.1),
];
const castle = () => [
  part(box(1.25, 1.15, 1.1, 0.06), '#ffe1ef', { at: [0, 0.58, 0] }),
  ...row(4, (i) => part(box(0.2, 0.2, 0.2, 0.03), '#ffe1ef', { at: [-0.45 + i * 0.3, 1.22, 0.46] })),
  ...[
    [-0.66, 0.5],
    [0.66, 0.5],
    [-0.66, -0.5],
    [0.66, -0.5],
  ].map(([x, z]) => [
    part(cyl(0.27, 0.3, 1.6, 14), '#ffc7e0', { at: [x, 0.8, z] }),
    part(cone(0.38, 0.62), '#8f6bff', { at: [x, 1.9, z] }),
    B(0.07, '#ffd44d', [x, 2.24, z]),
  ]),
  part(cyl(0.34, 0.36, 1.2, 14), '#ffc7e0', { at: [0, 1.65, -0.15] }),
  part(cone(0.48, 0.8), '#ff6fa5', { at: [0, 2.62, -0.15] }),
  B(0.09, '#ffd44d', [0, 3.06, -0.15]),
  part(box(0.42, 0.5, 0.08, 0.04), '#8a5a3c', { at: [0, 0.25, 0.55] }),
  face(0.82, 0.58, 0.8, -0.1),
];

const shell = () => [
  B(0.95, '#ffb3d1', [0, 0.45, 0], [1, 0.5, 0.9]),
  ...row(5, (i) =>
    part(ball(0.2, 8, 6), '#ff86b5', { scale: [0.55, 0.5, 3.4], at: [0, 0, 0.1] })
      .rotateY(-0.7 + i * 0.35)
      .translate(0, 0.78, 0),
  ),
  face(0.68, 0.66, 1.1, -0.7),
];
const starfish = () => [
  ...row(5, (i, a) =>
    part(new THREE.CapsuleGeometry(0.26, 0.5, 3, 8), '#ff8f3d', {
      rotate: [Math.PI / 2, 0, 0],
      at: [0, 0.28, 0.5],
    }).rotateY(a + 0.628),
  ),
  B(0.5, '#ffa75c', [0, 0.34, 0], [1, 0.6, 1]),
  face(0.58, 0.14, 1, -1),
];
const crab = () => [
  B(0.72, '#ff5648', [0, 0.6, 0], [1.1, 0.65, 0.85]),
  ...[-1, 1].map((k) => [
    B(0.27, '#ff7466', [k * 0.85, 0.75, 0.45]),
    B(0.12, '#ff5648', [k * 0.72, 1.08, 0.5]),
    B(0.12, '#ff5648', [k * 0.96, 1.08, 0.5]),
    ...[-0.3, 0, 0.3].map((z) =>
      part(ball(0.12, 6, 5), '#e0402f', { scale: [2, 0.8, 0.8], at: [k * 0.8, 0.2, z - 0.15] }),
    ),
  ]),
  face(0.82, 0.58, 1.1, -0.5),
];
const bucket = () => [
  part(cyl(0.85, 0.62, 1.2), '#34b7f0', { at: [0, 0.6, 0] }),
  part(cyl(0.92, 0.92, 0.16), '#ffd44d', { at: [0, 1.18, 0] }),
  part(dome(0.78), '#ffe0a0', { scale: [1, 0.6, 1], at: [0, 1.22, 0] }),
  part(ring(0.8, 0.07, Math.PI), '#ffd44d', { at: [0, 1.2, 0] }),
  face(0.72, 0.78, 1.2, 0),
];
const beachBall = () => {
  const g = new THREE.SphereGeometry(0.98, 24, 14).toNonIndexed(),
    p = g.attributes.position,
    m = part(g, '#ffffff'),
    c = m.attributes.color,
    C = ['#ff5c6d', '#ffffff', '#ffd44d', '#ffffff', '#3fb4ff', '#ffffff'].map((x) => new THREE.Color(x));
  for (let i = 0; i < p.count; i += 3) {
    const x = p.getX(i) + p.getX(i + 1) + p.getX(i + 2),
      z = p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2),
      q = C[Math.floor(((Math.atan2(z, x) + 6.2832) / 6.2832) * 6) % 6];
    for (let k = 0; k < 3; k++) q.toArray(c.array, (i + k) * 3);
  }
  return [m.rotateY(0.52).rotateX(0.3).translate(0, 0.98, 0), face(1.22, 0.95, 1.2)];
};
const umbrella = () => [
  part(cyl(0.07, 0.07, 1.9, 8), '#fff6e2', { at: [0, 0.95, 0] }),
  ...row(8, (i) =>
    part(
      new THREE.ConeGeometry(1, 0.6, 3, 1, false, (i / 8) * 6.2832, 0.7854),
      i % 2 ? '#ffffff' : '#ff6f91',
      { at: [0, 1.9, 0] },
    ),
  ),
  B(0.12, '#ffd44d', [0, 2.24, 0]),
  part(box(0.6, 0.12, 1.1, 0.05), '#4fd6b0', { at: [0.35, 0.08, 0.1] }),
];
const palm = () => [
  ...row(5, (i) =>
    part(cyl(0.17, 0.21, 0.5, 10), i % 2 ? '#b97a4a' : '#cf925c', {
      at: [Math.sin(i * 0.3) * 0.18, 0.25 + i * 0.44, 0],
    }),
  ),
  ...row(7, (i, a) =>
    part(ball(0.5, 10, 6), i % 2 ? '#35c46a' : '#5bdc84', {
      scale: [0.42, 0.18, 1.1],
      rotate: [0.42, 0, 0],
      at: [0, 0, 0.5],
    })
      .rotateY(a)
      .translate(0.17, 2.32, 0),
  ),
  ...row(3, (i, a) => B(0.18, '#8a5a3c', [0.17 + Math.cos(a) * 0.2, 2.08, Math.sin(a) * 0.2])),
  face(1.2, 0.24, 0.6, 0),
];
const boat = () => [
  part(ball(0.9, 16, 12), '#ff5c6d', { scale: [0.6, 0.55, 1.08], at: [0, 0.5, 0] }),
  part(cyl(0.5, 0.5, 0.12, 16), '#fff1dc', { scale: [1, 1, 1.75], at: [0, 0.78, 0] }),
  part(cyl(0.05, 0.05, 1.9, 8), '#a2643c', { at: [0, 1.7, 0] }),
  part(new THREE.ConeGeometry(0.85, 1.5, 3), '#ffffff', { scale: [0.08, 1, 0.75], at: [0, 1.85, -0.34] }),
  part(new THREE.ConeGeometry(0.6, 1.1, 3), '#ffd44d', { scale: [0.08, 1, 0.7], at: [0, 1.65, 0.36] }),
  face(0.58, 0.94, 0.7, -0.2),
];
const lighthouse = () => [
  part(cyl(0.95, 1, 0.3, 20), '#c9b8a0', { at: [0, 0.15, 0] }),
  ...row(4, (i) =>
    part(cyl(0.62 - i * 0.07, 0.69 - i * 0.07, 0.55, 20), i % 2 ? '#ffffff' : '#ff5c6d', {
      at: [0, 0.57 + i * 0.55, 0],
    }),
  ),
  part(cyl(0.56, 0.5, 0.14, 20), '#43324f', { at: [0, 2.55, 0] }),
  part(cyl(0.3, 0.3, 0.42, 14), '#ffe98a', { at: [0, 2.8, 0] }),
  part(cone(0.5, 0.5, 18), '#3f9bff', { at: [0, 3.22, 0] }),
  B(0.09, '#ffd44d', [0, 3.5, 0]),
  face(1.14, 0.68, 1, -0.1),
];
const clock = () => [
  part(cyl(0.9, 0.9, 0.45, 22), '#ff5c8a', { rotate: [Math.PI / 2, 0, 0], at: [0, 1.1, 0] }),
  part(cyl(0.72, 0.72, 0.5, 22), '#ffffff', { rotate: [Math.PI / 2, 0, 0], at: [0, 1.1, 0] }),
  ...[-1, 1].map((k) => [
    B(0.28, '#ffd44d', [k * 0.6, 1.95, 0]),
    part(cyl(0.1, 0.1, 0.4, 6), '#43324f', { rotate: [0, 0, k * 0.4], at: [k * 0.5, 0.2, 0] }),
  ]),
  face(1.15, 0.27, 1.05, 0),
];

/** What each size is, island by island. */
export const WORLDS = [
  {
    name: 'Berry Farm',
    boss: 'windmill',
    list: [berry, mushroom, cupcake, sheep, hay, tree('#46c266', '#6fdc84', '#ff4658'), barn, windmill],
    names: ['berry', 'mushroom', 'cupcake', 'sheep', 'hay bale', 'apple tree', 'barn', 'windmill'],
    land: '#a5e27c',
    spot: '#8fd568',
    path: '#f6dfa4',
    side: '#c98a5c',
    sky: ['#a9e4ff', '#e4f7ff'],
  },
  {
    name: 'Button Town',
    boss: 'castle',
    list: [flower, trafficCone, hydrant, mail, car, shop, house('#ffe9b0', '#ff7a59'), castle],
    names: ['flower', 'cone', 'hydrant', 'mailbox', 'car', 'shop', 'house', 'castle'],
    land: '#ffd3b0',
    spot: '#ffc69b',
    path: '#b9a7d8',
    side: '#e08f7a',
    sky: ['#ffc2dd', '#ffeedd'],
  },
  {
    name: 'Splashy Beach',
    boss: 'lighthouse',
    list: [shell, starfish, crab, bucket, beachBall, umbrella, boat, lighthouse],
    names: ['shell', 'starfish', 'crab', 'bucket', 'beach ball', 'umbrella', 'boat', 'lighthouse'],
    land: '#ffe7ae',
    spot: '#ffdc93',
    path: '#8be3ea',
    side: '#e8b56e',
    sky: ['#7fdcf0', '#d8fbff'],
  },
];
const cache = new Map();
export const model = (f) => {
  if (!cache.has(f)) cache.set(f, merge(f()));
  return cache.get(f);
};
export const clockModel = clock;
/** The hero's face: two pop-up eyes and cheeks, sitting on the back of the mouth. */
export function frog() {
  const eyes = [];
  for (const k of [-1, 1])
    eyes.push(
      part(ball(0.34, 18, 14), '#58d06c', { at: [k * 0.5, 0.2, 0] }),
      part(ball(0.26, 18, 14), '#ffffff', { at: [k * 0.5, 0.28, 0.13] }),
      part(ball(0.16, 8, 6), '#ff9fb4', { scale: [1.3, 0.6, 0.8], at: [k * 0.98, 0.02, 0.3] }),
    );
  return merge(eyes);
}
export const pupils = () =>
  merge(
    [-1, 1].flatMap((k) => [
      part(ball(0.155, 14, 10), '#35202f', { scale: [0.9, 1.15, 0.5], at: [k * 0.5, 0.31, 0.35] }),
      part(ball(0.055, 8, 6), '#ffffff', { at: [k * 0.5 - 0.05, 0.4, 0.43] }),
    ]),
  );
