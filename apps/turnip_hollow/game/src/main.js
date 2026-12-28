import * as THREE from 'three';
import * as C from './core.js';
import * as M from './models.js';
import * as sound from './sound.js';
import { icons, sheets } from './sheets.js';
const $ = (id) => document.getElementById(id),
  rnd = (a, b) => a + Math.random() * (b - a),
  clamp = (v, a, b) => Math.max(a, Math.min(b, v)),
  { MAP, W, H, at, spot } = C,
  isWater = (c) => c === '~' || c === 'd';
// ---------------------------------------------------------------- host app
// Inside the Android app, Flutter adds a "Mav" channel and handles ads, saving
// and settings. In a plain browser the game does without it.
const send = (type, data = {}) => window.Mav && window.Mav.postMessage(JSON.stringify({ type, ...data }));
let save = { valley: null, sound: true };
try {
  save = { ...save, ...JSON.parse(localStorage.getItem('turnip_hollow') || '{}') };
} catch {
  /* first run or private mode */
}
let g = new C.Valley(save.valley || {}),
  rewarded = false,
  inset = 0,
  mode = 'start', // start, play, sheet, day
  paused = false,
  clock = 0,
  morning = null, // the day that just ended
  doubled = false,
  refilled = 0, // the day an ad last refilled the energy
  going = 0, // falling asleep
  streak = 0,
  streakAt = 0,
  stored = 0;
function store() {
  stored = clock;
  save.valley = g.toJSON();
  try {
    localStorage.setItem('turnip_hollow', JSON.stringify(save));
  } catch {
    /* private mode */
  }
  send('save', { save: JSON.stringify(save) });
}
let buzzed = 0;
const buzz = (strong) => {
  if (!strong && clock - buzzed < 0.09) return;
  buzzed = clock;
  window.Mav ? send('haptic', { strong }) : navigator.vibrate?.(strong ? 25 : 10);
};

// ---------------------------------------------------------------- stage
const canvas = $('scene');
canvas.addEventListener('webglcontextlost', (e) => e.preventDefault());
// Android can take the graphics memory back while the app is hidden.
canvas.addEventListener('webglcontextrestored', () => location.reload());
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
} catch (error) {
  send('failed');
  throw error;
}
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
const scene = new THREE.Scene(),
  camera = new THREE.PerspectiveCamera(30, 1, 4, 80);
{
  const room = new THREE.Scene();
  room.add(
    new THREE.Mesh(
      new THREE.SphereGeometry(10, 24, 16),
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        vertexShader: 'varying vec3 p; void main(){ p = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader:
          'varying vec3 p; void main(){ vec3 c = mix(vec3(.62,.5,.6), vec3(1.,.93,.86), smoothstep(-.3,.5,p.y)); c += vec3(5.,4.4,3.6) * smoothstep(.93,.97,dot(p, normalize(vec3(-.4,.75,.5)))); gl_FragColor = vec4(c,1.); }',
      }),
    ),
  );
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(room, 0.02).texture;
}
const sun = new THREE.DirectionalLight('#fff0d8', 1.5),
  air = new THREE.HemisphereLight('#ffffff', '#c8e0a0', 0.7);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.radius = 3;
sun.shadow.normalBias = 0.05;
Object.assign(sun.shadow.camera, { near: 1, far: 50, left: -11, right: 11, top: 13, bottom: -13 });
scene.add(sun, sun.target, air);
const mat = M.vinyl(),
  ghost = M.vinyl({ transparent: true, opacity: 0.35 }),
  mesh = (geometry, m = mat, parent = scene) => {
    const x = new THREE.Mesh(geometry, m);
    x.castShadow = x.receiveShadow = true;
    parent.add(x);
    return x;
  };
let borrowed = false; // a picture was taken on the canvas of the game
const pictures = icons(renderer, scene.environment, mat, { after: () => (borrowed = true) });

// ---------------------------------------------------------------- the ground: one picture for the whole valley, with holes for the water
const S = 48,
  land = document.createElement('canvas'),
  landMap = new THREE.CanvasTexture(land);
