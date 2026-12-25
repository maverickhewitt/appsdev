// Hands, tools, people and everything that can be built. One unit is 20 cm.
// Faces look towards +z, y is up. Colours sit in the corners of the triangles.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { LONG, SHAPES, lineAt } from './core.js';
import * as X from './textures.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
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
  return g;
}
export const merge = (p) => mergeGeometries(p.flat(Infinity));
const ball = (r, w = 20, h = 14) => new THREE.SphereGeometry(r, w, h),
  cyl = (a, b, h, n = 20, s = 1) => new THREE.CylinderGeometry(a, b, h, n, s),
  pair = (f) => [-1, 1].map(f),
  mirror = (g) => {
    // Keeps the outside outside.
    g.scale(-1, 1, 1);
    for (const a of Object.values(g.attributes))
      for (let i = 0; i < a.count; i += 3)
        for (let k = 0; k < a.itemSize; k++) {
          const t = a.array[i * a.itemSize + k];
          a.array[i * a.itemSize + k] = a.array[(i + 1) * a.itemSize + k];
          a.array[(i + 1) * a.itemSize + k] = t;
        }
    g.computeVertexNormals();
    return g;
  };
/** A box with soft edges, cut fine enough to be painted. */
export function box(w, h, d, r = 0.04, step = 0.14) {
  const n = [w, h, d].map((s) => Math.max(1, Math.round(s / step)) + 2),
    g = new THREE.BoxGeometry(1, 1, 1, ...n),
    p = g.attributes.position,
    m = g.attributes.normal,
    size = [w, h, d],
    v = V(0, 0, 0),
    q = V(0, 0, 0);
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    ['x', 'y', 'z'].forEach((a, k) => {
      const j = Math.round((v[a] + 0.5) * n[k]),
        half = size[k] / 2,
        s = j === 0 ? -half : j === n[k] ? half : j === 1 ? -half + r : j === n[k] - 1 ? half - r : -half + r + ((j - 1) / (n[k] - 2)) * (size[k] - 2 * r);
      v[a] = s;
      q[a] = Math.max(-half + r, Math.min(half - r, s));
    });
    const out = v.clone().sub(q);
    if (out.lengthSq() > 1e-9) {
      out.normalize();
      v.copy(q).addScaledVector(out, r);
      m.setXYZ(i, out.x, out.y, out.z);
    }
    p.setXYZ(i, v.x, v.y, v.z);
  }
  return g;
}
/** A rod between two points, round at both ends. */
const rod = (a, b, r, color, r2 = r) => {
  const d = b.clone().sub(a),
    l = d.length(),
    q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize()),
    m = new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), q, V(1, 1, 1));
  return [part(cyl(r2, r, l, 14, 1), color).applyMatrix4(m), part(ball(r, 14, 10), color, { at: a.toArray() }), part(ball(r2, 14, 10), color, { at: b.toArray() })];
};
const disc = (r, h, n = 28, rings = 5) => {
  const pts = [];
  for (let i = 0; i <= rings; i++) pts.push(new THREE.Vector2((i / rings) * (r - 0.03), -h / 2));
  pts.push(new THREE.Vector2(r, -h / 2 + 0.03), new THREE.Vector2(r, h / 2 - 0.03));
  for (let i = rings; i >= 0; i--) pts.push(new THREE.Vector2((i / rings) * (r - 0.03), h / 2));
  return new THREE.LatheGeometry(pts, n);
};
/** Extruded outline, cut fine enough to be painted; the outline is given as points. */
function plate(points, depth, step = 0.13) {
  const s = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y))),
    g = new THREE.ExtrudeGeometry(s, { depth: depth - 0.06, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 2, curveSegments: 6 }).translate(0, 0, -depth / 2 + 0.03);
  return split(split(split(g, step * 2), step * 2), step * 2);
}
/** Cuts long triangles in half until every side is short. */
function split(g, long) {
  const src = g.index ? g.toNonIndexed() : g,
    p = src.attributes.position,
    n = src.attributes.normal,
    out = [],
    nor = [];
  const add = (a, b, c, na, nb, nc, d) => {
    const l = [a.distanceTo(b), b.distanceTo(c), c.distanceTo(a)],
      m = Math.max(...l);
    if (m < long || d > 7) {
      for (const v of [a, b, c]) out.push(v.x, v.y, v.z);
      for (const v of [na, nb, nc]) nor.push(v.x, v.y, v.z);
      return;
    }
    const mid = (u, v) => u.clone().add(v).multiplyScalar(0.5);
    if (m === l[0]) add(a, mid(a, b), c, na, mid(na, nb), nc, d + 1), add(mid(a, b), b, c, mid(na, nb), nb, nc, d + 1);
    else if (m === l[1]) add(a, b, mid(b, c), na, nb, mid(nb, nc), d + 1), add(a, mid(b, c), c, na, mid(nb, nc), nc, d + 1);
    else add(a, b, mid(a, c), na, nb, mid(na, nc), d + 1), add(mid(a, c), b, c, mid(na, nc), nb, nc, d + 1);
  };
  const v = (b, i) => V(0, 0, 0).fromBufferAttribute(b, i);
  for (let i = 0; i < p.count; i += 3) add(v(p, i), v(p, i + 1), v(p, i + 2), v(n, i), v(n, i + 1), v(n, i + 2), 0);
  const r = new THREE.BufferGeometry();
  r.setAttribute('position', new THREE.Float32BufferAttribute(out, 3));
  r.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  r.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((out.length / 3) * 2), 2));
  return r;
}
let seed = 0;
/** Lays the grain along the part. `along` is the axis it follows. */
export function woody(g, along = 'x') {
  const p = g.attributes.position,
    n = g.attributes.normal,
    uv = new Float32Array(p.count * 2),
    off = (seed = (seed + 0.37) % 1),
    k = 0.2;
  for (let i = 0; i < p.count; i++) {
    const c = { x: p.getX(i), y: p.getY(i), z: p.getZ(i) },
      m = { x: Math.abs(n.getX(i)), y: Math.abs(n.getY(i)), z: Math.abs(n.getZ(i)) },
      rest = ['x', 'y', 'z'].filter((a) => a !== along),
      side = m[along] > 0.8 ? [c[rest[0]] * 1.6, c[rest[1]] * 1.6] : m[rest[0]] > m[rest[1]] ? [c[rest[1]], c[along]] : [c[rest[0]], c[along]];
    uv[i * 2] = side[0] * k + off;
    uv[i * 2 + 1] = side[1] * k * 0.5 + off * 3;
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return g;
}

// ---------------------------------------------------------------- materials
const std = (o) => new THREE.MeshStandardMaterial({ vertexColors: true, ...o });
const roughMap = X.texture(X.rough, { repeat: [3, 3] }),
  grainMap = X.texture(X.grain, { color: true }),
  grainBump = X.texture(X.grain);
export const MAT = {
  steel: std({ metalness: 0.72, roughness: 0.42, roughnessMap: roughMap }),
  plain: std({ roughness: 0.62, bumpMap: roughMap, bumpScale: 0.25 }),
  leather: std({ roughness: 0.86, map: X.texture(X.leather, { color: true, repeat: [2, 2] }), bumpMap: X.texture(X.leather, { repeat: [2, 2] }), bumpScale: 1.4 }),
  cloth: std({ roughness: 1, bumpMap: X.texture(X.rough, { repeat: [8, 8] }), bumpScale: 0.6 }),
  sleeve: new THREE.MeshStandardMaterial({ roughness: 1, map: X.texture(X.plaid('#66231d', '#191514', '#a88a52'), { color: true, repeat: [2.4, 3] }) }),
  skin: std({ roughness: 0.58, bumpMap: X.texture(X.rough, { repeat: [5, 5] }), bumpScale: 0.12 }),
  glow: new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
};
export const wood = (color, o = {}) => new THREE.MeshStandardMaterial({ color, map: grainMap, bumpMap: grainBump, bumpScale: 0.7, roughness: 0.68, ...o });
/** Wood that takes paint: `aPaint` says how much each corner has. */
export function paintable(color) {
  const m = wood(color);
  m.userData.paint = { value: new THREE.Color('#8f2a20') };
  m.onBeforeCompile = (s) => {
    s.uniforms.uPaint = m.userData.paint;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aPaint; varying float vPaint;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvPaint = aPaint;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uPaint; varying float vPaint; float gone;')
      // The grain decides where the paint takes first, which makes brushed edges.
      .replace('#include <map_fragment>', 'vec4 bare = texture2D(map, vMapUv); gone = smoothstep(.3, .62, vPaint + (bare.r - .8) * .7);\ndiffuseColor.rgb = mix(diffuseColor.rgb * bare.rgb, uPaint * (.8 + bare.r * .25), gone);')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, .78, gone);');
  };
  return m;
}

