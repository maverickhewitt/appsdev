import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
/** One flat colour on a geometry. k above 1 makes it glow. */
export function part(geometry, color, { at, scale, rotate, k = 1, shade } = {}) {
  const g = geometry.index ? geometry.toNonIndexed() : geometry;
  if (scale) g.scale(...(Array.isArray(scale) ? scale : [scale, scale, scale]));
  if (rotate) g.rotateX(rotate[0]).rotateY(rotate[1]).rotateZ(rotate[2]);
  if (at) g.translate(...at);
  const c = new THREE.Color(color).multiplyScalar(k),
    p = g.attributes.position,
    colors = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const s = shade ? shade(p.getX(i), p.getY(i), p.getZ(i)) : 1;
    colors.set([c.r * s, c.g * s, c.b * s], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  g.deleteAttribute('uv');
  g.computeVertexNormals();
  return g;
}
export const merge = (p) => mergeGeometries(p.flat(Infinity));
const ico = (r, d = 1) => new THREE.IcosahedronGeometry(r, d),
  cone = (r, h, n = 6) => new THREE.ConeGeometry(r, h, n),
  oct = (r) => new THREE.OctahedronGeometry(r, 0),
  box = (x, y, z) => new THREE.BoxGeometry(x, y, z);
/** Roughs up a shape so it reads as rock. The same corner always moves the same way. */
function rough(g, a) {
  g = g.index ? g.toNonIndexed() : g;
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i),
      h =
        Math.sin(Math.round(x * 50) * 12.98 + Math.round(y * 50) * 78.2 + Math.round(z * 50) * 37.7) *
        43758.5,
      f = (h - Math.floor(h) - 0.5) * a;
    p.setXYZ(i, x + f, y + f * 0.6, z - f);
  }
  return g;
}

// -------- the dragon (flies toward -z; seen from behind)
let SKIN, DARK, BELLY, FIRE, HORN, BOLT;
/** Colours for the dragon models built after this call. */
export const paint = (s) => {
  [SKIN, DARK, BELLY, FIRE, HORN, BOLT] = s.colors;
};
/** Looks only: every dragon flies the same. `goal` is won by playing, `cost` is in gems. */
export const SKINS = [
  {
    id: 'sky',
    name: 'Sky Drake',
    line: 'Where every legend starts',
    cost: 0,
    colors: ['#14a3a8', '#0b5570', '#ffb35c', '#ff7a22', '#ffe2b8', '#ff9a2e'],
  },
  {
    id: 'frost',
    name: 'Frost Drake',
    line: 'Breathes blue ice fire',
    cost: 400,
    colors: ['#cfe9f7', '#5f8fc4', '#eefaff', '#2fb8ff', '#8fd8ff', '#4ac4ff'],
  },
  {
    id: 'rose',
    name: 'Blossom Drake',
    line: 'Pretty, and very dangerous',
    cost: 900,
    colors: ['#f06a9b', '#8f2a62', '#ffe0d0', '#ff5fb4', '#fff0f4', '#ff6fc0'],
  },
  {
    id: 'jade',
    name: 'Jade Drake',
    line: 'Guardian of the old ruins',
    cost: 1600,
    colors: ['#2fa35a', '#14563c', '#ffe08a', '#7dff5a', '#ffd23f', '#8aff5a'],
  },
  {
    id: 'royal',
    name: 'Royal Drake',
    line: 'Purple scales, golden wings',
    cost: 2500,
    colors: ['#7a45d8', '#3b1c80', '#ffd98a', '#ffc02a', '#ffe6a0', '#ffd040'],
  },
  {
    id: 'shadow',
    name: 'Shadow Drake',
    line: 'Seen once, then never again',
    cost: 4000,
    colors: ['#2c2838', '#121018', '#7a1a34', '#ff1f4a', '#e8e0f0', '#ff2f50'],
  },
  {
    id: 'gold',
    name: 'Titan Slayer',
    line: 'Beat 25 titans in total',
    goal: ['titans', 25],
    colors: ['#ffb71f', '#b0560c', '#fff3c0', '#fff0a0', '#ffffff', '#ffe890'],
  },
];
export const segment = () =>
  merge([
    part(new THREE.CylinderGeometry(0.86, 1, 1.5, 8, 1).rotateX(-Math.PI / 2), SKIN, {
      shade: (x, y) => 0.75 + y * 0.3,
    }),
    part(new THREE.CylinderGeometry(0.52, 0.72, 1.55, 6, 1).rotateX(-Math.PI / 2), DARK, {
      at: [0, 0.42, 0],
    }),
    part(new THREE.CylinderGeometry(0.6, 0.6, 1.52, 6, 1).rotateX(-Math.PI / 2), BELLY, {
      at: [0, -0.45, 0],
    }),
  ]);