land.width = land.height = W * S;
landMap.colorSpace = THREE.SRGBColorSpace;
landMap.anisotropy = 4;
{
  const plane = () => new THREE.PlaneGeometry(W, H).rotateX(-Math.PI / 2).translate(W / 2, 0, H / 2);
  const top = new THREE.Mesh(plane(), new THREE.MeshStandardMaterial({ map: landMap, alphaTest: 0.5, roughness: 0.95, envMapIntensity: 0.45 }));
  top.receiveShadow = true;
  scene.add(top);
  // The bank: the same picture, lower down and brown.
  for (const [y, c] of [[-0.09, '#a9794a'], [-0.18, '#8a5f3c']]) {
    const m = new THREE.Mesh(plane(), new THREE.MeshBasicMaterial({ alphaMap: null, map: landMap, alphaTest: 0.5, color: c }));
    m.position.y = y;
    m.material.onBeforeCompile = (s) => (s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', 'diffuseColor.a = texture2D(map, vMapUv).a;'));
    scene.add(m);
  }
}
const around = [
  [-12, -12, W + 24, 12],
  [-12, H, W + 24, 12],
  [-12, 0, 12, H],
  [W, 0, 12, H],
].map(([x, y, w, h]) => {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h).rotateX(-Math.PI / 2).translate(x + w / 2, 0, y + h / 2), new THREE.MeshStandardMaterial({ roughness: 0.95, envMapIntensity: 0.45 }));
  m.receiveShadow = true;
  scene.add(m);
  return m;
});
const ripples = (() => {
  const c = document.createElement('canvas'),
    x = c.getContext('2d');
  c.width = c.height = 256;
  x.fillStyle = '#4fc3ea';
  x.fillRect(0, 0, 256, 256);
  x.lineCap = 'round';
  for (let i = 0; i < 22; i++) {
    const a = (i * 97) % 256,
      b = (i * 61) % 256,
      l = 12 + (i % 4) * 7;
    x.strokeStyle = i % 3 ? '#7fdcf5' : '#c5f5ff';
    x.lineWidth = i % 3 ? 5 : 4;
    for (const dx of [0, -256]) {
      x.beginPath();
      x.moveTo(a + dx, b);
      x.quadraticCurveTo(a + dx + l / 2, b - 6, a + dx + l, b);
      x.stroke();
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(8, 3);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(W, 12).rotateX(-Math.PI / 2).translate(W / 2, -0.26, 26), new THREE.MeshStandardMaterial({ map: t, roughness: 0.3, envMapIntensity: 0.35 }));
  m.receiveShadow = true;
  scene.add(m);
  return t;
})();
let painted = -1;
function paint(season) {
  painted = season;
  const y = M.YEAR[season],
    x = land.getContext('2d');
  x.globalCompositeOperation = 'source-over';
  x.fillStyle = y.grass;
  x.fillRect(0, 0, land.width, land.height);
  around.forEach((m) => m.material.color.set(y.grass));
  let r = 7;
  const rand = () => (r = (r * 16807) % 2147483647) / 2147483647,
    area = (test, color, grow, round, mode = 'source-over') => {
      x.globalCompositeOperation = mode;
      x.fillStyle = color;
      x.beginPath();
      for (let b = 0; b < H; b++)
        for (let a = 0; a < W; a++) {
          if (!test(MAP[b][a], a, b)) continue;
          const on = (p, q) => test(MAP[b + q]?.[a + p] ?? '#', a + p, b + q),
            [l, u, e, d] = [on(-1, 0), on(0, -1), on(1, 0), on(0, 1)],
            k = (p, q) => (p || q ? 0 : round),
            box = [a * S - (l ? 0 : grow), b * S - (u ? 0 : grow), S + (l ? 0 : grow) + (e ? 0 : grow), S + (u ? 0 : grow) + (d ? 0 : grow)];
          x.roundRect ? x.roundRect(...box, [k(l, u), k(e, u), k(e, d), k(l, d)]) : x.rect(...box);
        }
      x.fill();
    },
    dots = (n, color, size, test) => {
      x.fillStyle = color;
      for (let i = 0; i < n; i++) {
        const a = rand() * W,
          b = rand() * H,
          s = size * (0.5 + rand());
        if (!test(MAP[Math.floor(b)][Math.floor(a)])) continue;
        x.beginPath();
        x.ellipse(a * S, b * S, s, s * 0.7, 0, 0, 7);
        x.fill();
      }
    },
    path = (c, a, b) => c === ',' || (c === 'd' && b === 22),
    wet = (c, a, b) => isWater(c) && !(c === 'd' && b === 22);
  x.globalAlpha = 0.55;
  dots(500, y.grass2, 34, () => true);
  x.globalAlpha = 1;
  area((c) => c === 'q', season === 3 ? '#b8bccc' : '#b3a692', 8, 26);
  area((c) => c === 'q', season === 3 ? '#d5d9e6' : '#d0c4ae', 2, 22);
  dots(260, season === 3 ? '#c2c7d8' : '#bdb09a', 7, (c) => c === 'q');
  area(path, '#cfae74', 5, 20);
  area(path, '#f0dcae', 0, 17);
  dots(420, '#e0c48e', 6, (c) => c === ',');
  area((c) => c === 's', '#a9773f', 7, 22);
  area((c) => c === 's', '#d8a869', 1, 18);
  dots(500, '#c8945a', 6, (c) => c === 's');
  area(wet, '#f5e3b0', 13, 26);
  area(wet, '#000', 0, 22, 'destination-out');
  landMap.needsUpdate = true;
}

// ---------------------------------------------------------------- batches: many copies of one model in one draw call
const T = new THREE.Object3D(),
  ALL = [],
  tint = new THREE.Color();
function batch(geometry, max, m = mat, shadow = true) {
  const b = new THREE.InstancedMesh(geometry, m, max);
  b.frustumCulled = false;
  b.castShadow = shadow;
  b.receiveShadow = true;
  b.count = 0;
  for (let i = 0; i < max; i++) b.setColorAt(i, tint.set('#ffffff'));
  scene.add(b);
  ALL.push(b);
  return b;
}
function add(b, x, y, z, { s = 1, turn = 0, tip = 0, roll = 0, tall = 1, color } = {}) {
  if (b.count >= b.instanceMatrix.count) return;
  T.position.set(x, y, z);
  T.rotation.set(tip, turn, roll);
  T.scale.set(s, s * tall, s);
  T.updateMatrix();
  b.setMatrixAt(b.count, T.matrix);
  b.setColorAt(b.count++, tint.set(color || '#ffffff'));
}
const once = new Map(),
  kind = (key, make, max = 40, m, shadow) => once.get(key) || once.set(key, batch(make(), max, m, shadow)).get(key),
  crownMat = M.vinyl({ roughness: 0.75 }),
  flat = new THREE.MeshBasicMaterial({ vertexColors: true });
const B = {
  crown: batch(M.crown(), 90, crownMat),
  pine: batch(M.pine(), 60, crownMat),
  crownGhost: batch(M.crown(), 6, ghost, false),
  trunk: batch(M.trunk(), 140),
  tuft: batch(M.tuft(), 160, mat, false),
  blossom: batch(M.blossom(), 90, mat, false),
  soil: batch(M.soil(), 120),
  rain: batch(new THREE.BoxGeometry(0.025, 0.7, 0.025).toNonIndexed(), 170, new THREE.MeshBasicMaterial({ color: '#d5f0ff', transparent: true, opacity: 0.6 }), false),
  flake: batch(new THREE.IcosahedronGeometry(0.06, 0), 110, new THREE.MeshBasicMaterial(), false),
  bit: batch(new THREE.IcosahedronGeometry(0.1, 0), 160, new THREE.MeshBasicMaterial(), false),
  glow: null,
};
{
  const c = document.createElement('canvas'),
    x = c.getContext('2d');
  c.width = c.height = 128;
  const grad = x.createRadialGradient(64, 64, 4, 64, 64, 64);
  grad.addColorStop(0, 'rgba(255,214,130,1)');
  grad.addColorStop(0.45, 'rgba(255,180,90,.4)');
  grad.addColorStop(1, 'rgba(255,160,70,0)');
  x.fillStyle = grad;
  x.fillRect(0, 0, 128, 128);
  B.glow = batch(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), 24, new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }), false);
  B.glow.receiveShadow = false;
}
/** The square that shows what the big button works on. */
const mark = (() => {
  const s = new THREE.Shape(),
    hole = new THREE.Path(),
    r = (p, a, k) => {
      p.moveTo(-a + k, -a);
      p.lineTo(a - k, -a).quadraticCurveTo(a, -a, a, -a + k).lineTo(a, a - k).quadraticCurveTo(a, a, a - k, a).lineTo(-a + k, a).quadraticCurveTo(-a, a, -a, a - k).lineTo(-a, -a + k).quadraticCurveTo(-a, -a, -a + k, -a);
    };
  const chain = (p) => ({ moveTo: (x, y) => p.moveTo(x, y), lineTo: (x, y) => (p.lineTo(x, y), chain(p)), quadraticCurveTo: (...a) => (p.quadraticCurveTo(...a), chain(p)) });
  r(chain(s), 0.52, 0.16);
  r(chain(hole), 0.45, 0.12);
  s.holes.push(hole);
  const m = new THREE.Mesh(new THREE.ShapeGeometry(s).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.9, depthTest: false }));
  m.renderOrder = 5;
  scene.add(m);
  return m;
})();
// Tufts, flowers and the trees around the valley, always in the same places.
const decor = [],
  rim = [];
{
  let r = 99;
  const rand = () => (r = (r * 16807) % 2147483647) / 2147483647;
  for (let y = 2; y < H - 2; y++)
    for (let x = 2; x < W - 2; x++) if (MAP[y][x] === '.' && rand() < 0.42) decor.push([x + rand(), y + rand(), rand() < 0.35 ? 'blossom' : 'tuft', Math.floor(rand() * 3), rand() * 6]);
  for (let y = -5; y < H + 4; y += 1.25)
    for (let x = -5; x < W + 5; x += 1.3) {
      const a = x + rand() * 0.7,
        b = y + rand() * 0.6;
      if (a > 1.6 && a < W - 1.4 && b > 2.3 && b < H - 1.1) continue;
      rim.push([a, b, rand() < 0.45 ? 'pine' : 'crown', 0.9 + rand() * 0.45, Math.floor(rand() * 3), rand() * 6]);
    }
}

// ---------------------------------------------------------------- buildings
const houses = {},
  glass = new THREE.MeshStandardMaterial({ color: '#8fd8f5', emissive: '#ffc04a', emissiveIntensity: 0, roughness: 0.2 }),
  middle = (p) => [p.x + p.w / 2, p.y + p.h / 2];
let spin;
function raise(id) {
  const p = C.PLACES[id],
    [x, z] = middle(p),
    done = !C.PROJECTS[id] || g.has(id),
    old = houses[id];
  if (old?.done === done) return old;
  if (old) scene.remove(old.o);
  const o = new THREE.Group();
  o.position.set(x, 0, z);
  scene.add(o);
  if (id === 'bridge') {
    mesh(done ? M.bridge() : M.ruin(2, 1.4), mat, o);
    if (!done) o.position.set(9, 0, 21.4);
  } else if (!done) mesh(M.ruin(p.w, p.h), mat, o);
  else {
    const { body, windows } = M.building(id);
    mesh(body, mat, o);
    if (windows) mesh(windows, glass, o);
    if (id === 'mill') {
      spin = mesh(M.blades(), mat, o);
      spin.position.set(0, 2.75, 1.02);
    }
  }
  return (houses[id] = { o, done, id, tall: { house: 3, shop: 2.9, bakery: 2.9, barn: 3.1, coop: 2, greenhouse: 2.3, mill: 3.4, tower: 4.8, crate: 0.9, board: 1.6, well: 1.8 }[id], sink: 0 });
}
const dock = mesh(M.dock(3));
dock.position.set(22.5, 0.02, 23.4);
const flags = mesh(M.flags());
flags.position.set(23.6, 2.9, 14.6);
flags.scale.setScalar(0.9);
const LIGHTS = C.LAMPS.map((i) => spot(i)),
  bulb = new THREE.MeshStandardMaterial({ color: '#fff3c0', emissive: '#ffc04a', emissiveIntensity: 0 });
