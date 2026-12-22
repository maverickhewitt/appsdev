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

/** Glossy painted plastic. */
export const vinyl = (extra = {}) =>
  new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.32,
    metalness: 0,
    envMapIntensity: 0.5,
    ...extra,
  });

const ball = (r, w = 28, h = 20) => new THREE.SphereGeometry(r, w, h);
const cap = (r, t, w = 32) => new THREE.SphereGeometry(r, w, 12, 0, Math.PI * 2, 0, t);
const lathe = (p, n = 32) =>
  new THREE.LatheGeometry(
    p.map(([x, y]) => new THREE.Vector2(x, y)),
    n,
  );
const ring = (R, r, a = Math.PI * 2, n = 32) => new THREE.TorusGeometry(R, r, 10, n, a);
/** Point on the front of a sphere of radius r, seen at (x, y). */
const front = (x, y, r = 1) => [x, y, Math.sqrt(Math.max(0.02, r * r - x * x - y * y))];
function face(y = 0, s = 1, gap = 0.3, r = 1, cheek = '#ff8fa8') {
  const out = [];
  for (const k of [-1, 1]) {
    const e = front(k * gap * s, y, r),
      a = Math.asin(Math.min(0.9, (k * gap * s) / r));
    out.push(part(ball(0.12 * s, 14, 10), '#35202f', { scale: [0.85, 1.2, 0.4], rotate: [0, a, 0], at: e }));
    out.push(
      part(ball(0.045 * s, 8, 6), '#ffffff', { at: [e[0] - 0.03 * s, e[1] + 0.06 * s, e[2] + 0.045 * s] }),
    );
    const c = front(k * (gap + 0.2) * s, y - 0.17 * s, r);
    out.push(part(ball(0.09 * s, 10, 8), cheek, { scale: [1.2, 0.7, 0.35], rotate: [0, a * 1.4, 0], at: c }));
  }
  const m = front(0, y - 0.1 * s, r);
  out.push(
    part(ring(0.075 * s, 0.022 * s, Math.PI, 10), '#5a2a3c', {
      rotate: [Math.PI, 0, 0],
      at: [m[0], m[1], m[2] + 0.01],
    }),
  );
  return out;
}
const drips = (color, r, y, n, size) =>
  Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2,
      h = y - (i % 3) * size * 0.55,
      q = Math.sqrt(Math.max(0, r * r - h * h));
    return part(ball(size, 12, 9), color, {
      scale: [1, 1.5, 0.75],
      rotate: [0, -a + Math.PI / 2, 0],
      at: [Math.cos(a) * q * 0.985, h, Math.sin(a) * q * 0.985],
    });
  });
const berry = (at, s) => [
  part(
    lathe(
      [
        [0, -0.9],
        [0.4, -0.72],
        [0.8, -0.1],
        [0.86, 0.3],
        [0.6, 0.62],
        [0, 0.72],
      ],
      20,
    ),
    '#ff3355',
    { scale: s, rotate: [Math.PI, 0, 0], at },
  ),
];
const SPRINKLE = ['#ffffff', '#ffe14d', '#5fe0d0', '#8f7bff', '#ff5c8a'];
const sprinkles = (n, f) =>
  Array.from({ length: n }, (_, i) =>
    part(new THREE.CapsuleGeometry(0.03, 0.09, 3, 6), SPRINKLE[i % 5], { rotate: [0, 0, i * 1.7], at: f(i) }),
  );

