// Low-poly vinyl-toy models. Every model is merged into one vertex-coloured
// geometry, so each costs a single draw call.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/** Paints a geometry one flat colour, after an optional transform. */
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

function lathe(points, segments = 30) {
  return new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(x, y)), segments);
}

function arc(radius, tube, angle, segments = 14) {
  return new THREE.TorusGeometry(radius, tube, 8, segments, angle);
}

/** Glossy painted plastic. */
export const vinyl = (extra = {}) =>
  new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 0.32, metalness: 0, envMapIntensity: 0.5, ...extra,
  });

// ---------------------------------------------------------------- Mochi

const CREAM = '#f3dcc0';

function mochiBody() {
  // A ball that sags: wide and flat at the bottom, domed on top.
  const g = ball(0.62, 36, 26);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i) / 0.62;
    const bulge = 1.06 + 0.13 * Math.max(0, -y) - 0.05 * Math.max(0, y);
    p.setX(i, p.getX(i) * bulge);
    p.setZ(i, p.getZ(i) * bulge);
    p.setY(i, y < 0 ? y * 0.44 : y * 0.6);
  }
  g.computeVertexNormals();
  return g;
}

/** Faces +z and stands on y = 0. */
export function buildMochi() {
  const berry = lathe([[0, -0.2], [0.09, -0.17], [0.18, -0.06], [0.2, 0.05], [0.14, 0.13], [0, 0.15]], 20);
  const parts = [
    part(mochiBody(), CREAM, { at: [0, 0.46, 0] }),
    // little feet and hands
    part(ball(0.15, 14, 10), '#f2b98f', { scale: [1, 0.6, 1.25], at: [-0.25, 0.07, 0.38] }),
    part(ball(0.15, 14, 10), '#f2b98f', { scale: [1, 0.6, 1.25], at: [0.25, 0.07, 0.38] }),
    part(ball(0.13, 14, 10), CREAM, { scale: [1.2, 0.85, 1], at: [-0.69, 0.4, 0.12] }),
    part(ball(0.13, 14, 10), CREAM, { scale: [1.2, 0.85, 1], at: [0.69, 0.4, 0.12] }),
    // cheeks
    part(ball(0.105, 14, 10), '#ff9fae', { scale: [1.15, 0.7, 0.4], rotate: [0, -0.62, 0], at: [-0.42, 0.41, 0.49] }),
    part(ball(0.105, 14, 10), '#ff9fae', { scale: [1.15, 0.7, 0.4], rotate: [0, 0.62, 0], at: [0.42, 0.41, 0.49] }),
    // smile
    part(arc(0.075, 0.021, Math.PI), '#5a2a3c', { rotate: [Math.PI, 0, 0], at: [0, 0.43, 0.655] }),
    // strawberry hat, tilted
    part(berry, '#ff3d5e', { scale: 1.12, rotate: [Math.PI + 0.1, 0, -0.16], at: [0.04, 1.24, 0] }),
  ];
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    parts.push(part(ball(0.1, 10, 8), '#4cc46a', {
      scale: [0.95, 0.4, 1.7],
      at: [0, 0, 0.2],
    }).rotateX(0.22).rotateY(a).translate(0.03, 1.08, 0));
  }
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4;
    const h = 1.2 + (i % 3) * 0.07;
    const r = [0.215, 0.18, 0.12][i % 3];
    parts.push(part(ball(0.022, 6, 5), '#ffe27a', { at: [0.04 + Math.cos(a) * r, h, Math.sin(a) * r] }));
  }
  const body = new THREE.Mesh(merge(parts), vinyl({ roughness: 0.38 }));

  // Eyes are their own mesh so they can blink.
  const eyes = [];
  for (const s of [-1, 1]) {
    eyes.push(
      part(ball(0.115, 18, 14), '#2c1a2e', { scale: [0.88, 1.22, 0.45], rotate: [0, s * 0.36, 0], at: [s * 0.235, 0, 0.607] }),
      part(ball(0.042, 10, 8), '#ffffff', { scale: [1, 1.1, 0.5], at: [s * 0.235 - 0.03, 0.058, 0.658] }),
      part(ball(0.02, 8, 6), '#ffffff', { scale: [1, 1, 0.5], at: [s * 0.235 + 0.035, -0.055, 0.66] }),
    );
  }
  const eye = new THREE.Mesh(merge(eyes), vinyl({ roughness: 0.12, envMapIntensity: 0.9 }));
  eye.position.y = 0.55;

  const squash = new THREE.Group();
  squash.add(body, eye);
  const root = new THREE.Group();
  root.add(squash);
  body.castShadow = true;
  return { root, squash, eye };
}

// ---------------------------------------------------------------- cups

export const CUP_COLORS = [
  { cup: '#ff7d8c', trim: '#fff1dc', tea: '#c9743a' },
  { cup: '#35c4bd', trim: '#fff1dc', tea: '#8fb84a' },
  { cup: '#9b7bf0', trim: '#fff1dc', tea: '#ef8fae' },
  { cup: '#ffb23e', trim: '#fff1dc', tea: '#b9603a' },
  { cup: '#4d9df5', trim: '#fff1dc', tea: '#e9b65a' },
];