for (const [x, y] of LIGHTS) {
  mesh(M.lamp()).position.set(x + 0.5, 0, y + 0.5);
  mesh(M.bulb(), bulb).position.set(x + 0.5, 0, y + 0.5);
}

// ---------------------------------------------------------------- people and animals
function puppet(id) {
  const geo = M.person(id),
    o = new THREE.Group(),
    body = new THREE.Group();
  o.add(body);
  scene.add(o);
  mesh(geo.body, mat, body);
  const limb = (geometry, x, y, parent) => {
    const m = mesh(geometry, mat, parent);
    m.position.set(x, y, 0);
    return m;
  };
  return { o, body, arms: [-0.235, 0.235].map((x) => limb(geo.arm, x, 0.77, body)), legs: [-0.12, 0.12].map((x) => limb(geo.leg, x, 0.3, o)), walk: 0, turn: 0, swing: 0, hop: 0 };
}
const hero = puppet('farmer'),
  folk = Object.fromEntries(Object.keys(C.PEOPLE).map((id) => [id, puppet(id)])),
  held = Object.fromEntries(
    Object.entries(M.TOOL).map(([k, make]) => {
      const m = mesh(make(), mat, hero.arms[1]);
      m.position.set(0, -0.3, 0.03);
      m.visible = false;
      return [k, m];
    }),
  ),
  bobber = mesh(M.floaty()),
  thread = new THREE.Line(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3)), new THREE.LineBasicMaterial({ color: '#ffffff' }));
thread.frustumCulled = false;
scene.add(thread);
let tool = null,
  toolFor = 0;
const use = (key, time = 0.45) => {
  tool = key;
  toolFor = time;
  hero.swing = 1;
};
function pose(p, x, z, dx, dy, moving, dt, pace = 1) {
  const turn = Math.atan2(dx, dy);
  p.turn += Math.atan2(Math.sin(turn - p.turn), Math.cos(turn - p.turn)) * Math.min(1, dt * 12);
  p.walk += moving ? dt * 11 * pace : 0;
  p.hop = Math.max(0, p.hop - dt * 2.4);
  const k = moving ? 1 : 0,
    w = Math.sin(p.walk);
  p.o.position.set(x, 0, z);
  p.o.rotation.y = p.turn;
  p.body.position.y = Math.abs(w) * 0.07 * k + Math.sin(p.hop * Math.PI) * 0.4;
  p.body.rotation.z = w * 0.05 * k;
  p.body.scale.y = 1 + Math.sin(clock * 2.6 + x) * 0.012;
  p.legs.forEach((l, i) => (l.rotation.x = w * 0.8 * k * (i ? 1 : -1)));
  p.arms.forEach((a, i) => {
    a.rotation.x = -w * 0.7 * k * (i ? 1 : -1);
    a.rotation.z = (i ? 1 : -1) * 0.22;
  });
}
const herd = [];
function drawAnimals(dt) {
  const want = [...Array(g.s.hens).fill('hen'), ...Array(g.s.cows).fill('cow')];
  while (herd.length < want.length) herd.push({ x: 12, y: 6.7, a: 0, wait: rnd(0, 2), to: null });
  herd.length = want.length;
  let cows = 0;
  herd.forEach((o, i) => {
    const cow = want[i] === 'cow',
      yard = cow ? [13.4, 7.6, 17.2, 9.4] : [10.6, 6.6, 13.2, 9];
    if (o.kind !== want[i]) Object.assign(o, { kind: want[i], x: rnd(yard[0], yard[2]), y: rnd(yard[1], yard[3]) });
    cows += cow;
    if ((o.wait -= dt) < 0 && !o.to) o.to = [rnd(yard[0], yard[2]), rnd(yard[1], yard[3])];
    if (o.to) {
      const l = Math.hypot(o.to[0] - o.x, o.to[1] - o.y);
      o.a = Math.atan2(o.to[0] - o.x, o.to[1] - o.y);
      const d = Math.min(l, dt * (cow ? 0.5 : 0.9));
      o.x += Math.sin(o.a) * d;
      o.y += Math.cos(o.a) * d;
      if (l < 0.05) {
        o.to = null;
        o.wait = rnd(1, 5);
      }
    }
    if (g.hour > 19.5 || g.s.rain) return; // they sleep indoors
    const b = kind(want[i], () => M.animal(want[i]), 6);
    add(b, o.x, o.to ? Math.abs(Math.sin(clock * (cow ? 6 : 12))) * 0.05 : 0, o.y, { turn: o.a, tip: !o.to && Math.sin(clock * 1.3 + i * 2) > 0.5 ? 0.18 : 0, s: cow ? 0.95 : 1 });
  });
}

// ---------------------------------------------------------------- small effects
const bits = [],
  shakes = {}; // tiles that were just hit
function burst(x, y, z, n, colors, power = 2.4, size = 1, gravity = 8) {
  for (let i = 0; i < n && bits.length < 160; i++) {
    const a = rnd(0, 6.28);
    bits.push({ x, y, z, vx: Math.cos(a) * rnd(0.2, 1) * power, vy: rnd(0.5, 1.2) * power, vz: Math.sin(a) * rnd(0.2, 1) * power, s: rnd(0.5, 1.1) * size, t: 0, life: rnd(0.4, 0.8), c: colors[i % colors.length], gravity });
  }
}
function drawBits(dt) {
  for (let i = bits.length - 1; i >= 0; i--) {
    const b = bits[i];
    b.t += dt;
    if (b.t > b.life) {
      bits.splice(i, 1);
      continue;
    }
    b.vy -= b.gravity * dt;
    b.x += b.vx * dt;
    b.y = Math.max(0.05, b.y + b.vy * dt);
    b.z += b.vz * dt;
    add(B.bit, b.x, b.y, b.z, { s: b.s * (1 - (b.t / b.life) ** 2), turn: b.t * 6, color: b.c });
  }
}
const V = new THREE.Vector3(),
  toScreen = (x, y, z) => {
    V.set(x, y, z).project(camera);
    return [(V.x * 0.5 + 0.5) * innerWidth, (-V.y * 0.5 + 0.5) * height];
  };
function pop(html, x, y, z, cls = '') {
  const el = document.createElement('div'),
    [a, b] = toScreen(x, y, z);
  el.className = `pop ${cls}`;
  el.innerHTML = html;
  el.style.left = `${clamp(a, 70, innerWidth - 70)}px`;
  el.style.top = `${clamp(b, 120, height - 120)}px`;
  $('pops').append(el);
  el.addEventListener('animationend', () => el.remove());
  while ($('pops').children.length > 6) $('pops').firstChild.remove();
}
const replay = (el, cls) => {
  el.classList.remove(cls);
  void el.offsetWidth;
  el.classList.add(cls);
};
function shout(big, small = '') {
  $('banner').className = 'outlined';
  $('banner').innerHTML = `${big}<small>${small}</small>`;
  replay($('banner'), 'go');
}
let tipFor = 0;
function tip(text, time = 2.4) {
  $('tip').textContent = text;
  tipFor = time;
}
let gains = 0;
const LEAFY = ['#8fd65f', '#5fb548', '#c5f08a'],
  GOLD = ['#ffe14d', '#fff3b0', '#ffb83c'],
  CHIPS = ['#f0c890', '#9a6036', '#c98a52'],
  STONES = ['#c5cad8', '#8a8fa3', '#ffffff'],
  CONFETTI = ['#ff5a7a', '#ffd23c', '#4fc0e8', '#8fe07a', '#c98aff'];
