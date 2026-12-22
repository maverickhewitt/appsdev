// Low-poly vinyl-toy 3D models for Pancake Stack (merged vertex-colored
// geometries for crisp single-draw-call rendering, inspired by Teacup Hop).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export function part(geometry, color, { at, scale, rotate } = {}) {
  const g = geometry.index ? geometry.toNonIndexed() : geometry;
  if (scale) g.scale(...(Array.isArray(scale) ? scale : [scale, scale, scale]));
  if (rotate) g.rotateX(rotate[0]).rotateY(rotate[1]).rotateZ(rotate[2]);
  if (at) g.translate(...at);
  const c = new THREE.Color(color);
  const n = g.attributes.position.count;
  const colors = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.toArray(colors, i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  g.deleteAttribute('uv');
  return g;
}

export const merge = (parts) => mergeGeometries(parts);

const ball = (r, w = 20, h = 14) => new THREE.SphereGeometry(r, w, h);
const box = (w, h, d, ws = 1, hs = 1, ds = 1) => new THREE.BoxGeometry(w, h, d, ws, hs, ds);
const cyl = (rt, rb, h, s = 22) => new THREE.CylinderGeometry(rt, rb, h, s);
const arc = (r, tube, angle, seg = 14) => new THREE.TorusGeometry(r, tube, 8, seg, angle);

export const vinyl = (extra = {}) =>
  new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.34,
    metalness: 0,
    envMapIntensity: 0.5,
    ...extra,
  });

/** Cozy breakfast flavor palettes for stacked pancake layers. */
export const FLAVORS = [
  { top: '#e89b48', batter: '#fff0c8', glaze: '#d67824' }, // Classic Maple
  { top: '#ff8da1', batter: '#ffe6ec', glaze: '#ff5d7d' }, // Strawberry Cream
  { top: '#78c982', batter: '#e5f8df', glaze: '#4aa85d' }, // Matcha Mint
  { top: '#a78bfa', batter: '#efe6ff', glaze: '#7c5ce6' }, // Blueberry Swirl
  { top: '#ffb84d', batter: '#fff3cf', glaze: '#e88b1c' }, // Honey Butter
];

// ---------------------------------------------------------------- Pat the Butter Buddy

function roundedPatBody() {
  // Chubby, pillowy rounded-square butter cushion.
  const g = new THREE.BoxGeometry(0.92, 0.72, 0.86, 12, 10, 12);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const y = p.getY(i);
    const z = p.getZ(i);
    // Soft superellipsoid puff
    const nx = x / 0.46;
    const ny = y / 0.36;
    const nz = z / 0.43;
    const len = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
    const blend = 0.38;
    const sx = x * (1 - blend) + (nx / len) * 0.54 * blend;
    const sy = y * (1 - blend) + (ny / len) * 0.42 * blend;
    const sz = z * (1 - blend) + (nz / len) * 0.50 * blend;
    // Slight adorable bottom sag
    const sag = 1 + 0.08 * Math.max(0, -ny);
    p.setXYZ(i, sx * sag, sy, sz * sag);
  }
  g.computeVertexNormals();
  return g;
}

