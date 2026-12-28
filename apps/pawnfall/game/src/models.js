// The fighters, their hands and weapons, and the arena. One unit is one metre.
// Fighters look towards +z with their left hand at +x. Every fighter is one
// skinned mesh: thirteen bones, one draw call.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { P, N, B, R, Q, K } from './core.js';
import * as X from './textures.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z),
  PI = Math.PI,
  smooth = (a, b, x) => {
    const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
  },
  ball = (r, w = 12, h = 9) => new THREE.SphereGeometry(r, w, h),
  cyl = (a, b, h, n = 12, open = false) => new THREE.CylinderGeometry(a, b, h, n, 1, open),
  cube = (w, h, d) => new THREE.BoxGeometry(w, h, d),
  lathe = (pts, n = 14) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), n),
  flat = (pts, d) => new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(([a, b]) => new THREE.Vector2(a, b))), { depth: d, bevelEnabled: false }),
  pair = (f) => [-1, 1].map(f);
/** Colours in the shape of a piece: 0 its own, 1 the cloth of the army, 2 its trim. */
export const CLOTH = { team: 1 },
  TRIM = { team: 2, metal: 0.7 },
  IRON = { metal: 0.85 },
  GLOW = { metal: 2 };
export function part(geometry, color = '#ffffff', { at, scale, rotate, team = 0, metal = 0 } = {}) {
  const g = geometry.index ? geometry.toNonIndexed() : geometry;
  if (scale) g.scale(...(Array.isArray(scale) ? scale : [scale, scale, scale]));
  if (rotate) g.rotateX(rotate[0]).rotateY(rotate[1]).rotateZ(rotate[2]);
  if (at) g.translate(...at);
  const c = new THREE.Color(color),
    n = g.attributes.position.count,
    colors = new Float32Array(n * 3),
    kind = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) {
    c.toArray(colors, i * 3);
    kind[i * 2] = team;
    kind[i * 2 + 1] = metal;
  }
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  g.setAttribute('aKind', new THREE.BufferAttribute(kind, 2));
  g.deleteAttribute('uv');
  return g;
}
export const merge = (p) => mergeGeometries(p.flat(Infinity));
const rod = (a, b, r, color, r2 = r, o = {}) => {
  const d = b.clone().sub(a),
    m = new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.clone().normalize()), V(1, 1, 1));
  return [part(cyl(r2, r, d.length(), 10, true), color, o).applyMatrix4(m), part(ball(r, 10, 8), color, { ...o, at: a.toArray() }), part(ball(r2, 10, 8), color, { ...o, at: b.toArray() })];
};

