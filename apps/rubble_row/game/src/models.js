// Gloves, tools, the crane and the street. One unit is a metre.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as X from './textures.js';
import { dice } from './core.js';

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
  paint: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.1 }),
};
const mesh = (p, m = MAT.soft) => new THREE.Mesh(merge(p), m);

// ---------------------------------------------------------------- blocks: one material for all of them
export const TINTS = ['#b07a62', '#cdbb9b', '#94705e', '#97a3a5', '#c4beb3', '#ebe3d6', '#96604f', '#778795', '#c79a4a'].map((c) => new THREE.Color(c));
/** What keeps its own colour. */
const PLAIN = { 3: '#ffffff', 5: '#8d9aa3', 6: '#9c856a', 7: '#a8a49c', 8: '#ffffff', 10: '#ffffff' };
const plain = Object.fromEntries(Object.entries(PLAIN).map(([k, c]) => [k, new THREE.Color(c)]));
const ROCK = ['#bcb4a5', '#98938a', '#a79c8a'].map((c) => new THREE.Color(c));
export const colorOf = (type, tint) => type === 11 ? ROCK[tint] || ROCK[0] : (type === 5 && tint === 8 ? TINTS[8] : plain[type] || TINTS[tint] || TINTS[0]);
export function blockMaterial() {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.9 }),
    tiles = { value: X.layers() };
  m.userData.lit = { value: 0.5 };
  m.onBeforeCompile = (s) => {
    s.uniforms.tiles = tiles;
    s.uniforms.lit = m.userData.lit;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 aHome; varying vec3 vHome; varying vec3 vSide; varying vec3 vIn; flat varying float vKind;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvHome = aHome.xyz; vKind = aHome.w; vIn = position; vSide = normal;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nprecision highp sampler2DArray;\nuniform sampler2DArray tiles; uniform float lit; varying vec3 vHome; varying vec3 vSide; varying vec3 vIn; flat varying float vKind; vec2 cellUv; float shine;')
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        vec3 a = abs(vSide), q = vIn + .5;
        bool one = vKind == 3. || vKind == 10.;
        vec3 w = one ? q : (vHome + q) * .5;
        cellUv = a.y > .6 ? w.xz : a.x > .6 ? vec2(w.z, w.y) : vec2(w.x, w.y);
        if (one || vKind != 8.) cellUv.y = 1. - cellUv.y;
        diffuseColor.rgb *= texture(tiles, vec3(cellUv, vKind)).rgb;
        // The lower edge of the world is dirty.
        diffuseColor.rgb *= .62 + .38 * smoothstep(-.5, 3., vHome.y + q.y);
        float room = fract(sin(dot(floor(vHome + .5), vec3(12.9898, 78.233, 37.719))) * 43758.5453);
        bool pane = vKind == 3. && a.y < .6 && cellUv.x > .1 && cellUv.x < .9 && cellUv.y > .1 && cellUv.y < .88;
        shine = pane && room < lit ? 1. : 0.;`,
      )
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nif (pane) roughnessFactor = .16; if (vKind == 5. || vKind == 10.) roughnessFactor = .5;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += shine * mix(vec3(1.2, .72, .3), vec3(.75, .8, .9), step(.7, fract(room * 17.))) * (.45 + .4 * cellUv.y);');
  };
  return m;
}
/** Many blocks in one draw call. */
export function pool(geometry, material, n) {
  const g = geometry.clone(),
    m = new THREE.InstancedMesh(g, material, n);
  m.home = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4);
  g.setAttribute('aHome', m.home);
  m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3);
  for (const a of [m.home, m.instanceColor, m.instanceMatrix]) a.setUsage(THREE.DynamicDrawUsage);
  m.frustumCulled = false;
  m.castShadow = m.receiveShadow = true;
  m.count = 0;
  return m;
}
export const boxShape = cube(1, 1, 1);
/** A broken block: no side is straight. */
export const shard = (() => {
  const g = new THREE.BoxGeometry(1, 1, 1, 2, 2, 2).toNonIndexed(),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i),
      h = (k) => (((Math.sin(x * 127.1 * k + y * 311.7 + z * 74.7 * k) * 43758.5453) % 1) + 1) % 1,
      s = 0.78 + h(1) * 0.3;
    p.setXYZ(i, x * s + (h(2) - 0.5) * 0.12, y * s + (h(3) - 0.5) * 0.12, z * s + (h(5) - 0.5) * 0.12);
  }
  g.computeVertexNormals();
  return g;
})();
/** A barrel instead of a box. */
export const barrel = () => {
  const m = new THREE.InstancedMesh(
    merge([
      part(lathe([[0, -0.5], [0.36, -0.5], [0.39, -0.47], [0.36, -0.44], [0.36, -0.18], [0.39, -0.15], [0.36, -0.12], [0.36, 0.12], [0.39, 0.15], [0.36, 0.18], [0.36, 0.44], [0.39, 0.47], [0.36, 0.5], [0, 0.47]], 18), '#b3261a'),
      part(cyl(0.375, 0.375, 0.2, 18, true), '#e8c23a'),
      part(cyl(0.06, 0.06, 0.05, 8), '#30302e', { at: [0.18, 0.5, 0] }),
    ]),
    MAT.paint,
    60,
  );
  m.count = 0;
  m.castShadow = true;
  m.frustumCulled = false;
  return m;
};

// ---------------------------------------------------------------- gloves. A fist around y, the arm towards +z
const U = 0.2,
  GLOVE = '#b98b4e',
  DARK = '#5d4327',
  VEST = '#d8611d';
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
  tube([[0.27, 0.5], [0.33, 0.6], [0.36, 1.2], [0.42, 4]], VEST);
  tube([[0.375, 0.9], [0.39, 0.95], [0.4, 1.35], [0.39, 1.4]], '#d9dcc8');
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
    arm = new THREE.Mesh(mirror(merge(wrist).scale(U, U, U)), MAT.soft);
  arm.position.set((left ? -0.13 : 0.13) * U, 0, 0.42 * U);
  g.add(new THREE.Mesh(mirror(merge(out).scale(U, U, U)), MAT.soft), arm);
  g.userData.arm = arm;
  return g;
}

// ---------------------------------------------------------------- tools
/** Three sticks with a clock. Along y. */
export function sticks(size = 1) {
  const g = new THREE.Group(),
    m = mesh([
      [[0, 0.052], [-0.046, -0.028], [0.046, -0.028]].map(([x, z]) => [part(cyl(0.045, 0.045, 0.4, 14), '#a8231a', { at: [x, 0, z] }), part(cyl(0.047, 0.047, 0.03, 14), '#d8c7a0', { at: [x, 0.19, z] }), part(cyl(0.047, 0.047, 0.03, 14), '#d8c7a0', { at: [x, -0.19, z] })]),
      [-0.09, 0.09].map((y) => part(cyl(0.103, 0.103, 0.045, 18), '#1d1c1b', { at: [0, y, 0] })),
      part(cube(0.11, 0.13, 0.05), '#2b2d30', { at: [0, 0, 0.11] }),
      part(cube(0.08, 0.04, 0.012), '#0d120e', { at: [0, 0.03, 0.138] }),
      rod(V(0.03, 0.2, 0.05), V(0.07, 0.27, 0.02), 0.008, '#c9b98a', 0.008, 6),
    ]),
    lamp = new THREE.Mesh(ball(0.016, 8, 6), new THREE.MeshBasicMaterial({ color: '#ff3020' }));
  lamp.position.set(0, -0.03, 0.14);
  g.add(m, lamp);
  g.userData.lamp = lamp;
  g.scale.setScalar(size);
  return g;
}
/** The box with the handle that everybody wants to push. */
export function plunger() {
  const g = new THREE.Group(),
    box = mesh(
      [
        part(cube(0.3, 0.24, 0.22), '#7a5230'),
        [-0.1, 0.1].map((y) => part(cube(0.31, 0.035, 0.23), '#3a3d42', { at: [0, y, 0] })),
        part(cyl(0.045, 0.05, 0.05, 16), '#c79a3a', { at: [0, 0.14, 0] }),
        pair((k) => part(cyl(0.013, 0.013, 0.05, 8), '#c79a3a', { at: [k * 0.1, 0.14, 0.05] })),
        part(cube(0.18, 0.07, 0.006), '#c9301f', { at: [0, 0, 0.113] }),
      ],
      MAT.paint,
    ),
    bar = mesh([part(cyl(0.015, 0.015, 0.3, 10), '#c3c7cc', { at: [0, 0, 0] }), part(cyl(0.024, 0.024, 0.32, 12), '#1f1e1d', { rotate: [0, 0, PI / 2], at: [0, 0.15, 0] }), pair((k) => part(ball(0.03, 10, 8), '#c9301f', { at: [k * 0.16, 0.15, 0] }))], MAT.paint);
  bar.position.y = 0.26;
  g.add(box, bar);
  g.userData.bar = bar;
  return g;
}
export function launcher() {
  return mesh(
    [
      part(lathe([[0.075, -0.75], [0.1, -0.78], [0.1, -0.7], [0.075, -0.62], [0.075, 0.5], [0.085, 0.52], [0.085, 0.62], [0.06, 0.62], [0.06, 0.4]], 22).rotateX(-PI / 2), '#4f5a3c'),
      [0.1, -0.35].map((z) => part(cyl(0.082, 0.082, 0.04, 22), '#24261f', { rotate: [PI / 2, 0, 0], at: [0, 0, -z] })),
      part(cube(0.035, 0.13, 0.05), '#24261f', { at: [0, -0.13, -0.12], rotate: [0.2, 0, 0] }),
      part(cube(0.035, 0.13, 0.05), '#24261f', { at: [0, -0.13, 0.16], rotate: [0.2, 0, 0] }),
      part(cube(0.02, 0.07, 0.02), '#24261f', { at: [-0.05, 0.1, -0.3] }),
      part(new THREE.TorusGeometry(0.028, 0.006, 6, 16), '#d3542a', { at: [-0.05, 0.155, -0.3] }),
      part(cyl(0.077, 0.077, 0.1, 22), '#d8a322', { rotate: [PI / 2, 0, 0], at: [0, 0, -0.44] }),
    ],
    MAT.paint,
  );
}
export const rocket = () => {
  const m = mesh([part(cyl(0.16, 0.16, 0.9, 14), '#59643f', { rotate: [PI / 2, 0, 0] }), part(new THREE.ConeGeometry(0.17, 0.42, 14), '#d2512a', { rotate: [PI / 2, 0, 0], at: [0, 0, 0.62] }), [0, 1, 2, 3].map((i) => part(cube(0.03, 0.34, 0.3), '#2c2d28', { at: [0, 0.2, -0.38] }).rotateZ((i * PI) / 2))], MAT.paint);
  m.castShadow = true;
  return m;
};
/** Lever with a knob, for the crane. */
export function levers() {
  const g = new THREE.Group();
  g.add(mesh([part(cube(0.5, 0.1, 0.16), '#33363b'), pair((k) => part(cyl(0.05, 0.06, 0.04, 14), '#1a1b1d', { at: [k * 0.15, 0.06, 0] }))], MAT.paint));
  g.userData.l = pair((k) => {
    const l = mesh([part(cyl(0.012, 0.014, 0.3, 10), '#c3c7cc', { at: [0, 0.15, 0] }), part(ball(0.04, 14, 10), k < 0 ? '#c9301f' : '#d8a322', { at: [0, 0.32, 0] })], MAT.metal);
    l.position.set(k * 0.15, 0.06, 0);
    g.add(l);
    return l;
  });
  return g;
}
export function wrecker() {
  const g = new THREE.Group(),
    b = mesh([part(ball(1, 32, 22), '#2f3236'), part(new THREE.TorusGeometry(1.0, 0.05, 8, 40), '#1d1f22', { rotate: [PI / 2, 0, 0] }), part(cyl(0.28, 0.42, 0.35, 18), '#24262a', { at: [0, 1.05, 0] }), part(new THREE.TorusGeometry(0.22, 0.07, 8, 18), '#5a5f66', { at: [0, 1.35, 0] })], MAT.metal);
  b.castShadow = true;
  g.add(b);
  return g;
}
/** A lattice beam along +x, one metre thick, `l` metres long. */
export function lattice(l, color = '#c98a1c', w = 1.1) {
  const p = [],
    e = w / 2,
    n = Math.round(l / w);
  for (const y of [-e, e]) for (const z of [-e, e]) p.push(part(cube(l, 0.14, 0.14), color, { at: [l / 2, y, z] }));
  for (let i = 0; i < n; i++) {
    const x = (i + 0.5) * (l / n),
      a = Math.atan2(w, l / n) * (i % 2 ? 1 : -1),
      s = Math.hypot(w, l / n);
    for (const k of [-e, e]) p.push(part(cube(s, 0.09, 0.09), color, { rotate: [0, 0, a], at: [x, 0, k] }), part(cube(s, 0.09, 0.09), color, { rotate: [PI / 2, 0, 0] }).rotateY(-a).translate(x, k, 0));
  }
  const m = mesh(p, MAT.paint);
  m.castShadow = true;
  return m;
}
/** The basket of the lift, seen from inside. */
export function basket() {
  const g = new THREE.Group(),
    y = '#c9921c',
    rail = mesh([rod(V(-1.2, 0, 0), V(1.2, 0, 0), 0.032, y), rod(V(-1.2, -0.42, 0.02), V(1.2, -0.42, 0.02), 0.022, y), [-0.95, -0.32, 0.32, 0.95].map((x) => rod(V(x, 0, 0), V(x, -0.9, 0.03), 0.02, y))], MAT.paint),
    sign = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 0.17), new THREE.MeshStandardMaterial({ map: X.texture(X.stripes, { color: true, repeat: [5, 1] }), roughness: 0.6 }));
  sign.position.set(0, -0.2, 0.012);
  g.add(rail, sign);
  return g;
}

// ---------------------------------------------------------------- the street around the job
export const PLACES = [
  { name: 'Dusk', high: '#27364e', low: '#c4794a', cloud: '#e0a27c', sun: '#ffb27a', power: 2.3, dir: [-16, 15, 12], hemi: ['#8293b0', '#5a4636', 1.6], fog: '#6d5a52', near: 46, far: 150, ground: '#b9a68f', lit: 0.4 },
  { name: 'Harbour', high: '#4b5a63', low: '#9aa6a6', cloud: '#c3cbc9', sun: '#dfe6e6', power: 1.7, dir: [10, 20, 14], hemi: ['#a9b8c0', '#55524a', 1.7], fog: '#8b9797', near: 30, far: 115, ground: '#a3a39b', lit: 0.25 },
  { name: 'Night', high: '#0c1322', low: '#33405e', cloud: '#4a5678', sun: '#9fb6e8', power: 1.55, dir: [12, 18, -10], hemi: ['#5a6c94', '#3d342c', 1.7], fog: '#1f283b', near: 40, far: 140, ground: '#8f8a86', lit: 0.62 },
  { name: 'Winter', high: '#5f7185', low: '#c9c3c0', cloud: '#e6e4e2', sun: '#fff0dc', power: 2.0, dir: [-14, 13, -12], hemi: ['#b9c6d6', '#7d7a78', 1.5], fog: '#a7adb5', near: 36, far: 130, ground: '#dfe5ea', lit: 0.35 },
];
export function skyDome(p) {
  const c = (x) => ({ value: new THREE.Color(x) });
  const m = new THREE.Mesh(
    new THREE.SphereGeometry(190, 32, 20),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: { a: c(p.high), b: c(p.low), c: c(p.cloud), f: c(p.fog), n: { value: X.texture(X.puffy) }, t: { value: 0 } },
      vertexShader: 'varying vec3 v; void main(){ v = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `uniform vec3 a, b, c, f; uniform sampler2D n; uniform float t; varying vec3 v;
        void main(){ vec3 d = normalize(v); vec3 k = mix(b, a, smoothstep(.0, .5, d.y));
          vec2 u = d.xz / (abs(d.y) + .22) * .11 + t * .002;
          float w = texture2D(n, u).r * .6 + texture2D(n, u * 2.7 + .3).r * .4;
          k = mix(k, c, smoothstep(.48, .8, w) * .55 * smoothstep(.02, .25, d.y));
          k = mix(f, k, smoothstep(-.01, .13, d.y));
          gl_FragColor = vec4(k, 1.);
          #include <colorspace_fragment>
        }`,
    }),
  );
  m.renderOrder = -2;
  return m;
}
export function street(place, seed) {
  const g = new THREE.Group(),
    R = dice(seed + 3);
  const map = X.texture(X.ground, { color: true, repeat: [9, 9] }),
    floor = new THREE.Mesh(new THREE.CircleGeometry(170, 48).rotateX(-PI / 2), new THREE.MeshStandardMaterial({ map, color: place.ground, roughness: 0.96 }));
  floor.geometry.attributes.uv.array.forEach((v, i, a) => (a[i] = v * 3.2));
  floor.receiveShadow = true;
  g.add(floor);
  // Houses far away.
  const [day, lit] = X.city.map((c, i) => X.texture(c, { color: true }));
  const mat = new THREE.MeshStandardMaterial({ map: day, emissiveMap: lit, emissive: '#ffffff', emissiveIntensity: place.lit * 1.5, roughness: 0.95, vertexColors: true }),
    houses = [];
  for (let i = 0; i < 46; i++) {
    const a = (i / 46) * 2 * PI + R() * 0.08,
      r = 52 + R() * 42,
      w = 9 + R() * 9,
      h = 9 + R() ** 2 * 44 * (r > 66 ? 1 : 0.45),
      d = 9 + R() * 7,
      b = cube(w, h, d),
      uv = b.attributes.uv,
      k = 0.55 + R() * 0.5,
      off = Math.floor(R() * 8) / 8;
    for (let n = 0; n < uv.count; n++) {
      const up = Math.abs(b.attributes.normal.getY(n)) > 0.5;
      uv.setXY(n, up ? 0.01 : off + (uv.getX(n) * Math.round(w / 2.4)) / 8, up ? 0.01 : (uv.getY(n) * Math.round(h / 2.8)) / 20);
    }
    b.setAttribute('color', new THREE.BufferAttribute(new Float32Array(uv.count * 3).fill(k), 3));
    b.rotateY(-a + PI / 2).translate(Math.cos(a) * r, h / 2 - 0.2, Math.sin(a) * r);
    houses.push(b);
  }
  const far = new THREE.Mesh(mergeGeometries(houses), mat);
  g.add(far);
  // A fence of boards around the job, and lamps.
  const boards = [],
    posts = [],
    n = 36,
    q = 44;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 2 * PI;
    if (i % 10 === 4) continue; // the gate
    boards.push(new THREE.PlaneGeometry(((2 * PI * q) / n) * 0.94, 1.7).translate(0, 1.15, -q).rotateY(a));
    posts.push(part(cube(0.22, 2.3, 0.22), '#4a4741', { at: [0, 1.1, -q - 0.1] }).rotateY(a + PI / n));
  }
  const fence = new THREE.Mesh(mergeGeometries(boards), new THREE.MeshStandardMaterial({ map: X.texture(X.hoarding, { color: true }), side: THREE.DoubleSide, roughness: 0.9 }));
  g.add(fence, mesh(posts));
  const lamps = [],
    bulbs = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * 2 * PI + 0.35,
      x = Math.cos(a) * 41,
      z = Math.sin(a) * 41;
    lamps.push(part(cyl(0.1, 0.15, 8.5, 8), '#2f3134', { at: [x, 4.2, z] }), part(cube(1.6, 0.12, 0.2), '#2f3134', { at: [0.7, 0, 0] }).rotateY(-a + PI).translate(x, 8.4, z));
    bulbs.push(V(x - Math.cos(a) * 1.4, 8.25, z - Math.sin(a) * 1.4));
  }
  const l = mesh(lamps, MAT.paint);
  g.add(l);
  for (const b of bulbs) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: X.texture(X.glow, { color: true }), color: '#ffcf8a', blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false, opacity: 0.35 + place.lit * 0.9 }));
    s.position.copy(b);
    s.scale.setScalar(2.6);
    g.add(s);
  }
  // Things that lie around on a building site.
  const bits = [],
    cone = (x, z) => [part(new THREE.ConeGeometry(0.26, 0.75, 12), '#d8541c', { at: [x, 0.42, z] }), part(cyl(0.14, 0.18, 0.13, 12), '#e8e2d6', { at: [x, 0.48, z] }), part(cube(0.62, 0.06, 0.62), '#2a2826', { at: [x, 0.04, z] })];
  for (let i = 0; i < 14; i++) {
    const a = R() * 2 * PI,
      r = 37.5 + R() * 4;
    bits.push(cone(Math.cos(a) * r, Math.sin(a) * r));
  }
  for (let i = 0; i < 5; i++) {
    const a = R() * 2 * PI,
      r = 39.5 + R() * 2,
      c = ['#4d6a7d', '#8a4a32', '#59684a'][i % 3];
    const [w, h, d] = [6, 2.5, 2.4],
      b = [part(cube(w, h, d), c, { at: [0, h / 2, 0] })];
    for (let k = -5; k <= 5; k++) b.push(part(cube(0.12, h * 0.9, d + 0.12), c, { at: [k * 0.52, h / 2, 0] }));
    b.flat().forEach((x) => bits.push(x.rotateY(-a + PI / 2 + (R() - 0.5)).translate(Math.cos(a) * r, 0, Math.sin(a) * r)));
  }
  const s = mesh(bits);
  s.castShadow = s.receiveShadow = true;
  g.add(s);
  return g;
}

// ---------------------------------------------------------------- things on the roofs. They fall with the block under them
export const PROP = {
  air: () => mesh([part(cube(1.5, 0.95, 1.2), '#a9aaa6', { at: [0, 0.48, 0] }), part(cyl(0.42, 0.42, 0.08, 18), '#3b3d3f', { at: [0, 0.98, 0] }), [0.2, 0.4, 0.6, 0.8].map((y) => part(cube(1.54, 0.05, 1.1), '#6e706e', { at: [0, y, 0] }))], MAT.paint),
  mast: () => mesh([rod(V(0, 0, 0), V(0, 4.2, 0), 0.06, '#8b8f94', 0.03), [1.6, 2.4, 3.2].map((y, i) => rod(V(-0.8 + i * 0.18, y, 0), V(0.8 - i * 0.18, y, 0), 0.03, '#8b8f94')), part(ball(0.1), '#d8301c', { at: [0, 4.25, 0] })], MAT.metal),
  dish: () => mesh([part(cyl(0.06, 0.06, 0.9, 8), '#6f7276', { at: [0, 0.45, 0] }), part(new THREE.SphereGeometry(0.8, 18, 8, 0, 6.3, 0, 0.95), '#c9c8c2', { rotate: [-2.2, 0, 0], at: [0, 1.35, 0.35] })], MAT.paint),
  sign: () => {
    const g = new THREE.Group(),
      m = new THREE.Mesh(cube(4.6, 1.3, 0.16), [0, 1, 2, 3, 4, 5].map((i) => (i > 3 ? new THREE.MeshStandardMaterial({ map: X.texture(X.hotel, { color: true }), emissiveMap: X.texture(X.hotel, { color: true }), emissive: '#ffffff', emissiveIntensity: 0.9 }) : new THREE.MeshStandardMaterial({ color: '#2a2320' }))));
    m.position.y = 2.7;
    g.add(m, mesh([-1.7, 1.7].map((x) => part(cube(0.12, 2.2, 0.12), '#55585c', { at: [x, 1.1, 0] }))));
    return g;
  },
};