/** Cute vinyl-toy Butter Pat hero facing +z and standing on y = 0. */
export function buildButterBuddy() {
  const BUTTER = '#ffe169';
  const BUTTER_FOOT = '#f7be42';
  const parts = [
    part(roundedPatBody(), BUTTER, { at: [0, 0.42, 0] }),
    // Chubby little feet and stubby waving arms
    part(ball(0.14, 14, 10), BUTTER_FOOT, { scale: [1.05, 0.6, 1.3], at: [-0.24, 0.07, 0.24] }),
    part(ball(0.14, 14, 10), BUTTER_FOOT, { scale: [1.05, 0.6, 1.3], at: [0.24, 0.07, 0.24] }),
    part(ball(0.12, 14, 10), BUTTER, { scale: [1.25, 0.85, 0.95], at: [-0.55, 0.38, 0.08] }),
    part(ball(0.12, 14, 10), BUTTER, { scale: [1.25, 0.85, 0.95], at: [0.55, 0.38, 0.08] }),
    // Rosy cheeks
    part(ball(0.095, 14, 10), '#ff94a8', { scale: [1.15, 0.7, 0.38], at: [-0.31, 0.36, 0.41] }),
    part(ball(0.095, 14, 10), '#ff94a8', { scale: [1.15, 0.7, 0.38], at: [0.31, 0.36, 0.41] }),
    // Happy curved smile
    part(arc(0.075, 0.022, Math.PI), '#4a2136', { rotate: [Math.PI, 0, 0], at: [0, 0.38, 0.445] }),
    // Tiny blueberry + twin mint leaf garnish on top of head
    part(ball(0.16, 18, 14), '#5975f5', { scale: [1.08, 0.94, 1.08], at: [0.06, 0.90, -0.02] }),
    part(ball(0.055, 10, 8), '#91a7ff', { scale: [1, 0.6, 1], at: [0.01, 1.02, 0.04] }),
    part(ball(0.11, 12, 8), '#4bd172', { scale: [1.7, 0.35, 0.85], rotate: [0, 0.45, 0.28], at: [-0.15, 0.82, 0.04] }),
    part(ball(0.10, 12, 8), '#4bd172', { scale: [1.5, 0.35, 0.8], rotate: [0, -0.65, -0.22], at: [0.22, 0.82, 0.08] }),
  ];

  const body = new THREE.Mesh(merge(parts), vinyl({ roughness: 0.34 }));
  body.castShadow = true;

  // Separate glossy eye mesh so Pat blinks smoothly.
  const eyes = [];
  for (const s of [-1, 1]) {
    eyes.push(
      part(ball(0.105, 18, 14), '#2d182b', { scale: [0.88, 1.24, 0.42], at: [s * 0.19, 0, 0.42] }),
      part(ball(0.038, 10, 8), '#ffffff', { scale: [1, 1.1, 0.5], at: [s * 0.19 - 0.026, 0.05, 0.46] }),
      part(ball(0.018, 8, 6), '#ffffff', { scale: [1, 1, 0.5], at: [s * 0.19 + 0.03, -0.045, 0.462] }),
    );
  }
  const eye = new THREE.Mesh(merge(eyes), vinyl({ roughness: 0.1, envMapIntensity: 0.9 }));
  eye.position.y = 0.48;

  const squash = new THREE.Group();
  squash.add(body, eye);
  const root = new THREE.Group();
  root.add(squash);
  return { root, squash, eye };
}

// ---------------------------------------------------------------- Pancakes & Plate

/** Fluffy pillowed pancake block sized (w x h x d), centered at y = 0. */
export function buildPancake(w, d, h, flavorIdx) {
  const pal = FLAVORS[flavorIdx % FLAVORS.length];
  const parts = [
    // Soft creamy batter rim
    part(box(w, h * 0.82, d), pal.batter, { at: [0, 0, 0] }),
    // Golden toasted top crust
    part(box(w * 0.94, h * 0.24, d * 0.94), pal.top, { at: [0, h * 0.38, 0] }),
    // Glossy maple/berry glaze sheen
    part(box(w * 0.72, h * 0.09, d * 0.72), pal.glaze, { at: [0, h * 0.49, 0] }),
  ];

  // Cute syrup drip beads along two front edges when wide enough
  if (w > 0.7 && d > 0.7) {
    const r = Math.min(0.11, w * 0.08, d * 0.08);
    parts.push(
      part(ball(r, 10, 8), pal.glaze, { scale: [1, 1.35, 0.75], at: [w * 0.22, h * 0.16, d * 0.5] }),
      part(ball(r * 0.8, 10, 8), pal.glaze, { scale: [1, 1.25, 0.75], at: [-w * 0.25, h * 0.22, d * 0.5] }),
      part(ball(r * 0.9, 10, 8), pal.glaze, { scale: [0.75, 1.3, 1], at: [w * 0.5, h * 0.18, -d * 0.18] }),
    );
  }

  const mesh = new THREE.Mesh(merge(parts), vinyl({ roughness: 0.38 }));
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/** Pastel ceramic plate sitting beneath the pancake stack. */
export function buildPlate() {
  const parts = [
    part(cyl(2.6, 2.1, 0.28, 32), '#fff6eb', { at: [0, -0.36, 0] }),
    part(cyl(2.66, 2.55, 0.1, 32), '#ff8da1', { at: [0, -0.22, 0] }),
    part(cyl(2.05, 1.85, 0.16, 28), '#ffe2cf', { at: [0, -0.54, 0] }),
  ];
  const mesh = new THREE.Mesh(merge(parts), vinyl({ roughness: 0.26 }));
  mesh.receiveShadow = true;
  return mesh;
}

/** Glossy 5-point sugar star collectible. */
export function buildStar() {
  const shape = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
    const r = i % 2 === 0 ? 0.34 : 0.15;
    if (i === 0) shape.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else shape.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.14, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.04, bevelSegments: 2 });
  geo.center();
  const mesh = new THREE.Mesh(part(geo, '#ffe052'), vinyl({ roughness: 0.2, emissive: '#ff9d00', emissiveIntensity: 0.18 }));
  mesh.castShadow = true;
  return mesh;
}