// ---------------------------------------------------------------- one material for everything that lives
const dirt = X.texture(X.rough);
/** Own colours, army colours, metal and glowing parts, a rim of light, and burning away. */
export function skin(team) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86, metalness: 0 });
  m.userData = { team, gone: { value: 0 }, rim: { value: new THREE.Color(0) } };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uCloth: team.cloth, uTrim: team.trim, uGone: m.userData.gone, uRim: m.userData.rim, uDirt: { value: dirt } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aKind; varying vec2 vKind; varying vec3 vBind;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvKind = aKind; vBind = position;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uCloth, uTrim, uRim; uniform float uGone; uniform sampler2D uDirt; varying vec2 vKind; varying vec3 vBind; float spot;')
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        spot = texture2D(uDirt, vBind.xy * 2.3 + vBind.zx * 1.7).r;
        float burn = (texture2D(uDirt, vBind.xy * 0.9 + vBind.zy * 0.6).r - .5) * 1.7 + (1.9 - vBind.y) * .12;
        if (uGone > 0. && burn < uGone * 1.35) discard;
        if (vKind.x > 1.5) diffuseColor.rgb *= uTrim; else if (vKind.x > .5) diffuseColor.rgb *= uCloth;
        diffuseColor.rgb *= .5 + spot * .62;`,
      )
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, .24 + spot * .28, min(vKind.y, 1.));')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = vKind.y > 1.5 ? 0. : vKind.y;')
      .replace(
        '#include <emissivemap_fragment>',
        `if (vKind.y > 1.5) totalEmissiveRadiance += vColor.rgb * 2.6;
        float edge = 1. - abs(dot(normalize(vViewPosition), normal));
        totalEmissiveRadiance += uRim * edge * edge * edge;
        if (uGone > 0.) totalEmissiveRadiance += vec3(3., .9, .15) * smoothstep(.16, 0., burn - uGone * 1.35);`,
      );
  };
  return m;
}

// ---------------------------------------------------------------- weapons. The grip is at the middle, up is y, forwards is -z
const STEEL = '#c3c9d2',
  DARK = '#3b3d43',
  OAK = '#6d4528',
  GOLD = '#c39a3f',
  HIDE = '#5a3a24';
export const WEAPON = {
  sword: () => [
    part(flat([[-0.028, 0.1], [0.028, 0.1], [0.022, 0.92], [0, 1.02], [-0.022, 0.92]], 0.008).translate(0, 0, -0.004).rotateY(PI / 2), STEEL, IRON),
    part(flat([[-0.007, 0.12], [0.007, 0.12], [0.005, 0.8], [-0.005, 0.8]], 0.012).translate(0, 0, -0.006).rotateY(PI / 2), '#7d838d', IRON),
    part(cube(0.03, 0.03, 0.24), '#ffffff', { ...TRIM, at: [0, 0.1, 0] }),
    pair((k) => part(ball(0.022, 8, 6), '#ffffff', { ...TRIM, at: [0, 0.1, k * 0.125] })),
    part(cyl(0.015, 0.018, 0.2, 10), HIDE),
    part(ball(0.03, 10, 8), '#ffffff', { ...TRIM, at: [0, -0.12, 0] }),
  ],
  staff: () => [
    part(cyl(0.017, 0.022, 1.75, 10), OAK, { at: [0, 0.05, 0] }),
    [0.72, 0.82, -0.2, 0.2].map((y) => part(cyl(0.026, 0.026, 0.03, 12), '#ffffff', { ...TRIM, at: [0, y, 0] })),
    part(new THREE.TorusGeometry(0.085, 0.014, 8, 20, 4.9).rotateZ(-0.88), '#ffffff', { ...TRIM, at: [0, 1.02, 0] }),
    part(new THREE.OctahedronGeometry(0.052, 0), '#7fc8ff', { ...GLOW, scale: [1, 1.5, 1], at: [0, 1.03, 0] }),
  ],
  hammer: () => [
    part(cyl(0.021, 0.024, 1.35, 10), OAK, { at: [0, 0.2, 0] }),
    part(cube(0.2, 0.2, 0.36), DARK, { ...IRON, at: [0, 0.92, 0] }),
    pair((k) => part(cube(0.235, 0.235, 0.075), '#8d939d', { ...IRON, at: [0, 0.92, k * 0.19] })),
    part(cube(0.215, 0.06, 0.2), '#ffffff', { ...TRIM, at: [0, 0.92, 0] }),
    part(new THREE.ConeGeometry(0.035, 0.12, 8), '#8d939d', { ...IRON, at: [0, 1.08, 0] }),
    [-0.42, 0.1].map((y) => part(cyl(0.029, 0.029, 0.14, 10), HIDE, { at: [0, y, 0] })),
  ],
  pistol: () => [
    part(cyl(0.014, 0.017, 0.3, 12), DARK, { ...IRON, rotate: [PI / 2, 0, 0], at: [0, 0.075, -0.2] }),
    part(cyl(0.022, 0.022, 0.02, 12), '#ffffff', { ...TRIM, rotate: [PI / 2, 0, 0], at: [0, 0.075, -0.345] }),
    part(cube(0.03, 0.035, 0.27), OAK, { at: [0, 0.052, -0.15] }),
    part(cube(0.032, 0.13, 0.045), OAK, { rotate: [0.35, 0, 0], at: [0, 0, 0.012] }),
    part(ball(0.03, 10, 8), '#ffffff', { ...TRIM, at: [0, -0.07, 0.035] }),
    part(cube(0.012, 0.045, 0.03), STEEL, { ...IRON, rotate: [-0.5, 0, 0], at: [0.015, 0.1, -0.01] }),
    part(new THREE.TorusGeometry(0.024, 0.004, 6, 14), '#ffffff', { ...TRIM, rotate: [0, PI / 2, 0], at: [0, 0.02, -0.045] }),
  ],
  scepter: () => [part(cyl(0.013, 0.016, 0.5, 10), '#ffffff', { ...TRIM, at: [0, 0.08, 0] }), part(ball(0.045, 12, 9), '#9c1f2c', { metal: 0.4, at: [0, 0.38, 0] }), part(cube(0.012, 0.07, 0.012), '#ffffff', { ...TRIM, at: [0, 0.45, 0] }), part(cube(0.045, 0.012, 0.012), '#ffffff', { ...TRIM, at: [0, 0.455, 0] })],
};

// ---------------------------------------------------------------- the player's own hands. A fist around y, the arm towards +z
const HANDS = {
  // glove, darker glove, sleeve
  [P]: ['#c8b999', '#a8977a', null],
  [N]: ['#8d939d', '#6d727b', IRON],
  [B]: ['#4a3528', '#3a291f', CLOTH],
  [R]: ['#5a5d64', '#45474d', IRON],
  [Q]: ['#2e2422', '#241c1a', CLOTH],
  [K]: ['#e2d5bd', '#c5b697', CLOTH],
};
/** For the right hand; the left one is its mirror image. */
export function hand(type, left, prop) {
  const [c1, c2, look] = HANDS[type],
    iron = look === IRON ? IRON : {},
    U = 0.2, // drawn in units of 20 cm
    out = [part(ball(0.27, 20, 14), c1, { ...iron, scale: [0.72, 1.12, 1.05], at: [0.15, 0, 0.2] }), part(ball(0.2, 14, 10), c1, { ...iron, scale: [0.8, 1.2, 0.9], at: [0.2, 0.02, 0.02] })],
    reach = [0.235, 0.245, 0.24, 0.22];
  [0.215, 0.07, -0.075, -0.21].forEach((y, i) => {
    const pts = [40, -28, -98, -170].map((a) => V(Math.cos((a * PI) / 180) * reach[i], y - (a < -90 ? 0.02 : 0), Math.sin((a * PI) / 180) * reach[i]));
    pts.slice(1).forEach((p, k) => out.push(rod(pts[k], p, 0.083 - k * 0.005, (type === P ? k === 0 : k === 2) ? c2 : c1, 0.079 - k * 0.005, iron)));
    if (type === N || type === R) out.push(part(cube(0.17, 0.12, 0.05), c2, { ...IRON, rotate: [0, -0.2, 0], at: [0.23, y, -0.13] }));
  });
  out.push(rod(V(0.02, 0.2, 0.3), V(-0.2, 0.3, 0.14), 0.1, c1, 0.09, iron), rod(V(-0.2, 0.3, 0.14), V(-0.22, 0.27, -0.1), 0.088, c2, 0.076, iron));
  // The arm turns at the wrist.
  const wrist = [part(ball(0.2, 16, 10), c1, iron)],
    tube = (pts, color, o = {}) => wrist.push(part(lathe(pts, 22).rotateX(PI / 2), color, o));
  tube([[0.2, 0], [0.2, 0.3]], c1, iron);
  if (type === P) {
    for (let i = 0; i < 7; i++) wrist.push(part(new THREE.TorusGeometry(0.2 + i * 0.008, 0.035, 6, 20), i % 2 ? c1 : c2, { rotate: [0.12 * (i % 2 ? 1 : -1), 0, 0], at: [0, 0, 0.1 + i * 0.09] }));
    tube([[0.2, 0.6], [0.27, 1.0], [0.31, 1.5], [0.3, 2.2], [0.34, 4]], '#b3805a');
  } else if (type === N || type === R) {
    tube([[0.22, 0.1], [0.34, 0.2], [0.36, 0.25], [0.27, 0.9], [0.3, 1.5]], c1, IRON);
    tube([[0.37, 0.18], [0.385, 0.22], [0.37, 0.26]], '#ffffff', TRIM);
    tube([[0.3, 1.4], [0.36, 1.5], [0.42, 4]], '#5c5f66', { metal: 0.5 });
  } else {
    tube([[0.22, 0.1], [0.26, 0.2], [0.26, 0.55]], c2);
    tube([[0.3, 0.45], [0.36, 0.42], [0.37, 0.5], [0.33, 0.9], [0.36, 1.6], [0.44, 4]], '#ffffff', CLOTH);
    tube([[0.375, 0.4], [0.395, 0.48], [0.38, 0.58]], '#ffffff', TRIM);
  }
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
    group = new THREE.Group(),
    arm = new THREE.Mesh(mirror(merge(wrist).scale(U, U, U))),
    fist = new THREE.Mesh(mirror(merge(out).scale(U, U, U)));
  arm.position.set((left ? -0.13 : 0.13) * U, 0, 0.42 * U);
  group.add(fist, arm);
  if (prop) group.add(new THREE.Mesh(merge(WEAPON[prop]())));
  group.traverse((o) => (o.frustumCulled = false));
  group.userData.arm = arm;
  return group;
}
/** The king's own leg, for the royal kick. The sole looks towards -z. */
export function boot() {
  const m = new THREE.Mesh(
    merge([
      part(lathe([[0.055, 0], [0.062, 0.12], [0.075, 0.3], [0.09, 0.42], [0.1, 0.44], [0.1, 0.5]], 18).rotateX(PI / 2), '#35221a'),
      part(lathe([[0.104, 0.4], [0.112, 0.43], [0.104, 0.46]], 18).rotateX(PI / 2), '#ffffff', TRIM),
      part(lathe([[0.1, 0.48], [0.13, 0.8], [0.15, 1.3]], 18).rotateX(PI / 2), '#ffffff', CLOTH),
      part(ball(0.07, 16, 12), '#35221a', { scale: [0.8, 1, 0.9] }),
      part(ball(0.07, 16, 12), '#2c1c15', { scale: [0.75, 2, 0.75], at: [0, 0.1, -0.02] }),
      part(cube(0.09, 0.27, 0.025), '#17100c', { at: [0, 0.08, -0.07] }),
    ]),
  );
  m.frustumCulled = false;
  return m;
}

// ---------------------------------------------------------------- heads
const G = (x, y, z, a, b, c, w) => Math.exp(-(((x - a) / w[0]) ** 2) - ((y - b) / w[1]) ** 2 - ((z - c) / w[2]) ** 2);
/** A head made from a ball: jaw, cheeks, nose, eye sockets and lips are pushed in and out. */
function shape(v, o) {
  const { x, y, z } = v,
    low = Math.max(0, -y - 0.05),
    nose = G(x, y, z, 0, -0.1, 1, [0.13, 0.17, 0.5]),
    bridge = G(x, y, z, 0, 0.12, 1, [0.09, 0.2, 0.5]),
    eye = G(x, y, z, 0.33, 0.12, 0.9, [0.17, 0.12, 0.4]) + G(x, y, z, -0.33, 0.12, 0.9, [0.17, 0.12, 0.4]),
    brow = G(x, y, z, 0, 0.32, 0.95, [0.5, 0.08, 0.5]),
    lip = G(x, y, z, 0, -0.42, 0.9, [0.2, 0.075, 0.4]),
    chin = G(x, y, z, 0, -0.72, 0.7, [0.24, 0.17, 0.5]);
  return v.set(x * (0.77 + low * (o.slim ? -0.06 : 0.1)), y * 1.04, z * 0.9 + (z > 0 ? -low * 0.1 : low * 0.32) + nose * 0.16 * o.nose + bridge * 0.07 - eye * 0.11 + brow * 0.05 + lip * 0.05 + chin * 0.07);
}
const headBall = (n, m) => new THREE.SphereGeometry(1, n, m).rotateY(-PI / 2),
  HAIR = {
    short: (x, y, z) => y - 0.5 + Math.max(0, -z) * 0.95 + (Math.abs(x) > 0.75 ? 0.28 : 0),
    curly: (x, y, z) => y - 0.46 + Math.max(0, 0.1 - z) * 1.05,
    long: (x, y, z) => Math.max(y - 0.55 + Math.abs(x) * 0.25 + Math.max(0, 0.35 - z) * 2.3, Math.min(0.2 - z, y + 0.95)),
    mohawk: (x, y, z) => Math.min(0.24 - Math.abs(x), y + 0.3 - Math.max(0, z) * 0.7),
  },
  BEARD = (x, y, z) => Math.min(z + 0.02, Math.abs(x) * 0.5 - 0.31 - y, Math.max(Math.abs(y + 0.43) - 0.05, Math.abs(x) - 0.22) * 1.5),
  SKINS = ['#d49f77', '#b97e55', '#8f5a37', '#6b402a', '#dcb08c'],
  HAIRS = ['#241812', '#4a2f1c', '#744a26', '#8d8982', '#5e2a18'],
  HEAD = 0.116, // half the height of a head
  FACE = 1.665; // its middle
function head(n, { style = 'short', beard = false, slim = false, hood = false, grey = false }) {
  const skinTone = new THREE.Color(SKINS[(n * 3) % 5]),
    hair = grey ? '#a5a098' : HAIRS[(n * 2 + 1) % 5],
    o = { nose: 0.8 + ((n * 7) % 5) * 0.14, slim },
    red = new THREE.Color('#8d3226'),
    g = headBall(26, 24),
    p = g.attributes.position,
    v = V(0, 0, 0),
    c = new THREE.Color(),
    col = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const { x, y, z } = v,
      blush = (G(x, y, z, 0.45, -0.18, 0.8, [0.2, 0.17, 0.4]) + G(x, y, z, -0.45, -0.18, 0.8, [0.2, 0.17, 0.4]) + G(x, y, z, 0, -0.16, 1, [0.12, 0.1, 0.4])) * 0.2;
    c.copy(skinTone).lerp(red, Math.min(0.6, blush + G(x, y, z, 0, -0.42, 0.9, [0.21, 0.07, 0.4]) * 0.5));
    if (beard && y < -0.26 + Math.abs(x) * 0.25 && z > -0.2) c.lerp(new THREE.Color(hair), 0.45);
    // Warriors have tired eyes.
    c.multiplyScalar(1 - 0.35 * (G(x, y, z, 0.33, 0.1, 0.9, [0.2, 0.15, 0.4]) + G(x, y, z, -0.33, 0.1, 0.9, [0.2, 0.15, 0.4])));
    c.toArray(col, i * 3);
    shape(v, o);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  const face = part(g);
  // part() has undone the sharing of corners, so the colours are looked up again.
  const idx = headBall(26, 24).index.array;
  for (let i = 0; i < idx.length; i++) for (let k = 0; k < 3; k++) face.attributes.color.array[i * 3 + k] = col[idx[i] * 3 + k];
  const out = [
      face,
      part(new THREE.CylinderGeometry(0.42, 0.52, 0.8, 12, 1, true), '#' + skinTone.clone().multiplyScalar(0.85).getHexString(), { at: [0, -1.15, -0.12] }),
      pair((k) => [
        part(ball(0.13, 10, 8), '#d8d0c2', { at: [k * 0.262, 0.125, 0.665] }),
        part(new THREE.CircleGeometry(0.07, 10), ['#3a281a', '#3f5a4a', '#3a5570'][n % 3], { at: [k * 0.262, 0.125, 0.797] }),
        part(new THREE.CircleGeometry(0.036, 8), '#080706', { at: [k * 0.262, 0.125, 0.8] }),
        part(new THREE.SphereGeometry(0.143, 10, 5, 0, 7, 0, PI / 2), '#' + skinTone.getHexString(), { rotate: [0.28, 0, 0], at: [k * 0.262, 0.125, 0.665] }),
        part(ball(0.13, 8, 5), hair, { scale: [1, 0.2, 0.3], rotate: [0, k * 0.28, k * 0.16], at: [k * 0.27, 0.31, 0.81] }),
        hood ? [] : part(ball(0.2, 8, 7), '#' + skinTone.getHexString(), { scale: [0.35, 0.95, 0.62], rotate: [0, k * 0.35, 0], at: [k * 0.76, 0.02, -0.08] }),
      ]),
    ],
    shell = (grows, thick, curls = 0) => {
      const h = headBall(24, 20),
        q = h.attributes.position,
        d = [];
      for (let i = 0; i < q.count; i++) {
        v.fromBufferAttribute(q, i);
        const { x, y, z } = v,
          lock = Math.sin(Math.atan2(x, z) * 14 + y * 5) * 0.016 + X.noise(x * 7 + 40, y * 7 + 40 + z * 5) * curls;
        d[i] = grows(x, y, z);
        const k = Math.max(0, Math.min(1, d[i] / 0.2));
        shape(v, { ...o, nose: 0.3 }).multiplyScalar(0.975 + (thick + 0.025 + lock) * Math.sqrt(k * (2 - k)));
        q.setXYZ(i, v.x, v.y, v.z);
      }
      const t = h.index.array;
      h.setIndex(Array.from({ length: t.length / 3 }, (_, i) => [t[i * 3], t[i * 3 + 1], t[i * 3 + 2]]).filter((a) => a.some((k) => d[k] > 0)).flat());
      h.computeVertexNormals();
      return part(h, hair);
    };
  if (style) out.push(shell(HAIR[style], style === 'mohawk' ? 0.3 : 0.075, style === 'curly' ? 0.16 : 0));
  if (style === 'long') out.push(part(ball(0.62, 12, 10), hair, { scale: [1.12, 1.35, 0.55], at: [0, -0.55, -0.5] }));
  if (beard) out.push(shell(BEARD, beard === 'long' ? 0.16 : 0.05));
  return merge(out).scale(HEAD, HEAD, HEAD).translate(0, FACE, 0.015);
}

// ---------------------------------------------------------------- bodies
export const BONES = ['hips', 'torso', 'head', 'RU', 'RL', 'RP', 'LU', 'LL', 'LP', 'RT', 'RC', 'LT', 'LC', 'hat'],
  // parent and place of every joint
  JOINT = [[-1, 0, 0.95, 0], [0, 0, 1.0, 0], [1, 0, 1.52, 0], [1, -0.21, 1.42, 0], [3, -0.24, 1.14, 0], [4, -0.25, 0.86, 0.02], [1, 0.21, 1.42, 0], [6, 0.24, 1.14, 0], [7, 0.25, 0.86, 0.02], [0, -0.1, 0.92, 0], [9, -0.11, 0.5, 0], [0, 0.1, 0.92, 0], [11, 0.11, 0.5, 0], [2, 0, 1.72, 0]];
const ID = Object.fromEntries(BONES.map((b, i) => [b, i]));
function tie(g, to) {
  const n = g.attributes.position.count,
    p = g.attributes.position,
    si = new Uint16Array(n * 4),
    sw = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    const l = typeof to === 'function' ? to(p.getX(i), p.getY(i), p.getZ(i)) : { [to]: 1 };
    Object.entries(l).forEach(([b, w], k) => {
      si[i * 4 + k] = ID[b];
      sw[i * 4 + k] = w;
    });
  }
  g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4));
  g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
  return g;
}
const joint = (up, down, y, w = 0.05) => (_, b) => {
    const t = smooth(y - w, y + w, b);
    return { [up]: t, [down]: 1 - t };
  },
  waist = joint('torso', 'hips', 1.02, 0.09),
  skirt = (x, y) => {
    const t = 0.72 * smooth(0.98, 0.3, y),
      s = smooth(-0.16, 0.16, x);
    return { hips: 1 - t, LT: t * s, RT: t * (1 - s) };
  };
const cache = {};
/** The whole figure of one kind of fighter. `n` changes the face. */
export function figure(type, n = 0) {
  const key = `${type} ${type === P ? n % 4 : n % 2}`;
  if (cache[key]) return cache[key];
  const out = [],
    add = (to, g) => [g].flat(Infinity).forEach((x) => out.push(tie(x, to))),
    big = type === R ? 1.22 : 1,
    slim = type === Q ? 0.84 : 1,
    fat = big * slim,
    arm = (s, r, color, o, fore = [color, o]) => {
      // s is R or L; the profile runs from the shoulder to the wrist.
      const x = s === 'R' ? -0.225 : 0.225,
        w = joint(`${s}U`, `${s}L`, 1.14, 0.045);
      add(w, part(lathe([[0.001, 1.5], [r * 1.05, 1.47], [r * 1.12, 1.4], [r, 1.28], [r * 0.86, 1.14]].reverse(), 12), color, { ...o, at: [x, 0, 0] }));
      add(w, part(lathe([[r * 0.88, 1.16], [r * 0.9, 1.08], [r * 0.66, 0.92], [r * 0.6, 0.89]].reverse(), 12), fore[0], { ...fore[1], at: [x, 0, 0] }));
    },
    fist = (s, color, o = {}) => {
      const x = s === 'R' ? -0.245 : 0.245;
      add(`${s}L`, [part(ball(0.05, 10, 8), color, { ...o, scale: [0.8, 1.05, 1.15], at: [x, 0.855, 0.01] }), part(cyl(0.02, 0.02, 0.08, 6), color, { ...o, rotate: [PI / 2, 0, 0], at: [x * 0.92, 0.84, 0.035] })]);
    },
    prop = (s, name) => {
      const x = s === 'R' ? -0.25 : 0.25;
      add(`${s}P`, WEAPON[name]().flat(Infinity).map((g) => g.rotateX(PI / 2).rotateZ(PI).translate(x, 0.86, 0.02)));
    },
    leg = (s, color, o, bootColor, bo = {}) => {
      const x = s === 'R' ? -0.1 : 0.1,
        w = joint(`${s}T`, `${s}C`, 0.5);
      add(w, part(lathe([[0.001, 0.98], [0.1 * big, 0.95], [0.098 * big, 0.8], [0.07 * big, 0.52], [0.068 * big, 0.44]].reverse(), 12), color, { ...o, at: [x, 0, 0] }));
      add(w, part(lathe([[0.076 * big, 0.47], [0.082 * big, 0.45], [0.074 * big, 0.3], [0.052 * big, 0.1], [0.055 * big, 0.04]].reverse(), 12), bootColor, { ...bo, at: [x * 1.05, 0, 0] }));
      add(`${s}C`, part(ball(0.07 * big, 10, 7), bootColor, { ...bo, scale: [0.72, 0.62, 1.75], at: [x * 1.05, 0.045, 0.055] }));
    },
    trunk = (color, o, k = 1) => add(waist, part(lathe([[0.001, 1.53], [0.07, 1.52], [0.16 * fat, 1.48], [0.215 * fat, 1.4], [0.205 * fat, 1.25], [0.168 * fat * k, 1.06], [0.175 * fat * k, 0.95], [0.165 * fat * k, 0.88]].reverse(), 18), color, { ...o, scale: [1, 1, 0.68] })),
    belt = (y = 1.02, k = 1) => add(waist, [part(cyl(0.18 * fat * k, 0.182 * fat * k, 0.05, 18, true), HIDE, { scale: [1, 1, 0.72], at: [0, y, 0] }), part(cube(0.06, 0.055, 0.02), '#ffffff', { ...TRIM, at: [0, y, 0.133 * fat * k] })]);
  if (type === P) {
    trunk('#ffffff', CLOTH);
    // Leather jerkin and a short skirt of cloth.
    add(waist, part(lathe([[0.1, 1.5], [0.2, 1.44], [0.222, 1.38], [0.212, 1.25], [0.178, 1.07], [0.183, 1.0]].reverse(), 18), '#4d3524', { scale: [1, 1, 0.7] }));
    add(skirt, part(lathe([[0.178, 1.0], [0.215, 0.86], [0.255, 0.66]].reverse(), 18), '#ffffff', { ...CLOTH, scale: [1, 1, 0.92] }));
    belt();
    for (const s of ['R', 'L']) {
      const tone = SKINS[(n * 3) % 5];
      arm(s, 0.062, tone, {}, [tone, {}]);
      const x = s === 'R' ? -0.225 : 0.225;
      // Wrapped wrists and knuckles.
      add(`${s}L`, [0.9, 0.93, 0.96, 0.99].map((y, i) => part(new THREE.TorusGeometry(0.042, 0.0085, 5, 12), i % 2 ? '#b5a686' : '#978867', { rotate: [PI / 2 + (i % 2 ? 0.15 : -0.15), 0, 0], at: [x * 1.04, y, 0] })));
      add(`${s}U`, part(new THREE.SphereGeometry(0.085, 12, 6, 0, 7, 0, 1.5), '#ffffff', { ...CLOTH, at: [x, 1.42, 0] }));
      fist(s, '#b5a686');
      leg(s, '#3a322b', {}, '#4a3120');
    }
    const look = [{ style: 'short' }, { style: 'curly', beard: true }, { style: 'mohawk' }, { style: 'long', slim: true }][n % 4];
    add('head', head(n + 1, look));
    add('hat', part(cyl(0.106, 0.108, 0.026, 18, true), '#ffffff', { ...CLOTH, scale: [0.93, 1, 1.06], rotate: [-0.12, 0, 0], at: [0, 1.722, 0.012] }));
  }
  if (type === N) {
    trunk('#ffffff', CLOTH);
    add(waist, part(lathe([[0.09, 1.51], [0.2, 1.45], [0.232, 1.37], [0.222, 1.24], [0.176, 1.06], [0.19, 1.0]].reverse(), 20), '#9299a4', { ...IRON, scale: [1, 1, 0.74] }));
    add(waist, part(flat([[-0.012, 1.02], [0.012, 1.02], [0.02, 1.4], [0, 1.44], [-0.02, 1.4]], 0.01), '#ffffff', { ...TRIM, at: [0, 0, 0.163] }));
    add(skirt, part(lathe([[0.18, 1.0], [0.225, 0.8], [0.26, 0.6]].reverse(), 18), '#ffffff', { ...CLOTH, scale: [1, 1, 0.78] }));
    belt(1.0, 1.05);
    for (const s of ['R', 'L']) {
      const x = s === 'R' ? -0.225 : 0.225;
      arm(s, 0.064, '#5c5f66', { metal: 0.5 }, ['#9299a4', IRON]);
      add(`${s}U`, [0, 1, 2].map((i) => part(new THREE.SphereGeometry(0.108 - i * 0.012, 14, 6, 0, 7, 0, 1.45), i ? '#7d838d' : '#9299a4', { ...IRON, scale: [1, 0.85, 1.05], rotate: [0, 0, s === 'R' ? 0.35 : -0.35], at: [x * 1.02, 1.43 - i * 0.045, 0] })));
      add(`${s}L`, part(cyl(0.062, 0.045, 0.09, 14, true), '#7d838d', { ...IRON, rotate: [PI, 0, 0], at: [x * 1.04, 0.95, 0] }));
      fist(s, '#6d727b', IRON);
      leg(s, '#4a4d54', { metal: 0.4 }, '#9299a4', IRON);
      add(`${s}T`, part(ball(0.07, 10, 8), '#9299a4', { ...IRON, scale: [0.9, 1, 0.7], at: [s === 'R' ? -0.108 : 0.108, 0.52, 0.045] }));
    }
    add('head', head(n + 5, { style: '', beard: n % 2 === 1 }));
    // A helmet with an open face and a horse's mane.
    const k = HEAD;
    add('hat', [
      part(new THREE.SphereGeometry(1.0 * k, 20, 12, 0.72 + PI / 2, 2 * PI - 1.44, 0, 2.15), '#9299a4', { ...IRON, scale: [0.95, 1.18, 1.1], at: [0, FACE, 0.01] }),
      part(new THREE.SphereGeometry(1.0 * k, 20, 6, 0, 7, 0, 1.12), '#9299a4', { ...IRON, scale: [0.97, 1.2, 1.12], at: [0, FACE + 0.002, 0.01] }),
      part(cube(0.018, 0.1, 0.016), '#7d838d', { ...IRON, at: [0, FACE + 0.03, 0.135] }),
      part(cube(0.02, 0.05, 0.2), '#ffffff', { ...TRIM, at: [0, FACE + 0.14, -0.01] }),
      Array.from({ length: 11 }, (_, i) => {
        const a = -0.55 + i * 0.3;
        return part(ball(0.05, 7, 6), i % 2 ? '#ffffff' : '#d8d8d8', { ...CLOTH, scale: [0.5, 1.5, 1], rotate: [-a, 0, 0], at: [0, FACE + Math.cos(a) * 0.19, 0.01 - Math.sin(a) * 0.17] });
      }),
    ]);
    add((x, y) => ({ torso: smooth(0.7, 1.2, y), hips: 1 - smooth(0.7, 1.2, y) }), cape(0.2, 0.7));
    prop('R', 'sword');
  }
  if (type === B) {
    trunk('#ffffff', CLOTH);
    add(skirt, part(lathe([[0.176, 1.04], [0.2, 0.8], [0.245, 0.4], [0.29, 0.05], [0.28, 0.04]].reverse(), 22), '#ffffff', { ...CLOTH, scale: [1, 1, 0.8] }));
    add(skirt, part(lathe([[0.275, 0.16], [0.3, 0.05]].reverse(), 22), '#ffffff', { ...TRIM, scale: [1, 1, 0.8] }));
    // A long stole with golden ends.
    add((x, y, z) => (y > 1 ? { torso: 1 } : skirt(x, y, z)), pair((k) => [part(cube(0.055, 0.9, 0.015).translate(0, 0, 0), '#d8cfba', { rotate: [-0.09, 0, k * 0.02], at: [k * 0.075, 0.98, 0.185] }), part(cube(0.058, 0.07, 0.02), '#ffffff', { ...TRIM, at: [k * 0.085, 0.58, 0.224] })]));
    belt(1.03);
    for (const s of ['R', 'L']) {
      const x = s === 'R' ? -0.235 : 0.235;
      arm(s, 0.07, '#ffffff', CLOTH);
      add(`${s}L`, part(cyl(0.05, 0.1, 0.24, 14, true), '#ffffff', { ...CLOTH, at: [x, 1.02, 0] }));
      add(`${s}L`, part(new THREE.TorusGeometry(0.1, 0.009, 6, 16), '#ffffff', { ...TRIM, rotate: [PI / 2, 0, 0], at: [x, 0.9, 0] }));
      fist(s, SKINS[(n * 3 + 6) % 5]);
      leg(s, '#2a2420', {}, '#2f2019');
    }
    add('head', head(n + 2, { style: '', beard: 'long', grey: true, hood: true }));
    // Hood and mitre.
    add('head', part(new THREE.SphereGeometry(HEAD * 1.14, 20, 12, 0.6 + PI / 2, 2 * PI - 1.2, 0.3, 2.2), '#c8c8c8', { ...CLOTH, scale: [0.98, 1.12, 1.12], at: [0, FACE - 0.005, 0] }));
    add('hat', [part(lathe([[0.001, 0.29], [0.035, 0.25], [0.082, 0.14], [0.105, 0.03], [0.1, 0]].reverse(), 4).rotateY(PI / 4), '#ffffff', { ...CLOTH, scale: [1.22, 1, 0.9], at: [0, FACE + 0.055, -0.005] }), part(cyl(0.106, 0.11, 0.035, 18, true), '#ffffff', { ...TRIM, scale: [0.95, 1, 1.05], at: [0, FACE + 0.07, 0] }), part(cube(0.016, 0.14, 0.01), '#ffffff', { ...TRIM, rotate: [-0.28, 0, 0], at: [0, FACE + 0.19, 0.068] }), part(cube(0.07, 0.016, 0.01), '#ffffff', { ...TRIM, rotate: [-0.28, 0, 0], at: [0, FACE + 0.2, 0.066] })]);
    add('torso', part(lathe([[0.085, 1.56], [0.17, 1.47], [0.235, 1.38]].reverse(), 18), '#c8c8c8', { ...CLOTH, scale: [1, 1, 0.75] }));
    prop('R', 'staff');
  }
  if (type === R) {
    trunk('#4a4d54', { metal: 0.4 });
    add(waist, part(lathe([[0.1, 1.54], [0.25, 1.47], [0.29, 1.36], [0.285, 1.2], [0.235, 1.02], [0.25, 0.94]].reverse(), 20), '#6a6e76', { ...IRON, scale: [1, 1, 0.78] }));
    // A castle wall on the chest.
    add(waist, [part(cube(0.24, 0.1, 0.03), '#ffffff', { ...TRIM, at: [0, 1.24, 0.222] }), [-0.09, 0, 0.09].map((x) => part(cube(0.055, 0.06, 0.03), '#ffffff', { ...TRIM, at: [x, 1.31, 0.222] }))]);
    add(skirt, part(lathe([[0.235, 1.0], [0.28, 0.78], [0.3, 0.56]].reverse(), 20), '#ffffff', { ...CLOTH, scale: [1, 1, 0.8] }));
    belt(0.98, 1.1);
    for (const s of ['R', 'L']) {
      const x = s === 'R' ? -0.27 : 0.27,
        k = s === 'R' ? 1 : -1;
      arm(s, 0.085, '#4a4d54', { metal: 0.4 }, ['#6a6e76', IRON]);
      add(`${s}U`, [part(new THREE.SphereGeometry(0.17, 16, 8, 0, 7, 0, 1.5), '#6a6e76', { ...IRON, scale: [1, 0.85, 1.05], rotate: [0, 0, k * 0.3], at: [x, 1.42, 0] }), part(new THREE.TorusGeometry(0.165, 0.016, 6, 18), '#ffffff', { ...TRIM, rotate: [PI / 2, k * -0.3, 0], at: [x, 1.425, 0] }), [0, 1, 2].map((i) => part(cube(0.05, 0.06, 0.05), '#6a6e76', { ...IRON, rotate: [0, 0, k * 0.3], at: [x * (1 + i * 0.02) - k * 0.01, 1.565, (i - 1) * 0.085] }))]);
      add(`${s}L`, part(cyl(0.088, 0.062, 0.14, 14, true), '#565a62', { ...IRON, rotate: [PI, 0, 0], at: [x * 0.9, 0.97, 0] }));
      fist(s, '#45474d', IRON);
      leg(s, '#3b3d43', { metal: 0.4 }, '#565a62', IRON);
    }
    add('head', head(n + 3, { style: '', beard: true }));
    // A helmet like the top of a tower.
    add('hat', [part(cyl(0.128, 0.122, 0.13, 20, true), '#6a6e76', { ...IRON, at: [0, FACE + 0.1, 0.01] }), part(cyl(0.128, 0.128, 0.01, 20), '#3b3d43', { ...IRON, at: [0, FACE + 0.15, 0.01] }), Array.from({ length: 7 }, (_, i) => part(cube(0.052, 0.055, 0.026), '#6a6e76', { ...IRON, rotate: [0, (i / 7) * 2 * PI, 0], at: [Math.sin((i / 7) * 2 * PI) * 0.12, FACE + 0.19, 0.01 + Math.cos((i / 7) * 2 * PI) * 0.12] })), part(cyl(0.131, 0.128, 0.022, 20, true), '#ffffff', { ...TRIM, at: [0, FACE + 0.045, 0.01] }), part(new THREE.SphereGeometry(0.12, 18, 8, 0.85 + PI / 2, 2 * PI - 1.7, 1.2, 1.1), '#565a62', { ...IRON, scale: [1, 1.1, 1.05], at: [0, FACE + 0.02, 0.01] })]);
    prop('R', 'hammer');
  }
  if (type === Q) {
    trunk('#ffffff', CLOTH, 0.88);
    add(waist, part(lathe([[0.158, 1.33], [0.175, 1.27], [0.15, 1.12], [0.14, 1.04], [0.155, 0.96]].reverse(), 18), '#241c1a', { scale: [1, 1, 0.76] }));
    add(waist, [1.1, 1.17, 1.24].map((y) => part(cube(0.05, 0.012, 0.012), '#ffffff', { ...TRIM, at: [0, y, 0.122] })));
    // A long coat, open in front, over boots.
    add(skirt, part(new THREE.LatheGeometry([[0.146, 1.03], [0.2, 0.82], [0.3, 0.4], [0.36, 0.12]].reverse().map((p) => new THREE.Vector2(...p)), 20, 0.5, 2 * PI - 1), '#ffffff', { ...CLOTH, scale: [1, 1, 0.85] }));
    add(skirt, part(new THREE.LatheGeometry([[0.352, 0.17], [0.366, 0.11]].reverse().map((p) => new THREE.Vector2(...p)), 20, 0.5, 2 * PI - 1), '#ffffff', { ...TRIM, scale: [1, 1, 0.85] }));
    belt(1.0, 1.02);
    for (const s of ['R', 'L']) {
      const x = s === 'R' ? -0.205 : 0.205,
        k = s === 'R' ? 1 : -1;
      arm(s, 0.052, '#ffffff', CLOTH, ['#241c1a', {}]);
      add(`${s}U`, [part(ball(0.07, 12, 8), '#ffffff', { ...CLOTH, scale: [1.05, 0.9, 1], at: [x, 1.42, 0] }), part(cube(0.09, 0.014, 0.1), '#ffffff', { ...TRIM, rotate: [0, 0, k * 0.25], at: [x, 1.475, 0] })]);
      add(`${s}L`, part(cyl(0.052, 0.068, 0.05, 12, true), '#ffffff', { ...TRIM, at: [x * 1.12, 1.06, 0] }));
      fist(s, '#241c1a');
      leg(s, '#1d1816', {}, '#2b1d18');
      prop(s, 'pistol');
    }
    add('head', head(n + 6, { style: 'long', slim: true }));
    add('hat', crown(0.1, 0.075, 8));
    add('torso', part(new THREE.LatheGeometry([[0.075, 1.5], [0.12, 1.56], [0.15, 1.64]].map((p) => new THREE.Vector2(...p)), 16, 0.9, 2 * PI - 1.8), '#ffffff', { ...CLOTH, at: [0, 0, -0.02] }));
  }
  if (type === K) {
    trunk('#ffffff', CLOTH, 1.05);
    add(skirt, part(lathe([[0.18, 1.02], [0.21, 0.8], [0.245, 0.45]].reverse(), 20), '#ffffff', { ...CLOTH, scale: [1, 1, 0.8] }));
    add(skirt, part(lathe([[0.24, 0.5], [0.252, 0.43]].reverse(), 20), '#ffffff', { ...TRIM, scale: [1, 1, 0.8] }));
    belt(1.0, 1.08);
    add(waist, [part(cube(0.035, 0.34, 0.012), '#ffffff', { ...TRIM, at: [0, 1.24, 0.146] }), part(ball(0.035, 12, 8), '#9c1f2c', { metal: 0.4, at: [0, 1.36, 0.15] })]);
    for (const s of ['R', 'L']) {
      arm(s, 0.066, '#ffffff', CLOTH);
      add(`${s}L`, part(cyl(0.058, 0.072, 0.07, 14, true), '#ffffff', { ...TRIM, at: [s === 'R' ? -0.235 : 0.235, 0.94, 0] }));
      fist(s, '#cbbd9f');
      leg(s, '#2f2823', {}, '#35221a');
    }
    add('head', head(n + 4, { style: 'long', beard: 'long', grey: n % 2 === 0 }));
    add('hat', crown(0.112, 0.1, 6, true));
    // Fur collar and a heavy cape.
    add('torso', Array.from({ length: 14 }, (_, i) => {
      const a = 0.45 + (i / 13) * (2 * PI - 0.9);
      return part(ball(0.06, 8, 6), i % 3 ? '#d8d0c2' : '#8d867a', { at: [Math.sin(a) * 0.2, 1.465 - Math.cos(a) * 0.035, Math.cos(a) * 0.145] });
    }));
    add((x, y) => ({ torso: smooth(0.5, 1.2, y), hips: 1 - smooth(0.5, 1.2, y) }), cape(0.27, 0.12, '#b0b0b0'));
    prop('L', 'scepter');
  }
  const g = mergeGeometries(out);
  g.scale(...(type === R ? [1.08, 1.08, 1.08] : type === P ? [0.97, 0.97, 0.97] : [1, 1, 1]));
  return (cache[key] = g);
}
/** Hangs behind the shoulders down to `low`. */
function cape(w, low, shade = '#d0d0d0') {
  const g = new THREE.PlaneGeometry(1, 1, 8, 5),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i) * 2,
      t = 0.5 - p.getY(i);
    p.setXYZ(i, u * (w + t * 0.12), 1.47 - t * (1.47 - low), -0.12 - t * 0.17 + Math.abs(u) ** 2 * (0.1 - t * 0.04) + Math.cos(u * 9) * 0.018 * t);
  }
  g.computeVertexNormals();
  const front = g.clone();
  front.setIndex(Array.from(front.index.array).reverse());
  front.computeVertexNormals();
  return [part(g.translate(0, 0, 0.004), shade, CLOTH), part(front, shade, CLOTH)];
}
function crown(r, h, n, cross) {
  const y = FACE + 0.055;
  return [
    part(cyl(r * 1.06, r, 0.04, 24, true), '#ffffff', { ...TRIM, scale: [0.93, 1, 1.05], at: [0, y + 0.02, 0.005] }),
    Array.from({ length: n }, (_, i) => {
      const a = (i / n) * 2 * PI;
      return [part(new THREE.ConeGeometry(0.024, h, 4), '#ffffff', { ...TRIM, rotate: [0.12, a, 0], at: [Math.sin(a) * r, y + 0.03 + h / 2, 0.005 + Math.cos(a) * r * 1.06] }), part(ball(0.011, 6, 5), i % 2 ? '#9c1f2c' : '#dfe4ea', { metal: 0.4, at: [Math.sin(a) * r * 1.04, y + 0.022, 0.005 + Math.cos(a) * r * 1.13] })];
    }),
    cross ? [part(ball(r * 0.86, 14, 8), '#5a1620', { scale: [0.95, 0.75, 1.05], at: [0, y + 0.04, 0.005] }), part(cube(0.016, 0.085, 0.016), '#ffffff', { ...TRIM, at: [0, y + 0.145, 0.005] }), part(cube(0.055, 0.016, 0.016), '#ffffff', { ...TRIM, at: [0, y + 0.155, 0.005] })] : [],
  ];
}

/** A living fighter: a mesh with its own bones. */
export function fighter(type, team, n) {
  const size = type === R ? 1.08 : type === P ? 0.97 : 1,
    bones = JOINT.map(() => new THREE.Bone()),
    mesh = new THREE.SkinnedMesh(figure(type, n), skin(team));
  JOINT.forEach(([up, x, y, z], i) => {
    const q = up < 0 ? [0, 0, 0, 0] : JOINT[up];
    bones[i].position.set((x - q[1]) * size, (y - q[2]) * size, (z - q[3]) * size);
    if (up >= 0) bones[up].add(bones[i]);
  });
  mesh.add(bones[0]);
  bones[0].userData.y = bones[0].position.y;
  mesh.bind(new THREE.Skeleton(bones));
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.boundingSphere = new THREE.Sphere(V(0, 1, 0), 2.6);
  mesh.userData = { bones: Object.fromEntries(BONES.map((b, i) => [b, bones[i]])), size };
  return mesh;
}

const shed = new Map();
/** Takes a hat or weapon off a fighter: it becomes a thing of its own, or null if there is none. */
export function loosen(mesh, name) {
  const { geometry: g } = mesh,
    { bones, size } = mesh.userData,
    key = g.uuid + name;
  if (!shed.has(key)) {
    const id = ID[name],
      si = g.attributes.skinIndex,
      keep = [];
    for (let i = 0; i < si.count; i += 3) if (si.getX(i) === id) keep.push(i, i + 1, i + 2);
    let out = null;
    if (keep.length) {
      out = new THREE.BufferGeometry();
      for (const k of ['position', 'normal', 'color', 'aKind']) {
        const a = g.attributes[k],
          n = a.itemSize,
          b = new Float32Array(keep.length * n);
        keep.forEach((v, i) => {
          for (let c = 0; c < n; c++) b[i * n + c] = a.array[v * n + c];
        });
        out.setAttribute(k, new THREE.BufferAttribute(b, n));
      }
      out.translate(...JOINT[id].slice(1).map((v) => -v * size));
    }
    shed.set(key, out);
  }
  const geo = shed.get(key),
    bone = bones[name];
  if (!geo || bone.scale.x < 0.5) return null;
  const m = new THREE.Mesh(geo, skin(mesh.material.userData.team));
  bone.updateWorldMatrix(true, false);
  bone.matrixWorld.decompose(m.position, m.quaternion, m.scale);
  m.scale.setScalar(1);
  bone.scale.setScalar(0.0001);
  m.castShadow = true;
  return m;
}

// ---------------------------------------------------------------- the arena
export const CELL = 3; // one square of the board
export const spot = (s) => [((s & 7) - 3.5) * -CELL, ((s >> 3) - 3.5) * CELL];
export const PLACES = [
  { name: 'Torch Court', sky: ['#070b16', '#1a2740', '#4a3a3a'], fog: '#141926', moon: '#9db8e8', power: 2.1, warm: 1, ground: '#4a4640', light: '#a79c88', dark: '#4b4440', stars: 1 },
  { name: 'Winter Abbey', sky: ['#0a141c', '#27414d', '#7a929a'], fog: '#3a4f59', moon: '#c5dcec', power: 2, warm: 0.7, ground: '#8d9aa0', light: '#b9c0c2', dark: '#4a5860', stars: 0.3, snow: true },
  { name: 'Ember Keep', sky: ['#0c0606', '#3a1410', '#a8431c'], fog: '#2c1310', moon: '#ff9a68', power: 2, warm: 1.35, ground: '#3a2f2b', light: '#a08a78', dark: '#3b2f2d', stars: 0.4, ember: true },
];
export function arena(place) {
  const g = new THREE.Group(),
    mesh = (geo, m, shadow = true) => {
      const o = new THREE.Mesh(geo, m);
      o.receiveShadow = shadow;
      g.add(o);
      return o;
    },
    /** Puts the picture on by place, so that stones keep their size. */
    lay = (geo, k) => {
      const f = geo.index ? geo.toNonIndexed() : geo,
        p = f.attributes.position,
        n = f.attributes.normal,
        uv = new Float32Array(p.count * 2);
      for (let i = 0; i < p.count; i++) {
        const up = Math.abs(n.getY(i)) > 0.6,
          side = Math.abs(n.getX(i)) > Math.abs(n.getZ(i));
        uv[i * 2] = (side && !up ? p.getZ(i) : p.getX(i)) * k;
        uv[i * 2 + 1] = (up ? p.getZ(i) : p.getY(i)) * k;
      }
      f.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      return f;
    },
    stoneMap = X.texture(X.stone, { color: true }),
    bump = X.texture(X.stone),
    wallMap = X.texture(X.blocks, { color: true }),
    wallBump = X.texture(X.blocks),
    tint = (geo, c) => {
      const n = geo.attributes.position.count,
        a = new Float32Array(n * 3),
        q = new THREE.Color(c);
      for (let i = 0; i < n; i++) q.toArray(a, i * 3);
      geo.setAttribute('color', new THREE.BufferAttribute(a, 3));
      return geo;
    };
  // The board: heavy slabs with worn edges.
  const slab = (x, z, c, i) => {
      const w = CELL / 2 - 0.02,
        e = 0.07,
        s = new THREE.Shape([[-w + e, -w], [w - e, -w], [w, -w + e], [w, w - e], [w - e, w], [-w + e, w], [-w, w - e], [-w, -w + e]].map((p) => new THREE.Vector2(...p))),
        b = new THREE.ExtrudeGeometry(s, { depth: 0.2, bevelThickness: 0.035, bevelSize: 0.035, bevelOffset: -0.035, bevelSegments: 2 });
      b.rotateX(-PI / 2).translate(x, -0.235, z);
      const q = lay(b, 0.31),
        uv = q.attributes.uv,
        o = X.noise(i * 3.3, 7.7);
      for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) + o * 5, uv.getY(k) + o * 9);
      return tint(q, new THREE.Color(c).multiplyScalar(0.85 + X.noise(i * 1.7, 3) * 0.32));
    },
    slabs = Array.from({ length: 64 }, (_, i) => slab(...spot(i), ((i & 7) + (i >> 3)) % 2 ? place.light : place.dark, i));
  mesh(mergeGeometries(slabs), new THREE.MeshStandardMaterial({ map: stoneMap, bumpMap: bump, bumpScale: 2.2, vertexColors: true, roughness: 0.78 }));
  const rim = CELL * 4 + 0.35;
  const curb = [[0, rim, rim * 2 + 0.7, 0.7], [0, -rim, rim * 2 + 0.7, 0.7], [rim, 0, 0.7, rim * 2 - 0.7], [-rim, 0, 0.7, rim * 2 - 0.7]].map(([x, z, w, d]) => lay(cube(w, 0.34, d).translate(x, -0.09, z), 0.4));
  mesh(mergeGeometries(curb), new THREE.MeshStandardMaterial({ map: stoneMap, bumpMap: bump, bumpScale: 2, color: '#6a6055', roughness: 0.85 }));
  mesh(lay(new THREE.PlaneGeometry(120, 120, 1, 1).rotateX(-PI / 2).translate(0, -0.25, 0), 0.13), new THREE.MeshStandardMaterial({ map: stoneMap, bumpMap: bump, bumpScale: 3, color: place.ground, roughness: 0.95 }));
  // Walls, stands, towers and gates.
  const W = 21,
    solid = [],
    add = (geo) => solid.push(lay(geo, 0.16)),
    around = (f) => [0, 1, 2, 3].forEach((k) => f((geo) => add(geo.rotateY((k * PI) / 2)), k));
  around((put, k) => {
    put(cube(W * 2, 2.2, 0.8).translate(0, 0.85, W));
    for (let i = 0; i < 3; i++) put(cube(W * 2 + 6, 0.9, 1.6).translate(0, 1.6 + i * 0.9, W + 1.2 + i * 1.6));
    put(cube(W * 2 + 12, 9, 1.4).translate(0, 3.6, W + 6.4));
    for (let i = -9; i <= 9; i++) put(cube(1.3, 1.1, 1.4).translate(i * 2.7, 8.6, W + 6.4));
    put(new THREE.CylinderGeometry(3.2, 3.6, 14, 12).translate(W + 6, 6, W + 6));
    put(new THREE.CylinderGeometry(3.7, 3.3, 1.4, 12).translate(W + 6, 13.4, W + 6));
    if (k % 2 === 0) {
      // The gate behind each army.
      for (const x of [-2.6, 2.6]) put(cube(1.4, 6, 1.6).translate(x, 2.6, W - 0.2));
      put(cube(6.6, 1.5, 1.6).translate(0, 6.1, W - 0.2));
    }
  });
  mesh(mergeGeometries(solid), new THREE.MeshStandardMaterial({ map: wallMap, bumpMap: wallBump, bumpScale: 4, color: place.snow ? '#a3acb0' : '#8a7f72', roughness: 0.95 }));
  const roofs = mergeGeometries([0, 1, 2, 3].map((k) => new THREE.ConeGeometry(4.3, 6, 12).translate(W + 6, 17, W + 6).rotateY((k * PI) / 2)));
  mesh(roofs, new THREE.MeshStandardMaterial({ color: place.snow ? '#9fb0b8' : '#2b2226', roughness: 0.9 }));
  const gates = mergeGeometries([0, PI].map((a) => cube(4, 5.4, 0.3).translate(0, 2.4, W - 0.5).rotateY(a)));
  mesh(gates, new THREE.MeshStandardMaterial({ color: '#2a1b12', roughness: 0.8 }));
  // The sky.
  const [top, mid, low] = place.sky.map((c) => new THREE.Color(c)),
    sky = new THREE.Mesh(
      new THREE.SphereGeometry(150, 24, 16),
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
        uniforms: { a: { value: top }, b: { value: mid }, c: { value: low }, stars: { value: place.stars }, moon: { value: new THREE.Color(place.moon) } },
        vertexShader: 'varying vec3 p; void main(){ p = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
        fragmentShader: `varying vec3 p; uniform vec3 a, b, c, moon; uniform float stars;
          float h(vec2 v){ return fract(sin(dot(v, vec2(12.99, 78.23))) * 43758.5); }
          float n(vec2 v){ vec2 i = floor(v), f = fract(v); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + 1.), f.x), f.y); }
          void main(){ vec3 d = normalize(p); float y = max(d.y, 0.);
            vec3 q = mix(c, b, smoothstep(0., .22, y)); q = mix(q, a, smoothstep(.15, .7, y));
            vec2 u = d.xz / (y + .25);
            float cl = n(u * 2.) * .5 + n(u * 4.3) * .3 + n(u * 9.) * .2;
            q = mix(q, mix(c, b, .4) * 1.15, smoothstep(.48, .8, cl) * .55);
            vec2 g = floor(d.xz / (d.y + .3) * 90.); float s = h(g);
            q += vec3(.8, .85, 1.) * step(.9965, s) * stars * smoothstep(.15, .4, y) * (1. - smoothstep(.45, .7, cl));
            float m = dot(d, normalize(vec3(-.45, .5, .8)));
            q += moon * (smoothstep(.9987, .9991, m) * (.62 + .3 * n(d.xy * 60.)) + pow(max(m, 0.), 60.) * .22);
            gl_FragColor = vec4(q, 1.);
            #include <colorspace_fragment>
          }`,
      }),
    );
  g.add(sky);
  g.userData.W = W;
  return g;
}
/** The audience: many simple people, one draw call. */
export function crowd(W) {
  const geo = merge([part(lathe([[0.2, 0], [0.24, 0.5], [0.2, 0.62], [0.07, 0.72]], 7), '#ffffff'), part(ball(0.13, 7, 6), '#a87a5a', { at: [0, 0.86, 0] })]);
  geo.deleteAttribute('aKind');
  const list = [];
  for (let k = 0; k < 4; k++)
    for (let i = 0; i < 3; i++)
      for (let x = -18; x <= 18; x += 1.15) {
        if (X.noise(x * 3.1 + k * 17, i * 7.7 + 3) < 0.3 || (k % 2 === 0 && i === 0 && Math.abs(x) < 3.6)) continue;
        const a = (k * PI) / 2,
          px = x + X.noise(x, i) * 0.4,
          pz = W + 1.2 + i * 1.6;
        list.push([px * Math.cos(a) + pz * Math.sin(a), 2.05 + i * 0.9, -px * Math.sin(a) + pz * Math.cos(a), a + PI]);
      }
  const m = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }), list.length),
    c = new THREE.Color();
  list.forEach((_, i) => m.setColorAt(i, c.set(['#4a3a30', '#3d4a52', '#5a3a34', '#4d4a38', '#2f2c33', '#6a5a48'][i % 6])));
  m.userData.list = list;
  m.frustumCulled = false;
  return m;
}
/** A banner that hangs from a wall. */
export function banner(team) {
  const g = new THREE.PlaneGeometry(1.7, 4.4, 5, 6),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 4 + p.getY(i)) * 0.07);
  g.computeVertexNormals();
  const crownShape = flat([[-0.45, -0.3], [0.45, -0.3], [0.55, 0.35], [0.25, 0.05], [0, 0.45], [-0.25, 0.05], [-0.55, 0.35]], 0.02);
  return new THREE.Mesh(merge([part(g, '#d0d0d0', CLOTH), part(crownShape, '#ffffff', { ...TRIM, at: [0, 0.6, 0.09] }), part(cyl(0.05, 0.05, 2, 8), '#ffffff', { ...TRIM, rotate: [0, 0, PI / 2], at: [0, 2.2, 0] }), pair((k) => part(cube(0.08, 4.4, 0.02), '#ffffff', { ...TRIM, at: [k * 0.82, 0, 0.04] }))]), skin(team));
}
/** A fire bowl on a post. */
export const torch = () => {
  const m = new THREE.Mesh(merge([part(cyl(0.07, 0.11, 2.1, 8), '#2b2a2c', { metal: 0.6, at: [0, 0.8, 0] }), part(lathe([[0.05, 1.85], [0.3, 2.05], [0.36, 2.2], [0.3, 2.2], [0.05, 2.0]], 12), '#3a3638', { metal: 0.6 }), part(cyl(0.27, 0.27, 0.04, 12), '#ff8a2a', { ...GLOW, at: [0, 2.13, 0] })]), skin({ cloth: { value: new THREE.Color(1, 1, 1) }, trim: { value: new THREE.Color(1, 1, 1) } }));
  m.castShadow = true;
  return m;
};
export { P, N, B, R, Q, K };
