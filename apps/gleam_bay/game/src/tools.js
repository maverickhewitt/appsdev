// Rubber gloves, the jet, the foam gun, the polisher, the dent puller and what sticks to cars.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
const PI = Math.PI,
  V = (x, y, z) => new THREE.Vector3(x, y, z),
  ball = (r, w = 16, h = 12) => new THREE.SphereGeometry(r, w, h),
  cyl = (a, b, h, n = 16, open = false) => new THREE.CylinderGeometry(a, b, h, n, 1, open),
  cube = (w, h, d) => new THREE.BoxGeometry(w, h, d),
  lathe = (p, n = 20) => new THREE.LatheGeometry(p.map(([x, y]) => new THREE.Vector2(x, y)), n),
  pair = (f) => [-1, 1].map(f);
export function part(geometry, color = '#ffffff', { at, scale, rotate } = {}) {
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
const rod = (a, b, r, color, r2 = r, n = 10) => {
  const d = b.clone().sub(a),
    m = new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.clone().normalize()), V(1, 1, 1));
  return [part(cyl(r2, r, d.length(), n, true), color).applyMatrix4(m), part(ball(r, n, 8), color, { at: a.toArray() }), part(ball(r2, n, 8), color, { at: b.toArray() })];
};
export const MAT = {
  soft: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82 }),
  metal: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.38, metalness: 0.75 }),
  rubber: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.38 }),
  paint: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.1 }),
};
const mesh = (p, m = MAT.soft) => new THREE.Mesh(merge(p), m);

// ---------------------------------------------------------------- blocks: one material for all of them
const U = 0.2,
  GLOVE = '#c9961a',
  DARK = '#a87a10',
  VEST = '#23405c';
/** `pose`: fist holds something along y, flat is an open hand. The left one is a mirror image. */
export function hand(left, pose = 'fist') {
  const out = [part(ball(0.27, 20, 14), GLOVE, { scale: [0.72, 1.12, 1.05], at: [0.15, 0, 0.2] }), part(ball(0.2, 14, 10), GLOVE, { scale: [0.8, 1.2, 0.9], at: [0.2, 0.02, 0.02] })],
    reach = [0.245, 0.255, 0.25, 0.23];
  [0.225, 0.075, -0.075, -0.22].forEach((y, i) => {
    const pts =
      pose === 'fist'
        ? [40, -28, -98, -170].map((a) => V(Math.cos((a * PI) / 180) * reach[i], y - (a < -90 ? 0.02 : 0), Math.sin((a * PI) / 180) * reach[i]))
        : [0, 1, 2, 3].map((k) => V(0.2 - k * 0.035, y * (1 + k * 0.1), 0.02 - k * (0.2 - Math.abs(i - 1.4) * 0.012)));
    pts.slice(1).forEach((p, k) => out.push(rod(pts[k], p, 0.093 - k * 0.005, k === 2 ? DARK : GLOVE, 0.088 - k * 0.005)));
  });
  const thumb = pose === 'fist' ? [V(0.02, 0.2, 0.3), V(-0.2, 0.3, 0.14), V(-0.22, 0.27, -0.1)] : [V(0.06, 0.2, 0.3), V(0.0, 0.42, 0.16), V(0.02, 0.56, 0.0)];
  out.push(rod(thumb[0], thumb[1], 0.11, GLOVE, 0.1), rod(thumb[1], thumb[2], 0.096, DARK, 0.085));
  const wrist = [part(ball(0.2, 16, 10), GLOVE)],
    tube = (p, c) => wrist.push(part(lathe(p, 22).rotateX(PI / 2), c));
  tube([[0.2, 0], [0.2, 0.3]], GLOVE);
  tube([[0.24, 0.12], [0.29, 0.16], [0.31, 0.5], [0.29, 0.56]], DARK);
  tube([[0.27, 0.5], [0.33, 0.6], [0.35, 1.2], [0.42, 9]], VEST);
  tube([[0.375, 0.9], [0.39, 0.95], [0.4, 1.35], [0.39, 1.4]], '#d8742a');
  const mirror = (g) => {
      if (!left) return g;
      g.scale(-1, 1, 1);
      for (const a of Object.values(g.attributes))
        for (let i = 0; i < a.count; i += 3)
          for (let k = 0; k < a.itemSize; k++) {
            const t = a.array[i * a.itemSize + k];
            a.array[i * a.itemSize + k] = a.array[(i + 1) * a.itemSize + k];
            a.array[(i + 1) * a.itemSize + k] = t;
          }
      return g;
    },
    g = new THREE.Group(),
    arm = new THREE.Mesh(mirror(merge(wrist).scale(U, U, U)), MAT.rubber);
  arm.position.set((left ? -0.13 : 0.13) * U, 0, 0.42 * U);
  g.add(new THREE.Mesh(mirror(merge(out).scale(U, U, U)), MAT.rubber), arm);
  g.userData.arm = arm;
  return g;
}