export const spine = () =>
  merge([part(cone(0.26, 1.15, 4), FIRE, { k: 1.7, rotate: [0.9, 0, 0], at: [0, 1.15, 0.25] })]);
export const head = () =>
  merge([
    part(ico(0.62, 1), SKIN, { scale: [1, 0.85, 1.05] }),
    part(ico(0.42, 1), SKIN, { scale: [0.95, 0.7, 1.5], at: [0, -0.08, -0.72] }),
    part(ico(0.4, 1), BELLY, { scale: [0.85, 0.4, 1.4], at: [0, -0.33, -0.62] }),
    ...[-1, 1].map((k) => [
      part(cone(0.17, 1.25, 5), HORN, { rotate: [1.95, k * -0.3, 0], at: [k * 0.36, 0.55, 0.62] }),
      part(cone(0.1, 0.55, 5), HORN, { rotate: [1.9, k * -0.7, 0], at: [k * 0.58, 0.12, 0.45] }),
      part(ico(0.17, 0), DARK, { scale: [1, 0.5, 1.6], at: [k * 0.42, 0.33, -0.28] }),
      part(cone(0.26, 0.7, 3), SKIN, {
        rotate: [1.9, k * 0.9, 0],
        scale: [1, 0.5, 1],
        at: [k * 0.72, 0.18, 0.35],
      }),
    ]),
  ]);
export const headGlow = () =>
  merge([
    // Slit pupils.
    ...[-1, 1].map((k) =>
      part(ico(0.1, 1), '#1a0a1c', {
        scale: [0.5, 1.35, 0.6],
        rotate: [0, k * -0.75, 0],
        at: [k * 0.575, 0.2, -0.47],
      }),
    ),
    ...[-1, 1].map((k) =>
      part(ico(0.135, 1), '#ffe06a', { k: 1.5, scale: [1.25, 1.35, 1.25], at: [k * 0.47, 0.19, -0.36] }),
    ),
    ...[0, 1, 2].map((i) =>
      part(cone(0.13 - i * 0.02, 0.5, 4), FIRE, {
        k: 2.4,
        rotate: [1.1, 0, 0],
        at: [0, 0.62 - i * 0.05, -0.1 + i * 0.3],
      }),
    ),
  ]);
export const tail = () =>
  merge([
    part(oct(0.5), FIRE, { k: 2.2, scale: [0.9, 0.16, 1.9] }),
    part(oct(0.32), '#ffe06a', { k: 2.6, scale: [0.9, 0.2, 1.9] }),
  ]);
/** Half a wing: arm bones, glowing membrane. Root at x = 0, reaching to +x. */
function membrane(pts, k) {
  const v = [];
  for (const [a, b, c] of pts) for (const p of [a, b, c]) v.push(...p);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  return part(g, FIRE, { k, shade: (x, y, z) => 0.42 + z * 0.36 });
}
const bone = (a, b, r) => {
  const A = new THREE.Vector3(...a),
    B = new THREE.Vector3(...b),
    d = B.clone().sub(A),
    g = new THREE.CylinderGeometry(r * 0.45, r, d.length(), 5).toNonIndexed();
  g.applyQuaternion(
    new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize()),
  ).translate(...A.add(B).multiplyScalar(0.5).toArray());
  return part(g, DARK);
};
export const wingIn = () => [
  merge([bone([0, 0, 0], [1.75, 0.1, -0.5], 0.17), bone([1.75, 0.1, -0.5], [1.5, 0, 1.25], 0.07)]),
  membrane(
    [
      [
        [0, 0, 0],
        [1.75, 0.08, -0.5],
        [1.5, 0, 1.25],
      ],
      [
        [0, 0, 0],
        [1.5, 0, 1.25],
        [0.1, 0, 1.15],
      ],
    ],
    1.25,
  ),
];
export const wingOut = () => [
  merge([
    bone([0, 0, 0], [2.05, 0, 0.45], 0.12),
    bone([0, 0, 0], [1.35, 0, 1.55], 0.06),
    bone([0, 0, 0], [-0.25, 0, 1.75], 0.07),
  ]),
  membrane(
    [
      [
        [0, 0, 0],
        [2.05, 0, 0.45],
        [1.35, 0, 1.55],
      ],
      [
        [0, 0, 0],
        [1.35, 0, 1.55],
        [-0.25, 0, 1.75],
      ],
    ],
    1.35,
  ),
];