// ---------------------------------------------------------------- hands in work gloves. The arm points to +z
const GLOVE = '#94663f',
  GLOVE2 = '#7d5433';
/** A fist around a handle that stands along y. For the right hand. */
function fist() {
  const out = [part(ball(0.27, 22, 16), GLOVE, { scale: [0.72, 1.12, 1.05], at: [0.15, 0, 0.2] }), part(ball(0.2, 16, 12), GLOVE, { scale: [0.8, 1.2, 0.9], at: [0.2, 0.02, 0.02] })];
  const R = [0.235, 0.245, 0.24, 0.22];
  [0.215, 0.07, -0.075, -0.21].forEach((y, i) => {
    const pts = [40, -28, -98, -170].map((a) => V(Math.cos((a * Math.PI) / 180) * R[i], y - (a < -90 ? 0.02 : 0), Math.sin((a * Math.PI) / 180) * R[i]));
    pts.slice(1).forEach((p, k) => out.push(rod(pts[k], p, 0.083 - k * 0.005 - (i === 3 ? 0.008 : 0), k === 2 ? GLOVE2 : GLOVE, 0.079 - k * 0.005 - (i === 3 ? 0.008 : 0))));
  });
  out.push(rod(V(0.02, 0.2, 0.3), V(-0.2, 0.3, 0.14), 0.1, GLOVE, 0.09), rod(V(-0.2, 0.3, 0.14), V(-0.22, 0.27, -0.1), 0.088, GLOVE2, 0.076));
  return [out, part(cyl(0.2, 0.17, 0.3, 20), GLOVE, { rotate: [Math.PI / 2, 0, 0], at: [0.13, 0, 0.5] })];
}
/** An open hand, palm down, fingers to -z. */
function open() {
  const out = [part(ball(0.3, 22, 14), GLOVE, { scale: [0.95, 0.42, 1.05], at: [0, 0.1, 0.05] })];
  [-0.205, -0.07, 0.07, 0.2].forEach((x, i) => {
    const l = [0.36, 0.42, 0.4, 0.3][i],
      a = V(x, 0.12, -0.18),
      b = V(x * 1.18, 0.13, -0.18 - l * 0.55),
      c = V(x * 1.26, 0.05, -0.18 - l);
    out.push(rod(a, b, 0.083, GLOVE, 0.078), rod(b, c, 0.078, GLOVE2, 0.066));
  });
  out.push(rod(V(0.2, 0.08, 0.12), V(0.4, 0.07, -0.05), 0.095, GLOVE, 0.085), rod(V(0.4, 0.07, -0.05), V(0.43, 0.04, -0.24), 0.083, GLOVE2, 0.07));
  return [out, part(cyl(0.2, 0.2, 0.3, 20), GLOVE, { rotate: [Math.PI / 2, 0, 0], scale: [1, 0.85, 1], at: [0, 0.1, 0.36] })];
}
const cuff = (x, y, z) => [part(cyl(0.27, 0.21, 0.3, 22), GLOVE2, { rotate: [Math.PI / 2, 0, 0], at: [x, y, z] }), part(new THREE.TorusGeometry(0.265, 0.022, 8, 24), '#6d4526', { at: [x, y, z + 0.14] })];
const sleeve = (x, y, z) => {
  const pts = [[0.24, 0], [0.295, 0.02], [0.3, 0.2], [0.28, 0.24], [0.33, 0.6], [0.35, 1.1], [0.4, 1.8], [0.44, 4.2]].map(([r, l]) => new THREE.Vector2(r, l));
  return new THREE.LatheGeometry(pts, 24).rotateX(Math.PI / 2).translate(x, y, z);
};
export function hand(kind, left = false) {
  const g = new THREE.Group(),
    // The arm turns at the wrist, so it can always come from the corner of the screen.
    arm = new THREE.Group(),
    [bits, wrist] = kind === 'fist' ? fist() : open(),
    [x, y, z] = kind === 'fist' ? [0.13, 0, 0.42] : [0, 0.1, 0.3];
  arm.position.set(left ? -x : x, y, z);
  g.add(arm);
  g.userData.arm = arm;
  for (const [geo, m, to] of [[merge(bits), MAT.leather, g], [merge([part(ball(0.2, 18, 12), GLOVE), wrist.translate(-x, -y, -z), cuff(0, 0, 0.3)]), MAT.leather, arm], [sleeve(0, 0, 0.42).toNonIndexed(), MAT.sleeve, arm]]) {
    const o = new THREE.Mesh(left ? mirror(geo) : geo, m);
    o.castShadow = o.receiveShadow = true;
    o.frustumCulled = false;
    to.add(o);
  }
  return g;
}

// ---------------------------------------------------------------- tools. The grip is at the middle, along y, unless a comment says otherwise
const steel = '#c9ced6',
  dark = '#26272b',
  oak = '#8a5a33';