/** Tea surface at y = 0, radius about 1. */
export function cupGeometry({ cup, trim }) {
  const wall = lathe([
    [0, -0.78], [0.42, -0.78], [0.5, -0.74], [0.8, -0.5], [0.98, -0.14], [1.06, 0.16],
    [1.1, 0.2], [1.06, 0.24], [1.0, 0.2], [0.95, 0.02], [0.9, -0.1],
  ]);
  const band = lathe([[0.905, -0.33], [0.94, -0.3], [0.985, -0.2], [1.0, -0.14], [0.985, -0.12]]);
  const saucer = lathe([
    [0, -0.98], [0.6, -0.98], [1.15, -0.86], [1.52, -0.7], [1.56, -0.65], [1.5, -0.63], [1.1, -0.76], [0.5, -0.82], [0, -0.82],
  ]);
  const ring = lathe([[1.24, -0.735], [1.3, -0.68], [1.38, -0.65], [1.42, -0.67]]);
  const parts = [
    part(wall, cup),
    part(band, trim),
    part(saucer, cup),
    part(ring, trim),
    part(arc(0.3, 0.095, Math.PI * 1.3, 16), cup, { rotate: [0, 0, -Math.PI * 0.65], at: [1.05, -0.22, 0] }),
  ];
  // dots around the bowl
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + 0.35;
    parts.push(part(ball(0.075, 8, 6), trim, { at: [Math.cos(a) * 0.72, -0.52, Math.sin(a) * 0.72] }));
  }
  return merge(parts);
}

/** Cream swirl that marks the "Perfect!" spot. */
export function swirlGeometry() {
  return merge([
    part(new THREE.CircleGeometry(0.3, 28), '#fff6e3', { rotate: [-Math.PI / 2, 0, 0], at: [0, 0.012, 0] }),
    part(new THREE.RingGeometry(0.42, 0.5, 32), '#fff6e3', { rotate: [-Math.PI / 2, 0, 0], at: [0, 0.012, 0] }),
  ]);
}

export function starGeometry() {
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + Math.PI / 2;
    const r = i % 2 ? 0.17 : 0.29;
    s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r);
  }
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, {
    depth: 0.09, bevelEnabled: true, bevelThickness: 0.07, bevelSize: 0.07, bevelSegments: 3,
  });
  g.translate(0, 0, -0.045);
  return part(g, '#ffd02e');
}

// ---------------------------------------------------------------- scenery

function tree(x, z, h, leaf) {
  return [
    part(new THREE.CylinderGeometry(0.1, 0.15, h, 8), '#a8694a', { at: [x, h / 2, z] }),
    part(ball(0.52, 14, 10), leaf, { at: [x, h + 0.3, z] }),
    part(ball(0.36, 12, 9), leaf, { at: [x + 0.34, h + 0.08, z + 0.18] }),
    part(ball(0.32, 12, 9), leaf, { at: [x - 0.34, h + 0.14, z + 0.1] }),
  ];
}

function flower(x, z, color) {
  const out = [part(new THREE.CylinderGeometry(0.03, 0.03, 0.34, 5), '#3da35d', { at: [x, 0.17, z] })];
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    out.push(part(ball(0.085, 8, 6), color, { at: [x + Math.cos(a) * 0.11, 0.37, z + Math.sin(a) * 0.11] }));
  }
  out.push(part(ball(0.07, 8, 6), '#ffd84d', { at: [x, 0.4, z] }));
  return out;
}

function teapotParts(color, trim) {
  return [
    part(ball(0.9, 24, 16), color, { scale: [1, 0.82, 1], at: [0, 0.74, 0] }),
    part(ball(0.5, 18, 8), trim, { scale: [1, 0.35, 1], at: [0, 1.42, 0] }),
    part(ball(0.14, 12, 8), color, { at: [0, 1.67, 0] }),
    part(arc(0.42, 0.1, Math.PI * 1.2), color, { rotate: [0, 0, Math.PI * 0.4], at: [-0.95, 0.8, 0] }),
    part(new THREE.CylinderGeometry(0.11, 0.22, 0.95, 12), color, { rotate: [0, 0, -0.85], at: [1.08, 0.92, 0] }),
    part(ball(0.13, 10, 8), trim, { at: [1.42, 1.22, 0] }),
  ];
}

function island(top, extra) {
  return merge([
    part(ball(1.7, 22, 10), top, { scale: [1, 0.3, 1], at: [0, -0.3, 0] }),
    part(ball(1.5, 18, 12), '#d99a77', { scale: [1, 0.9, 1], at: [0, -0.9, 0] }),
    part(ball(0.8, 14, 10), '#c7825f', { at: [0.25, -2.0, 0.1] }),
    ...extra.map((g) => g.translate(0, 0.1, 0)),
  ]);
}

/** Floating garden islands, a few kinds. */
export const islandGeometries = () => [
  island('#6fd37a', [...tree(-0.4, -0.3, 0.9, '#ff9cc0'), ...flower(0.7, 0.6, '#ffffff'), ...flower(0.2, 0.95, '#ff7d8c')]),
  island('#7edb86', [...teapotParts('#ff8fa3', '#fff1dc'), ...flower(1.05, 0.95, '#c5a3ff')]),
  island('#63cf83', [...tree(0.5, -0.2, 1.15, '#45bd7c'), ...tree(-0.65, 0.2, 0.7, '#8fe08a'), ...flower(0.1, 1.0, '#ffd84d')]),
  island('#7edb86', [...teapotParts('#5cb8f2', '#fff1dc'), ...flower(-0.9, 0.95, '#ffffff'), ...flower(0.9, 1.0, '#ff9cc0')]),
];

/** One pale shape for the horizon: hills with a teapot on top. */
export const farGeometry = (teapot) => {
  const g = merge([
    part(ball(3, 20, 12), '#fff', { scale: [1.3, 1, 0.5] }),
    part(ball(2, 18, 10), '#fff', { scale: [1.3, 1, 0.5], at: [3, -0.6, 0] }),
    ...(teapot ? teapotParts('#fff', '#fff').map((p) => p.scale(1.5, 1.5, 0.8).translate(0, 2.6, 0)) : []),
  ]);
  g.deleteAttribute('color');
  return g;
};