const make = [
  () => [
    part(ball(0.98), '#3fb4ff'),
    ...[-0.5, 0, 0.5].map((y) =>
      part(ring(Math.sqrt(0.97 - y * y), 0.085), '#ffffff', {
        rotate: [Math.PI / 2 + 0.35, 0, 0.5],
        at: [y * 0.45, y * 0.85, 0],
      }),
    ),
    ...face(-0.02, 1.35, 0.27, 1.02),
  ],
  () => {
    const p = [
      part(ball(0.98), '#ff3b55', { scale: [1, 1.02, 0.98] }),
      ...face(-0.08, 1.3, 0.28, 1.0, '#ffa3ae'),
    ];
    for (let i = 0; i < 26; i++) {
      const y = 0.62 - (i / 26) * 1.45,
        a = i * 2.4,
        q = Math.sqrt(Math.max(0, 0.97 - y * y));
      if (Math.sin(a) * q > 0.45 && y < 0.2 && y > -0.45) continue;
      p.push(part(ball(0.05, 6, 5), '#ffe27a', { at: [Math.cos(a) * q, y, Math.sin(a) * q] }));
    }
    for (let i = 0; i < 6; i++)
      p.push(
        part(ball(0.24, 10, 8), '#3ecb68', { scale: [0.95, 0.35, 1.9], at: [0, 0, 0.42] })
          .rotateX(0.42)
          .rotateY((i / 6) * 6.283)
          .translate(0, 1.04, 0),
      );
    return p;
  },
  () => [
    part(ball(0.98), '#f3dcc0'),
    part(cap(0.4, Math.PI * 0.5), '#ff9fc0', { scale: [1, 0.45, 1], at: [0, 0.88, 0] }),
    ...face(-0.02, 1.35, 0.27),
  ],
  () => [
    part(ball(0.86), '#fff0d2', { scale: [1.04, 0.42, 1.04] }),
    part(cap(0.99, Math.PI * 0.44), '#a884f0', { scale: [1, 0.96, 1], at: [0, 0.04, 0] }),
    part(cap(0.99, Math.PI * 0.44), '#a884f0', {
      scale: [1, 0.96, 1],
      rotate: [Math.PI, 0, 0],
      at: [0, -0.04, 0],
    }),
    part(ring(0.93, 0.085), '#c3a6ff', { rotate: [Math.PI / 2, 0, 0], at: [0, 0.22, 0] }),
    part(ring(0.93, 0.085), '#c3a6ff', { rotate: [Math.PI / 2, 0, 0], at: [0, -0.22, 0] }),
    ...face(0.52, 1.15, 0.28),
  ],
  () => {
    const p = [
      part(
        lathe([
          [0, -0.86],
          [0.56, -0.86],
          [0.6, -0.8],
          [0.93, 0.05],
          [0, 0.05],
        ]),
        '#ff9a3d',
      ),
    ];
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * 6.283;
      p.push(
        part(new THREE.CylinderGeometry(0.1, 0.075, 0.95, 8), i % 2 ? '#ffb765' : '#ff8a2b', {
          rotate: [0.34, 0, 0],
          at: [0, -0.4, 0.76],
        }).rotateY(a),
      );
    }
    p.push(
      part(ball(0.9), '#fff1dc', { scale: [1.04, 0.42, 1.04], at: [0, 0.16, 0] }),
      part(ball(0.7), '#ffd9e8', { scale: [1, 0.5, 1], at: [0, 0.48, 0] }),
      part(ball(0.42), '#fff1dc', { scale: [1, 0.6, 1], at: [0, 0.72, 0] }),
      ...berry([0, 0.96, 0], 0.2),
    );
    return [...p, ...face(-0.32, 1.25, 0.28, 0.98)];
  },
  () => [
    part(ring(0.6, 0.39, 6.2832, 40), '#e2a058'),
    part(ring(0.6, 0.36, 6.2832, 40), '#ff7fb2', { at: [0, 0, 0.09] }),
    part(ball(0.3), '#fff1dc', { scale: [1, 1, 0.5] }),
    ...sprinkles(22, (i) => {
      const a = i * 2.399,
        r = 0.42 + (i % 4) * 0.12;
      return [Math.cos(a) * r, Math.sin(a) * r, 0.36 + Math.sqrt(Math.max(0, 0.13 - (r - 0.6) ** 2)) - 0.26];
    }).filter((_, i) => {
      const a = i * 2.399;
      return !(Math.sin(a) < -0.35 && Math.abs(Math.cos(a)) < 0.93);
    }),
    ...face(-0.52, 1.05, 0.27, 1).map((g) => g.translate(0, 0, -0.36)),
  ],
  () => [
    part(ball(0.98), '#ffd35c'),
    part(cap(1.0, Math.PI * 0.36), '#a4502a', { scale: 1.012 }),
    ...drips('#a4502a', 1, 0.36, 13, 0.17),
    part(ball(0.3), '#fff6e6', { scale: [1, 0.5, 1], at: [0, 1.0, 0] }),
    ...face(-0.12, 1.15, 0.28, 1.0),
  ],
  () => {
    const p = [
      part(ball(0.98), '#7fe3c0'),
      ...face(0.08, 1.1, 0.28),
      part(ball(0.9), '#7fe3c0', { scale: [1.08, 0.3, 1.08], at: [0, -0.42, 0] }),
    ];
    for (let i = 0; i < 34; i++) {
      const y = 0.95 - (i / 34) * 1.8,
        a = i * 2.4,
        q = Math.sqrt(1 - y * y);
      if (Math.sin(a) * q > 0.5 && y > -0.3 && y < 0.4) continue;
      p.push(
        part(ball(0.075, 8, 6), '#5a3324', {
          scale: [1.3, 0.8, 1],
          rotate: [0, 0, i],
          at: [Math.cos(a) * q * 0.98, y, Math.sin(a) * q * 0.98],
        }),
      );
    }
    p.push(
      part(new THREE.CylinderGeometry(0.075, 0.075, 0.8, 10), '#f0a94e', {
        rotate: [0, 0, -0.5],
        at: [0.42, 0.78, 0.1],
      }),
    );
    return p;
  },
  () => {
    const p = [
      part(new THREE.CylinderGeometry(0.93, 0.93, 1.2, 44), '#8a4a2f', { rotate: [Math.PI / 2, 0, 0] }),
      part(ring(0.86, 0.13, 6.2832, 44), '#9c5636', { at: [0, 0, 0.56] }),
      part(new THREE.CircleGeometry(0.86, 40), '#fff1dc', { at: [0, 0, 0.62] }),
    ];
    for (let i = 0; i < 46; i++) {
      const a = i * 0.27 + 2.2,
        r = 0.82 - i * 0.0135;
      p.push(
        part(ball(0.085, 8, 6), '#b56a42', {
          scale: [1.5, 1, 0.5],
          rotate: [0, 0, a + Math.PI / 2],
          at: [Math.cos(a) * r, Math.sin(a) * r, 0.63],
        }),
      );
    }
    p.push(part(ball(0.46), '#fff1dc', { scale: [1.15, 0.85, 0.3], at: [0, 0, 0.64] }));
    return [
      ...p,
      ...face(0.06, 1, 0.26, 1).map((g) => g.translate(0, 0, -0.2)),
      ...berry([0, 0.98, 0.1], 0.17),
    ];
  },
  () => {
    const p = [
      part(ball(0.98), '#fff1dc'),
      part(cap(1.0, Math.PI * 0.35), '#ff7fb2', { scale: 1.012 }),
      ...drips('#ff7fb2', 1, 0.4, 15, 0.15),
      ...face(-0.08, 1.1, 0.27),
      part(ring(0.86, 0.09), '#8f7bff', { rotate: [Math.PI / 2, 0, 0], at: [0, -0.5, 0] }),
    ];
    for (const [i, x] of [-0.34, 0, 0.34].entries())
      p.push(
        part(new THREE.CylinderGeometry(0.05, 0.05, 0.34, 10), ['#5fe0d0', '#ffe14d', '#8f7bff'][i], {
          at: [x, 1.05 - x * x * 0.5, 0.2],
        }),
        part(ball(0.075, 10, 8), '#ffb21e', { scale: [0.8, 1.4, 0.8], at: [x, 1.31 - x * x * 0.5, 0.2] }),
      );
    for (let i = 0; i < 16; i++) {
      const a = i * 2.4,
        y = 0.6 + (i % 4) * 0.08,
        q = Math.sqrt(1 - y * y);
      p.push(
        part(ball(0.045, 6, 5), SPRINKLE[i % 5], { at: [Math.cos(a) * q * 1.01, y, Math.sin(a) * q * 1.01] }),
      );
    }
    return p;
  },
];
export const sweets = () =>
  make.map((f) =>
    merge(
      f().map((g) => {
        if (!g.attributes.normal) g.computeVertexNormals();
        return g;
      }),
    ),
  );

/** The rainbow sweet: a striped gumdrop with a face. */
export function rainbow() {
  const g = ball(0.98, 40, 42).toNonIndexed(),
    p = g.attributes.position;
  const bands = ['#ff4f6d', '#ff9a3d', '#ffe14d', '#4fd67a', '#3fb4ff', '#8f7bff'].map(
    (c) => new THREE.Color(c),
  );
  const painted = part(g, '#fff'),
    color = painted.attributes.color;
  for (let i = 0; i < p.count; i += 3) {
    const y = (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3,
      band = bands[Math.min(5, Math.floor(((0.98 - y) / 1.96) * 6))];
    for (let k = 0; k < 3; k++) band.toArray(color.array, (i + k) * 3);
  }
  return merge([painted, part(ball(0.2), '#ffffff', { at: [0, 1.02, 0] }), ...face(-0.02, 1.35, 0.27)]);
}