const kit = (o) => {
  const g = new THREE.Group();
  for (const [m, parts] of Object.entries(o)) {
    if (!parts.length) continue;
    const mat = m === 'wood' ? wood('#9a6237', { roughness: 0.45 }) : MAT[m],
      list = m === 'wood' ? parts.flat(Infinity).map((p) => woody(p, 'z')) : parts,
      mesh = new THREE.Mesh(merge(list), mat);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    g.add(mesh);
  }
  return g;
};
const flat = (pts, d) => new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(([a, b]) => new THREE.Vector2(a, b))), { depth: d, bevelEnabled: false });
export const TOOL = {
  /** The blade points to -z, the teeth down; they end 0.42 below the grip. */
  saw() {
    const teeth = Array.from({ length: 45 }, (_, i) => [0.25 + i * 0.066, -0.42 + (i % 2) * 0.045]),
      blade = flat([[0.2, 0.32], [0.2, -0.38], ...teeth, [3.2, -0.1], [3.15, 0.02]], 0.02).rotateY(Math.PI / 2).translate(-0.01, 0, 0);
    return kit({ steel: [part(blade, '#b9bfc8'), ...[[0.2, 0.28], [-0.2, 0.34]].map(([y, z]) => part(cyl(0.045, 0.045, 0.16, 14), '#c9a24a', { rotate: [0, 0, Math.PI / 2], at: [0, y, -z] }))], wood: [part(box(0.13, 0.78, 0.2, 0.06, 0.3), oak, { rotate: [0.12, 0, 0], at: [0, 0, 0.02] }), part(box(0.13, 0.2, 0.42, 0.06, 0.3), oak, { at: [0, 0.34, -0.17] }), part(box(0.13, 0.17, 0.4, 0.06, 0.3), oak, { at: [0, -0.33, -0.18] })] });
  },
  /** Slides on y = -0.42. */
  plane() {
    return kit({ wood: [part(box(0.13, 0.62, 0.17, 0.06, 0.3), oak, { rotate: [0.25, 0, 0], at: [0, 0, 0.02] }), part(ball(0.15, 18, 12), oak, { scale: [1, 0.95, 1], at: [0, 0.02, -1.25] }), part(cyl(0.06, 0.1, 0.2, 14), oak, { at: [0, -0.15, -1.25] })], steel: [part(box(0.62, 0.05, 2.15, 0.02, 0.6), '#a9aeb6', { at: [0, -0.4, -0.55] }), ...pair((k) => part(flat([[-0.5, -0.4], [1.55, -0.4], [1.3, -0.25], [0.75, 0], [0.3, 0], [-0.2, -0.28]], 0.035).rotateY(Math.PI / 2).translate(k * 0.29 - 0.017, 0, 0), '#6b2f26')), part(box(0.46, 0.72, 0.04, 0.015, 0.4), steel, { rotate: [-0.75, 0, 0], at: [0, -0.02, -0.5] }), part(cyl(0.07, 0.07, 0.06, 16), '#c9a24a', { rotate: [0.8, 0, 0], at: [0, 0.03, -0.45] })] });
  },
  /** A block under the open hand; it slides on y = -0.22. */
  sand() {
    return kit({ cloth: [part(box(0.74, 0.07, 1.02, 0.02, 0.4), '#4a3a30', { at: [0, -0.185, -0.12] })], plain: [part(box(0.72, 0.2, 1, 0.05, 0.4), '#a8743a', { at: [0, -0.06, -0.12] })] });
  },
  /** The head is at the top, 1.75 from the grip, and strikes towards -z. */
  hammer() {
    return kit({ wood: [part(new THREE.LatheGeometry([[0, -0.52], [0.11, -0.5], [0.125, -0.2], [0.1, 0.25], [0.085, 0.8], [0.09, 1.85], [0, 1.86]].map((p) => new THREE.Vector2(...p)), 16), oak, { scale: [0.85, 1, 1.15] })], steel: [part(box(0.27, 0.27, 0.42, 0.04, 0.3), '#8d929b', { at: [0, 1.75, -0.02] }), part(cyl(0.17, 0.15, 0.24, 22), '#a3a8b0', { rotate: [Math.PI / 2, 0, 0], at: [0, 1.75, -0.33] }), part(cyl(0.185, 0.185, 0.07, 22), '#c5cad2', { rotate: [Math.PI / 2, 0, 0], at: [0, 1.75, -0.47] }), ...pair((k) => part(flat([[0, 0.13], [0.62, -0.16], [0.6, -0.2], [0, -0.1]], 0.09), '#8d929b', { rotate: [0, -Math.PI / 2 + k * 0.13, 0], at: [k * 0.075 + 0.04, 1.75, 0.15] }))] });
  },
  /** The bit points to -z; its tip is at z = -2.2, y = 0.42. */
  drill() {
    const y = 0.42,
      twist = Array.from({ length: 26 }, (_, i) => part(box(0.1, 0.03, 0.03, 0.008, 0.2), '#b4bac3', { rotate: [0, 0, i * 0.55], at: [0, y, -1.4 - i * 0.03] }));
    return kit({ plain: [part(cyl(0.29, 0.31, 1.0, 24), '#2b3a44', { rotate: [Math.PI / 2, 0, 0], at: [0, y, -0.12] }), part(ball(0.31, 22, 12), dark, { scale: [1, 1, 0.55], at: [0, y, 0.38] }), part(box(0.27, 0.85, 0.34, 0.1, 0.4), '#2b3a44', { at: [0, -0.02, 0.02] }), part(box(0.48, 0.3, 0.72, 0.07, 0.4), dark, { at: [0, -0.55, 0] }), part(cyl(0.24, 0.29, 0.2, 24), '#c77a1e', { rotate: [Math.PI / 2, 0, 0], at: [0, y, -0.7] }), part(box(0.1, 0.18, 0.1, 0.03, 0.2), '#c77a1e', { at: [0, 0.14, -0.2] }), ...pair((k) => part(box(0.02, 0.16, 0.5, 0.008, 0.4), '#c77a1e', { at: [k * 0.305, y, -0.1] }))], steel: [part(cyl(0.1, 0.19, 0.42, 20), '#6b7079', { rotate: [-Math.PI / 2, 0, 0], at: [0, y, -0.98] }), part(cyl(0.05, 0.05, 1.05, 12), '#9ba1aa', { rotate: [Math.PI / 2, 0, 0], at: [0, y, -1.65] }), twist] });
  },
  /** The tip is at the top, 2.3 above the grip. */
  chisel() {
    return kit({ wood: [part(new THREE.LatheGeometry([[0, -0.75], [0.12, -0.72], [0.14, -0.4], [0.1, 0.1], [0.13, 0.5], [0.08, 0.62], [0, 0.64]].map((p) => new THREE.Vector2(...p)), 18), oak)], steel: [part(cyl(0.09, 0.1, 0.16, 18), '#c9a24a', { at: [0, 0.62, 0] }), part(box(0.17, 1.55, 0.08, 0.02, 0.5), '#aeb4bd', { at: [0, 1.42, 0] }), part(flat([[-0.085, 0], [0.085, 0], [0.05, 0.16], [0, 0.2], [-0.05, 0.16]], 0.05), '#dfe4ea', { at: [0, 2.13, -0.025] })] });
  },
  /** Held like a stick: the tip is 1.25 below the grip. */
  burn() {
    return kit({ plain: [part(cyl(0.11, 0.13, 1.0, 18), '#2d2a29', { at: [0, 0.1, 0] }), part(cyl(0.15, 0.15, 0.07, 18), '#b07a2a', { at: [0, -0.42, 0] })], steel: [part(cyl(0.05, 0.07, 0.5, 14), '#9ba1aa', { at: [0, -0.7, 0] })], glow: [part(new THREE.ConeGeometry(0.055, 0.32, 14), '#ff7a2a', { rotate: [Math.PI, 0, 0], at: [0, -1.09, 0] })] });
  },
  /** A brush: the ends of the hairs are 1.35 below the grip. */
  paint() {
    return kit({ wood: [part(new THREE.LatheGeometry([[0, -0.5], [0.1, -0.48], [0.08, -0.1], [0.11, 0.3], [0.07, 0.75], [0, 0.78]].map((p) => new THREE.Vector2(...p)), 16), oak)], steel: [part(box(0.56, 0.24, 0.16, 0.03, 0.3), '#c9a24a', { at: [0, -0.6, 0] })] });
  },
  bristles: () => box(0.54, 0.62, 0.13, 0.05, 0.12).translate(0, -1.02, 0).toNonIndexed(),
};
export const nail = () => {
  const m = new THREE.Mesh(merge([part(cyl(0.03, 0.03, 0.72, 10), '#a5abb4', { at: [0, 0.36, 0] }), part(cyl(0.085, 0.085, 0.035, 16), '#c5cad2', { at: [0, 0.73, 0] })]), MAT.steel);
  m.castShadow = true;
  return m;
};
/** A long curl of wood, 1 unit wide. */
export function curl() {
  const n = 46,
    p = [],
    idx = [];
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * 11,
      r = 0.1 + (i / n) * 0.13;
    for (const x of [-0.3, 0.3]) p.push(x * (1 - (i / n) * 0.5) + a * 0.05 - 0.27 + Math.sin(a * 5) * 0.012, 0.3 + Math.sin(a) * r, Math.cos(a) * r);
    if (i) idx.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2 - 1, i * 2 + 1, i * 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// ---------------------------------------------------------------- customers
const G = (x, y, z, a, b, c, w) => Math.exp(-(((x - a) / w[0]) ** 2) - ((y - b) / w[1]) ** 2 - ((z - c) / w[2]) ** 2);
/** A head made from a ball: jaw, cheeks, nose, eye sockets and lips are pushed in and out. */
function shape(v, o) {
  const { x, y, z } = v,
    low = Math.max(0, -y - 0.05);
  let a = x * (0.77 + low * (o.slim ? -0.06 : 0.1)),
    b = y * 1.04,
    c = z * 0.9 + (z > 0 ? -low * 0.1 : low * 0.32);
  const nose = G(x, y, z, 0, -0.1, 1, [0.13, 0.17, 0.5]),
    bridge = G(x, y, z, 0, 0.12, 1, [0.09, 0.2, 0.5]),
    tip = G(x, y, z, 0, -0.17, 1, [0.12, 0.09, 0.5]),
    eye = G(x, y, z, 0.33, 0.12, 0.9, [0.17, 0.12, 0.4]) + G(x, y, z, -0.33, 0.12, 0.9, [0.17, 0.12, 0.4]),
    brow = G(x, y, z, 0, 0.32, 0.95, [0.5, 0.08, 0.5]),
    cheek = G(x, y, z, 0.42, -0.18, 0.8, [0.2, 0.18, 0.4]) + G(x, y, z, -0.42, -0.18, 0.8, [0.2, 0.18, 0.4]),
    lip = G(x, y, z, 0, -0.42, 0.9, [0.2, 0.075, 0.4]) - 0.6 * G(x, y, z, 0, -0.43, 0.9, [0.24, 0.018, 0.4]),
    chin = G(x, y, z, 0, -0.72, 0.7, [0.24, 0.17, 0.5]);
  c += nose * 0.12 * o.nose + bridge * 0.07 + tip * 0.09 * o.nose - eye * 0.11 + brow * 0.045 + cheek * 0.035 + lip * 0.06 + chin * 0.06;
  return v.set(a, b, c);
}
const headBall = (n = 96, m = 90) => new THREE.SphereGeometry(1, n, m).rotateY(-Math.PI / 2);
// Where hair grows: above zero, and thicker the further from the edge.
const HAIR = {
    short: (x, y, z) => y - 0.5 + Math.max(0, -z) * 0.95 + (Math.abs(x) > 0.75 ? 0.28 : 0),
    curly: (x, y, z) => y - 0.46 + Math.max(0, 0.1 - z) * 1.05,
    long: (x, y, z) => Math.max(y - 0.55 + Math.abs(x) * 0.25 + Math.max(0, 0.35 - z) * 2.3, Math.min(0.2 - z, y + 0.95)),
    bun: (x, y, z) => y - 0.55 + Math.abs(x) * 0.2 + Math.max(0, 0.15 - z) * 1.3,
    bald: (x, y, z) => Math.min(0.2 - z, y + 0.35, 0.3 - y, Math.abs(x) - z - 0.55),
  },
  BEARD = (x, y, z) => Math.min(z + 0.02, Math.abs(x) * 0.5 - 0.31 - y, Math.max(Math.abs(y + 0.43) - 0.05, Math.abs(x) - 0.22) * 1.5);
const SKINS = ['#e0ac84', '#c98d63', '#a4693f', '#7a4a2e', '#ecc09c', '#5c3825'],
  HAIRS = ['#2a1c14', '#5a3a22', '#8a5a2e', '#1a1614', '#9a9690', '#d0c8bc', '#6b2f1a'],
  SHIRTS = ['#3a5a6b', '#6b3a34', '#4a5a3a', '#8a7a52', '#4a4258', '#2f3f4a', '#6a4a32', '#6a6a68'];
/** Customer number `n`. Returns a group with `head`, `eyes` and `lids` to move. */
export function person(n) {
  let r = ((n * 48611 + 5) * 7919) % 2147483647;
  const rand = () => (r = (r * 16807) % 2147483647) / 2147483647,
    pick = (l) => l[Math.floor(rand() * l.length)];
  rand(), rand();
  const skin = pick(SKINS),
    grey = rand() < 0.25,
    hair = grey ? pick(['#9a9690', '#d0c8bc']) : pick(HAIRS.slice(0, 4)),
    style = pick(['short', 'short', 'curly', 'long', 'long', 'bun', 'curly', 'bald']),
    beard = (style === 'short' || style === 'bald') && rand() < 0.55,
    look = pick(['#4a3220', '#3f5a4a', '#3a5570', '#2e2018']),
    shirt = pick(SHIRTS),
    o = { nose: 0.75 + rand() * 0.6, slim: style === 'long' || style === 'bun' },
    wide = o.slim ? 0.88 : 1,
    group = new THREE.Group(),
    head = new THREE.Group(),
    red = new THREE.Color('#a8402f'),
    base = new THREE.Color(skin),
    shade = new THREE.Color(),
    add = (g, m, to) => {
      const x = new THREE.Mesh(g, m);
      x.castShadow = x.receiveShadow = true;
      to.add(x);
      return x;
    };
  // Head
  const hg = headBall(),
    p = hg.attributes.position,
    col = new Float32Array(p.count * 3),
    v = V(0, 0, 0);
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const { x, y, z } = v,
      blush = (G(x, y, z, 0.45, -0.18, 0.8, [0.2, 0.17, 0.4]) + G(x, y, z, -0.45, -0.18, 0.8, [0.2, 0.17, 0.4]) + G(x, y, z, 0, -0.16, 1, [0.12, 0.1, 0.4])) * 0.24,
      lips = G(x, y, z, 0, -0.42, 0.9, [0.21, 0.06, 0.4]) * 0.55;
    shade.copy(base).lerp(red, Math.min(0.7, blush + (lips > 0.12 ? lips : 0)));
    if (z > 0.6 && Math.abs(y + 0.43 - x * x * 0.7) < 0.03 && Math.abs(x) < 0.27) shade.multiplyScalar(0.3); // the mouth
    if (beard && y < -0.26 + Math.abs(x) * 0.25 && z > -0.2) shade.lerp(new THREE.Color(hair), 0.45);
    shade.toArray(col, i * 3);
    shape(v, o);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  hg.setAttribute('color', new THREE.BufferAttribute(col, 3));
  hg.computeVertexNormals();
  add(hg, MAT.skin, head);
  add(merge(pair((k) => part(ball(0.2, 14, 12), skin, { scale: [0.35, 0.95, 0.62], rotate: [0, k * 0.35, 0], at: [k * 0.76, 0.02, -0.08] }))), MAT.skin, head);
  // Eyes
  const eyes = new THREE.Group();
  eyes.position.set(0, 0.125, 0.665);
  add(merge(pair((k) => part(ball(0.135, 20, 16), '#e4dccf', { at: [k * 0.262, 0, 0] }))), MAT.skin, eyes);
  const iris = add(merge(pair((k) => [part(new THREE.CircleGeometry(0.07, 22), look, { at: [k * 0.262, 0, 0.131] }), part(new THREE.CircleGeometry(0.037, 16), '#080706', { at: [k * 0.262, 0, 0.134] }), part(new THREE.CircleGeometry(0.014, 10), '#ffffff', { at: [k * 0.262 - 0.025, 0.028, 0.137] })])), std({ roughness: 0.15 }), eyes);
  iris.castShadow = false;
  const lids = add(merge(pair((k) => part(new THREE.SphereGeometry(0.146, 20, 12, 0, 6.2832, 0, Math.PI / 2), skin, { at: [k * 0.262, 0, 0] }))), MAT.skin, eyes);
  head.add(eyes);
  // Hair: the same head, a little larger, only where hair grows
  const shell = (grows, out, color, curls = 0) => {
      const g = headBall(80, 64),
        q = g.attributes.position,
        d = [];
      for (let i = 0; i < q.count; i++) {
        v.fromBufferAttribute(q, i);
        const { x, y, z } = v,
          strands = Math.sin(Math.atan2(x, z) * 30 + y * 5) * 0.012 + (X.noise(x * 5 + 20, y * 3 + 20) - 0.5) * 0.04 + X.noise(x * 7 + 40, y * 7 + 40 + z * 5) * curls;
        d[i] = grows(x, y, z);
        const k = Math.max(0, Math.min(1, d[i] / 0.2));
        shape(v, { ...o, nose: 0.3 }).multiplyScalar(0.975 + (out + 0.025 + strands) * Math.sqrt(k * (2 - k)));
        q.setXYZ(i, v.x, v.y, v.z);
      }
      const idx = g.index.array;
      g.setIndex(Array.from({ length: idx.length / 3 }, (_, i) => [idx[i * 3], idx[i * 3 + 1], idx[i * 3 + 2]]).filter((t) => t.some((k) => d[k] > 0)).flat());
      g.computeVertexNormals();
      return part(g, color);
    },
    fur = [shell(HAIR[style], { bald: 0.025, curly: 0.09 }[style] ?? 0.075, hair, style === 'curly' ? 0.16 : 0)];
  if (beard) fur.push(shell(BEARD, 0.05, hair));
  if (style === 'bun') fur.push(part(ball(0.34, 18, 14), hair, { at: [0, 0.78, -0.62] }));
  if (style === 'long') fur.push(part(ball(0.62, 20, 16), hair, { scale: [1.12, 1.35, 0.55], at: [0, -0.55, -0.5] }));
  fur.push(...pair((k) => part(box(0.24, 0.045, 0.06, 0.02, 0.1), hair, { rotate: [0, k * 0.28, -k * 0.1], at: [k * 0.27, 0.32, 0.8] })));
  add(merge(fur.map((g) => (g.attributes.uv && g.deleteAttribute('uv'), g))), std({ roughness: 0.78 }), head);
  if (rand() < 0.3) add(merge([...pair((k) => part(new THREE.TorusGeometry(0.17, 0.016, 8, 28), dark, { scale: [1, 0.85, 1], at: [k * 0.262, 0.11, 0.86] })), part(cyl(0.014, 0.014, 0.18, 8), dark, { rotate: [0, 0, Math.PI / 2], at: [0, 0.13, 0.87] })]), MAT.plain, head);
  head.position.y = 2.97;
  head.scale.setScalar(0.79);
  group.add(head);
  // Body
  const torso = [[0, -1.2], [0.92, -1.2], [0.86, -0.4], [0.92, 0.5], [1.02, 1.1], [0.98, 1.4], [0.76, 1.68], [0.5, 1.84], [0.36, 1.95], [0.3, 2.05], [0, 2.05]].map(([a, b]) => new THREE.Vector2(a * wide, b)),
    collar = pick(['#d9d2c4', '#2a2624', shirt]),
    arms = pair((k) => [rod(V(k * 0.9 * wide, 1.3, 0), V(k * 1.14 * wide, 0.35, 0.12), 0.31, shirt, 0.25), rod(V(k * 1.14 * wide, 0.35, 0.12), V(k * 0.72 * wide, 0.05, 1.02), 0.25, shirt, 0.19)]);
  add(merge([part(new THREE.LatheGeometry(torso, 36), shirt, { scale: [1, 1, 0.62] }), arms, part(new THREE.TorusGeometry(0.35 * wide, 0.085, 10, 28), collar, { rotate: [Math.PI / 2 + 0.25, 0, 0], at: [0, 1.95, 0.02] }), ...(rand() < 0.5 ? [0.2, 0.7, 1.2, 1.65].map((y) => part(cyl(0.035, 0.035, 0.03, 12), '#cfc6b4', { rotate: [Math.PI / 2, 0, 0], at: [0, y, 0.6 * (y > 1.5 ? 0.82 : 0.99) * wide] })) : [])]), MAT.cloth, group);
  add(merge([part(cyl(0.27, 0.33, 0.6, 22), skin, { at: [0, 2.3, -0.02] }), ...pair((k) => [part(ball(0.17, 16, 12), skin, { scale: [0.85, 0.62, 1.15], at: [k * 0.68 * wide, 0.05, 1.16] }), ...[0, 1, 2, 3].map((i) => rod(V(k * (0.6 + i * 0.055) * wide, 0.05, 1.28), V(k * (0.5 + i * 0.055) * wide, 0, 1.46), 0.042, skin))])]), MAT.skin, group);
  group.userData = { head, eyes, lids, iris };
  return group;
}

// ---------------------------------------------------------------- things to build
/** Turns the profile of the lathe (radius from left to right) into a solid, standing along y. */
const turned = (r, h, k = 1) => new THREE.LatheGeometry([[0, 0], ...Array.from(r, (v, i) => [v * k, (i / (r.length - 1)) * h]), [0, h]].map((p) => new THREE.Vector2(...p)), 30);
const ideal = (s) => Array.from({ length: 40 }, (_, i) => SHAPES[s](i / 39));
const ring = (n, f) => Array.from({ length: n }, (_, i) => f((i / n) * 6.2832, i));
/** One finished product, standing on y = 0. `r` is the turned piece, `art` the drawing that was burned in. */
export function product(id, { r, art, color = '#c99a5e' } = {}) {
  const w = [], // takes paint
    bare = [], // stays wood
    metal = [],
    other = [],
    soft = [],
    bright = [],
    P = (g, o = {}, along = 'x') => {
      w.push(woody(part(g, '#ffffff', {}), along).applyMatrix4(pose(o)));
    },
    N = (g, o = {}, along = 'x', c = '#ffffff') => bare.push(woody(part(g, c, {}), along).applyMatrix4(pose(o))),
    pose = ({ at = [0, 0, 0], rotate = [0, 0, 0], scale = [1, 1, 1] }) => new THREE.Matrix4().compose(V(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rotate)), V(...scale)),
    M = (g, c, o) => metal.push(part(g, c, o)),
    O = (g, c, o) => other.push(part(g, c, o));
  let decal = null;
  const pi = Math.PI;
  ({
    birdhouse() {
      P(box(1.5, 0.12, 1.4), { at: [0, 0.06, 0] });
      P(plate([[-0.6, 0], [0.6, 0], [0.6, 1.05], [0, 1.68], [-0.6, 1.05]], 1.05), { at: [0, 0.12, 0] }, 'y');
      for (const k of [-1, 1]) P(box(1.14, 0.11, 1.5), { at: [k * 0.42, 1.5, 0], rotate: [0, 0, -k * 0.81] }, 'z');
      O(cyl(0.21, 0.21, 0.06, 26), '#120d0a', { rotate: [pi / 2, 0, 0], at: [0, 0.95, 0.52] });
      N(new THREE.TorusGeometry(0.22, 0.04, 10, 28), { at: [0, 0.95, 0.54] });
      N(cyl(0.05, 0.05, 0.4, 12), { rotate: [pi / 2, 0, 0], at: [0, 0.55, 0.7] }, 'z');
    },
    board() {
      const pts = Array.from({ length: 24 }, (_, i) => {
        const a = (i / 24) * 2 * pi,
          e = 0.32;
        return [Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** e * 1.05, Math.sign(Math.sin(a)) * Math.abs(Math.sin(a)) ** e * 1.15 + 1.2];
      });
      N(plate(pts, 0.17), { rotate: [-0.13, 0, 0] }, 'y');
      N(box(0.5, 0.55, 0.17, 0.05), { at: [0, 2.5, -0.33], rotate: [-0.13, 0, 0] }, 'y');
      O(cyl(0.09, 0.09, 0.2, 20), '#120d0a', { rotate: [pi / 2 - 0.13, 0, 0], at: [0, 2.56, -0.335] });
      decal = { size: 1.55, at: [0, 1.18, -0.058], rotate: [-0.13, 0, 0] };
    },
    bat() {
      P(turned(r || ideal('bat'), 3.3, 0.72), { rotate: [0, 0, -pi / 2 + 0.1], at: [-1.6, 0.42, 0] }, 'y');
      for (const [x, y] of [[-0.95, 0.24], [0.95, 0.3]]) N(box(0.16, y * 2 - 0.12, 0.7, 0.04), { at: [x, y / 2, 0] }, 'z');
      soft.push(part(cyl(0.2, 0.2, 0.9, 20), '#2a2522', { rotate: [0, 0, -pi / 2 + 0.1], at: [-1.05, 0.475, 0], scale: [1, 1, 1] }));
    },
    car() {
      P(plate([[-1.25, 0.25], [1.25, 0.25], [1.3, 0.6], [0.72, 0.72], [0.42, 1.18], [-0.42, 1.2], [-0.72, 0.8], [-1.28, 0.72]], 1.0));
      for (const x of [-0.75, 0.78]) for (const z of [-0.6, 0.6]) (N(disc(0.33, 0.2), { rotate: [pi / 2, 0, 0], at: [x, 0.33, z] }, 'y'), M(cyl(0.07, 0.07, 0.24, 14), '#b5bac2', { rotate: [pi / 2, 0, 0], at: [x, 0.33, z] }));
      for (const z of [-0.52, 0.52]) O(box(0.7, 0.26, 0.03, 0.01), '#141a20', { at: [0, 0.94, z] });
      for (const z of [-0.3, 0.3]) M(ball(0.09, 14, 10), '#e8d8a0', { at: [1.31, 0.5, z] });
    },
    stool() {
      P(disc(0.98, 0.2), { at: [0, 2.0, 0] }, 'x');
      ring(3, (a) => P(turned(r || ideal('leg'), 1.98, 0.42), { rotate: [Math.cos(a) * -0.2, 0, Math.sin(a) * 0.2], at: [Math.sin(a) * 0.98, 0, Math.cos(a) * 0.98] }, 'y'));
      N(new THREE.TorusGeometry(0.76, 0.05, 10, 40), { rotate: [pi / 2, 0, 0], at: [0, 0.75, 0] });
    },
    sign() {
      N(box(0.2, 3, 0.2), { at: [-1.5, 1.5, 0] }, 'y');
      N(box(3, 0.18, 0.18), { at: [-0.1, 2.85, 0] });
      N(box(1, 0.14, 1), { at: [-1.5, 0.07, 0] });
      N(plate([[-1.15, 0.65], [-0.8, 0.45], [0.8, 0.45], [1.15, 0.65], [1.15, 1.95], [0.8, 2.12], [-0.8, 2.12], [-1.15, 1.95]], 0.16), { at: [0.15, 0, 0] });
      for (const x of [-0.6, 0.9]) for (let i = 0; i < 5; i++) M(new THREE.TorusGeometry(0.065, 0.017, 8, 16), '#8d929b', { rotate: [0, (i % 2) * 1.57, 0], at: [x, 2.18 + i * 0.13, 0] });
      decal = { size: 1.35, at: [0.15, 1.28, 0.086] };
    },
    crate() {
      for (const x of [-1.1, 1.1]) for (const z of [-0.72, 0.72]) N(box(0.14, 1.3, 0.14, 0.02), { at: [x, 0.65, z] }, 'y');
      N(box(2.3, 0.1, 1.5), { at: [0, 0.08, 0] });
      for (const y of [0.25, 0.66, 1.07]) {
        for (const z of [-0.82, 0.82]) N(box(2.44, 0.36, 0.08, 0.02), { at: [0, y, z] });
        for (const x of [-1.2, 1.2]) N(box(0.08, 0.36, 1.6, 0.02), { at: [x, y, 0] }, 'z');
      }
      ring(17, (a, i) => O(ball(0.27, 18, 14), i % 4 ? '#8f2420' : '#6f7a2a', { scale: [1, 0.92, 1], at: [((i % 6) - 2.5) * 0.37, 1.13 + (i % 3) * 0.05, (Math.floor(i / 6) - 1) * 0.46] }));
      decal = { size: 1.12, at: [0, 0.66, 0.868] };
    },
    lamp() {
      P(turned(r || ideal('lamp'), 1.75, 0.95), {}, 'y');
      M(cyl(0.05, 0.05, 0.5, 12), '#c9a24a', { at: [0, 1.95, 0] });
      bright.push(part(cyl(0.62, 0.98, 1.05, 32, 1).toNonIndexed(), '#ffd9a0', { at: [0, 2.55, 0] }));
      soft.push(part(new THREE.TorusGeometry(0.62, 0.025, 8, 32), '#7a6a50', { rotate: [pi / 2, 0, 0], at: [0, 3.07, 0] }), part(new THREE.TorusGeometry(0.98, 0.025, 8, 32), '#7a6a50', { rotate: [pi / 2, 0, 0], at: [0, 2.03, 0] }));
    },
    skateboard() {
      const g = box(3.3, 0.12, 0.95, 0.05),
        p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i),
          e = Math.max(0, Math.abs(x) - 1.05);
        p.setY(i, p.getY(i) + e * 0.42);
        p.setZ(i, p.getZ(i) * Math.sqrt(Math.max(0.08, 1 - (Math.max(0, Math.abs(x) - 1.12) / 0.56) ** 2)));
      }
      g.computeVertexNormals();
      P(g, { at: [0, 0.62, 0], rotate: [0.35, 0, 0] });
      const tilt = new THREE.Matrix4().makeRotationX(0.35).setPosition(0, 0.62, 0);
      for (const x of [-0.95, 0.95]) {
        metal.push(part(box(0.34, 0.12, 0.3, 0.03), '#8d929b', { at: [x, -0.14, 0] }).applyMatrix4(tilt), part(cyl(0.05, 0.05, 1, 12), '#a5abb4', { rotate: [pi / 2, 0, 0], at: [x, -0.24, 0] }).applyMatrix4(tilt));
        for (const z of [-0.42, 0.42]) other.push(part(cyl(0.18, 0.18, 0.2, 24), '#d8cdb2', { rotate: [pi / 2, 0, 0], at: [x, -0.24, z] }).applyMatrix4(tilt));
      }
    },
    bowl() {
      const k = r || ideal('bowl'),
        out = Array.from(k, (v, i) => [v * 2.1, (i / (k.length - 1)) * 1.05]),
        inn = out.slice(8).reverse().map(([a, b]) => [Math.max(0, a - 0.14), Math.max(0.16, b)]);
      P(new THREE.LatheGeometry([[0, 0], ...out, ...inn, [0, 0.16]].map((p) => new THREE.Vector2(...p)), 40), {}, 'x');
      [['#8f2420', -0.42, 0.18], ['#c07a1a', 0.38, 0.28], ['#6f7a2a', 0.02, -0.4], ['#b0902a', 0.05, 0.3]].forEach(([c, x, z], i) => O(ball(0.36, 22, 16), c, { at: [x, 0.88 + (i === 3 ? 0.32 : 0), z] }));
    },
    ukulele() {
      const half = Array.from({ length: 22 }, (_, i) => {
          const t = i / 21;
          return [Math.sin(t * pi) ** 0.55 * (0.92 - 0.26 * t - 0.23 * Math.exp(-(((t - 0.6) / 0.13) ** 2))), t * 1.95];
        }),
        tilt = [-0.12, 0, 0];
      P(plate([...half, ...half.slice(1, -1).reverse().map(([a, b]) => [-a, b])], 0.42), { rotate: tilt }, 'y');
      const put = (y, z) => [0, y * 0.993 + z * 0.12, z * 0.993 - y * 0.12];
      N(box(0.27, 1.65, 0.14, 0.03), { at: put(2.55, 0.2), rotate: tilt }, 'y', '#8a7060');
      N(box(0.44, 0.52, 0.12, 0.04), { at: put(3.55, 0.17), rotate: tilt }, 'y', '#8a7060');
      N(box(0.62, 0.12, 0.09, 0.03), { at: put(0.5, 0.26), rotate: tilt }, 'x', '#7a5f50');
      O(cyl(0.25, 0.25, 0.02, 30), '#100b08', { rotate: [pi / 2 - 0.12, 0, 0], at: put(1.12, 0.215) });
      N(new THREE.TorusGeometry(0.27, 0.025, 8, 34), { rotate: tilt, at: put(1.12, 0.22) }, 'x', '#8a6a50');
      for (const x of [-0.09, -0.03, 0.03, 0.09]) M(cyl(0.008, 0.008, 3, 5), '#dfe4ea', { rotate: tilt, at: [x, ...put(1.98, 0.3).slice(1)] });
      for (const x of [-0.27, 0.27]) for (const y of [3.42, 3.68]) M(ball(0.055, 12, 8), '#c9a24a', { at: [x, ...put(y, 0.17).slice(1)] });
    },
    clock() {
      N(disc(1.32, 0.24, 48), { rotate: [pi / 2 - 0.1, 0, 0], at: [0, 1.36, 0] }, 'x');
      const put = (x, y, z) => [x, 1.36 + y * 0.995 + z * 0.1, z * 0.995 - y * 0.1];
      ring(12, (a, i) => M(box(i % 3 ? 0.05 : 0.09, i % 3 ? 0.14 : 0.24, 0.03, 0.01, 0.3), '#c9a24a', { rotate: [-0.1, 0, -a], at: put(Math.sin(a) * 1.12, Math.cos(a) * 1.12, 0.14) }));
      for (const [a, l, z] of [[-1.05, 0.62, 0.17], [1.05, 0.92, 0.2]]) M(box(0.07, l, 0.02, 0.008, 0.3), '#1c1a19', { rotate: [-0.1, 0, -a], at: put((Math.sin(a) * l) / 2, (Math.cos(a) * l) / 2, z) });
      M(cyl(0.09, 0.09, 0.1, 18), '#c9a24a', { rotate: [pi / 2 - 0.1, 0, 0], at: put(0, 0, 0.2) });
      decal = { size: 1.35, at: put(0, 0, 0.128), rotate: [-0.1, 0, 0] };
    },
    chest() {
      P(box(2.5, 1.15, 1.6), { at: [0, 0.6, 0] });
      const half = Array.from({ length: 15 }, (_, i) => [Math.cos((i / 14) * pi) * 0.82, Math.sin((i / 14) * pi) * 0.66]);
      P(plate(half, 2.56), { rotate: [0, pi / 2, 0], at: [0, 1.22, 0] }, 'z');
      for (const x of [-0.95, 0.95]) {
        M(box(0.2, 1.2, 1.68, 0.03, 0.5), '#6b665c', { at: [x, 0.6, 0] });
        M(new THREE.TorusGeometry(0.76, 0.1, 6, 24, pi), '#6b665c', { rotate: [0, pi / 2, 0], scale: [1, 0.86, 1], at: [x, 1.24, 0] });
      }
      M(box(0.42, 0.5, 0.12, 0.04), '#c9a24a', { at: [0, 1.18, 0.84] });
      O(cyl(0.06, 0.06, 0.05, 14), '#120d0a', { rotate: [pi / 2, 0, 0], at: [0, 1.14, 0.9] });
      decal = { size: 0.86, at: [0, 0.5, 0.808] };
    },
    horse() {
      for (const z of [-0.45, 0.45]) {
        P(plate([...Array.from({ length: 13 }, (_, i) => [(i / 12 - 0.5) * 3, ((i / 12 - 0.5) * 2) ** 2 * 0.42]), ...Array.from({ length: 13 }, (_, i) => [(0.5 - i / 12) * 2.8, ((i / 12 - 0.5) * 2) ** 2 * 0.42 + 0.2])], 0.14), { at: [0, 0.03, z] });
        for (const x of [-0.62, 0.62]) P(turned(r || ideal('leg'), 1.15, 0.3), { at: [x * 1.22, 0.18, z * 1.05], rotate: [z * 0.25, 0, x * 0.28] }, 'y');
      }
      P(box(1.75, 0.68, 0.72, 0.24), { at: [0, 1.5, 0] });
      P(plate([[0.5, 1.45], [1.0, 1.4], [1.12, 2.1], [1.62, 2.0], [1.78, 2.22], [1.3, 2.78], [1.02, 2.95], [0.72, 2.6]], 0.42), {}, 'y');
      N(cyl(0.055, 0.055, 1.05, 14), { rotate: [pi / 2, 0, 0], at: [1.0, 2.2, 0] }, 'z');
      for (const z of [-0.23, 0.23]) O(ball(0.06, 12, 10), '#120d0a', { at: [1.32, 2.45, z] });
      for (let i = 0; i < 8; i++) soft.push(rod(V(1.05 - i * 0.07, 2.95 - i * 0.19, 0), V(0.75 - i * 0.05, 2.72 - i * 0.19, 0.03), 0.075, '#3a281c', 0.05));
      for (let i = 0; i < 5; i++) soft.push(rod(V(-0.85, 1.7, (i - 2) * 0.05), V(-1.25, 1.05, (i - 2) * 0.09), 0.06, '#3a281c', 0.035));
      soft.push(part(box(0.75, 0.12, 0.78, 0.05), '#5a2a22', { at: [-0.1, 1.86, 0] }));
    },
  })[id]();
  const g = new THREE.Group(),
    put = (list, m) => {
      const flat = list.flat(Infinity);
      if (!flat.length) return null;
      const x = new THREE.Mesh(merge(flat), m);
      x.castShadow = x.receiveShadow = true;
      g.add(x);
      return x;
    },
    painted = put(w, paintable(color));
  if (painted) painted.geometry.setAttribute('aPaint', new THREE.BufferAttribute(new Float32Array(painted.geometry.attributes.position.count), 1));
  put(bare, wood(color, { vertexColors: true }));
  put(metal, MAT.steel);
  put(other, MAT.plain);
  put(soft, MAT.cloth);
  const lit = put(bright, new THREE.MeshStandardMaterial({ vertexColors: true, emissive: '#ffb45a', emissiveIntensity: 0.75, roughness: 1, side: THREE.DoubleSide }));
  if (lit) lit.castShadow = false;
  if (decal && art) {
    const d = new THREE.Mesh(new THREE.PlaneGeometry(decal.size, decal.size), new THREE.MeshStandardMaterial({ map: art, transparent: true, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -2 }));
    d.position.set(...decal.at);
    if (decal.rotate) d.rotation.set(...decal.rotate);
    d.receiveShadow = true;
    d.renderOrder = 2;
    g.add(d);
  }
  g.userData = { painted, art: decal };
  return g;
}