function onEvent(e) {
  const [x, z] = e.i != null ? spot(e.i).map((v) => v + 0.5) : [g.x, g.y],
    P = sound.play;
  if (e.type === 'till') {
    use('hoe');
    P.till();
    buzz();
    e.cells.forEach((i) => burst(spot(i)[0] + 0.5, 0.1, spot(i)[1] + 0.5, 6, ['#a0683c', '#c8945a'], 1.8, 0.8));
  } else if (e.type === 'plant') {
    use(null, 0.25);
    P.plant();
    buzz();
    e.cells.forEach((i) => {
      shakes[i] = 1;
      burst(spot(i)[0] + 0.5, 0.15, spot(i)[1] + 0.5, 4, LEAFY, 1.3, 0.6);
    });
  } else if (e.type === 'water') {
    use('can', 0.5);
    P.water();
    e.cells.forEach((i) => burst(spot(i)[0] + 0.5, 0.6, spot(i)[1] + 0.5, 7, ['#8fd8ff', '#c5f0ff'], 1.1, 0.6));
  } else if (e.type === 'harvest' || e.type === 'forage') {
    use(null, 0.25);
    streak = clock - streakAt < 2.2 ? streak + 1 : 0;
    streakAt = clock;
    P.harvest(streak);
    if (e.id.endsWith('*')) P.golden();
    buzz(e.id.endsWith('*'));
    burst(x, 0.3, z, 10, e.id.endsWith('*') ? GOLD : LEAFY, 2.2, 0.8);
  } else if (e.type === 'chop') {
    use('axe');
    shakes[e.i] = 1;
    e.last ? P.timber() : P.chop();
    buzz(e.last);
    burst(x, 0.6, z, e.last ? 16 : 7, CHIPS, 2.4);
    if (e.last) burst(x, 1.4, z, 14, M.YEAR[g.season].leaf, 2.4, 1.3);
  } else if (e.type === 'hit') {
    const wood = e.k === 'log',
      weed = e.k === 'weed';
    use(wood ? 'axe' : weed ? 'hoe' : 'pick');
    shakes[e.i] = 1;
    weed ? P.till() : wood ? P.chop() : e.last ? P.crack() : P.mine();
    buzz(e.last);
    burst(x, 0.4, z, e.last ? 14 : 6, wood ? CHIPS : weed ? LEAFY : STONES, 2.4);
  } else if (e.type === 'gain') {
    gains = clock - gains < 0.25 ? gains + 0.13 : clock;
    const gold = e.id.endsWith('*');
    pop(`<img src="${pictures[C.base(e.id).replace('_seed', '')]}">+${e.n}${e.fresh ? ' New!' : e.id.endsWith('_seed') ? ' seed' : ''}`, x + rnd(-0.3, 0.3), 1.5, z, gold || e.fresh ? 'gold' : '');
  } else if (e.type === 'cast') {
    use('rod', 99);
    P.cast();
    tip('Wait for a bite…', 9);
  } else if (e.type === 'bite') {
    P.bite();
    buzz(true);
    tipFor = 0;
    burst(g.fishing.x, -0.1, g.fishing.y, 10, ['#ffffff', '#c5f0ff'], 1.8, 0.8);
  } else if (e.type === 'early') {
    toolFor = 0;
    P.slip();
    tip('Too soon! Wait until it bites.');
  } else if (e.type === 'reel') {
    e.good ? P.reel(e.hits) : P.slip();
    buzz(e.good);
  } else if (e.type === 'caught') {
    toolFor = 0;
    P.caught();
    buzz(true);
    hero.hop = 1;
    burst(g.x, 1.6, g.y, 18, e.id.endsWith('*') ? GOLD : ['#ffffff', '#8fd8ff'], 2.8);
    tip(`You caught a ${C.nameOf(e.id).toLowerCase()}!`);
  } else if (e.type === 'away') {
    toolFor = 0;
    P.tired();
    tip('It got away! Try again.');
  } else if (e.type === 'talk') {
    P.talk(Object.keys(C.PEOPLE).indexOf(e.id));
    const p = g.people.find((q) => q.id === e.id);
    p.dx = g.x - p.x;
    p.dy = g.y - p.y;
    folk[e.id].hop = 0.6;
    open('talk', e.id);
  } else if (e.type === 'gift') P.heart();
  else if (e.type === 'heart') {
    P.heart();
    const p = g.people.find((q) => q.id === e.id);
    burst(p.x, 1.7, p.y, 14, ['#ff5a7a', '#ffb0c8'], 2.2, 1, 3);
    if (e.perk) tip(`${C.PEOPLE[e.id].name} is a good friend now! ${C.PEOPLE[e.id].perk}`, 5);
  } else if (e.type === 'open') open(e.id);
  else if (e.type === 'goal') {
    P.goal();
    buzz(true);
    replay($('goal'), 'bump');
    pop(`Goal! +${e.coins} coins`, g.x, 2.3, g.y, 'gold');
    burst(g.x, 1.6, g.y, 16, CONFETTI, 3);
  } else if (e.type === 'level') {
    P.level();
    buzz(true);
    shout(`Level ${e.level}!`, e.open.length ? `New seeds: ${e.open.map((k) => C.CROPS[k].name).join(', ')}` : 'More energy');
    burst(g.x, 1.6, g.y, 30, CONFETTI, 3.6, 1.2);
    hero.hop = 1;
  } else if (e.type === 'sold') {
    P.sold();
    replay($('wallet'), 'bump');
  } else if (e.type === 'quest') {
    P.goal();
    buzz(true);
  } else if (e.type === 'buy') P.buy();
  else if (e.type === 'eat') P.eat();
  else if (e.type === 'built') {
    const h = raise(e.id),
      p = C.PLACES[e.id];
    h.sink = 1;
    P.built();
    buzz(true);
    burst(...[middle(p)[0], 1, middle(p)[1]], 60, [...CONFETTI, '#ffffff'], 5, 1.6);
    shout(C.PROJECTS[e.id].name, 'Good as new!');
    tip(C.PROJECTS[e.id].gift, 5);
  } else if (e.type === 'tired') {
    if (clock > tiredAt) {
      tiredAt = clock + 3;
      P.tired();
      g.path = [];
      g.todo = null;
      queue.length = 0;
      open('tired');
    }
  } else if (e.type === 'noseeds') {
    tip('No seeds left. The shop has more!');
    P.slip();
  } else if (e.type === 'noway') tip('No way to get there yet.');
  else if (e.type === 'pet') {
    tip('Nothing to collect yet. Come back tomorrow!');
    P.pop();
  } else if (e.type === 'morning') {
    morning = e;
    doubled = false;
    queue.length = 0;
    if (mode !== 'day') {
      mode = 'day';
      going = 0;
      send('over');
    }
    P.morning();
    store();
    show();
  }
}
let tiredAt = 0;