// ---------------------------------------------------------------- Sky Scenery

/** Puffy floating cloud cluster. */
export function buildCloud(scale = 1) {
  const parts = [
    part(ball(1.1, 14, 10), '#ffffff', { scale: [1.3, 0.72, 1.0], at: [0, 0, 0] }),
    part(ball(0.85, 12, 8), '#ffffff', { scale: [1.1, 0.75, 0.95], at: [-0.95, -0.1, 0.15] }),
    part(ball(0.9, 12, 8), '#ffffff', { scale: [1.15, 0.72, 0.95], at: [0.95, -0.12, -0.1] }),
  ];
  const mesh = new THREE.Mesh(merge(parts), vinyl({ roughness: 0.85 }));
  mesh.scale.setScalar(scale);
  return mesh;
}

/** Cozy floating breakfast sky island with a mini syrup pitcher or berry tree. */
export function buildIsland(variant = 0) {
  const grass = ['#77e08f', '#89e8c8', '#ffc478'][variant % 3];
  const parts = [
    // Rounded island base
    part(ball(1.5, 16, 12), '#e3a57a', { scale: [1.05, 0.78, 1.05], at: [0, -0.45, 0] }),
    part(cyl(1.62, 1.5, 0.34, 22), grass, { at: [0, 0.12, 0] }),
  ];

  if (variant % 2 === 0) {
    // Mini pastel maple syrup pitcher on the island!
    const jugCol = ['#ff7d8c', '#63c7ff', '#c59bff'][variant % 3];
    parts.push(
      part(ball(0.68, 16, 12), jugCol, { scale: [1, 1.12, 1], at: [0, 0.95, 0] }),
      part(cyl(0.32, 0.36, 0.25, 16), '#fff5e4', { at: [0, 1.65, 0] }),
      part(ball(0.14, 10, 8), '#ffe052', { at: [0, 1.82, 0] }),
      part(arc(0.4, 0.11, Math.PI * 1.15, 12), jugCol, { rotate: [0, 0, -Math.PI * 0.55], at: [0.58, 1.0, 0] }),
    );
  } else {
    // Fluffy lollipop trees + tiny daisy
    parts.push(
      part(cyl(0.12, 0.16, 0.95, 10), '#b57146', { at: [-0.45, 0.7, 0.2] }),
      part(ball(0.55, 14, 10), '#62d982', { at: [-0.45, 1.35, 0.2] }),
      part(cyl(0.1, 0.13, 0.72, 10), '#b57146', { at: [0.48, 0.58, -0.25] }),
      part(ball(0.42, 12, 8), '#92e88d', { at: [0.48, 1.08, -0.25] }),
      part(ball(0.14, 10, 8), '#ffe26a', { at: [0.22, 0.38, 0.65] }),
    );
  }

  return new THREE.Mesh(merge(parts), vinyl({ roughness: 0.48 }));
}