// ---------------------------------------------------------------- the piece on the lathe, along x
export function blank() {
  const n = 56,
    g = new THREE.CylinderGeometry(1, 1, 1, 40, n - 1, false).rotateZ(-Math.PI / 2);
  g.userData.n = n;
  return g;
}
/** Outlines for the saw: the board left and right of the cut, seen from above. */
export function halves(path) {
  const pts = path?.map((x, i) => [x, -2 + (i / (path.length - 1)) * 4]),
    cut = (p) => {
      const g = new THREE.ExtrudeGeometry(new THREE.Shape(p.map(([a, b]) => new THREE.Vector2(a, b))), { depth: 0.24, bevelEnabled: false }).rotateX(-Math.PI / 2),
        q = g.attributes.position,
        uv = g.attributes.uv;
      for (let i = 0; i < q.count; i++) uv.setXY(i, (q.getX(i) + 1.6) / 3.2, (2 - q.getZ(i)) / 4);
      return g;
    };
  if (!path) return [cut([[-1.6, -2], [1.6, -2], [1.6, 2], [-1.6, 2]])];
  return [cut([[-1.6, -2], ...pts.map(([a, b]) => [a - 0.012, b]), [-1.6, 2]]), cut([[1.6, 2], ...pts.map(([a, b]) => [a + 0.012, b]).reverse(), [1.6, -2]])];
}
export { LONG, lineAt };