// ---------------------------------------------------------------- screens
const ui = sheets({
  $,
  pictures,
  sound,
  get g() {
    return g;
  },
  get rewarded() {
    return rewarded && refilled !== g.s.day;
  },
  close,
  sleep,
  ad: () => send('reward', { kind: 'energy' }),
  tip,
});
function open(id, more) {
  if (C.PROJECTS[id] && !g.has(id)) ui.open('project', id);
  else ui.open(id, more);
  mode = 'sheet';
  drag.id = null;
  acting = false;
  show();
}
function close() {
  if (mode !== 'sheet') return;
  mode = 'play';
  store();
  show();
}
function sleep() {
  mode = 'play';
  going = 0.6;
  sound.play.night();
  show();
}
function show() {
  document.body.dataset.screen = paused ? 'paused' : mode;
  document.body.classList.toggle('night', going > 0);
  $('sound').setAttribute('aria-pressed', String(save.sound));
  if (mode === 'start') $('where').textContent = g.s.count.till ? `${C.SEASONS[g.season]}, day ${g.dayOf} · Year ${g.year}` : 'An old farm needs you!';
  if (mode === 'day' && morning) {
    const { season, dayOf, earned, late, newSeason, rain, festival } = morning;
    $('d-title').textContent = late ? 'You dozed off!' : 'Sleep well!';
    $('d-text').textContent = `${C.SEASONS[season]}, day ${dayOf}${late ? '. Bed before midnight gives full energy.' : ''}`;
    $('d-coins').innerHTML = `<i class="coin"></i> ${earned * (doubled ? 2 : 1)}`;
    const ripe = Object.values(g.s.plots).filter(g.ripe).length,
      news = [
        newSeason ? `${C.SEASONS[g.season]} is here, with new seeds!` : '',
        festival ? 'Market day! Everything sells for 50% more.' : '',
        rain ? 'It rains today, so the crops are watered.' : '',
        ripe ? `${ripe} ${ripe > 1 ? 'crops are' : 'crop is'} ready to pick.` : '',
        g.s.eggs || g.s.milk ? 'Your animals have something for you.' : '',
      ].filter(Boolean);
    $('d-news').textContent = news.slice(0, 2).join(' ');
    $('d-news').hidden = !news.length;
    $('double').hidden = !rewarded || doubled || !earned;
  }
  layout();
}
function start() {
  sound.unlock();
  paused = false;
  mode = 'play';
  going = 0;
  show();
  send('start');
}
const next = () => (window.Mav ? send('again') : start());

// ---------------------------------------------------------------- input: drag to walk, tap a place to go there, hold the big button to work
const drag = { id: null, x: 0, y: 0, dx: 0, dy: 0, moved: false, at: 0 },
  keys = {},
  queue = [];
let acting = false;
const ray = new THREE.Raycaster(),
  box = new THREE.Box3(),
  hit = new THREE.Vector3(),
  floor = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
/** The tile under a finger. Tall things count with their whole height. */
function pick(px, py) {
  ray.setFromCamera(new THREE.Vector2((px / innerWidth) * 2 - 1, 1 - (py / height) * 2), camera);
  let best = Infinity,
    found = null;
  const tall = (x0, z0, x1, z1, h, tile) => {
    box.min.set(x0, 0, z0);
    box.max.set(x1, h, z1);
    if (!ray.ray.intersectBox(box, hit)) return;
    const d = hit.distanceTo(ray.ray.origin);
    if (d < best) [best, found] = [d, tile];
  };
  for (const p of g.people) tall(p.x - 0.4, p.y - 0.35, p.x + 0.4, p.y + 0.35, 1.7, [Math.floor(p.x), Math.floor(p.y)]);
  for (const [id, p] of Object.entries(C.PLACES)) if (id !== 'bridge') tall(p.x + 0.1, p.y + 0.1, p.x + p.w - 0.1, p.y + p.h - 0.1, houses[id].done ? houses[id].tall : 0.7, [p.door[0], p.y + p.h - 1]);
  if (!g.has('bridge')) tall(8, 21, 10, 22, 0.8, [8, 22]);
  for (const i of C.TREES) if (!g.s.stumps[i]) tall(spot(i)[0] + 0.1, spot(i)[1] + 0.1, spot(i)[0] + 0.9, spot(i)[1] + 0.9, 2, spot(i));
  if (!ray.ray.intersectPlane(floor, hit)) return found;
  if (hit.distanceTo(ray.ray.origin) < best) found = [Math.floor(hit.x), Math.floor(hit.z)];
  return found;
}
function tap(px, py) {
  if (g.fishing) return g.reel();
  const t = pick(px, py);
  if (!t) return;
  const job = g.target(...t);
  // Taps on the field line up, one after the other.
  if (job?.kind === 'soil' && (g.todo?.kind === 'soil' || queue.length || (g.busy && MAP[Math.floor(g.y)]?.[Math.floor(g.x)] === 's'))) {
    if (queue.length < 24 && !queue.some(([x, y]) => x === t[0] && y === t[1])) queue.push(t);
  } else {
    queue.length = 0;
    g.go(...t);
  }
  sound.play.tap();
  const [x, z] = [t[0] + 0.5, t[1] + 0.5];
  burst(x, 0.05, z, 5, ['#ffffff'], 1, 0.5);
}
addEventListener('pointerdown', (e) => {
  if (mode !== 'play' || paused || going || e.target !== canvas) return;
  sound.unlock();
  if (g.fishing) return g.reel();
  if (drag.id !== null) return;
  Object.assign(drag, { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0, moved: false });
});
addEventListener('pointermove', (e) => {
  if (e.pointerId !== drag.id) return;
  let dx = e.clientX - drag.x,
    dy = e.clientY - drag.y;
  const l = Math.hypot(dx, dy);
  if (l > 13) drag.moved = true;
  if (l > 46) {
    // The stick follows a finger that wanders off.
    drag.x += dx * (1 - 46 / l);
    drag.y += dy * (1 - 46 / l);
    dx *= 46 / l;
    dy *= 46 / l;
  }
  drag.dx = dx / 46;
  drag.dy = dy / 46;
});
['pointerup', 'pointercancel'].forEach((t) =>
  addEventListener(t, (e) => {
    if (e.pointerId !== drag.id) return;
    drag.id = null;
    if (t === 'pointerup' && !drag.moved && mode === 'play') tap(e.clientX, e.clientY);
  }),
);
const act = $('act');
act.addEventListener('pointerdown', () => {
  sound.unlock();
  if (g.fishing) return g.reel();
  acting = true;
  act.classList.add('down');
});
['pointerup', 'pointercancel', 'pointerleave'].forEach((t) =>
  act.addEventListener(t, () => {
    acting = false;
    act.classList.remove('down');
  }),
);
addEventListener('keydown', (e) => {
  keys[e.code] = true;
  if (e.repeat) return;
  if (e.code === 'KeyM') toggle();
  if (e.code === 'Escape') mode === 'sheet' ? close() : paused ? resume() : pause();
  if (mode === 'play' && !paused && e.code === 'Space') g.fishing ? g.reel() : (acting = true);
  if (mode === 'play' && !paused && e.code === 'KeyB') open('bag');
});
addEventListener('keyup', (e) => {
  keys[e.code] = false;
  if (e.code === 'Space') acting = false;
});
function toggle() {
  save.sound = !save.sound;
  sound.mute(!save.sound);
  store();
  show();
}
function pause() {
  drag.id = null;
  acting = false;
  if (mode === 'sheet') close();
  if (mode === 'play' && !paused) {
    paused = true;
    store();
    show();
    send('paused');
  }
  sound.sleep(true);
}
function resume() {
  sound.sleep(false);
  if (!paused) return;
  paused = false;
  show();
  send('start');
}
const btn = (id, f) =>
  $(id).addEventListener('click', () => {
    sound.unlock();
    sound.play.tap();
    f();
    $(id).blur();
  });
btn('play', start);
btn('next', next);
btn('close', close);
btn('bag', () => open('bag'));
btn('seed', () => open('seeds'));
btn('goal', () => {
  const t = mode === 'play' && !g.fishing && g.hint();
  if (t) {
    queue.length = 0;
    g.go(...t);
  }
});
btn('settings', () => send('settings'));
btn('p-settings', () => send('settings'));
btn('pause', pause);
btn('resume', resume);
btn('sound', toggle);
btn('double', () => send('reward', { kind: 'double' }));
document.addEventListener('visibilitychange', () => (document.hidden ? pause() : !paused && sound.sleep(false)));

// ---------------------------------------------------------------- every frame
let last = 0,
  height = innerHeight,
  ratio = Math.min(2, devicePixelRatio || 1),
  lag = 0,
  size = '';