// -------- things that come at you
export const batBody = () =>
  merge([
    part(ico(0.5, 1), '#2b1740', { scale: [1, 0.9, 1.1] }),
    ...[-1, 1].map((k) =>
      part(cone(0.15, 0.5, 4), '#43235f', { at: [k * 0.27, 0.52, 0], rotate: [0, 0, k * -0.25] }),
    ),
    part(cone(0.2, 0.9, 4), '#2b1740', { rotate: [-1.6, 0, 0], at: [0, 0, -0.7] }),
  ]);
export const batGlow = () =>
  merge(
    [-1, 1].map((k) =>
      part(oct(0.15), '#ff3d7f', {
        k: 3.4,
        scale: [1.3, 0.75, 0.8],
        rotate: [0, 0, k * 0.45],
        at: [k * 0.2, 0.08, 0.47],
      }),
    ),
  );
export const batWing = () => {
  const g = new THREE.BufferGeometry();
  g.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(
      [
        0.3, 0, -0.35, 1.6, 0.25, -0.15, 1.25, -0.05, 0.4, 0.3, 0, -0.35, 1.25, -0.05, 0.4, 0.75, 0, 0.3, 0.3,
        0, -0.35, 0.75, 0, 0.3, 0.3, 0, 0.35,
      ],
      3,
    ),
  );
  return part(g, '#6b2f8f', { k: 1.3 });
};
export const golem = () =>
  merge([
    part(rough(ico(1.35, 1), 0.3), '#4a4460', { scale: [1.05, 1.15, 0.85] }),
    part(rough(box(2, 0.45, 0.8), 0.1), '#37324b', { at: [0, 0.62, 0.72] }),
    part(rough(box(0.42, 0.85, 0.5), 0.08), '#5a5375', { at: [0, 0.02, 1.15] }),
    part(rough(box(1.35, 0.4, 0.6), 0.1), '#37324b', { at: [0, -0.78, 0.8] }),
    ...[-1, 1].map((k) => [
      part(rough(cone(0.42, 1.5, 5), 0.1), '#5a5375', { rotate: [0, 0, k * -0.7], at: [k * 1.25, 1.1, 0] }),
      part(rough(ico(0.42, 0), 0.15), '#4a4460', { at: [k * 1.9, -0.7, 0.2] }),
    ]),
  ]);
export const golemGlow = () =>
  merge([
    ...[-1, 1].map((k) =>
      part(oct(0.27), '#ff5a2a', {
        k: 3,
        scale: [1.4, 0.7, 0.6],
        rotate: [0, 0, k * 0.3],
        at: [k * 0.5, 0.22, 1.08],
      }),
    ),
    part(box(0.9, 0.12, 0.1), '#ff5a2a', { k: 2.4, at: [0, -0.52, 1.12] }),
  ]);
export const shard = () =>
  merge([
    part(oct(1), '#8af0ff', { k: 1.05, scale: [0.72, 1.5, 0.72] }),
    part(oct(0.55), '#c9a2ff', {
      k: 1.2,
      scale: [0.6, 1.5, 0.6],
      rotate: [0, 0, 0.7],
      at: [0.55, -0.5, 0.2],
    }),
    part(oct(0.5), '#8af0ff', {
      k: 1.2,
      scale: [0.6, 1.5, 0.6],
      rotate: [0, 0, -0.6],
      at: [-0.5, -0.35, 0.3],
    }),
  ]);
export const pillar = () =>
  merge([
    part(rough(new THREE.CylinderGeometry(0.92, 1.08, 15, 9, 7), 0.16), '#5b4b6e', { at: [0, 5.5, 0] }),
    ...[1.2, 8.6].map((y) =>
      part(rough(new THREE.CylinderGeometry(1.16, 1.16, 0.6, 9), 0.08), '#7b6890', { at: [0, y, 0] }),
    ),
  ]);