const grip = (at, tilt = 0) => {
  const h = hand(false);
  h.position.set(...at);
  h.rotation.x = tilt;
  return h;
};
const round = (w, h, d, r = 0.018) => new RoundedBoxGeometry(w, h, d, 3, r);
const hose = (color) => {
  const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(0, -0.17, 0.08), V(0.0, -0.26, 0.12), V(0.05, -0.42, 0.22), V(0.16, -0.7, 0.4)]), 16, 0.014, 10);
  return part(g, color);
};
/** Grip, trigger and housing of both guns. */
const pistol = (color) => [
  part(round(0.056, 0.075, 0.21), '#2a2c30', { at: [0, 0.035, -0.02] }),
  part(round(0.06, 0.03, 0.15, 0.012), color, { at: [0, 0.058, -0.03] }),
  part(round(0.062, 0.02, 0.05, 0.008), color, { at: [0, 0.022, 0.05] }),
  part(round(0.046, 0.21, 0.058, 0.02), '#17181a', { at: [0, -0.08, 0.05], rotate: [0.25, 0, 0] }),
  part(cube(0.018, 0.075, 0.016), '#b3261a', { at: [0, -0.04, -0.025], rotate: [0.35, 0, 0] }),
  part(new THREE.TorusGeometry(0.045, 0.006, 8, 20, PI * 1.1), '#2a2c30', { rotate: [0, PI / 2, 0], at: [0, -0.02, -0.03] }),
  hose('#101113'),
];
/** A lance along -z. The tip is in userData.tip. */
export function jet() {
  const g = new THREE.Group();
  g.add(
    mesh(
      [
        ...pistol('#d99a14'),
        part(cyl(0.03, 0.024, 0.13, 16), '#17181a', { rotate: [-PI / 2, 0, 0], at: [0, 0.035, -0.19] }),
        part(cyl(0.031, 0.031, 0.012, 16), '#d99a14', { rotate: [-PI / 2, 0, 0], at: [0, 0.035, -0.14] }),
        part(cyl(0.028, 0.03, 0.05, 16), '#b3261a', { rotate: [-PI / 2, 0, 0], at: [0, 0.035, -0.76] }),
      ],
      MAT.paint,
    ),
    mesh([part(cyl(0.012, 0.012, 0.6, 12), '#b9bcc0', { rotate: [-PI / 2, 0, 0], at: [0, 0.035, -0.5] }), part(cyl(0.02, 0.014, 0.05, 12), '#d8b04a', { rotate: [-PI / 2, 0, 0], at: [0, 0.035, -0.8] })], MAT.metal),
    grip([0, -0.09, 0.05], 0.25),
  );
  g.userData.tip = V(0, 0.035, -0.83);
  return g;
}
export function foamer() {
  const g = new THREE.Group(),
    bottle = new THREE.Mesh(lathe([[0, -0.24], [0.075, -0.24], [0.085, -0.2], [0.085, -0.06], [0.03, 0], [0.03, 0.03]], 24), new THREE.MeshPhysicalMaterial({ color: '#f2a8c4', roughness: 0.15, transparent: true, opacity: 0.55 }));
  bottle.position.set(0, 0, -0.33);
  g.add(
    mesh(
      [
        ...pistol('#2e8f9a'),
        part(cyl(0.034, 0.03, 0.3, 16), '#e6e2d6', { rotate: [-PI / 2, 0, 0], at: [0, 0.035, -0.28] }),
        part(cyl(0.062, 0.034, 0.1, 18, true), '#1b1c1e', { rotate: [-PI / 2, 0, 0], at: [0, 0.035, -0.47] }),
        part(cyl(0.036, 0.036, 0.04, 18), '#1b1c1e', { at: [0, 0.01, -0.33] }),
        part(cyl(0.079, 0.079, 0.13, 24), '#f6dbe6', { at: [0, -0.165, -0.33] }),
      ],
      MAT.paint,
    ),
    bottle,
    grip([0, -0.09, 0.05], 0.25),
  );
  g.userData.tip = V(0, 0.035, -0.53);
  return g;
}
/** A polisher. The pad looks to -z, the arm comes from +z. */
export function polisher() {
  const g = new THREE.Group(),
    pad = new THREE.Group();
  pad.add(
    mesh([
      part(cyl(0.17, 0.155, 0.045, 34), '#e0702a', { rotate: [PI / 2, 0, 0], at: [0, 0, 0.022] }),
      part(cyl(0.12, 0.16, 0.03, 30), '#1b1c1e', { rotate: [PI / 2, 0, 0], at: [0, 0, 0.06] }),
      ...[0, 1, 2, 3, 4, 5].map((i) => part(cube(0.012, 0.09, 0.02), '#f2e4d0', { at: [Math.cos((i / 6) * 2 * PI) * 0.11, Math.sin((i / 6) * 2 * PI) * 0.11, 0.045], rotate: [0, 0, 0] })),
    ]),
  );
  g.add(
    pad,
    mesh(
      [
        part(cyl(0.05, 0.075, 0.1, 20), '#b9bcc0', { rotate: [PI / 2, 0, 0], at: [0, 0, 0.12] }),
        part(ball(0.082, 20, 14), '#b3261a', { scale: [0.95, 0.95, 1.1], at: [0, 0, 0.2] }),
        part(cyl(0.036, 0.045, 0.28, 16), '#1b1c1e', { at: [0, -0.17, 0.22] }),
        part(cube(0.03, 0.05, 0.1), '#e8d9b8', { at: [0, 0.075, 0.2] }),
      ],
      MAT.paint,
    ),
  );
  const h = grip([0, -0.2, 0.22], 0);
  h.userData.arm.rotation.set(0.75, 0.42, 0);
  g.add(h);
  g.userData.pad = pad;
  return g;
}
/** A suction cup on a handle; it pulls towards +z. */
export function puller() {
  const g = new THREE.Group();
  g.add(
    mesh(
      [
        part(lathe([[0.01, 0.06], [0.06, 0.05], [0.13, 0.012], [0.14, 0], [0.12, 0.004]], 30).rotateX(PI / 2), '#17181a'),
        part(cyl(0.022, 0.03, 0.12, 14), '#b3261a', { rotate: [PI / 2, 0, 0], at: [0, 0, 0.1] }),
        part(cyl(0.02, 0.02, 0.2, 14), '#b3261a', { at: [0, 0, 0.17] }),
      ],
      MAT.paint,
    ),
  );
  const h = grip([0, 0, 0.17], 0);
  h.userData.arm.rotation.set(0.6, 0.35, 0);
  g.add(h);
  return g;
}