const eye = new THREE.Vector3(8, 0, 10);
function layout() {
  // The banner is hidden during the day, so the valley takes the whole screen.
  const h = innerHeight - (mode === 'start' || mode === 'day' || paused ? inset : 0),
    key = `${innerWidth} ${h} ${ratio}`;
  if (key === size) return;
  size = key;
  height = h;
  canvas.style.height = `${h}px`;
  renderer.setPixelRatio(ratio);
  renderer.setSize(innerWidth, h, false);
  camera.aspect = innerWidth / h;
  camera.updateProjectionMatrix();
}
addEventListener('resize', layout);
function frame(now) {
  requestAnimationFrame(frame);
  const real = Math.max(0, (now - last) / 1000),
    dt = Math.min(0.05, real);
  last = now;
  if (paused) return;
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
  render();
}
function render() {
  if (borrowed) {
    borrowed = false;
    size = '';
    layout();
  }
  renderer.render(scene, camera);
}
/** The big button: the thing in front, again and again while it is held. */
const OWN = { Till: 'hoe', Clear: 'hoe', Water: 'can', Chop: 'axe', Break: 'pick', Mine: 'pick', Fish: 'rod' };
let front = null;
function step(dt) {
  clock += dt;
  if (going > 0 && (going -= dt) <= 0) {
    going = 0;
    g.sleep();
  }
  g.moving = false;
  if (mode === 'play' && !going) {
    let dx = (keys.ArrowRight || keys.KeyD ? 1 : 0) - (keys.ArrowLeft || keys.KeyA ? 1 : 0),
      dy = (keys.ArrowDown || keys.KeyS ? 1 : 0) - (keys.ArrowUp || keys.KeyW ? 1 : 0);
    if (drag.id !== null && drag.moved) [dx, dy] = [drag.dx, drag.dy];
    if (dx || dy) {
      queue.length = 0;
      if (g.busy < 0.15) g.walk(dx, dy, dt);
    }
    if (acting && !g.busy && front) {
      queue.length = 0;
      g.path = [];
      g.todo = null;
      g.act(front);
    }
    g.update(dt);
    if (queue.length && !g.todo && !g.busy && !g.path.length && mode === 'play') {
      const t = queue.shift();
      if (g.target(...t)?.kind === 'soil') g.go(...t);
    }
    if (clock - stored > 12) store();
  }
  for (const e of g.events.splice(0)) onEvent(e);
  front = mode === 'play' && !g.fishing ? (g.todo ? g.target(g.todo.x, g.todo.y) || front : g.facing()) : null;
}
const text = (id, v) => $(id).textContent !== v && ($(id).textContent = v),
  image = (el, src) => el.dataset.src !== src && ((el.dataset.src = src), src ? (el.src = src) : el.removeAttribute('src')),
  time = () => {
    const m = Math.floor(g.time / 10) * 10,
      h = Math.floor(m / 60);
    return `${h % 12 || 12}:${String(m % 60).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`;
  };
function hud(dt) {
  text('coins', g.s.coins.toLocaleString('en'));
  text('when', `${C.SEASONS[g.season].slice(0, 3)} ${g.dayOf} · ${time()}`);
  image($('sky'), ui.weather(g.s.rain ? 'rain' : g.hour > 19 ? 'moon' : g.season === 3 ? 'snow' : 'sun'));
  text('energy-n', `Energy ${Math.floor(g.s.energy)}`);
  $('energy').style.setProperty('--fill', g.s.energy / g.maxEnergy);
  $('energy').classList.toggle('low', g.s.energy < 20);
  text('level-n', `Level ${g.s.level}`);
  $('level').style.setProperty('--fill', g.s.xp / g.need());
  const goal = C.goalAt(g.s.goal);
  text('goal-t', goal.text);
  text('goal-n', goal.n > 1 ? `${Math.min(goal.n, g.progress()).toLocaleString('en')}/${goal.n.toLocaleString('en')}` : '');
  const seeds = g.bag(`${g.s.seed}_seed`);
  image($('seed').firstElementChild, pictures[g.s.seed]);
  text('seed-n', String(seeds));
  act.classList.toggle('idle', !front && !g.fishing);
  text('verb', g.fishing ? (g.fishing.phase === 'wait' ? 'Wait' : 'Reel!') : front?.verb || '');
  const v = front?.verb,
    crop = front?.i != null && g.s.plots[front.i]?.c;
  image(
    act.firstElementChild,
    g.fishing ? pictures.rod : !v ? pictures.hoe : OWN[v] ? pictures[OWN[v]] : v === 'Plant' || v === 'Seeds?' ? pictures.seed : v === 'Harvest' ? pictures[crop] : v === 'Pick' ? pictures[g.s.things[front.i]?.k] : front.kind === 'person' ? pictures[front.id] : front.id === 'coop' && g.has('coop') ? pictures.egg : front.id === 'barn' && g.has('barn') ? pictures.milk : ui.sign(front.id),
  );
  tipFor -= dt;
  $('tip').hidden = tipFor <= 0;
  const f = g.fishing;
  $('fish').hidden = f?.phase !== 'fight';
  if (f?.phase === 'fight') {
    text('fish-t', 'Tap in the green!');
    $('zone').style.left = `${(f.zone - f.wide / 2) * 100}%`;
    $('zone').style.width = `${f.wide * 100}%`;
    $('float').style.left = `${f.at * 100}%`;
    const dots = '<i class="on"></i>'.repeat(f.hits) + '<i></i>'.repeat(f.need - f.hits) + '<i class="no"></i>'.repeat(f.slips);
    if ($('hits').innerHTML !== dots) $('hits').innerHTML = dots;
  }
  const s = $('stick');
  s.hidden = !(drag.id !== null && drag.moved && mode === 'play');
  if (!s.hidden) {
    s.style.left = `${drag.x}px`;
    s.style.top = `${drag.y}px`;
    s.firstElementChild.style.transform = `translate(${drag.dx * 34}px, ${drag.dy * 34}px)`;
  }
  // An arrow over the place of the goal, or at the edge of the screen towards it.
  const h = mode === 'play' && !f && !going ? g.hint() : null,
    a = $('arrow');
  a.hidden = !h || Math.hypot(h[0] + 0.5 - g.x, h[1] + 0.5 - g.y) < 1.1;
  if (!a.hidden) {
    const i = at(...h),
      up = C.TREES.includes(i) || MAP[h[1]][h[0]] === 'H' ? 2.4 : 1.1,
      [x, y] = toScreen(h[0] + 0.5, up, h[1] + 0.5),
      inside = x > 30 && x < innerWidth - 30 && y > 175 && y < height - 135;
    if (inside) {
      a.style.left = `${x}px`;
      a.style.top = `${y - 14}px`;
      a.style.transform = 'rotate(180deg)';
    } else {
      const [px, py] = toScreen(g.x, 0.7, g.y),
        an = Math.atan2(y - py, x - px),
        reach = Math.min((innerWidth / 2 - 34) / Math.abs(Math.cos(an) || 1e-6), (height * 0.27) / Math.abs(Math.sin(an) || 1e-6));
      a.style.left = `${clamp(px + Math.cos(an) * reach, 30, innerWidth - 30)}px`;
      a.style.top = `${clamp(py + Math.sin(an) * reach, 190, height - 150)}px`;
      a.style.transform = `rotate(${an + Math.PI / 2}rad)`;
    }
  }
}
const DAY = [
  // hour, sun colour, sun strength, colour of the air, its strength
  [6, '#ffcf9a', 0.95, '#ffe6d5', 0.4],
  [8, '#fff0d8', 1.3, '#ffffff', 0.42],
  [16, '#fff0d8', 1.3, '#ffffff', 0.42],
  [18.5, '#ff9f5a', 1.15, '#ffc9a8', 0.4],
  [20.5, '#7f8fff', 0.45, '#7f86d8', 0.55],
  [24, '#6f7fe8', 0.32, '#6068b8', 0.5],
];
const ca = new THREE.Color(),
  cb = new THREE.Color();