export const torch = () =>
  merge([
    part(box(0.34, 1.5, 0.34), '#4a3a60', { at: [0, 0.4, 0] }),
    part(oct(0.3), '#ffb347', { k: 2.4, scale: [0.8, 1.5, 0.8], at: [0, 1.65, 0] }),
  ]);
export const runes = () =>
  merge(
    [2.6, 4.3, 6, 7.5].map((y, i) =>
      part(oct(0.17), '#ffb347', { k: 2.6, scale: [0.8, 2.1, 0.6], at: [Math.sin(i * 2) * 0.35, y, 1.03] }),
    ),
  );
export const gate = () =>
  merge(
    Array.from({ length: 14 }, (_, i) => {
      const a = (i / 14) * 6.283;
      return part(rough(box(1.12, 0.78, 1), 0.14), i % 2 ? '#7b6890' : '#5b4b6e', {
        rotate: [0, 0, a + 1.571],
        at: [Math.cos(a) * 2.45, Math.sin(a) * 2.45, 0],
      });
    }),
  );
export const gateGlow = () =>
  merge([
    part(new THREE.TorusGeometry(1.98, 0.06, 6, 40), '#5ff0ff', { k: 2.6 }),
    ...Array.from({ length: 7 }, (_, i) => {
      const a = (i / 7) * 6.283;
      return part(oct(0.13), '#5ff0ff', { k: 3, at: [Math.cos(a) * 2.45, Math.sin(a) * 2.45, 0.58] });
    }),
  ]);
export const gem = () => part(oct(0.3), '#ffd23f', { k: 1.9, scale: [0.85, 1.25, 0.85] });
export const heart = () =>
  merge([
    part(ico(0.3, 1), '#ff4d6d', { k: 2, at: [-0.2, 0.12, 0] }),
    part(ico(0.3, 1), '#ff4d6d', { k: 2, at: [0.2, 0.12, 0] }),
    part(cone(0.43, 0.65, 8), '#ff4d6d', { k: 2, rotate: [Math.PI, 0, 0], at: [0, -0.23, 0] }),
  ]);
export const orb = () =>
  merge([
    part(ico(0.36, 1), '#ff2f5e', { k: 2.2 }),
    part(ico(0.2, 1), '#ffffff', { k: 3, at: [0, 0, 0.22] }),
  ]);
export const bolt = () => merge([part(ico(0.16, 1), BOLT, { k: 3, scale: [1, 1, 6] })]);

