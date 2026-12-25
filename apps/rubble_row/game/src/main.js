import * as THREE from 'three';
import * as W from './core.js';
import * as B from './build.js';
import * as M from './models.js';
import * as X from './textures.js';
import * as sound from './sound.js';
import { Career, STYLES, TOOLS, TOP } from './career.js';

const { DT, KIND, NX, NZ, NY, at, mx, act: perform } = W;
const $ = (id) => document.getElementById(id),
  rnd = (a, b) => a + Math.random() * (b - a),
  clamp = (v, a, b) => Math.max(a, Math.min(b, v)),
  ease = (t) => t * t * (3 - 2 * t),
  PI = Math.PI,
  V = (x, y, z) => new THREE.Vector3(x, y, z);

// ---------------------------------------------------------------- host app
// Inside the Android app, Flutter adds a "Mav" channel and handles ads, saving
// and settings. In a plain browser the game does without it.
const send = (type, data = {}) => window.Mav && window.Mav.postMessage(JSON.stringify({ type, ...data }));
let save = { career: null, sound: true };
try {
  save = { ...save, ...JSON.parse(localStorage.getItem('rubble_row') || '{}') };
} catch {
  /* first run or private mode */
}
let career = new Career(save.career || {});
function store() {
  save.career = career.s;
  try {
    localStorage.setItem('rubble_row', JSON.stringify(save));
  } catch {
    /* private mode */
  }
  send('save', { save: JSON.stringify(save) });
}
const buzz = (strong) => (window.Mav ? send('haptic', { strong }) : navigator.vibrate?.(strong ? 40 : 12));
const YARD = 5; // the blast yard opens after this many jobs
let rewarded = false,
  inset = 0,
  mode = 'start', // start, shop, play, show (the replay), won
  paused = false,
  clock = 0,
  shake = 0,
  slow = 0, // seconds of slow motion left
  still = new URLSearchParams(location.search).has('still'), // only for checks
  pick = career.s.step, // the job on the start screen
  yard = false,
  result = null,
  doubled = false,
  counted = 1;

// ---------------------------------------------------------------- stage
const canvas = $('scene');
canvas.addEventListener('webglcontextlost', (e) => e.preventDefault());
// Android can take the graphics memory back while the app is hidden.
canvas.addEventListener('webglcontextrestored', () => location.reload());
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
} catch (error) {
  send('failed');
  throw error;
}
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.shadowMap.autoUpdate = false; // only when something has moved
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
const scene = new THREE.Scene(),
  camera = new THREE.PerspectiveCamera(66, 1, 0.08, 260),
  eyes = new THREE.Group(), // hands and tools
  lift = M.basket();