let dark = 0;
function light() {
  const h = g.hour,
    n = Math.max(1, DAY.findIndex(([t]) => h <= t)),
    [a, b] = [DAY[n - 1], DAY[n]],
    k = clamp((h - a[0]) / (b[0] - a[0]), 0, 1),
    wet = g.s.rain ? 0.6 : 1;
  sun.color.copy(ca.set(a[1])).lerp(cb.set(b[1]), k);
  sun.intensity = (a[2] + (b[2] - a[2]) * k) * wet;
  air.color.copy(ca.set(a[3])).lerp(cb.set(b[3]), k);
  air.intensity = a[4] + (b[4] - a[4]) * k;
  dark = clamp((h - 18.2) / 2.2, 0, 1);
  scene.environmentIntensity = 0.86 - dark * 0.56;
  sound.setNight(dark > 0.7);
  glass.emissiveIntensity = dark * 1.6;
  bulb.emissiveIntensity = dark * 2;
  // The sun moves from left to right through the day.
  const s = clamp((h - 6) / 14, 0, 1) * 2 - 1;
  sun.position.set(eye.x + s * 9, 15, eye.z + 6 - Math.abs(s) * 2);
  sun.target.position.copy(eye);
}
const near = (x, z, m = 0) => Math.abs(x - eye.x) < viewX + m && z > eye.z - 13 - m && z < eye.z + 10 + m;
let viewX = 7;
function draw(dt) {
  if (painted !== g.season) paint(g.season);
  hud(dt);
  Object.keys(C.PLACES).forEach(raise);
  // The camera follows the farmer, and stays inside the valley.
  const half = Math.tan((camera.fov * Math.PI) / 360),
    far = clamp(7.9 / (2 * half * camera.aspect), 17, 31),
    wide = half * far * camera.aspect,
    home = mode === 'start',
    tx = home ? 9 : clamp(g.x, Math.min(16, wide - 0.4), Math.max(16, W - wide + 0.4)),
    tz = home ? 9.4 : clamp(g.y, 8, H - 7);
  viewX = wide + 2.6;
  const ease = dt >= 1 ? 1 : Math.min(1, dt * 5);
  if (Math.hypot(tx - eye.x, tz - eye.z) > 14) eye.set(tx, 0, tz);
  eye.x += (tx - eye.x) * ease;
  eye.z += (tz - eye.z) * ease;
  camera.position.set(eye.x, far * 0.69, eye.z + far * 0.724);
  camera.lookAt(eye.x, 0.4, eye.z);
  camera.updateMatrixWorld();
  light();
  ALL.forEach((b) => (b.count = 0));
  for (const k in shakes) if ((shakes[k] -= dt * 3.4) <= 0) delete shakes[k];
  const year = M.YEAR[g.season],
    wob = (i) => (shakes[i] ? Math.sin(shakes[i] * 24) * shakes[i] * 0.13 : 0);
  // Trees: around the valley, and the ones that can be cut.
  for (const [x, z, k, s, c, turn] of rim) {
    if (!near(x, z)) continue;
    add(B.trunk, x, 0, z, { s, turn });
    add(B[k], x, 0, z, { s, turn, color: k === 'pine' ? (g.season === 3 ? '#cfe8ee' : ['#3f9b5f', '#4fae6a', '#37905a'][c]) : year.leaf[c], roll: Math.sin(clock * 0.9 + x) * 0.012 });
  }
  C.TREES.forEach((i, n) => {
    const [a, b] = spot(i),
      x = a + 0.5,
      z = b + 0.5;
    if (!near(x, z)) return;
    if (g.s.stumps[i]) return add(kind('stump', M.stump, 30), x, 0, z);
    const hides = z > g.y && z < g.y + 2.4 && Math.abs(x - g.x) < 1,
      o = { s: 0.92 + (n % 3) * 0.06, turn: n, roll: wob(i) + Math.sin(clock * 0.9 + x) * 0.012, color: year.leaf[n % 3] };
    add(B.trunk, x, 0, z, o);
    add(hides ? B.crownGhost : B.crown, x, 0, z, o);
  });
  C.APPLES.forEach((i, n) => {
    const [a, b] = spot(i);
    if (!near(a, b)) return;
    const o = { s: 0.95, turn: n * 2 };
    add(B.trunk, a + 0.5, 0, b + 0.5, o);
    add(B.crown, a + 0.5, 0, b + 0.5, { ...o, color: g.season === 3 ? '#e8f4ff' : g.season === 2 ? '#e8b84a' : '#6fc058' });
    add(kind('apples', M.apples, 8), a + 0.5, 0, b + 0.5, o);
  });
  for (const [x, z, k, c, turn] of decor) if (near(x, z)) add(B[k], x, 0, z, { turn, s: k === 'tuft' ? 1.1 : 1.25, roll: Math.sin(clock * 1.6 + x * 2) * 0.09, color: k === 'tuft' ? year.grass2 : year.flowers[c] });
  // The field.
  for (const key in g.s.plots) {
    const i = +key,
      p = g.s.plots[i],
      [a, b] = spot(i),
      x = a + 0.5,
      z = b + 0.5;
    if (!near(x, z)) continue;
    add(B.soil, x, 0, z, { color: p.w ? '#6f452e' : '#a87146' });
    const sway = Math.sin(clock * 1.8 + a + b * 0.7) * 0.04 + wob(i),
      grow = shakes[i] ? 1 - shakes[i] * 0.4 : 1;
    if (p.spr) add(kind('sprinkler', () => M.thing('sprinkler'), 20), x, 0.06, z, { s: 0.9, turn: clock });
    if (!p.c) continue;
    const { days } = C.CROPS[p.c];
    if (g.ripe(p)) add(kind(`ripe ${p.c}`, () => M.ripe(p.c), 90), x, 0.08 + Math.abs(Math.sin(clock * 2.4 + a * 0.6 + b)) * 0.05, z, { s: 0.86 * grow, turn: 0.2 * ((a * 7 + b) % 5) - 0.4, roll: sway });
    else if (p.g < Math.max(1, days / 2)) add(kind('sprout', M.sprout, 90), x, 0.08, z, { s: (1.15 + p.g * 0.25) * grow, turn: a + b, roll: sway });
    else add(kind('young', M.young, 90), x, 0.08, z, { s: (0.8 + 0.3 * (p.g / days)) * grow, turn: a + b, roll: sway });
  }
  for (const key in g.s.things) {
    const i = +key,
      t = g.s.things[i],
      [a, b] = spot(i),
      x = a + 0.5,
      z = b + 0.5;
    if (!near(x, z)) continue;
    const o = { roll: wob(i), turn: (a * 13 + b * 7) % 6 };
    if (t.k === 'weed') add(kind('weed', M.weed, 40), x, 0, z, o);
    else if (t.k === 'log') add(kind('log', M.log, 30), x, 0, z, { ...o, turn: (a % 3) * 0.4 });
    else if (t.k === 'stone' || t.k === 'rock') {
      const s = t.k === 'rock' ? 1.12 : 0.85;
      add(kind('rock', M.boulder, 60), x, 0, z, { ...o, turn: 0, s });
      if (t.ore) add(kind('ore', () => M.veins('#ff9a50'), 20), x, 0, z, { ...o, turn: 0, s });
      if (t.gem) add(kind('gem', () => M.veins('#ff6fd0'), 20), x, 0, z, { ...o, turn: 0, s: s * (1 + Math.sin(clock * 5) * 0.03) });
    } else add(kind(`wild ${t.k}`, () => M.thing(t.k), 14), x, Math.abs(Math.sin(clock * 2 + a)) * 0.08, z, { s: 0.72, turn: Math.sin(clock + a) * 0.3 });
  }
  // Buildings go see-through when the farmer is behind them.
  for (const h of Object.values(houses)) {
    const p = C.PLACES[h.id],
      hide = h.done && h.tall > 1.7 && g.x > p.x - 0.5 && g.x < p.x + p.w + 0.5 && g.y < p.y + 0.3 && g.y > p.y - h.tall * 0.9;
    h.o.children[0].material = hide ? ghost : mat;
    if (h.sink > 0) h.sink = Math.max(0, h.sink - dt * 1.3);
    const k = 1 - h.sink;
    h.o.scale.set(1, h.sink ? Math.max(0.05, 1 - Math.cos(k * 9) * (1 - k) ** 1.5) : 1, 1);
  }
  if (spin) spin.rotation.z -= dt * 0.9;
  flags.visible = g.festival;
  // People.
  const f = g.fishing;
  if (f) [g.dx, g.dy] = [f.x - g.x, f.y - g.y];
  pose(hero, g.x, g.y, g.dx, g.dy, g.moving, dt);
  hero.swing = Math.max(0, hero.swing - dt * 3);
  toolFor -= dt;
  for (const k in held) held[k].visible = tool === k && toolFor > 0;
  if (f) hero.arms[1].rotation.x = -1.25 + Math.sin(clock * 9) * (f.phase === 'fight' ? 0.12 : 0);
  else if (hero.swing > 0) {
    const s = Math.sin(hero.swing * Math.PI);
    if (tool === 'can') hero.arms.forEach((a) => (a.rotation.x = -1.2));
    else if (tool) hero.arms.forEach((a) => (a.rotation.x = -0.5 - hero.swing * 2.1));
    else hero.arms.forEach((a) => (a.rotation.x = -1.1 * s));
    hero.body.rotation.x = s * 0.14;
  } else hero.body.rotation.x = 0;
  if (tool === 'axe' || tool === 'pick' || tool === 'hoe') held[tool].rotation.x = 1.35;
  held.rod.rotation.x = 0.75;
  bobber.visible = thread.visible = !!f;
  if (f) {
    const d = Math.hypot(f.x - g.x, f.y - g.y) || 1,
      bx = g.x + ((f.x - g.x) / d) * 1.9,
      bz = g.y + ((f.y - g.y) / d) * 1.9,
      by = -0.2 + Math.sin(clock * 3) * 0.03 - (f.phase === 'fight' ? 0.06 + Math.abs(Math.sin(clock * 11)) * 0.08 : 0);
    bobber.position.set(bx, by, bz);
    hero.o.updateMatrixWorld(true);
    V.set(0, 1.4, 0);
    held.rod.localToWorld(V);
    thread.geometry.attributes.position.setXYZ(0, V.x, V.y, V.z);
    thread.geometry.attributes.position.setXYZ(1, bx, by, bz);
    thread.geometry.attributes.position.needsUpdate = true;
  }
  for (const p of g.people) {
    folk[p.id].o.visible = near(p.x, p.y, 1);
    pose(folk[p.id], p.x, p.y, p.dx, p.dy, p.moving && mode === 'play', dt, 0.6);
    if (g.s.quest?.who === p.id && g.questHas() >= g.s.quest.n) add(kind('heart', () => M.thing('gem'), 3), p.x, 1.95 + Math.sin(clock * 4) * 0.08, p.y, { s: 0.5, turn: clock * 2 });
  }
  drawAnimals(dt);
  // The square under the thing in front.
  mark.visible = !!front && front.kind !== 'person' && !going;
  if (mark.visible) {
    const place = C.PLACES[front.id];
    place ? mark.position.set(place.door[0] + 0.5, 0.06, place.door[1] + 0.5) : mark.position.set(front.x + 0.5, MAP[front.y][front.x] === '~' ? -0.1 : 0.13, front.y + 0.5);
    mark.scale.setScalar(1 + Math.sin(clock * 6) * 0.035);
  }
  if (dark > 0.02) {
    B.glow.material.opacity = dark * (g.season === 3 ? 0.26 : 0.5);
    LIGHTS.forEach(([x, z]) => add(B.glow, x + 0.5, 0.05, z + 0.7, { s: 5.2 }));
    for (const h of Object.values(houses)) if (h.done && h.tall > 1.7 && h.id !== 'well') add(B.glow, ...[C.PLACES[h.id].door[0] + 0.5, 0.05, C.PLACES[h.id].door[1] + 0.4], { s: h.id === 'tower' ? 7 : 4 });
    add(B.glow, g.x, 0.06, g.y, { s: 4.4 });
  }
  // Weather.
  const fall = (b, n, f2) => {
    for (let i = 0; i < n; i++) f2(b, eye.x - 8 + ((i * 7.31 + 100 - eye.x) % 16 + 16) % 16, i);
  };
  if (g.s.rain) fall(B.rain, 150, (b, x, i) => add(b, x, 9 - ((clock * 13 + i * 1.7) % 9), eye.z - 11 + ((i * 3.77) % 18), { roll: 0.12 }));
  else if (year.fall) {
    const snow = g.season === 3;
    fall(B.flake, snow ? 100 : 26, (b, x, i) => {
      const t = clock * (snow ? 1.1 : 0.8) + i * 1.93;
      add(b, x + Math.sin(t * 1.4) * 0.6, 8 - (t % 8), eye.z - 11 + ((i * 3.77 + clock * 0.3) % 18), { s: snow ? 0.9 : 1.25, turn: t * 2, tip: t * 1.5, tall: snow ? 1 : 0.4, color: year.fall });
    });
  }
  drawBits(dt);
  ripples.offset.set(clock * 0.012, Math.sin(clock * 0.5) * 0.03);
  for (const b of ALL) {
    b.visible = b.count > 0;
    b.instanceMatrix.needsUpdate = true;
    b.instanceColor.needsUpdate = true;
  }
}