// -------- titans: a giant mask, two hands
export const titan = [
  () => ({
    // horned king
    rock: merge([
      part(rough(ico(3.4, 2), 0.35), '#3a2c52', { scale: [1, 1.15, 0.7] }),
      part(rough(box(5.4, 1, 1.4), 0.25), '#2a2040', { at: [0, 1.45, 1.9] }),
      part(rough(box(1, 2, 1.3), 0.2), '#4d3b6b', { at: [0, -0.2, 2.6] }),
      ...[-1, 1].map((k) => [
        part(rough(cone(0.95, 5.2, 6), 0.2), '#d9c2a0', {
          rotate: [0.1, 0, k * -0.75],
          at: [k * 3.9, 4.3, 0],
        }),
        part(rough(cone(0.5, 2.6, 5), 0.15), '#d9c2a0', {
          rotate: [0.2, 0, k * -0.25],
          at: [k * 1.5, 4.7, 0.6],
        }),
        part(rough(box(1.3, 1.9, 1.2), 0.25), '#33274a', { at: [k * 2.35, -1.6, 1.5] }),
      ]),
      part(rough(cone(1.5, 3.4, 7), 0.2), '#2a2040', { rotate: [Math.PI, 0, 0], at: [0, -4.6, 0.7] }),
    ]),
    glow: merge([
      ...[-1, 1].map((k) =>
        part(oct(0.75), '#ff4a2a', {
          k: 3.2,
          scale: [1.6, 0.62, 0.5],
          rotate: [0, 0, k * 0.35],
          at: [k * 1.45, 0.5, 2.35],
        }),
      ),
      part(oct(0.55), '#ffb347', { k: 3, at: [0, 2.7, 2.35] }),
      ...[-2, -1, 0, 1, 2].map((i) =>
        part(cone(0.24, 0.85, 4), '#ff8a3a', {
          k: 2.2,
          rotate: [i % 2 ? Math.PI : 0, 0, 0],
          at: [i * 0.55, -2.2, 2.35],
        }),
      ),
    ]),
  }),
  () => ({
    // crystal owl
    rock: merge([
      part(rough(ico(3.3, 2), 0.3), '#1f3560', { scale: [1.15, 1, 0.7] }),
      ...[-1, 1].map((k) => [
        part(new THREE.TorusGeometry(1.35, 0.34, 6, 12), '#5f8fd0', { at: [k * 1.5, 0.6, 2.2] }),
        part(oct(1.3), '#7fd8ff', { scale: [0.6, 2.6, 0.6], rotate: [0, 0, k * -0.5], at: [k * 3, 3.8, 0] }),
        part(oct(1), '#5f8fd0', { scale: [0.6, 2.2, 0.6], rotate: [0, 0, k * -1.2], at: [k * 4.2, 1.6, 0] }),
        part(oct(1), '#5f8fd0', { scale: [0.6, 2, 0.6], rotate: [0, 0, k * -1.9], at: [k * 3.9, -1.5, 0] }),
      ]),
      part(cone(0.7, 2, 4), '#ffd27a', { rotate: [2.6, 0, 0], at: [0, -0.8, 2.8] }),
    ]),
    glow: merge([
      ...[-1, 1].map((k) => [
        part(ico(0.75, 1), '#59f3ff', { k: 2.6, scale: [1, 1, 0.45], at: [k * 1.5, 0.6, 2.35] }),
      ]),
      part(oct(0.7), '#c08bff', { k: 3, scale: [0.7, 1.4, 0.6], at: [0, 2.6, 2.1] }),
    ]),
  }),
  () => ({
    // lava skull
    rock: merge([
      part(rough(ico(3.3, 2), 0.5), '#2b1a1c', { scale: [1.05, 1.05, 0.75], at: [0, 0.6, 0] }),
      part(rough(box(3.4, 1.5, 1.8), 0.3), '#3a2426', { at: [0, -3.1, 0.9] }),
      ...[-1, 1].map((k) => [
        part(rough(cone(0.8, 3.6, 5), 0.25), '#50302f', { rotate: [0, 0, k * -1.15], at: [k * 4.1, 0.6, 0] }),
        part(rough(cone(0.7, 3, 5), 0.25), '#50302f', { rotate: [0, 0, k * -0.35], at: [k * 1.7, 4.6, 0] }),
      ]),
      part(rough(cone(0.8, 3.6, 5), 0.25), '#50302f', { at: [0, 5.2, 0] }),
    ]),
    glow: merge([
      ...[-1, 1].map((k) =>
        part(ico(0.85, 0), '#ff6a1a', { k: 3, scale: [1.15, 0.9, 0.5], at: [k * 1.35, 0.5, 2.25] }),
      ),
      part(cone(0.42, 0.9, 3), '#ff6a1a', { k: 2.6, at: [0, -0.9, 2.3], scale: [1, 1, 0.4] }),
      ...[-2, -1, 0, 1, 2].map((i) =>
        part(box(0.34, 0.9, 0.2), '#ffb03a', { k: 2.4, at: [i * 0.6, -2.35, 1.85] }),
      ),
    ]),
  }),
];
export const hand = () =>
  merge([
    part(rough(ico(1.1, 1), 0.25), '#3a2c52', { scale: [1.1, 0.8, 0.8] }),
    ...[-1.5, -0.5, 0.5, 1.5].map((i) =>
      part(rough(cone(0.32, 1.7, 5), 0.1), '#4d3b6b', {
        rotate: [1.9, 0, i * 0.12],
        at: [i * 0.55, -0.35, 1.1],
      }),
    ),
  ]);

// -------- scenery
export const spire = () =>
  merge([
    part(rough(cone(1, 4.2, 7), 0.32), '#4c3c60', { at: [0, 1.6, 0] }),
    part(rough(cone(0.6, 2.4, 6), 0.25), '#5f4c74', { at: [0.8, 0.6, 0.3] }),
    part(rough(cone(0.5, 1.8, 6), 0.2), '#3d3050', { at: [-0.75, 0.4, 0.5] }),
  ]);