// ---------------------------------------------------------------- what people drive around with
export const THINGS = [
  ['Leaf', 3, () => [part(ball(0.06, 12, 6), '#b5651d', { scale: [1, 0.12, 0.62] }), part(cube(0.12, 0.012, 0.006), '#6d3a12')]],
  ['Leaf', 3, () => [part(ball(0.055, 12, 6), '#7d8a2c', { scale: [1, 0.12, 0.6] }), part(cube(0.11, 0.012, 0.006), '#4c5518')]],
  ['Old boot', 12, () => [part(cyl(0.05, 0.055, 0.15, 14), '#5d3a22', { at: [0, 0.09, -0.03] }), part(ball(0.055), '#5d3a22', { scale: [0.95, 0.75, 1.7], at: [0, 0.035, 0.05] }), part(cube(0.1, 0.02, 0.2), '#16110d', { at: [0, 0.0, 0.03] })]],
  ['Fish', 10, () => [part(ball(0.06), '#7f97a3', { scale: [0.5, 0.75, 1.8] }), part(new THREE.ConeGeometry(0.06, 0.09, 4), '#5d7480', { rotate: [PI / 2, 0, 0], scale: [0.3, 1, 1], at: [0, 0, -0.14] }), part(ball(0.012), '#0a0a0a', { at: [0.026, 0.012, 0.07] }), part(ball(0.012), '#0a0a0a', { at: [-0.026, 0.012, 0.07] })]],
  ['Rubber duck', 15, () => [part(ball(0.065), '#e8b41a', { scale: [1, 0.8, 1.25] }), part(ball(0.045), '#e8b41a', { at: [0, 0.07, 0.045] }), part(new THREE.ConeGeometry(0.02, 0.04, 8), '#d8601a', { rotate: [PI / 2, 0, 0], at: [0, 0.065, 0.1] }), part(ball(0.008), '#0a0a0a', { at: [0.022, 0.085, 0.08] }), part(ball(0.008), '#0a0a0a', { at: [-0.022, 0.085, 0.08] })]],
  ['Starfish', 12, () => [0, 1, 2, 3, 4].map((i) => part(new THREE.ConeGeometry(0.028, 0.11, 6), '#d2603a', { at: [0, 0.05, 0], scale: [1, 1, 0.6], rotate: [0, 0, (i / 5) * 2 * PI] }))],
  ['Banana peel', 8, () => [0, 1, 2, 3].map((i) => part(ball(0.05, 10, 8), '#dcb32c', { scale: [1.5, 0.22, 0.42], at: [0.055, 0.015, 0], rotate: [0, (i / 4) * 2 * PI, 0] })).concat(part(cyl(0.012, 0.022, 0.06, 8), '#6b4a14', { at: [0, 0.05, 0] }))],
  ['Lost sock', 6, () => [part(cyl(0.035, 0.035, 0.13, 12), '#c9c2b4', { at: [0, 0.07, 0] }), part(cyl(0.037, 0.037, 0.03, 12), '#b3261a', { at: [0, 0.12, 0] }), part(ball(0.037), '#c9c2b4', { scale: [1, 1, 1.9], at: [0, 0.01, 0.04] })]],
  ['Gold ring', 60, () => [part(new THREE.TorusGeometry(0.045, 0.011, 10, 26), '#e8b43a'), part(new THREE.OctahedronGeometry(0.026), '#bfeef5', { at: [0, 0.062, 0] })]],
];
export const thing = (i) => {
  const m = mesh(THINGS[i][2](), i === 8 ? MAT.metal : MAT.paint);
  m.scale.setScalar(1.35);
  m.castShadow = true;
  return m;
};
/** Clumps of mud that fly off. */
export function chunks(n) {
  const g = new THREE.IcosahedronGeometry(1, 0),
    m = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ color: '#4a3220', roughness: 0.9, flatShading: true }), n);
  m.frustumCulled = false;
  return m;
}