// ---------------------------------------------------------------- called by the app
window.TurnipHollow = {
  /** Saved values from the phone, sent once after "ready". */
  configure(json) {
    try {
      const s = JSON.parse(json || '{}');
      if (s.valley && s.valley.day >= g.s.day) {
        save = { ...save, ...s };
        g = new C.Valley(save.valley);
      } else if ('sound' in s) save.sound = s.sound;
    } catch {
      /* nothing saved yet */
    }
    document.body.classList.add('in-app');
    sound.mute(!save.sound);
    show();
  },
  start,
  pause,
  resume,
  setRewarded(ready) {
    if (rewarded === ready) return;
    rewarded = ready;
    show();
  },
  /** The player watched a whole rewarded video. */
  reward(kind) {
    if (kind === 'double' && mode === 'day' && morning && !doubled) {
      doubled = true;
      g.s.coins += morning.earned;
      sound.play.sold();
    } else if (kind === 'energy' && refilled !== g.s.day) {
      refilled = g.s.day;
      g.s.energy = g.maxEnergy;
      sound.play.level();
      close();
    }
    store();
    show();
  },
  /** Height of the banner ad. The buttons stay clear of it. */
  setInset(pixels) {
    inset = pixels;
    document.documentElement.style.setProperty('--inset', `${pixels}px`);
    layout();
  },
  mute: (quiet) => sound.sleep(quiet),
  get state() {
    return { mode, paused, day: g.s.day, time: Math.round(g.time), x: +g.x.toFixed(2), y: +g.y.toFixed(2), coins: g.s.coins, energy: g.s.energy, goal: g.s.goal, bag: g.s.bag, front: front?.verb, fishing: g.fishing?.phase, triangles: renderer.info.render.triangles, calls: renderer.info.render.calls };
  },
};
if (new URLSearchParams(location.search).has('debug')) {
  const debug = (window.TurnipHollow.debug = {
    big: (only, pixels) => icons(renderer, scene.environment, mat, { only, pixels }),
    resize: () => {
      size = '';
      layout();
    },
    open,
    tap,
    where: (x, y, up = 0) => toScreen(x + 0.5, up, y + 0.5),
    draw: () => {
      draw(1);
      draw(0.0001);
      render();
    },
    /** Runs the game ahead without drawing it. */
    skip(seconds) {
      for (let t = 0; t < seconds; t += 1 / 60) step(1 / 60);
    },
    /** A valley as it could look later on. */
    go(s = {}, more = {}) {
      g = new C.Valley({ ...new C.Valley().toJSON(), ...s });
      Object.assign(g, more);
      start();
    },
  });
  // A getter, because a loaded game makes a new valley.
  Object.defineProperty(debug, 'g', { get: () => g });
}
sound.mute(!save.sound);
image($('bag').firstElementChild, ui.sign('bag'));
show();
requestAnimationFrame(frame);
send('ready');