export const isle = () =>
  merge([
    part(rough(cone(1.5, 2.6, 8), 0.35), '#4c3c60', { rotate: [Math.PI, 0, 0], at: [0, -1.4, 0] }),
    part(rough(new THREE.CylinderGeometry(1.6, 1.5, 0.4, 9), 0.15), '#5aa06a', {}),
    ...[
      [0, 0, 1],
      [0.7, 0.3, 0.7],
      [-0.6, -0.4, 0.8],
    ].map(([x, z, s]) => part(cone(0.35 * s, 1.3 * s, 6), '#3f8a5a', { at: [x, 0.2 + 0.65 * s, z] })),
  ]);
export const arch = () =>
  merge([
    ...Array.from({ length: 13 }, (_, i) => {
      const a = (i / 12) * Math.PI;
      return part(rough(box(3.6, 3.4, 4), 0.5), i % 2 ? '#54446a' : '#46385a', {
        rotate: [0, 0, a],
        at: [Math.cos(a) * 13, Math.sin(a) * 13, 0],
      });
    }),
    ...[-1, 1].map((k) => part(rough(box(4.2, 14, 4.6), 0.5), '#46385a', { at: [k * 13, -6, 0] })),
  ]);

/** Where you are. Colours blend from one to the next. */
export const LANDS = [
  {
    id: 'sunset',
    cost: 0,
    line: 'A golden evening over the ruins',
    name: 'Sunset Sea',
    top: '#2a2468',
    mid: '#c4487e',
    haze: '#ff8a5c',
    sun: '#ffb04a',
    deep: '#1c1b52',
    sea: '#d9587a',
    glow: '#ffb347',
    fog: 0.0058,
    stars: 0.15,
    aurora: 0,
    crack: 0,
    amb: '#8a6ad0',
    foe: 'The Horned King',
  },
  {
    id: 'aurora',
    cost: 500,
    line: 'Dancing lights in a frozen night',
    name: 'Aurora Deep',
    top: '#060a2c',
    mid: '#173a78',
    haze: '#2f7fa8',
    sun: '#9fe8ff',
    deep: '#050f30',
    sea: '#1f6f98',
    glow: '#3dffb0',
    fog: 0.0055,
    stars: 1,
    aurora: 1.1,
    crack: 0,
    amb: '#4f78d8',
    foe: 'The Crystal Owl',
  },
  {
    id: 'ember',
    cost: 1000,
    line: 'Rivers of lava under a red sky',
    name: 'Ember Wastes',
    top: '#170611',
    mid: '#5c1420',
    haze: '#c23c1c',
    sun: '#ff7a30',
    deep: '#140508',
    sea: '#4a1216',
    glow: '#ff6a1a',
    fog: 0.006,
    stars: 0.1,
    aurora: 0,
    crack: 1.5,
    amb: '#a04850',
    foe: 'The Lava Skull',
  },
  {
    id: 'jade',
    cost: 1800,
    line: 'Mist and morning sun',
    name: 'Jade Valley',
    top: '#0f4a5c',
    mid: '#3fa58a',
    haze: '#c9e88a',
    sun: '#fff0a0',
    deep: '#0c3a3a',
    sea: '#5fc08a',
    glow: '#d8ff5a',
    fog: 0.006,
    stars: 0,
    aurora: 0,
    crack: 0,
    amb: '#7fc0a8',
  },
  {
    id: 'storm',
    cost: 3000,
    line: 'The sky between the stars',
    name: 'Violet Void',
    top: '#0a0420',
    mid: '#3d1470',
    haze: '#8a35c8',
    sun: '#ff8af0',
    deep: '#12062e',
    sea: '#5a24a0',
    glow: '#ff5fe0',
    fog: 0.0052,
    stars: 1.2,
    aurora: 0.5,
    crack: 0.5,
    amb: '#7a50d0',
  },
  {
    id: 'heaven',
    goal: ['deep', 5],
    line: 'Beat 5 titans in one run',
    name: 'Cloud Heaven',
    top: '#3f7fd8',
    mid: '#6fa8ea',
    haze: '#f2b8a8',
    sun: '#ffd98a',
    deep: '#2f5aa8',
    sea: '#a9c4ee',
    glow: '#ffc94a',
    fog: 0.006,
    stars: 0,
    aurora: 0,
    crack: 0,
    amb: '#b0c4f0',
  },
];