camera.rotation.order = 'YXZ';
camera.add(eyes);
scene.add(camera, lift);
{
  // What glass and steel reflect: an evening sky over dark houses.
  const room = new THREE.Scene();
  room.add(
    new THREE.Mesh(
      new THREE.SphereGeometry(10, 32, 20),
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        vertexShader: 'varying vec3 p; void main(){ p = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: `varying vec3 p; void main(){ vec3 c = p.y < 0. ? vec3(.12,.1,.085) : mix(vec3(.95,.62,.4), vec3(.2,.27,.38), smoothstep(.0,.55,p.y));
          float a = atan(p.x, p.z); c *= mix(1., .25, step(p.y, .12 + .1 * step(.2, sin(a * 9.))) * step(0., p.y));
          c += vec3(3.2,2.6,2.) * smoothstep(.93,.99,dot(p, normalize(vec3(-.6,.55,.45)))); gl_FragColor = vec4(c,1.); }`,
      }),
    ),
  );
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(room, 0.03).texture;
  scene.environmentIntensity = 0.55;
}
const sun = new THREE.DirectionalLight('#ffffff', 2),
  hemi = new THREE.HemisphereLight('#ffffff', '#444444', 1),
  flash = new THREE.PointLight('#ffb050', 0, 60, 1.3),
  lamp = new THREE.PointLight('#ffe2c0', 1.1, 5, 1.6); // on the helmet: the hands never disappear in the dark
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.bias = -0.0006;
sun.shadow.normalBias = 0.06;
Object.assign(sun.shadow.camera, { left: -33, right: 33, top: 33, bottom: -33, near: 4, far: 120 });
lamp.position.set(0.1, 0.35, 0.1);
camera.add(lamp);
scene.add(sun, sun.target, hemi, flash);
let place = null,
  town = null,
  dome = null;
function build(n) {
  if (place === M.PLACES[n]) return;
  place = M.PLACES[n];
  for (const o of [town, dome])
    if (o) {
      scene.remove(o);
      o.traverse((c) => {
        c.geometry?.dispose();
        if (c.material && !Object.values(M.MAT).includes(c.material)) for (const m of [c.material].flat()) m.map?.dispose(), m.emissiveMap?.dispose(), m.uniforms?.n?.value.dispose(), m.dispose();
      });
    }
  town = M.street(place, n * 17);
  dome = M.skyDome(place);
  scene.add(town, dome);
  scene.fog = new THREE.Fog(place.fog, place.near, place.far);
  sun.color.set(place.sun);
  sun.intensity = place.power;
  sun.position.set(...place.dir).multiplyScalar(2.6);
  hemi.color.set(place.hemi[0]);
  hemi.groundColor.set(place.hemi[1]);
  hemi.intensity = place.hemi[2];
  bricks.userData.lit.value = place.lit * 0.75;
}

// ---------------------------------------------------------------- blocks
const bricks = M.blockMaterial(),
  SOLID = 3600,
  standing = M.pool(M.boxShape, bricks, SOLID),
  falling = M.pool(M.boxShape, bricks, 2600),
  rubble = M.pool(M.shard, bricks, W.MANY),
  drums = M.barrel(),
  T = new THREE.Object3D(),
  mat = new THREE.Matrix4(),
  Q = new THREE.Quaternion(),
  Q2 = new THREE.Quaternion(),
  tint = new THREE.Color();
scene.add(standing, falling, rubble, drums);
const paint = (m, n, type, tone, id) => {
  tint.copy(M.colorOf(type, tone)).multiplyScalar(0.9 + (((id * 7919) % 97) / 97) * 0.17);
  tint.toArray(m.instanceColor.array, n * 3);
};
let world = null,
  version = -1,
  ago = 0, // part of a step that has not been simulated yet
  drumN = 0;
const drum = (x, y, z, q) => {
  if (drumN >= 60) return;
  T.position.set(x, y, z);
  q ? T.quaternion.copy(q) : T.quaternion.identity();
  T.scale.setScalar(1);
  T.updateMatrix();
  drums.setMatrixAt(drumN++, T.matrix);
};
let topNow = 0, // height of what still stands
  tall = 0;
let still0 = []; // barrels that stand
function drawStanding() {
  version = world.version;
  const { type } = world,
    L = NX * NZ,
    e = standing.instanceMatrix.array;
  let n = 0;
  still0 = [];
  topNow = 3;
  for (let i = 0; i < type.length && n < SOLID; i++) {
    const t = type[i];
    if (!t) continue;
    if (!world.own[i]) topNow = Math.floor(i / L) + 1;
    const x = i % NX,
      z = Math.floor(i / NX) % NZ,
      y = Math.floor(i / L);
    // Whoever has neighbours on every side cannot be seen.
    if (x && z && y && x < NX - 1 && z < NZ - 1 && type[i + 1] && type[i - 1] && type[i + NX] && type[i - NX] && type[i + L] && type[i - L] && ![i + 1, i - 1, i + NX, i - NX].some((k) => type[k] === W.BARREL)) continue;
    if (t === W.BARREL) {
      still0.push([mx(x), y + 0.5, mx(z)]);
      continue;
    }
    e.set([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, mx(x), y + 0.5, mx(z), 1], n * 16);
    standing.home.setXYZW(n, x, y, z, t);
    paint(standing, n++, t, world.tint[i], i);
  }
  standing.count = n;
  for (const a of [standing.instanceMatrix, standing.home, standing.instanceColor]) a.needsUpdate = true;
}
const ahead = V(0, 0, 0),
  held = new Map(); // block id under a thing on the roof: the piece it belongs to now
function drawFalling() {
  let n = 0;
  drumN = 0;
  for (const s of still0) drum(...s);
  const e = falling.instanceMatrix.array;
  held.clear();
  for (const p of world.pieces) {
    // Slow motion shows more pictures than there are steps: look a little ahead.
    const t = p.rest ? 0 : ago;
    Q.fromArray(p.q);
    ahead.fromArray(p.o);
    const w = ahead.length();
    if (w > 0.001 && t) Q.premultiply(Q2.setFromAxisAngle(ahead.divideScalar(w), w * t));
    mat.makeRotationFromQuaternion(Q);
    const m = mat.elements,
      [px, py, pz] = p.p.map((c, i) => c + p.v[i] * t),
      [cx, cy, cz] = p.c;
    for (const b of p.b) {
      const x = b[0] - cx,
        y = b[1] - cy,
        z = b[2] - cz,
        X0 = m[0] * x + m[4] * y + m[8] * z + px,
        Y0 = m[1] * x + m[5] * y + m[9] * z + py,
        Z0 = m[2] * x + m[6] * y + m[10] * z + pz;
      if (props.some((o) => o.id === b[6])) held.set(b[6], [X0, Y0, Z0, Q.clone(), p]);
      if (b[3] === W.BARREL) {
        drum(X0, Y0, Z0, Q);
        continue;
      }
      if (n >= 2600) break;
      const o = n * 16;
      for (let k = 0; k < 12; k++) e[o + k] = m[k];
      e[o + 12] = X0;
      e[o + 13] = Y0;
      e[o + 14] = Z0;
      e[o + 15] = 1;
      falling.home.setXYZW(n, b[0], b[1], b[2], b[3]);
      paint(falling, n++, b[3], b[4], b[6]);
    }
  }
  falling.count = n;
  drums.count = drumN;
  drums.instanceMatrix.needsUpdate = true;
  if (n) for (const a of [falling.instanceMatrix, falling.home, falling.instanceColor]) a.needsUpdate = true;
  // Crumbs that lie still keep their place in the list.
  const { crumbs } = world;
  let some = false;
  for (let i = 0; i < crumbs.length; i++) {
    const c = crumbs[i];
    if (!c.on && c.drawn) continue;
    some = true;
    const t = c.on ? ago : 0;
    T.position.set(c.p[0] + c.v[0] * t, c.p[1] + c.v[1] * t, c.p[2] + c.v[2] * t);
    T.rotation.set(c.a[0] + c.w[0] * t, c.a[1] + c.w[1] * t, c.a[2] + c.w[2] * t);
    T.scale.set(...c.s);
    T.updateMatrix();
    rubble.setMatrixAt(i, T.matrix);
    if (!c.seen) {
      c.seen = true;
      rubble.home.setXYZW(i, (i * 13) % 31, 4 + ((i * 7) % 13), (i * 5) % 17, c.type === W.GLASS ? W.STEEL : c.type);
      paint(rubble, i, c.type, c.tint, i);
      rubble.home.needsUpdate = rubble.instanceColor.needsUpdate = true;
    }
    c.drawn = !c.on;
  }
  rubble.count = crumbs.length;
  if (some) rubble.instanceMatrix.needsUpdate = true;
  return some || n > 0;
}
/** Things on the roof. They stay with the block below them, wherever that goes. */
let props = [];
const RIG = { block: ['air', 'mast', 'dish'], office: ['air', 'air', 'mast'], depot: ['air', 'dish'], parking: ['mast', 'air'], tower: ['sign', 'mast'], duo: ['dish', 'air', 'mast'] };
function rig() {
  for (const p of props) scene.remove(p.o), p.o.traverse((c) => (c.geometry?.dispose(), Array.isArray(c.material) && c.material.forEach((m) => (m.map?.dispose(), m.emissiveMap?.dispose(), m.dispose()))));
  props = [];
  const R = W.dice(world.total),
    roof = [];
  for (let i = 0; i < world.type.length - NX * NZ; i++) if (world.type[i] === W.SLAB && !world.own[i] && !world.type[i + NX * NZ] && !world.type[i + 2 * NX * NZ] && Math.floor(i / (NX * NZ)) > world.top - 9) roof.push(i);
  const free = roof.filter((i) => [1, -1, NX, -NX].every((d) => roof.includes(i + d)));
  for (const k of RIG[world.job.plan] || []) {
    if (!free.length) break;
    let i = free[Math.floor(R() * free.length)];
    if (k === 'sign') i = roof.reduce((a, b) => (b > a + NX * 3 ? b : a), 0); // near the edge
    if (props.some((p) => Math.abs((p.id % NX) - (i % NX)) < 3 && Math.abs(Math.floor(p.id / NX) - Math.floor(i / NX)) < 3)) continue;
    const o = M.PROP[k]();
    o.traverse((c) => (c.castShadow = true));
    props.push({ id: i, o, v: null, turn: k === 'sign' ? 0 : Math.floor(R() * 4) * (PI / 2) });
    scene.add(o);
  }
}
function drawProps(dt) {
  for (const p of props) {
    const { id, o } = p;
    if (world.type[id]) {
      o.position.set(mx(id % NX), Math.floor(id / (NX * NZ)) + 1, mx(Math.floor(id / NX) % NZ));
      o.rotation.set(0, p.turn, 0);
      continue;
    }
    const h = held.get(id);
    if (h) {
      o.quaternion.copy(h[3]);
      o.position.set(0, 0.5, 0).applyQuaternion(h[3]).add(ahead.set(h[0], h[1], h[2]));
      o.rotateY(p.turn);
      p.v = V(...h[4].v);
    } else {
      p.v ||= V(0, 0, 0);
      if (p.down) continue;
      p.v.y -= W.G * dt;
      o.position.addScaledVector(p.v, dt);
      o.rotateX(dt * 2.4);
      const f = world.floor(W.cx(o.position.x), W.cx(o.position.z)) + 0.25;
      if (o.position.y < f) (o.position.y = f), (p.down = true), burst(o.position, 14, { color: ['#c9c8c2', '#ffd9a0'], power: 4 });
    }
  }
}

// ---------------------------------------------------------------- dust, smoke, fire: soft pictures that always face the camera
class Cloud {
  constructor(max, map, add) {
    const g = new THREE.InstancedBufferGeometry(),
      q = new THREE.PlaneGeometry(1, 1);
    g.index = q.index;
    g.setAttribute('position', q.attributes.position);
    g.setAttribute('uv', q.attributes.uv);
    this.at = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4);
    this.hue = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4);
    this.spin = new THREE.InstancedBufferAttribute(new Float32Array(max), 1);
    g.setAttribute('aAt', this.at);
    g.setAttribute('aHue', this.hue);
    g.setAttribute('aSpin', this.spin);
    g.instanceCount = 0;
    this.mesh = new THREE.Mesh(
      g,
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: add ? THREE.AdditiveBlending : THREE.NormalBlending,
        uniforms: { map: { value: X.texture(map, { color: true }) } },
        vertexShader: `attribute vec4 aAt; attribute vec4 aHue; attribute float aSpin; varying vec2 vUv; varying vec4 vHue;
          void main(){ vUv = uv; vec4 p = modelViewMatrix * vec4(aAt.xyz, 1.); float c = cos(aSpin), s = sin(aSpin);
            vHue = aHue; vHue.a *= smoothstep(1.5, 9., -p.z);
            p.xy += mat2(c, s, -s, c) * position.xy * aAt.w; gl_Position = projectionMatrix * p; }`,
        fragmentShader: `uniform sampler2D map; varying vec2 vUv; varying vec4 vHue;
          void main(){ vec4 t = texture2D(map, vUv); gl_FragColor = vec4(t.rgb * vHue.rgb, t.a * vHue.a);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }`,
      }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = add ? 4 : 3;
    this.max = max;
    this.l = [];
    scene.add(this.mesh);
  }
  add(p, color, size, { v = [0, 0, 0], life = 2, grow = 1.5, alpha = 0.6, drag = 1.2, rise = 0, wait = 0 } = {}) {
    if (this.l.length >= this.max) this.l.splice(Math.floor(this.l.length * 0.2), 1);
    this.l.push({ p: [p.x, p.y, p.z], v, c: new THREE.Color(color), size, life, grow, alpha, drag, rise, t: -wait, a: rnd(0, 6), w: rnd(-0.3, 0.3) });
  }
  draw(dt) {
    let n = 0;
    this.l = this.l.filter((o) => (o.t += dt) < o.life);
    for (const o of this.l) {
      if (o.t < 0) continue;
      const k = o.t / o.life,
        f = Math.exp(-dt * o.drag);
      for (let i = 0; i < 3; i++) {
        o.v[i] *= f;
        o.p[i] += o.v[i] * dt;
      }
      o.p[1] += o.rise * dt;
      o.a += o.w * dt;
      const s = o.size * (1 + o.grow * (1 - (1 - k) ** 2));
      this.at.setXYZW(n, o.p[0], Math.max(s * 0.24, o.p[1]), o.p[2], s);
      this.hue.setXYZW(n, o.c.r, o.c.g, o.c.b, o.alpha * Math.min(1, k * 9) * (1 - k) ** 1.2);
      this.spin.setX(n++, o.a);
    }
    this.mesh.geometry.instanceCount = n;
    this.mesh.visible = n > 0;
    if (n) for (const a of [this.at, this.hue, this.spin]) a.needsUpdate = true;
  }
}
const smoke = new Cloud(130, X.puff),
  fire = new Cloud(70, X.puff, true),
  shine = new Cloud(40, X.glow, true);
const SPARKS = 700,
  bits = [],
  sparks = new THREE.InstancedMesh(new THREE.TetrahedronGeometry(0.09, 0), new THREE.MeshBasicMaterial({ toneMapped: false }), SPARKS);
sparks.frustumCulled = false;
for (let i = 0; i < SPARKS; i++) sparks.setColorAt(i, tint.set('#fff'));
scene.add(sparks);
function burst(p, n, { color, power = 6, up = 6, size = 1, life = 0.9, fall = 12 } = {}) {
  for (let i = 0; i < n; i++) {
    if (bits.length >= SPARKS) bits.shift();
    const a = rnd(0, 6.28),
      l = rnd(0.2, 1) * power;
    bits.push({ p: V(p.x, p.y, p.z), v: V(Math.cos(a) * l, rnd(0, 1) * up, Math.sin(a) * l), s: rnd(0.5, 1.5) * size, c: color[i % color.length], t: 0, life: life * rnd(0.6, 1.4), fall });
  }
}
const wave = new THREE.Mesh(new THREE.RingGeometry(0.72, 1, 56).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ color: '#ffe9c4', transparent: true, depthWrite: false, opacity: 0 }));
wave.position.y = 0.12;
wave.userData.t = 9;
scene.add(wave);
let light = 0,
  white = 0;
function drawEffects(dt) {
  smoke.draw(dt);
  fire.draw(dt);
  shine.draw(dt);
  for (let i = bits.length - 1; i >= 0; i--) {
    const b = bits[i];
    b.t += dt;
    if (b.t > b.life) {
      bits.splice(i, 1);
      continue;
    }
    b.v.y -= b.fall * dt;
    b.p.addScaledVector(b.v, dt);
    if (b.p.y < 0.05) (b.p.y = 0.05), (b.v.y *= -0.3), (b.v.x *= 0.6), (b.v.z *= 0.6);
  }
  sparks.count = bits.length;
  bits.forEach((b, i) => {
    T.position.copy(b.p);
    T.rotation.set(b.t * 9, b.t * 7 + i, 0);
    T.scale.setScalar(b.s * (1 - (b.t / b.life) ** 2));
    T.updateMatrix();
    sparks.setMatrixAt(i, T.matrix);
    sparks.setColorAt(i, tint.set(b.c));
  });
  if (bits.length) sparks.instanceMatrix.needsUpdate = sparks.instanceColor.needsUpdate = true;
  const u = wave.userData;
  u.t += dt;
  wave.visible = u.t < 0.7;
  wave.scale.setScalar(2 + u.t * 34);
  wave.material.opacity = Math.max(0, 0.42 * (1 - u.t / 0.7));
  light *= Math.exp(-dt * 7);
  flash.intensity = light;
  white *= Math.exp(-dt * 9);
  $('flash').style.opacity = white < 0.01 ? 0 : white;
}
const dustOf = (type) => (type === W.BRICK || type === W.TILE ? '#a58a78' : type === W.WOOD ? '#92816c' : '#aaa59c');

// ---------------------------------------------------------------- what the simulation tells
/** Blocks of the job that lie on the ground. What is still in the air does not count yet. */
function down() {
  let n = world.total - world.left;
  for (const p of world.pieces) if (p.rest !== 1) for (const b of p.b) if (!b[5]) n--;
  return n;
}
let count = 0, // blocks that have come down since the last action
  shown = 0,
  chain = 0,
  said = new Set(),
  dirt = 0,
  boomed = 0;
function hear() {
  const l = world.events;
  if (!l.length) return;
  const style = STYLES[career.s.style].c,
    hits = l.filter((e) => e.kind === 'crack' || e.kind === 'glass').length;
  let clinks = 0,
    booms = 0;
  for (const e of l) {
    if (e.kind === 'boom') {
      boomed = 1;
      chain++;
      if (booms++ < 3) {
        for (let i = 0; i < 6; i++) fire.add({ x: e.x + rnd(-1, 1), y: e.y + rnd(-0.6, 1), z: e.z + rnd(-1, 1) }, style[1 + (i % 2)], rnd(2.2, 3.6), { v: [rnd(-7, 7), rnd(1, 8), rnd(-7, 7)], life: rnd(0.35, 0.75), grow: 1.4, alpha: 1, drag: 4 });
        shine.add(e, style[0], 7, { life: 0.22, grow: 1.6, alpha: 1 });
        for (let i = 0; i < 5; i++) smoke.add({ x: e.x + rnd(-1, 1), y: e.y + rnd(0, 1.5), z: e.z + rnd(-1, 1) }, i % 2 ? '#4a4541' : '#6d655c', rnd(3, 5), { v: [rnd(-6, 6), rnd(2, 7), rnd(-6, 6)], life: rnd(1.6, 3), grow: 1.5, alpha: 0.65, drag: 2.4, rise: 0.8 });
        burst(e, 34, { color: style.slice(0, 3), power: 13, up: 13 });
        flash.position.set(e.x, e.y + 1, e.z).add(ahead.copy(camera.position).sub(flash.position).setLength(3.5)); // in front of the wall, not in it
        flash.color.set(style[1]);
        light = 330;
        wave.position.set(e.x, 0.12, e.z);
        wave.userData.t = 0;
        white = Math.max(white, 0.34);
        sound.play.boom(booms > 1 ? 0.6 : 1);
      }
      shake = Math.max(shake, 1);
      if (chain === 3 && !world.fuses0) word('Chain reaction!');
    }
    if (e.kind === 'crack' && Math.random() < 9 / hits) smoke.add(e, dustOf(e.type), rnd(1.6, 2.8), { v: [rnd(-2, 2), rnd(-1, 2), rnd(-2, 2)], life: rnd(0.9, 2), grow: 1.7, alpha: 0.5 });
    if (e.kind === 'glass' && clinks++ < 5) {
      burst(e, 5, { color: ['#dcecf2', '#9fb6c2'], power: 4, up: 3, size: 0.8 });
      if (clinks === 1) sound.play.glass(0.14);
    }
    if (e.kind === 'land') {
      if (Math.random() < 0.35) smoke.add(e, '#b0a698', rnd(2, 3.4), { v: [rnd(-3, 3), 0.4, rnd(-3, 3)], life: rnd(1.4, 2.6), grow: 1.9, alpha: 0.42 });
      if (mode !== 'won' && Math.random() < 0.3) sound.play.stone(rnd(0.08, 0.3));
    }
    if (e.kind === 'clang') {
      sound.play.clang();
      shake = Math.max(shake, 0.9);
      slow = Math.max(slow, 0.35);
      burst(e, 26, { color: ['#ffe0a0', '#ffb14a'], power: 8, up: 7 });
    }
    if (e.kind === 'tip' && e.n > 60) {
      sound.play.groan();
      slow = Math.max(slow, Math.min(1.3, 0.5 + e.n / 700));
      if (e.n > 120) word('Timber!');
    }
    if (e.kind === 'fall' && e.n > 80) {
      sound.play.groan();
      slow = Math.max(slow, 0.5);
      if (e.n > 200) word('Pancake!');
    }
    if (e.kind === 'gold') {
      if (mode === 'play') pop(e, yard ? 'Safe!' : '+25', 'gold');
      burst(e, 40, { color: ['#ffd76a', '#ffb52e', '#fff3c0'], power: 6, up: 11, life: 1.4 });
      sound.play.gold();
    }
  }
  if (hits > 5 && mode !== 'won') sound.play.slab(Math.min(0.9, hits / 40));
  l.length = 0;
}
/** One word per action, in the middle of the screen. */
function word(text) {
  if (mode !== 'play' || said.has(text)) return;
  said.add(text);
  const b = $('banner');
  b.textContent = text;
  b.className = 'outlined';
  void b.offsetWidth;
  b.classList.add('go');
  sound.play.word();
}
const S3 = V(0, 0, 0);
function project(p) {
  S3.set(p.x ?? p[0], p.y ?? p[1], p.z ?? p[2]).project(camera);
  return [(S3.x * 0.5 + 0.5) * innerWidth, (-S3.y * 0.5 + 0.5) * high, S3.z < 1];
}
function pop(p, text, kind = '') {
  const e = document.createElement('div'),
    [x, y] = project(p);
  e.className = `pop ${kind}`;
  e.textContent = text;
  e.style.left = `${clamp(x, 60, innerWidth - 60)}px`;
  e.style.top = `${clamp(y, 120, high - 120)}px`;
  e.addEventListener('animationend', () => e.remove());
  if ($('pops').childElementCount < 8) $('pops').append(e);
}

// ---------------------------------------------------------------- the hands
// Right and left: place and angles, seen from the eyes.
const HOLD = {
    tnt: { R: [0.115, -0.17, -0.5, 0.25, -0.1, -0.25], L: [-0.2, -0.4, -0.5, 0, 0, -PI / 2] },
    armed: { R: [0.125, -0.17, -0.5, 0.25, -0.1, -0.25], L: [-0.12, -0.165, -0.5, 0.35, 0, -PI / 2] },
    ball: { R: [0.06, -0.185, -0.52, 0.25, 0, 0], L: [-0.06, -0.185, -0.52, 0.25, 0, 0] },
    rocket: { R: [0.105, -0.2, -0.36, 0.2, 0, 0], L: [0.06, -0.185, -0.55, 0.2, 0, 0] },
    none: { R: [0.24, -0.5, -0.45, 0, 0, -0.2], L: [-0.24, -0.5, -0.45, 0, 0, 0.2] },
  },
  hands = { R: M.hand(false), L: M.hand(true) },
  open = M.hand(true, 'flat'), // wipes the visor
  now = { R: [...HOLD.none.R], L: [...HOLD.none.L] },
  gear = { tnt: M.sticks(0.42), plunger: M.plunger(), ball: M.levers(), rocket: M.launcher() },
  low = { plunger: -0.5, ball: -0.5, rocket: -0.6 },
  AHEAD = V(0, 0, 1),
  elbow = V(0, 0, 0);
for (const h of [hands.R, hands.L, open]) h.scale.setScalar(0.62);
gear.plunger.scale.setScalar(0.42);
gear.ball.scale.setScalar(0.4);
gear.rocket.scale.setScalar(0.62);
gear.tnt.rotation.set(0, 0.5, 0);
hands.R.add(gear.tnt);
eyes.add(hands.R, hands.L, open, gear.plunger, gear.ball, gear.rocket);
open.visible = false;
let tool = 'tnt',
  toss = 0, // the throw, from 1 to 0
  push = 0, // the plunger or a lever goes down
  wipe = -1;
function reachBack(h, side) {
  // The arm points from the wrist to an elbow below the camera.
  const { arm } = h.userData;
  elbow.set(side * 0.3, -0.62, 0.05).applyMatrix4(h.matrix.clone().invert()).sub(arm.position).normalize();
  if (elbow.z < 0.35) elbow.setZ(0).normalize().multiplyScalar(0.94).setZ(0.35);
  arm.quaternion.setFromUnitVectors(AHEAD, elbow);
}
function drawHands(dt) {
  const film = mode !== 'play';
  eyes.visible = lift.visible = !film;
  if (film) return;
  const idle = phase !== 'aim' || wipe >= 0,
    armed = tool === 'tnt' && charges.length > 0,
    key = phase === 'press' ? (tool === 'tnt' ? 'armed' : tool) : idle ? 'none' : armed ? 'armed' : tool,
    want = HOLD[key],
    e = 1 - Math.exp(-dt * 11),
    bx = Math.sin(clock * 1.1) * 0.003 - turn * 0.05,
    by = Math.sin(clock * 1.7) * 0.004;
  toss = Math.max(0, toss - dt * 3.2);
  push = Math.max(0, push - dt * 2.4);
  const p = Math.sin(Math.min(1, push * 1.6) * PI * 0.5);
  for (const s of ['R', 'L']) {
    const n = now[s],
      h = hands[s];
    want[s].forEach((v, i) => (n[i] += (v - n[i]) * e));
    h.position.set(n[0] + bx, n[1] + by, n[2]);
    h.rotation.set(n[3], n[4], n[5]);
    if (s === 'R' && toss) {
      const k = Math.sin(toss * PI);
      h.position.z -= k * 0.24;
      h.position.y += k * 0.12;
      h.rotation.x -= k * 1.1;
    }
    if (tool === 'tnt' && s === 'L') h.position.y -= p * 0.046;
    if (tool === 'ball') (h.position.z -= p * 0.05), (h.rotation.x -= p * 0.5);
    if (tool === 'rocket') h.position.z += p * 0.12;
    h.updateMatrix();
    reachBack(h, s === 'R' ? 1 : -1);
  }
  gear.tnt.visible = tool === 'tnt' && !idle && kit.tnt > 0 && toss < 0.55;
  const rise = (k, up) => {
    low[k] += ((up ? 0 : -0.45) - low[k]) * e;
    gear[k].visible = low[k] > -0.4;
    return low[k];
  };
  gear.plunger.position.set(-0.12 + bx, -0.321 + by + rise('plunger', key === 'armed'), -0.5);
  gear.plunger.rotation.set(0.25, 0.12, 0);
  gear.plunger.userData.bar.position.y = 0.26 - p * 0.11;
  gear.ball.position.set(bx, -0.3 + by + rise('ball', key === 'ball'), -0.56);
  gear.ball.rotation.x = 0.35;
  gear.ball.userData.l.forEach((l, i) => (l.rotation.x = -p * (i ? 0.7 : 0.35)));
  gear.rocket.position.set(0.1 + bx, -0.1 + by + rise('rocket', key === 'rocket'), -0.42 + (tool === 'rocket' ? p * 0.12 : 0));
  gear.rocket.rotation.set(0.05 + (tool === 'rocket' ? p * 0.12 : 0), 0.06, 0);
  // A dirty visor is wiped as soon as it is quiet.
  if (wipe >= 0) {
    wipe += dt * 1.35;
    const k = ease(clamp(wipe, 0, 1));
    open.visible = true;
    open.position.set(0.24 - k * 0.5, -0.1 + Math.sin(k * PI) * 0.09, -0.42);
    open.rotation.set(-0.2, 0.3, 0.5 - k * 0.9);
    open.updateMatrix();
    reachBack(open, 0.3);
    $('dust').style.setProperty('--wipe', `${114 - k * 128}%`);
    if (wipe >= 1.05) {
      wipe = -1;
      dirt = 0;
      open.visible = false;
      $('dust').style.setProperty('--wipe', '114%');
    }
  }
  $('dust').style.opacity = dirt;
}
{
  // Dirt, painted once: thick at the edges, thin where one looks through.
  const c = X.canvas(200, 400, (x) => {
    const d = x.createImageData(200, 400);
    for (let j = 0; j < 400; j++)
      for (let i = 0; i < 200; i++) {
        const e = Math.hypot((i - 100) / 100, (j - 190) / 200),
          big = X.noise(i / 34, j / 34) * 0.6 + X.noise(i / 11, j / 11) * 0.4,
          fine = X.noise(i / 2.1 + 40, j / 2.1),
          a = clamp((big - 0.62 + e * 0.32) * 2.1, 0, 0.8) + (fine > 0.86 ? 0.35 : 0),
          k = 0.8 + fine * 0.3;
        d.data.set([142 * k, 126 * k, 106 * k, clamp(a, 0, 0.9) * 255], (j * 200 + i) * 4);
      }
    x.putImageData(d, 0, 0);
  });
  $('dust').style.backgroundImage = `url(data:${c.toDataURL().slice(5)})`;
}

// ---------------------------------------------------------------- the crane, rockets, sticks
const crane = { ball: M.wrecker(), jib: M.lattice(30), mast: M.lattice(1), rope: new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 1, 6), M.MAT.metal.clone()), up: 0 };
crane.mast = M.lattice(46).rotateZ(PI / 2);
crane.rope.material.vertexColors = false;
crane.rope.material.color.set('#24262a');
crane.hook = new THREE.Group();
crane.hook.add(crane.jib, crane.mast);
scene.add(crane.ball, crane.rope, crane.hook);
const missile = M.rocket();
missile.scale.setScalar(1.5);
scene.add(missile);
function drawTools(dt) {
  let ball = null,
    shot = null;
  for (const t of world.tools) t.kind === 'ball' ? (ball = t) : (shot = t);
  crane.ball.visible = crane.rope.visible = crane.hook.visible = !!ball;
  if (ball) {
    const p = V(...ball.p),
      top = V(...ball.at),
      gone = clamp((ball.t - 5.5) / 0.9, 0, 1);
    if (gone) p.y += ease(gone) * 26;
    crane.ball.position.copy(p);
    crane.ball.scale.setScalar(ball.size);
    crane.ball.quaternion.setFromUnitVectors(V(0, 1, 0), top.clone().sub(p).normalize());
    const l = Math.max(0.1, top.distanceTo(p) - ball.size);
    crane.rope.position.copy(p).lerp(top, 0.5 + (ball.size * 0.5) / (l + ball.size));
    crane.rope.quaternion.copy(crane.ball.quaternion);
    crane.rope.scale.set(1, l, 1);
    crane.hook.position.copy(top).y += 0.6;
    crane.hook.rotation.y = Math.atan2(-ball.d[0], -ball.d[2]) + 0; // the arm comes from the side
    crane.mast.position.set(29, -46 + 1, 0);
  }
  missile.visible = !!shot;
  if (shot) {
    missile.position.set(...shot.p);
    missile.quaternion.setFromUnitVectors(AHEAD, V(...shot.d));
    const b = { x: shot.p[0] - shot.d[0], y: shot.p[1] - shot.d[1], z: shot.p[2] - shot.d[2] };
    smoke.add(b, '#b9b3a8', 0.7, { life: 1.3, grow: 2.5, alpha: 0.5 });
    shine.add(b, '#ffb050', 1.6, { life: 0.09, alpha: 1 });
  }
  for (const c of charges) {
    if (c.t < 1) {
      c.t = Math.min(1, c.t + dt / c.time);
      c.o.position.lerpVectors(c.from, c.to, c.t).y += Math.sin(c.t * PI) * 2.2;
      c.o.rotation.set(c.t * 13, c.t * 5, 0);
      if (c.t >= 1) land(c);
    }
    c.o.userData.lamp.visible = (clock * 2.4) % 1 < 0.55;
    c.glow.material.opacity = c.t < 1 ? 0.2 : 0.25 + 0.55 * Math.max(0, Math.sin(clock * 15));
  }
}

// ---------------------------------------------------------------- a job
let phase = 'aim', // aim, press, run
  kit = {},
  charges = [],
  aim = null, // where a ball or a rocket should go
  past = [], // everything done so far, for the replay
  tick = 0,
  quiet = 0,
  fell = 0, // blocks down before this action
  met = false,
  given = false, // the extra sticks from a video
  start0 = 0;
const jobNo = () => pick,
  az = { v: 0.8, want: 0.8 },
  hi = { v: 7, want: 7 },
  eye = { far: 25, zoom: 1, x: 0 };
let turn = 0; // how fast the lift drives round
function load(n) {
  world = B.site(n);
  build(world.job.place);
  version = -1;
  ago = 0;
  tick = 0;
  past = [];
  clearCharges();
  aim = null;
  smoke.l.length = fire.l.length = shine.l.length = bits.length = 0;
  rubble.count = falling.count = 0;
  rig();
  // Far enough to see it all.
  let wide = 0;
  for (let i = 0; i < world.type.length; i++) if (world.type[i] && !world.own[i]) wide = Math.max(wide, Math.hypot(mx(i % NX), mx(Math.floor(i / NX) % NZ)));
  eye.far = clamp(9.5 + wide * 1.45 + world.top * 0.42, 24, 36);
  tall = world.top;
  dirtyShadow = true;
}
function clearCharges() {
  for (const c of charges) scene.remove(c.o), c.glow.material.dispose();
  charges = [];
}
function begin(n = pick, free = false) {
  yard = free;
  load(n);
  kit = free ? { tnt: 99, ball: 99, rocket: 99 } : { ...world.job.kit };
  tool = kit.tnt ? 'tnt' : kit.ball ? 'ball' : 'rocket';
  mode = 'play';
  phase = 'aim';
  paused = given = doubled = met = false;
  result = null;
  count = shown = fell = dirt = slow = 0;
  wipe = -1;
  az.want = Math.atan2(place.dir[2], place.dir[0]) + (n % 2 ? 0.55 : -0.5); // the sunny side
  az.v = az.want - 0.9;
  hi.want = clamp(world.top * 0.36, 5, 9);
  hi.v = 1.6;
  eye.zoom = 1;
  if (world.job.guards.length && !free) {
    // Nothing that has to stay should stand in the way at the start.
    const g = world.job.guards.map((x) => Math.atan2(x[2], x[1]));
    while (g.some((v) => Math.cos(v - az.want) > 0.82)) az.want += 0.2;
  }
  $('banner').className = '';
  $('pops').textContent = '';
  $('count').classList.remove('on');
  start0 = clock;
  send('start');
  screen();
}
/** The first solid block on this line of sight. */
const ray = V(0, 0, 0);
function look(x, y) {
  camera.updateMatrixWorld();
  ray.set((x / innerWidth) * 2 - 1, 1 - (y / high) * 2, 0.5).unproject(camera).sub(camera.position).normalize();
  const o = camera.position.toArray(),
    d = ray.toArray(),
    h = world.ray(o, d, 95, true);
  return h && { ...h, o, d, p: o.map((c, i) => c + d[i] * h.l) };
}
function tap(x, y) {
  if (mode === 'show') return finish2();
  if (mode !== 'play' || phase !== 'aim' || paused) return;
  if (tool === 'tnt') {
    // A stick that is already there comes back.
    const near = charges
      .map((c) => {
        const [a, b] = project(c.to);
        return [Math.hypot(a - x, b - y), c];
      })
      .sort((a, b) => a[0] - b[0])[0];
    if (near && near[0] < 24 && near[1].t >= 1) {
      const c = near[1];
      charges.splice(charges.indexOf(c), 1);
      scene.remove(c.o);
      kit.tnt++;
      sound.play.take();
      return screen();
    }
  }
  const h = look(x, y);
  if (!h) return sound.play.no();
  if (!kit[tool]) {
    sound.play.no();
    return tell('Nothing left. Press BOOM or change the tool');
  }
  if (tool === 'tnt') {
    kit.tnt--;
    toss = 1;
    const o = M.sticks(2.1),
      s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowMap, color: '#ff3a20', blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
    s.scale.setScalar(1.5);
    s.position.z = 0.1;
    o.add(s);
    const to = V(...h.p).add(V(...h.side).multiplyScalar(0.16)),
      from = camera.localToWorld(V(0.12, -0.1, -0.9));
    o.position.copy(from);
    scene.add(o);
    charges.push({ o, glow: s, cell: [h.x, h.y, h.z], side: h.side, broken: h.broken, d: h.d, from, to, t: 0, time: 0.22 + h.l * 0.014 });
    sound.play.toss();
  } else {
    aim = h;
    sound.play.tick();
  }
  if (career.s.jobs < 2) told = 0;
  screen();
}
const glowMap = X.texture(X.glow, { color: true });
function land(c) {
  // Through the window, if there was one.
  for (const g of c.broken) doIt({ k: 'glass', c: g, v: c.d.map((v) => v * 9) });
  c.o.position.copy(c.to);
  c.o.lookAt(c.to.clone().add(V(...c.side)));
  c.o.rotateZ(rnd(-0.5, 0.5));
  sound.play.stick();
  buzz(false);
  screen();
}
/** Every action is written down, with its moment. */
function doIt(a) {
  past.push({ ...a, tick });
  perform(world, a);
}
function fireNow() {
  if (mode !== 'play' || phase !== 'aim' || paused) return;
  const { power } = career;
  if (tool === 'tnt') {
    if (!charges.length || charges.some((c) => c.t < 1)) return;
  } else if (!aim || !kit[tool]) return;
  phase = 'press';
  push = 1;
  fell = down();
  count = shown = chain = 0;
  said = new Set();
  sound.play.push();
  buzz(true);
  let a;
  if (tool === 'tnt') a = { k: 'boom', l: charges.map((c) => c.cell), ...power.tnt };
  else {
    kit[tool]--;
    const { p, d } = aim;
    if (tool === 'ball') {
      const l = Math.hypot(d[0], d[2]) || 1;
      a = { k: 'ball', to: p, dir: [d[0] / l, 0, d[2] / l], ...power.ball };
      sound.play.winch();
    } else {
      const from = camera.localToWorld(V(0.15, -0.1, -2.2)).toArray(),
        q = p.map((c, i) => c - from[i]),
        l = Math.hypot(...q);
      a = { k: 'rocket', from, dir: q.map((c) => c / l), ...power.rocket };
    }
  }
  later(tool === 'tnt' ? 0.3 : 0.12, () => {
    if (a.k === 'rocket') {
      sound.play.rocket();
      shake = 0.5;
      const c = camera.localToWorld(V(0.15, -0.1, -1.4));
      for (let i = 0; i < 6; i++) smoke.add(c, '#b9b3a8', 1.2, { v: [rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)], life: 1, alpha: 0.5 });
    }
    if (a.k === 'boom') slow = 0.55;
    doIt(a);
    clearCharges();
    aim = null;
    phase = 'run';
    quiet = 0;
    screen();
  });
  screen();
}
let queue = [];
const later = (t, f) => queue.push({ t, f });
const calm = () => !world.fuses.length && !world.tools.length && !world.dirty && !world.pieces.some((p) => p.rest !== 1);
/** After the last stone: what now? */
function settled() {
  const { job } = world,
    left = kit.tnt + kit.ball + kit.rocket;
  phase = 'aim';
  if (dirt > 0.3) (wipe = 0), sound.play.wipe();
  else dirt = 0;
  if (!kit[tool]) tool = ['tnt', 'ball', 'rocket'].find((k) => kit[k]) || tool;
  if (yard) {
    if (world.done > 0.97) word('Total wipeout!');
    return screen();
  }
  const done = Math.floor(world.done * 100);
  if (done >= 95) word('Total wipeout!');
  if (done >= job.goal && !met) {
    met = true;
    sound.play.win();
  }
  if (done >= 95 || !left) later(done >= 95 ? 1.5 : 0.7, finish);
  screen();
}
function finish() {
  if (mode !== 'play') return;
  const { job } = world,
    done = world.done,
    n = pick;
  phase = 'run';
  if (done * 100 < job.goal) {
    result = { won: false, done, coins: 0, stars: [false, false, false] };
    sound.play.lose();
    mode = 'won';
    send('over');
    return screen();
  }
  result = { won: true, done, no: n, ...career.finish(n, { done, goal: job.goal, hurt: world.hurt, others: world.others, left: kit.tnt + kit.ball + kit.rocket, gold: world.gold, blocks: world.total - world.left }) };
  result.hurt = world.hurt;
  result.others = world.others;
  result.goal = job.goal;
  store();
  replay();
}

// ---------------------------------------------------------------- the replay: the same actions in a new world, filmed from the air
let film = null;
function replay() {
  const list = past,
    from = az.v;
  load(pick);
  // Up to a moment before the first bang.
  const first = Math.max(0, (list.find((a) => a.k !== 'glass')?.tick ?? 0) - 20);
  film = { list, i: 0, a: from + 0.9, t: 0, end: 0 };
  while (tick < first) stepWorld();
  world.events.length = 0;
  mode = 'show';
  phase = 'run';
  dirt = 0;
  $('dust').style.opacity = 0;
  $('count').classList.remove('on');
  send('paused'); // nothing to lose now: Back may close the app
  screen();
}
function finish2() {
  if (mode !== 'show') return;
  mode = 'won';
  counted = 0;
  slow = 0;
  if (world.fuses.length) world.fuses.length = 0; // no bangs behind the prize
  sound.rumble(0);
  $('banner').className = '';
  send('over');
  starsShown = 0;
  screen();
}
let starsShown = 3;

function stepWorld() {
  if (film) for (; film.i < film.list.length && film.list[film.i].tick <= tick; film.i++) perform(world, film.list[film.i]);
  world.step();
  tick++;
}

// ---------------------------------------------------------------- screens
let told = 0,
  tipText = '';
const tell = (t) => {
  $('tip').textContent = tipText = t;
};
const NAME = { cottage: 'the cottage', statue: 'the statue', glasshouse: 'the greenhouse' };
function advice() {
  if (yard) return '';
  const first = career.s.step === 0;
  if (tool === 'tnt') {
    if (!charges.length) return first ? 'Tap a wall near the ground: throw dynamite' : pick < 3 ? 'Drag to drive round it' : '';
    if (first && charges.length === 1 && kit.tnt) return 'One more next to it. Or press BOOM!';
    return '';
  }
  if (!aim) return tool === 'ball' ? 'Tap where the ball should hit' : 'Tap where the rocket should go';
  return '';
}
const GLYPH = Object.fromEntries([...document.querySelectorAll('#kit button')].map((b) => [b.dataset.tool, b.querySelector('svg').outerHTML]));
GLYPH.pay = '<svg viewBox="0 0 48 48"><rect x="8" y="5" width="30" height="38" rx="3" fill="#fff4dc"/><path d="M14 14h18M14 21h18M14 28h10" fill="none"/><circle cx="33" cy="34" r="9" fill="#d9a03a"/></svg>';
function screen() {
  const body = document.body,
    s = career.s;
  body.dataset.screen = paused ? 'paused' : mode;
  $('sound').setAttribute('aria-pressed', String(save.sound));
  $('coins').textContent = s.coins.toLocaleString('en');
  if (mode === 'start') {
    const j = B.job(pick),
      got = s.stars[pick] || 0;
    $('j-no').textContent = `Job ${pick + 1}`;
    $('j-name').textContent = B.NAMES[j.plan];
    $('j-stars').innerHTML = [0, 1, 2].map((i) => `<svg class="star ${i < got ? 'on' : ''}" viewBox="0 0 24 24">${STAR}</svg>`).join('');
    $('j-prev').disabled = pick === 0;
    $('j-next').disabled = pick >= s.step;
    const shut = s.step < YARD;
    $('s-yard').textContent = shut ? `Blast yard: after job ${YARD}` : 'Blast yard: no limits';
    $('s-yard').disabled = shut;
    $('s-yard').style.opacity = shut ? 0.55 : 1;
  }
  if (mode === 'play') {
    const { job } = world;
    $('job').textContent = yard ? 'Blast yard' : `Job ${pick + 1}: ${B.NAMES[job.plan]}`;
    $('mark').style.left = `${job.goal}%`;
    $('mark').hidden = yard;
    $('safe').textContent = yard || !job.guards.length ? '' : `Do not hit ${job.guards.map((g) => NAME[g[0]]).join(' or ')}!`;
    $('low').classList.toggle('away', phase !== 'aim');
    for (const b of document.querySelectorAll('#kit button')) {
      const k = b.dataset.tool;
      b.hidden = !yard && !job.kit[k] && !kit[k];
      b.classList.toggle('on', k === tool);
      b.classList.toggle('none', !kit[k] && !(k === 'tnt' && charges.length));
      b.lastElementChild.textContent = yard ? '' : kit[k];
      b.lastElementChild.hidden = yard;
    }
    const ready = tool === 'tnt' ? charges.length && charges.every((c) => c.t >= 1) : aim;
    $('fire').textContent = { tnt: 'BOOM!', ball: 'SWING!', rocket: 'FIRE!' }[tool];
    $('fire').style.visibility = ready ? 'visible' : 'hidden';
    $('fire').hidden = !ready && (met || yard);
    $('finish').hidden = !(met || yard);
    $('finish').textContent = yard ? 'New building' : 'Finish job';
    tell(advice());
  }
  if (mode === 'won' && result) {
    const { won, done, stars } = result,
      pct = Math.floor(done * 100);
    $('w-title').textContent = won ? (pct >= 95 ? 'Flattened!' : 'Job done!') : 'Still standing!';
    $('w-text').textContent = won ? `${pct}% is rubble` : `${pct}% down. You need ${world.job.goal}%.`;
    $('w-stars').hidden = $('w-list').hidden = $('w-coins').hidden = !won;
    if (won) {
      const l = [`${result.goal}% knocked down`, result.others ? (stars[1] ? 'Nothing else damaged' : `Neighbours hit: ${result.hurt} blocks`) : '95% flattened', 'A tool to spare'];
      $('w-list').innerHTML = l.map((t, i) => `<li class="${stars[i] ? 'on' : ''}">${stars[i] ? '+' : '-'} ${t}</li>`).join('');
      [...$('w-stars').children].forEach((e, i) => {
        const on = stars[i] && i < starsShown;
        e.classList.toggle('hit', on);
        e.classList.toggle('on', on);
      });
    }
    $('next').textContent = won ? (pick < s.step ? 'Next job' : 'Again') : 'Try again';
    $('double').hidden = !won || !rewarded || doubled;
    $('extra').hidden = won || !rewarded || given;
    pay();
  }
  if (mode === 'shop') shop();
  layout();
}
const STAR = document.querySelector('.star').innerHTML,
  pay = () => {
    if (result?.won) $('w-coins').innerHTML = `<i class="coin"></i> ${Math.round(result.coins * (doubled ? 2 : 1) * counted).toLocaleString('en')}`;
  };
function shop() {
  const s = career.s,
    list = $('items');
  list.textContent = '';
  const row = (icon, name, text, label, off, f, key) => {
    const e = document.createElement('div');
    e.className = 'item';
    e.innerHTML = `${icon}<div><b>${name}</b>${text}</div><button data-key="${key}">${label}</button>`;
    const b = e.querySelector('button');
    b.disabled = off;
    b.addEventListener('click', () => {
      if (!f()) return;
      sound.play.buy();
      store();
      screen();
    });
    list.append(e);
  };
  const cash = (n) => `<i class="coin"></i> ${n.toLocaleString('en')}`;
  for (const [k, t] of Object.entries(TOOLS)) {
    const c = career.price(k),
      l = s.level[k];
    row(GLYPH[k], t.name, `${t.does}<div class="pips">${Array.from({ length: TOP }, (_, i) => `<i class="${i < l ? 'on' : ''}"></i>`).join('')}</div>`, c ? cash(c) : 'Max', !c || s.coins < c, () => career.upgrade(k), k);
  }
  const box = document.createElement('div');
  box.className = 'colours';
  box.innerHTML = '<b>Colour of your explosions</b>';
  for (const [k, t] of Object.entries(STYLES)) {
    const own = s.styles.includes(k),
      on = s.style === k,
      b = document.createElement('button');
    b.dataset.key = k;
    b.className = on ? 'on' : '';
    b.disabled = on || (!own && s.coins < t.cost);
    b.setAttribute('aria-label', t.name);
    b.innerHTML = `<i style="background:radial-gradient(${t.c[0]} 8%, ${t.c[1]} 34%, ${t.c[2]} 62%, ${t.c[3]})"></i>${on ? 'In use' : own ? 'Use' : cash(t.cost)}`;
    b.addEventListener('click', () => {
      if (!career.dress(k)) return;
      sound.play.buy();
      store();
      screen();
    });
    box.append(b);
  }
  list.append(box);
}

// ---------------------------------------------------------------- input: drag to drive round, tap to aim, two fingers to zoom
const fingers = new Map();
let moved = 0,
  gap = 0;
canvas.addEventListener('pointerdown', (e) => {
  sound.unlock();
  canvas.setPointerCapture?.(e.pointerId);
  fingers.set(e.pointerId, [e.clientX, e.clientY]);
  if (fingers.size === 1) moved = 0;
  else moved = 99;
  gap = 0;
});
canvas.addEventListener('pointermove', (e) => {
  const f = fingers.get(e.pointerId);
  if (!f) return;
  const dx = e.clientX - f[0],
    dy = e.clientY - f[1];
  f[0] = e.clientX;
  f[1] = e.clientY;
  if (mode !== 'play' || paused) return;
  if (fingers.size > 1) {
    const [a, b] = [...fingers.values()],
      l = Math.hypot(a[0] - b[0], a[1] - b[1]);
    if (gap) eye.zoom = clamp((eye.zoom * gap) / l, 0.55, 1.3);
    gap = l;
    return;
  }
  moved += Math.abs(dx) + Math.abs(dy);
  if (moved < 9) return;
  az.want += dx * 0.0075;
  hi.want = clamp(hi.want + dy * 0.045, 1.9, Math.max(16, world.top + 6));
});
const up = (e) => {
  const f = fingers.get(e.pointerId);
  if (!f) return;
  fingers.delete(e.pointerId);
  if (e.type === 'pointerup' && moved < 9) tap(f[0], f[1]);
};
canvas.addEventListener('pointerup', up);
canvas.addEventListener('pointercancel', up);
addEventListener('wheel', (e) => mode === 'play' && (eye.zoom = clamp(eye.zoom * (1 + e.deltaY * 0.001), 0.55, 1.3)), { passive: true });
addEventListener('keydown', (e) => {
  if (e.key === 'ArrowLeft') az.want -= 0.2;
  if (e.key === 'ArrowRight') az.want += 0.2;
  if (e.key === 'ArrowUp') hi.want = Math.min(28, hi.want + 1);
  if (e.key === 'ArrowDown') hi.want = Math.max(1.9, hi.want - 1);
  if (e.key === ' ' && e.target === document.body) fireNow();
  if (e.key === 'Escape') paused ? resume() : pause();
});
function toggle() {
  save.sound = !save.sound;
  sound.mute(!save.sound);
  store();
  screen();
}
function pause() {
  if (mode !== 'play' || paused) return sound.sleep(true);
  paused = true;
  sound.sleep(true);
  send('paused');
  screen();
}
function resume() {
  if (!paused) return;
  paused = false;
  sound.sleep(false);
  send('start');
  screen();
}
function home() {
  mode = 'start';
  paused = yard = false;
  film = null;
  queue = [];
  dirt = slow = 0;
  wipe = -1;
  $('dust').style.opacity = 0;
  $('count').classList.remove('on');
  sound.rumble(0);
  pick = clamp(pick, 0, career.s.step);
  load(pick);
  screen();
}
/** The next job, after the app has shown whatever it wanted to show. */
function start() {
  film = null;
  if (mode === 'won') {
    if (result?.won && pick < career.s.step) pick++;
    return begin(pick);
  }
  if (mode === 'start') begin(pick);
}
const btn = (id, f) =>
  $(id).addEventListener('click', () => {
    sound.unlock();
    sound.play.tap();
    f();
    $(id).blur();
  });
btn('play', () => begin(pick));
btn('next', () => (window.Mav && result?.won ? send('again') : start()));
btn('home', home);
btn('leave', () => {
  sound.sleep(false);
  home();
  send('over');
});
btn('retry', () => {
  sound.sleep(false);
  queue = [];
  begin(pick, yard);
});
btn('s-shop', () => ((mode = 'shop'), screen()));
btn('shop-done', () => ((mode = 'start'), screen()));
btn('s-yard', () => begin(pick, true));
btn('finish', () => {
  if (phase !== 'aim') return;
  if (yard) {
    pick = (pick + 1) % (career.s.step + 1);
    begin(pick, true);
  } else finish();
});
btn('j-prev', () => ((pick = Math.max(0, pick - 1)), home()));
btn('j-next', () => ((pick = Math.min(career.s.step, pick + 1)), home()));
$('fire').addEventListener('click', () => {
  sound.unlock();
  fireNow();
  $('fire').blur();
});
for (const b of document.querySelectorAll('#kit button'))
  b.addEventListener('click', () => {
    sound.unlock();
    sound.play.tap();
    if (phase !== 'aim') return;
    const k = b.dataset.tool;
    if (k !== 'tnt' && charges.length && k !== tool) {
      // The sticks go back into the bag.
      kit.tnt += charges.length;
      clearCharges();
    }
    tool = k;
    aim = null;
    screen();
    b.blur();
  });
btn('settings', () => send('settings'));
btn('p-settings', () => send('settings'));
btn('pause', pause);
btn('resume', resume);
btn('sound', toggle);
btn('double', () => send('reward', { kind: 'double' }));
btn('extra', () => send('reward', { kind: 'extra' }));
document.addEventListener('visibilitychange', () => (document.hidden ? pause() : !paused && sound.sleep(false)));

// ---------------------------------------------------------------- every frame
let before = 0,
  ratio = Math.min(2, devicePixelRatio || 1),
  lag = 0,
  odd = true,
  dirtyShadow = true,
  high = innerHeight,
  size = '';
const busy = () => ['play', 'show'].includes(mode) && !paused;
function layout() {
  // The banner is hidden during a job, so the building takes the whole screen.
  high = innerHeight - (busy() ? 0 : inset);
  const w = innerWidth,
    key = `${w} ${high} ${ratio}`;
  if (key === size) return;
  size = key;
  canvas.style.height = `${high}px`;
  renderer.setPixelRatio(ratio);
  renderer.setSize(w, high, false);
  camera.aspect = w / high;
  // A tall phone sees more above and below, a wide screen more to the sides.
  camera.fov = clamp(70 - (camera.aspect - 0.5) * 18, 46, 74);
  camera.updateProjectionMatrix();
}
addEventListener('resize', layout);
function frame(t) {
  requestAnimationFrame(frame);
  const real = Math.max(0, (t - before) / 1000),
    dt = Math.min(0.05, real);
  before = t;
  if (paused || still) return;
  if (real < 0.2) {
    lag += (real - lag) * 0.03;
    if (lag > 0.021 && ratio > 1 && clock > 3) {
      ratio = Math.max(1, ratio - 0.25);
      lag = 0;
      layout();
    }
  }
  step(dt);
  draw(dt);
  renderer.render(scene, camera);
}
let speed = 1;
function step(real) {
  clock += real;
  for (const q of [...queue]) {
    q.t -= real;
    if (q.t > 0) continue;
    queue.splice(queue.indexOf(q), 1);
    q.f();
  }
  slow = Math.max(0, slow - real);
  const want = slow > 0 ? 0.3 : mode === 'show' ? 0.82 : 1;
  speed += (want - speed) * Math.min(1, real * 14);
  if (['play', 'show', 'won'].includes(mode)) {
    ago += real * speed;
    let n = 0;
    while (ago >= DT && n++ < 4) {
      ago -= DT;
      stepWorld();
      hear();
    }
    if (ago > DT) ago = 0;
  }
  if (mode === 'play') {
    const n = down() - fell;
    if (n > count) {
      count = n;
      if (count > 4) $('count').classList.add('on');
    }
    if (phase === 'run') {
      quiet = calm() ? quiet + real : 0;
      if (quiet > 0.55) {
        quiet = 0;
        settled();
        later(0.9, () => $('count').classList.remove('on'));
      }
    }
    // A cloud of dust reaches the visor.
    const loud = world.pieces.reduce((a, p) => a + (p.rest ? 0 : p.b.length), 0);
    if (count > 170 && phase === 'run' && loud < 400) dirt = Math.min(0.92, dirt + real * 0.5);
    sound.rumble(Math.min(1.6, loud / 260 + world.quake * 0.8));
  }
  if (mode === 'show') {
    film.t += real;
    sound.rumble(Math.min(1.2, world.quake * 1.2));
    film.end = film.i >= film.list.length && calm() ? film.end + real : 0;
    if (film.end > 0.9 || film.t > 26) finish2();
  }
  if (mode === 'won' && result?.won) {
    if (counted < 1) {
      const n = Math.floor(counted * 12);
      counted = Math.min(1, counted + real / 1.4);
      if (Math.floor(counted * 12) !== n) sound.play.tick();
      const s = Math.min(3, Math.floor(counted * 3.4));
      if (s !== starsShown) {
        starsShown = s;
        if (result.stars[s - 1]) sound.play.star(s - 1), buzz(true);
        [...$('w-stars').children].forEach((e, i) => {
          const on = result.stars[i] && i < s;
          e.classList.toggle('hit', on);
          e.classList.toggle('on', on);
        });
      }
      pay();
      if (counted === 1) sound.play.coins();
    }
  }
}
const aimAt = V(0, 0, 0),
  steer = V(0, 0, 0);
function view(dt) {
  const k = 1 - Math.exp(-dt * 7);
  if (mode === 'play') {
    const old = az.v;
    az.v += (az.want - az.v) * (clock - start0 < 1.4 ? k * 0.35 : k);
    hi.v += (hi.want - hi.v) * (clock - start0 < 1.4 ? k * 0.35 : k);
    turn += (((az.v - old) / dt) * 0.4 - turn) * k;
    const r = eye.far * eye.zoom;
    if (phase === 'aim') tall += (Math.max(6, topNow) - tall) * (1 - Math.exp(-dt * 1.6));
    camera.position.set(Math.cos(az.v) * r, hi.v, Math.sin(az.v) * r);
    aimAt.set(0, clamp(tall * 0.46 + (hi.v - 6) * 0.35, 1, world.top) - r * 0.05, 0);
  } else {
    // From the air, slowly round the job.
    const a = mode === 'show' ? film.a + film.t * 0.13 : clock * 0.09 + 0.8,
      shut = mode === 'start' || mode === 'shop',
      r = eye.far * (shut ? 1.25 : mode === 'won' ? 1.25 : 1.05);
    camera.position.set(Math.cos(a) * r, shut ? world.top * 0.45 + 5 : world.top * 0.62 + 7, Math.sin(a) * r);
    aimAt.set(0, shut ? world.top * 0.5 - r * 0.2 : world.top * 0.3, 0);
  }
  camera.lookAt(aimAt);
  shake = Math.max(world.quake * 0.8, shake * Math.exp(-dt * 3.4));
  if (shake > 0.02) {
    const s = shake * shake * 0.045 * (mode === 'show' ? 0.5 : 1);
    camera.rotation.x += rnd(-s, s);
    camera.rotation.y += rnd(-s, s);
    camera.rotation.z += rnd(-s, s) * 1.4;
  }
  camera.updateMatrixWorld();
  // The basket stays level when the head looks up.
  steer.set(0, 0, -1).applyQuaternion(camera.quaternion).setY(0).normalize();
  lift.position.copy(camera.position).addScaledVector(steer, 0.98);
  lift.position.y -= 0.9;
  lift.rotation.y = Math.atan2(-steer.x, -steer.z);
}
function draw(dt) {
  if (!world) return;
  if (version !== world.version) drawStanding(), (dirtyShadow = true);
  if (drawFalling()) dirtyShadow = true;
  drawProps(dt * speed);
  view(dt);
  drawTools(dt);
  if (world.tools.length) dirtyShadow = true;
  drawHands(dt);
  drawEffects(dt * (mode === 'won' ? 1 : speed));
  dome.position.copy(camera.position);
  dome.material.uniforms.t.value = clock;
  if (dirtyShadow && (odd = !odd)) (renderer.shadowMap.needsUpdate = true), (dirtyShadow = false);
  if (mode === 'play') {
    const p = ((fell + count) / world.total) * 100;
    $('fill').style.transform = `scaleX(${p / 100})`;
    $('percent').textContent = `${Math.floor(p)}%`;
    $('goal').classList.toggle('met', !yard && Math.floor(p) >= world.job.goal);
    if (shown !== count) {
      shown += Math.ceil((count - shown) * 0.25);
      $('count').innerHTML = `${shown}<small>blocks down</small>`;
    }
    const bad = world.others && world.hurt > world.others * 0.02;
    if (bad && !$('safe').classList.contains('bad') && !yard) pop([0, 3, 0], 'Careful!', 'bad');
    $('safe').classList.toggle('bad', !!bad);
    $('cross').classList.toggle('on', !!aim && phase === 'aim');
    if (aim) {
      const [x, y] = project(aim.p);
      $('cross').style.transform = `translate(${x}px, ${y}px)`;
    }
  }
}

// ---------------------------------------------------------------- called by the app
window.RubbleRow = {
  /** Saved values from the phone, sent once after "ready". */
  configure(json) {
    try {
      const s = JSON.parse(json || '{}');
      if (s.career && (s.career.jobs || 0) >= career.s.jobs) {
        save = { ...save, ...s };
        career = new Career(save.career);
      } else if ('sound' in s) save.sound = s.sound;
    } catch {
      /* nothing saved yet */
    }
    document.body.classList.add('in-app');
    sound.mute(!save.sound);
    pick = career.s.step;
    if (mode === 'start') home();
  },
  start,
  pause,
  resume,
  setRewarded(ready) {
    if (rewarded === ready) return;
    rewarded = ready;
    screen();
  },
  /** The player watched a whole rewarded video. */
  reward(k) {
    if (k === 'double' && mode === 'won' && result?.won && !doubled) {
      doubled = true;
      counted = 0.6;
      career.s.coins += result.coins;
      sound.play.coins();
      store();
    } else if (k === 'extra' && mode === 'won' && result && !result.won && !given) {
      given = true;
      kit.tnt += 3;
      tool = 'tnt';
      mode = 'play';
      phase = 'aim';
      result = null;
      sound.play.buy();
      send('start');
    }
    screen();
  },
  /** Height of the banner ad. The buttons stay clear of it. */
  setInset(pixels) {
    inset = pixels;
    document.documentElement.style.setProperty('--inset', `${pixels}px`);
    layout();
  },
  mute: (quiet) => sound.sleep(quiet),
  get state() {
    return { mode, phase, paused, yard, pick, tool, kit: { ...kit }, charges: charges.length, done: Math.round(world.done * 1000) / 10, hurt: world.hurt, coins: career.s.coins, step: career.s.step, standing: standing.count, triangles: renderer.info.render.triangles, calls: renderer.info.render.calls, memory: [renderer.info.memory.geometries, renderer.info.memory.textures] };
  },
};
if (new URLSearchParams(location.search).has('debug')) {
  const debug = (window.RubbleRow.debug = {
    skip(seconds) {
      let i = 0;
      for (let t = 0; t < seconds - 1e-6; t += 1 / 60) {
        step(1 / 60);
        if (i++ % 3 === 0) draw(1 / 20);
      }
    },
    draw(n = 1) {
      for (let i = 0; i < n; i++) draw(0.016);
      renderer.shadowMap.needsUpdate = true;
      renderer.render(scene, camera);
    },
    /** A job, seen from this side. */
    go(n, { a, h, zoom = 1, free = false, all, extra } = {}) {
      pick = n;
      begin(n, free);
      if (a !== undefined) az.want = a;
      if (h !== undefined) hi.want = h;
      az.v = az.want;
      hi.v = hi.want;
      eye.zoom = zoom;
      if (extra) kit = { ...kit, ...extra };
      if (all) tool = all;
      debug.skip(0.6);
      screen();
    },
    /** Taps on the wall that is visible at this place of the screen, from 0 to 1. */
    tap: (x, y) => tap(x * innerWidth, y * high),
    fire: fireNow,
    use(k) {
      document.querySelector(`[data-tool=${k}]`).click();
    },
    settle(limit = 40) {
      for (let t = 0; t < limit && (phase !== 'aim' || queue.length) && mode === 'play'; t += 0.25) debug.skip(0.25);
      return mode;
    },
    /** A picture from anywhere, without hands. */
    film(p, l, fov = 60) {
      draw(0.016);
      eyes.visible = lift.visible = false;
      camera.position.set(...p);
      camera.fov = fov;
      camera.updateProjectionMatrix();
      camera.lookAt(...l);
      camera.updateMatrixWorld();
      dome.position.copy(camera.position);
      renderer.shadowMap.needsUpdate = true;
      renderer.render(scene, camera);
    },
    /** Dynamite in front of a fireball: the icon. */
    portrait() {
      for (const o of [standing, falling, rubble, drums]) o.visible = false;
      const g = M.sticks(9);
      g.position.set(0, 0.55, 2.4);
      g.rotation.set(0.1, -0.15, -0.42);
      scene.add(g);
      for (let i = 0; i < 90; i++) {
        const a = rnd(0, 6.28),
          l = Math.sqrt(Math.random()) * 5.4;
        smoke.add(V(Math.cos(a) * l, 0.4 + Math.sin(a) * l, -5 + l * 0.2), l > 3.9 ? '#5a2a16' : l > 2.3 ? '#e0561a' : '#ff9a30', rnd(2, 3.4), { life: 4, alpha: 0.95, grow: 0.5 });
      }
      for (let i = 0; i < 5; i++) shine.add(V(rnd(-1, 1), rnd(-0.6, 1.4), -3.5), '#ffcf70', 5, { life: 3, alpha: 0.55 });
      burst(V(0, 0.4, -0.5), 120, { color: ['#ffd27a', '#ff8a2a', '#fff0c0'], power: 6, up: 6, size: 1.2, life: 3, fall: 3 });
      flash.position.set(-3, 3, 5);
      drawEffects(0.45);
      flash.color.set('#ffc890');
      light = flash.intensity = 60;
    },
    project,
  });
  Object.defineProperties(debug, { still: { set: (v) => (still = v) }, career: { get: () => career }, world: { get: () => world }, scene: { get: () => scene }, hold: { get: () => HOLD }, gear: { get: () => gear } });
}
sound.mute(!save.sound);
home();
requestAnimationFrame(frame);
send('ready');
