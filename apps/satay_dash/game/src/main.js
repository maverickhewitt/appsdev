import * as THREE from 'three';
import { FOODS, Game, HOLD, KINDS, UPGRADES, bot, price } from './core.js';
import * as M from './models.js';
import * as sound from './sound.js';
const $ = (id) => document.getElementById(id),
  rnd = (a, b) => a + Math.random() * (b - a);
// ---------------------------------------------------------------- host app
// Inside the Android app, Flutter adds a "Mav" channel and handles ads, saving
// and settings. In a plain browser the game does without it.
const send = (type, data = {}) => window.Mav && window.Mav.postMessage(JSON.stringify({ type, ...data }));
let save = { night: 1, coins: 0, up: {}, sound: true };
try {
  save = { ...save, ...JSON.parse(localStorage.getItem('satay_dash') || '{}') };
} catch {
  /* first run or private mode */
}
function store() {
  try {
    localStorage.setItem('satay_dash', JSON.stringify(save));
  } catch {
    /* private mode */
  }
  send('save', { save: JSON.stringify(save) });
}
const buzz = (strong) => (window.Mav ? send('haptic', { strong }) : navigator.vibrate?.(strong ? 25 : 10));
let rewarded = false,
  inset = 0,
  mode = 'start',
  before = 'start', // the screen the upgrades were opened from
  paused = false,
  clock = 0,
  banked = 0, // coins of this night that are already in the wallet
  doubled = false,
  met = false,
  taught = 0,
  talking = 0; // until when a banner is on the screen
const game = new Game(save.night, save.up);

// ---------------------------------------------------------------- stage
const canvas = $('scene');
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
  camera = new THREE.PerspectiveCamera(30, 1, 1, 120);
{
  const room = new THREE.Scene();
  room.add(
    new THREE.Mesh(
      new THREE.SphereGeometry(10, 24, 16),
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        vertexShader:
          'varying vec3 p; void main(){ p = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader:
          'varying vec3 p; void main(){ vec3 c = mix(vec3(.62,.5,.6), vec3(1.,.93,.86), smoothstep(-.3,.5,p.y)); c += vec3(5.,4.4,3.6) * smoothstep(.93,.97,dot(p, normalize(vec3(-.4,.75,.5)))); gl_FragColor = vec4(c,1.); }',
      }),
    ),
  );
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(room, 0.02).texture;
}
const sun = new THREE.DirectionalLight('#ffe8c8', 1.3);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
sun.shadow.radius = 3;
sun.shadow.normalBias = 0.04;
Object.assign(sun.shadow.camera, { near: 1, far: 40, left: -5.5, right: 5.5, top: 6, bottom: -6 });
scene.add(sun, sun.target, new THREE.HemisphereLight('#fff2e6', '#b99ad8', 0.55));

const mat = M.vinyl(),
  mesh = (geometry, m = mat, parent = scene) => {
    const x = new THREE.Mesh(geometry, m);
    x.castShadow = x.receiveShadow = true;
    parent.add(x);
    return x;
  },
  put = (g, x, y, z, s = 1, parent = scene) => {
    const m = mesh(g, mat, parent);
    m.position.set(x, y, z);
    m.scale.setScalar(s);
    return m;
  },
  cache = new Map(),
  once = (key, make) => cache.get(key) || cache.set(key, make()).get(key),
  foodGeo = (i, look = 'done') => once(`f${i}${look}`, () => M.food(i, look));

// ---------------------------------------------------------------- the market behind
const FLOOR = -1.3,
  groundMat = new THREE.MeshStandardMaterial({ roughness: 0.95, envMapIntensity: 0.2 }),
  ground = new THREE.Mesh(new THREE.PlaneGeometry(160, 26).rotateX(-Math.PI / 2), groundMat);
ground.position.set(30, FLOOR, 2);
ground.receiveShadow = true;
scene.add(ground);
const PARTY = ['#ff5c8a', '#ffcf3f', '#58d06c', '#3fb4ff', '#8f7bff', '#ffffff'];
const glow = new THREE.MeshBasicMaterial({ color: '#fff0b8' }),
  halo = new THREE.SpriteMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.5 });
{
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d'),
    r = g.createRadialGradient(32, 32, 2, 32, 32, 32);
  r.addColorStop(0, '#ffe0a0');
  r.addColorStop(0.4, '#ffb95a66');
  r.addColorStop(1, '#ffb95a00');
  g.fillStyle = r;
  g.fillRect(0, 0, 64, 64);
  halo.map = new THREE.CanvasTexture(c);
}
const bulbs = [],
  lampMat = M.vinyl({ emissive: '#ffffff', emissiveIntensity: 0.12 });
let lamps = [];
/** Two strings of lights and a row of stalls, once for play and once for the title. */
function street(x0) {
  [
    ['#ff7a59', '#fff5e0', '#ffd9b0'],
    ['#3fb4ff', '#fff5e0', '#cfeaff'],
    ['#58c46c', '#fff5e0', '#dff5c8'],
    ['#b07bff', '#fff5e0', '#e6d6ff'],
  ].forEach((c, i) => {
    const s = put(M.backStall(...c), x0 - 5.7 + i * 3.8, FLOOR, -8.4 - (i % 2) * 0.6, 1.25);
    s.castShadow = false;
  });
  [-7.6, -2, 1.9, 7.8].forEach((x, i) => put(once('palm', M.palm), x0 + x, FLOOR, -10.8, 1.5 + (i % 2) * 0.3).rotateY(i));
  for (const [y, z, n, sag] of [
    [3.75, -4.6, 13, 0.55],
    [4.5, -7, 13, 0.7],
  ])
    for (let i = 0; i < n; i++) {
      const k = (i / (n - 1)) * 2 - 1,
        b = new THREE.Mesh(once('bulb', M.bulb), glow),
        h = new THREE.Sprite(halo);
      b.position.set(x0 + k * 5.4, y - (1 - Math.abs(Math.cos(k * 3.1416))) * sag, z);
      h.position.copy(b.position);
      h.scale.setScalar(1.1);
      scene.add(b, h);
      bulbs.push(h);
    }
  for (const x of [-3.1, 3.1]) {
    const l = put(once('lamp', () => M.lantern('#ffffff')), x0 + x, 2.9, -4.2, 1.15);
    l.material = lampMat;
    lamps.push(l);
  }
}
street(0);
street(60);

// ---------------------------------------------------------------- the stall
put(M.counter(), 0, 0, 0);
const GRILL = [0, 0.62],
  slotAt = (i) => [(i % 3) * 1.42 - 1.42, 0.46, i < 3 ? GRILL[1] + 0.56 : GRILL[1] - 0.58];
put(M.grillBox(), GRILL[0], 0, GRILL[1]);
const coalMat = new THREE.MeshBasicMaterial({ vertexColors: true }),
  coal = new THREE.Mesh(M.coals(), coalMat);
coal.position.set(GRILL[0], 0, GRILL[1]);
scene.add(coal);
[0.56, -0.58].forEach((z) => put(M.grate(), 0, 0, GRILL[1] + z));
const lids = [3, 4, 5].map((i) => put(once('lid', M.lid), slotAt(i)[0], 0, slotAt(i)[2]));
let raws = [],
  stands = [],
  plates = [],
  trayMesh = null;
const slots = Array.from({ length: 6 }, (_, i) => {
  const [x, y, z] = slotAt(i),
    f = put(foodGeo(0), x, y, z, 1.05),
    back = new THREE.Mesh(new THREE.PlaneGeometry(1.02, 0.17), new THREE.MeshBasicMaterial({ color: '#3b2350' })),
    bar = new THREE.Mesh(new THREE.PlaneGeometry(0.94, 0.1).translate(0.47, 0, 0.01), new THREE.MeshBasicMaterial({ color: '#58d06c' })),
    g = new THREE.Group();
  bar.position.x = -0.47;
  g.add(back, bar);
  g.position.set(x, y + 0.12, z + 0.56);
  g.rotation.x = -0.75;
  back.renderOrder = 3;
  bar.renderOrder = 4;
  back.material.depthTest = bar.material.depthTest = false;
  scene.add(g);
  return { f, g, bar, pop: 0, shake: 0, smoke: 0 };
});
const standAt = (i, n) => [2.42 - (n - 1 - i) * 1.08, -0.98],
  crateAt = (i, n) => [(i - (n - 1) / 2) * 1.75, 2.72],
  plateAt = (i) => [-2.42 + i * 0.66, -0.92];
function setup() {
  [...raws, ...stands, ...plates].forEach((o) => scene.remove(o.g));
  if (trayMesh) scene.remove(trayMesh);
  const grills = game.menu.filter((i) => FOODS[i].grill);
  raws = grills.map((food, i) => {
    const g = new THREE.Group(),
      [x, z] = crateAt(i, grills.length);
    put(once(`c${food}`, () => M.crate({ 0: '#ff8a5c', 2: '#6fc45a', 4: '#4fa6e0' }[food])), 0, 0, 0, 1, g);
    for (let k = 0; k < 2; k++) {
      const m = put(foodGeo(food, 'raw'), k ? 0.24 : -0.24, 0.16 + k * 0.1, k ? 0.06 : -0.06, 0.82, g);
      m.rotation.y = k ? -0.2 : 0.25;
    }
    g.position.set(x, 0, z);
    scene.add(g);
    return { g, food, pop: 0 };
  });
  stands = game.stands.map((s, i) => {
    const g = new THREE.Group(),
      [x, z] = standAt(i, game.stands.length);
    put(once(`s${s.food}`, () => M.stand({ 1: '#c9783c', 3: '#ff7fb0', 5: '#5cb8e6' }[s.food])), 0, 0, 0, 1, g);
    const cup = put(foodGeo(s.food), 0, 0.13, 0.16, 1.02, g);
    g.position.set(x, 0, z);
    scene.add(g);
    return { g, cup, pop: 0, shake: 0 };
  });
  const n = game.tray.length;
  trayMesh = put(once(`t${n}`, () => M.trayBase(n)), plateAt(0)[0] + (n - 1) * 0.33, 0.03, plateAt(0)[1]);
  plates = game.tray.map((_, i) => {
    const g = new THREE.Group(),
      [x, z] = plateAt(i);
    put(once('plate', M.plate), 0, 0, 0, 0.72, g);
    const f = put(foodGeo(0), 0, 0.09, 0, 0.62, g);
    g.position.set(x, 0.07, z);
    scene.add(g);
    return { g, f, pop: 0, shake: 0 };
  });
  lids.forEach((l, i) => (l.visible = game.grill.length < i + 4));
  slots.forEach((s) => Object.assign(s, { pop: 0, shake: 0, smoke: 0 }));
  people.forEach((p) => scene.remove(p.g));
  people.clear();
  flying.splice(0).forEach((f) => scene.remove(f.m));
  const k = M.MARKETS[Math.floor((game.night - 1) / 7) % 4];
  groundMat.color.set(k.ground);
  lampMat.color.set(k.lamp);
  glow.color.set(k.glow);
  document.body.style.setProperty('--sky1', k.sky[0]);
  document.body.style.setProperty('--sky2', k.sky[1]);
}

// ---------------------------------------------------------------- customers
const people = new Map(),
  seatX = (seat) => (seat - (game.seats - 1) / 2) * (game.seats === 3 ? 1.85 : 1.42);
function arrive(c) {
  const g = new THREE.Group(),
    body = put(once(`g${c.kind}`, () => M.guest(c.kind)), 0, 0, 0, 0.98, g),
    cloud = new THREE.Group(),
    n = c.want.length;
  put(once(`b${n}`, () => M.bubble(n)), 0, 0, 0, 1, cloud).castShadow = false;
  const foods = c.want.map((w, i) => {
    const f = put(foodGeo(w.food), (i - (n - 1) / 2) * 0.62, w.food === 1 || w.food === 3 ? -0.22 : w.food === 5 ? -0.24 : 0, 0.12, 0.58, cloud);
    f.rotation.x = FOODS[w.food].grill ? 0.95 : 0.35;
    f.castShadow = false;
    return f;
  });
  const back = new THREE.Mesh(new THREE.PlaneGeometry(1.06, 0.19), new THREE.MeshBasicMaterial({ color: '#3b2350' })),
    bar = new THREE.Mesh(new THREE.PlaneGeometry(0.98, 0.115).translate(0.49, 0, 0.01), new THREE.MeshBasicMaterial({ color: '#58d06c' }));
  back.position.set(0, 0.55, 0.05);
  bar.position.set(-0.49, 0.55, 0.055);
  cloud.add(back, bar);
  cloud.rotation.x = -0.42;
  cloud.scale.setScalar(0.001);
  g.add(cloud);
  scene.add(g);
  people.set(c.id, { c, g, body, cloud, foods, bar, hop: 0, open: 0, x: c.seat < game.seats / 2 ? -5 : 5, bye: 0 });
}
function drawPeople(dt) {
  for (const [id, p] of people) {
    const { c, g, body, cloud } = p,
      home = seatX(c.seat);
    let y = FLOOR + 0.3,
      z = -2.55;
    if (c.bye) {
      p.bye += dt;
      p.open = Math.max(0, p.open - dt * 6);
      if (p.bye > (c.happy ? 0.35 : 0.1)) p.x += (home < 0 ? -1 : 1) * dt * (c.happy ? 8 : 6);
      if (c.happy) y += Math.abs(Math.sin(p.bye * 9)) * 0.5;
      z -= p.bye * 0.9;
      if (p.bye > 1.4) {
        scene.remove(g);
        people.delete(id);
        continue;
      }
    } else {
      p.x += (home - p.x) * (1 - Math.exp(-dt * 7));
      if (c.here) p.open = Math.min(1, p.open + dt * 5);
    }
    const walk = Math.abs(home - p.x) > 0.08,
      left = c.left / c.max,
      cross = c.here && !c.bye && left < 0.33;
    p.hop = Math.max(0, p.hop - dt * 3);
    y += walk ? Math.abs(Math.sin(clock * 13)) * 0.14 : Math.sin(clock * 2.4 + id) * 0.02;
    y += Math.sin(p.hop * Math.PI) * 0.32;
    g.position.set(p.x, y, z);
    body.rotation.set(0, walk ? Math.sign((c.bye ? p.x : home) - p.x || p.x) * 0.7 : -p.x * 0.05, cross ? Math.sin(clock * 22) * 0.05 : Math.sin(clock * 2 + id) * 0.025);
    // Neighbours' orders sit at two heights, so wide ones never cover each other.
    const high = game.seats === 4 && c.seat % 2 ? 0.98 : 0;
    // Wide orders at the ends move in a little, to stay on the screen.
    const half = (0.31 * c.want.length + 0.15) * (game.seats === 4 ? 0.82 : 0.95),
      room = Math.max(0, 2.72 - half);
    cloud.position.set(Math.max(-room, Math.min(room, home)) - home, 2.62 + high - (y - FLOOR - 0.3) * 0.7, 0.35);
    const k = p.open * (1 + 0.25 * Math.sin(p.open * Math.PI));
    cloud.scale.setScalar(Math.max(0.001, k * (game.seats === 4 ? 0.82 : 0.95) * (cross ? 1 + Math.sin(clock * 14) * 0.04 : 1)));
    p.foods.forEach((f, i) => {
      const goal = c.want[i].got ? 0.001 : 0.58;
      f.scale.setScalar(f.scale.x + (goal - f.scale.x) * Math.min(1, dt * 14));
    });
    p.bar.scale.x = Math.max(0.001, left);
    p.bar.material.color.set(left > 0.6 ? '#58d06c' : left > 0.33 ? '#ffc21a' : '#ff4f5e');
  }
}

// ---------------------------------------------------------------- food on its way to a customer
const flying = [];
function fly(food, from, to, time = 0.3, look = 'done', scale = 1) {
  const m = put(foodGeo(food, look), ...from, scale);
  flying.push({ m, from, to, time, t: 0, scale });
}
function drawFlying(dt) {
  for (let i = flying.length - 1; i >= 0; i--) {
    const f = flying[i],
      to = typeof f.to === 'function' ? f.to() : f.to;
    f.t += dt / f.time;
    if (f.t >= 1) {
      scene.remove(f.m);
      flying.splice(i, 1);
      continue;
    }
    f.m.position.set(...[0, 1, 2].map((k) => f.from[k] + (to[k] - f.from[k]) * f.t));
    f.m.position.y += Math.sin(f.t * Math.PI) * 0.9;
    f.m.rotation.y = f.t * 5;
    f.m.scale.setScalar(f.scale * (1 - f.t * 0.35));
  }
}

// ---------------------------------------------------------------- sparks, steam and confetti
const BITS = 170,
  T = new THREE.Object3D(),
  live = [],
  bits = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 7, 5), new THREE.MeshStandardMaterial({ roughness: 0.6 }), BITS);
bits.frustumCulled = false;
bits.setColorAt(0, new THREE.Color());
scene.add(bits);
function bit(x, y, z, vx, vy, vz, s, t, color, fall = 13) {
  if (live.length >= BITS) live.shift();
  live.push({ x, y, z, vx, vy, vz, s, t, full: t, fall, c: new THREE.Color(color) });
}
function burst(x, y, z, n, colors, power, size = 1) {
  for (let i = 0; i < n; i++) {
    const a = rnd(0, 6.283),
      v = rnd(0.3, 1) * power;
    bit(x, y, z, Math.cos(a) * v, rnd(0.8, 1.7) * power, Math.sin(a) * v, rnd(0.04, 0.1) * size, rnd(0.4, 0.9), colors[i % colors.length]);
  }
}
const puff = (x, y, z, color, size) => bit(x + rnd(-0.25, 0.25), y, z + rnd(-0.15, 0.15), rnd(-0.1, 0.1), rnd(0.7, 1.2), -0.1, size, rnd(0.6, 1), color, 0);
function drawBits(dt) {
  for (let i = live.length - 1; i >= 0; i--) {
    const b = live[i];
    b.t -= dt;
    b.vy -= b.fall * dt;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.z += b.vz * dt;
    if (b.t <= 0) live.splice(i, 1);
  }
  live.forEach((b, i) => {
    T.position.set(b.x, b.y, b.z);
    T.scale.setScalar(b.s * Math.min(1, (b.t / b.full) * 2));
    T.updateMatrix();
    bits.setMatrixAt(i, T.matrix);
    bits.setColorAt(i, b.c);
  });
  bits.count = live.length;
  bits.instanceMatrix.needsUpdate = bits.instanceColor.needsUpdate = true;
}
const squash = (o, dt) => {
  o.pop = Math.max(0, o.pop - dt * 4);
  o.shake = Math.max(0, (o.shake || 0) - dt * 3);
  return 1 + Math.sin(o.pop * Math.PI) * 0.16;
};
function drawStall(dt) {
  slots.forEach((s, i) => {
    const c = game.grill[i],
      k = squash(s, dt);
    s.f.visible = s.g.visible = !!c;
    if (!c) return;
    const state = game.state(i),
      time = FOODS[c.food].time,
      [x, y, z] = slotAt(i);
    s.f.geometry = foodGeo(c.food, state);
    s.f.scale.setScalar(1.05 * k * (state === 'done' ? 1 + Math.sin(clock * 7) * 0.035 : 1));
    s.f.position.set(x + Math.sin(clock * 50) * 0.05 * s.shake, y + (state === 'raw' ? 0 : 0.03), z);
    const left = 1 - (c.t - time) / HOLD;
    s.g.visible = state !== 'burnt';
    s.bar.scale.x = Math.max(0.001, state === 'raw' ? c.t / time : left);
    s.bar.material.color.set(state === 'raw' ? '#ffffff' : left > 0.4 ? '#58d06c' : Math.sin(clock * 16) > 0 ? '#ff4f5e' : '#ffc21a');
    if ((s.smoke -= dt) < 0) {
      s.smoke = state === 'raw' ? 0.5 : state === 'done' ? 0.28 : 0.12;
      puff(x, y + 0.3, z, state === 'burnt' ? '#4a4250' : '#ffffff', state === 'burnt' ? 0.14 : 0.055);
    }
  });
  raws.forEach((r) => r.g.scale.setScalar(squash(r, dt)));
  stands.forEach((s, i) => {
    const d = game.stands[i],
      k = d.ready ? 1 : Math.max(0.05, d.t / FOODS[d.food].time);
    s.g.scale.setScalar(squash(s, dt));
    s.cup.scale.set(1.02 * (d.ready ? 1 : 0.92), 1.02 * k, 1.02 * (d.ready ? 1 : 0.92));
    s.cup.position.x = Math.sin(clock * 50) * 0.05 * s.shake;
  });
  plates.forEach((p, i) => {
    const f = game.tray[i];
    p.g.scale.setScalar(squash(p, dt));
    p.f.visible = f !== null;
    p.f.position.x = Math.sin(clock * 50) * 0.05 * p.shake;
    if (f !== null) p.f.geometry = foodGeo(f);
  });
  coalMat.color.setScalar(0.92 + Math.sin(clock * 5) * 0.1);
  halo.opacity = 0.42 + Math.sin(clock * 2) * 0.05;
}

// ---------------------------------------------------------------- the chef, for the title and the store
const hero = new THREE.Group(),
  arm = new THREE.Group();
{
  const body = new THREE.Group();
  mesh(M.chef(), mat, body);
  mesh(M.chefArm(), mat, arm);
  put(once('plate', M.plate), 0.1, 0.56, 0.12, 1.05, arm);
  const s = put(foodGeo(0), 0.1, 0.66, 0.12, 0.95, arm);
  s.rotation.y = 0.5;
  arm.position.set(0.44, 0.86, 0.06);
  body.add(arm);
  const cat = put(M.guest(0), -1.3, 0, -0.55, 0.86, hero),
    ele = put(M.guest(4), 1.32, 0, -0.75, 0.86, hero);
  cat.rotation.y = 0.35;
  ele.rotation.y = -0.35;
  hero.add(body);
  hero.position.set(60, FLOOR, 0);
  scene.add(hero);
}

// ---------------------------------------------------------------- screens and words
const lightStars = (el, n) => [...el.querySelectorAll('.stars svg, svg')].forEach((s, i) => s.classList.toggle('on', i < n));
const place = (night) => M.MARKETS[Math.floor((night - 1) / 7) % 4].name;
function show() {
  document.body.dataset.screen = paused ? 'paused' : mode;
  document.querySelectorAll('.wallet-n').forEach((e) => (e.textContent = save.coins));
  $('sound').setAttribute('aria-pressed', String(save.sound));
  $('where').textContent = `Night ${save.night}: ${place(save.night)}`;
  $('w-coins').innerHTML = `<i class="coin"></i> +${banked * (doubled ? 2 : 1)}`;
  $('double').hidden = doubled || !rewarded;
  $('rescue').hidden = game.rescued || !rewarded;
  $('again').classList.toggle('mint', !$('rescue').hidden);
  lightStars(document.querySelector('[data-on="won"] .stars'), game.stars);
  if (mode === 'shop') shop();
  layout();
}
function shop() {
  $('items').replaceChildren(
    ...Object.entries(UPGRADES).map(([key, u]) => {
      const lv = save.up[key] || 0,
        cost = price(save.up, key),
        row = document.createElement('div');
      row.className = 'item';
      row.innerHTML = `<div><b>${u.name}</b>${u.text}<br>${Array.from({ length: u.max }, (_, i) => `<i class="dot${i < lv ? ' on' : ''}"></i>`).join('')}</div><button data-key="${key}">${cost === null ? 'Full' : `<i class="coin"></i> ${cost}`}</button>`;
      const b = row.querySelector('button');
      b.disabled = cost === null || cost > save.coins;
      b.setAttribute('aria-label', `Buy ${u.name}`);
      b.addEventListener('click', () => {
        if (price(save.up, key) === null || price(save.up, key) > save.coins) return;
        save.coins -= price(save.up, key);
        save.up = { ...save.up, [key]: lv + 1 };
        store();
        sound.unlock();
        sound.play.buy();
        buzz(true);
        show();
      });
      return row;
    }),
  );
}
function openShop() {
  before = mode;
  mode = 'shop';
  show();
}
function banner(text, kind = '', sub = '') {
  const el = $('banner');
  el.textContent = text;
  if (sub) {
    const s = document.createElement('small');
    s.textContent = sub;
    el.append(s);
  }
  talking = clock + 1.4;
  el.className = `outlined ${kind}`;
  void el.offsetWidth;
  el.classList.add('go');
}
const v3 = new THREE.Vector3(),
  toScreen = (x, y, z) => {
    const p = v3.set(x, y, z).project(camera);
    return [((p.x + 1) / 2) * innerWidth, ((1 - p.y) / 2) * height];
  };
function pop(text, x, y, z, kind = '') {
  const [px, py] = toScreen(x, y, z),
    el = document.createElement('div');
  el.className = `pop ${kind}`;
  el.textContent = text;
  el.style.top = `${py}px`;
  if ($('pops').childElementCount > 5) $('pops').firstChild.remove();
  el.addEventListener('animationend', () => el.remove());
  $('pops').append(el);
  const half = el.offsetWidth * 0.6 + 8;
  el.style.left = `${Math.min(innerWidth - half, Math.max(half, px))}px`;
}
function bump(id) {
  $(id).classList.remove('bump');
  void $(id).offsetWidth;
  $(id).classList.add('bump');
}
function start() {
  game.load(save.night, save.up);
  mode = 'play';
  paused = false;
  banked = 0;
  doubled = false;
  met = false;
  taught = 0;
  $('p-title').textContent = 'Paused';
  $('pops').textContent = '';
  setup();
  show();
  const f = FOODS[game.fresh];
  if (game.night > 1 && f) banner(`New: ${f.name}!`, 'gold', f.grill ? 'grill it like satay' : 'tap the stand to serve it');
  else if (game.night > 1 && game.night % 7 === 1) banner(place(game.night), 'gold', 'a new market!');
  else if (game.busy) banner('Busy night!', 'hard', 'more customers, more coins');
  else banner(`Night ${game.night}`, '', `earn ${game.goal} coins`);
  send('start');
}
/** The next try or night. The app may show an ad first, then calls SatayDash.start(). */
const again = () => (window.Mav ? send('again') : start());
const CHEER = { 5: 'Tasty!', 8: 'On fire!', 12: 'Super chef!', 18: 'Legend!', 25: 'Unstoppable!' };
const spotOf = (e) => (e.from === 'grill' ? slotAt(e.slot) : e.from === 'tray' ? [plateAt(e.slot)[0], 0.2, plateAt(e.slot)[1]] : [standAt(e.slot, stands.length)[0], 0.3, standAt(e.slot, stands.length)[1]]);
const shaker = (e) => (e.from === 'grill' ? slots[e.slot] : e.from === 'tray' ? plates[e.slot] : stands[e.slot]);
function onEvent(e) {
  if (e.type === 'come') {
    sound.play.come();
    arrive(e.guest);
  }
  if (e.type === 'put') {
    sound.play.put();
    buzz(false);
    slots[e.slot].pop = 1;
    slots[e.slot].smoke = 0;
    raws.find((r) => r.food === e.food).pop = 1;
    const [x, y, z] = slotAt(e.slot);
    burst(x, y, z, 6, ['#ffb52e', '#ff7a3d'], 1.6, 0.7);
  }
  if (e.type === 'done') {
    sound.play.done();
    slots[e.slot].pop = 1;
  }
  if (e.type === 'burnt') {
    sound.play.burnt();
    slots[e.slot].shake = 1;
    pop('Burnt!', ...slotAt(e.slot));
  }
  if (e.type === 'bin') {
    sound.play.bin();
    const [x, y, z] = slotAt(e.slot);
    burst(x, y, z, 10, ['#4a4250', '#2b2329'], 2);
  }
  if (e.type === 'filled') {
    sound.play.done();
    stands[e.stand].pop = 1;
  }
  if (e.type === 'raw') slots[e.slot].shake = 0.7;
  if (e.type === 'filling') stands[e.stand].shake = 0.7;
  if (e.type === 'noRoom') {
    sound.play.no();
    pop('Grill is full', ...slotAt(1));
  }
  if (e.type === 'nobody') {
    sound.play.no();
    shaker(e).shake = 1;
    pop('Nobody wants it yet', ...spotOf(e));
  }
  if (e.type === 'keep') {
    sound.play.keep();
    plates[e.room].pop = 1;
    fly(e.food, slotAt(e.slot), [plateAt(e.room)[0], 0.2, plateAt(e.room)[1]], 0.22);
  }
  if (e.type === 'serve') {
    sound.play.serve(e.chain);
    buzz(false);
    const p = people.get(e.guest.id);
    fly(e.food, spotOf(e), () => [p.g.position.x, p.g.position.y + 1.4, p.g.position.z + 0.4], 0.28);
    p.hop = 1;
    if (e.from === 'stand') stands[e.slot].pop = 1;
    if (CHEER[e.chain]) banner(CHEER[e.chain], 'gold', `${e.chain} in a row`);
  }
  if (e.type === 'paid') {
    sound.play.paid();
    const x = seatX(e.guest.seat);
    burst(x, 0.9, -2.2, 16, ['#ffd23c', '#fff3b0', '#ffb52e'], 3, 1.2);
    pop(`+${e.coins}`, x, 1.3, -2.4, 'gold');
  }
  if (e.type === 'serve' || e.type === 'paid') {
    bump('goal');
    if (!met && game.coins >= game.goal) {
      met = true;
      sound.play.goal();
      banner('Goal reached!', 'gold', 'keep going for more stars');
    }
  }
  if (e.type === 'left') {
    sound.play.left();
    buzz(true);
    pop('Too slow!', seatX(e.guest.seat), 1.2, -2.4);
  }
  if (e.type === 'won' || e.type === 'short') {
    save.coins += game.coins - banked;
    banked = game.coins;
    if (e.type === 'won') save.night = game.night + 1;
    store();
    mode = e.type;
    if (e.type === 'won') {
      sound.play.won();
      $('w-title').textContent = ['Sold out!', 'What a night!', 'Delicious!', 'Top stall!'][game.night % 4];
      for (let i = 0; i < 5; i++) setTimeout(() => burst(rnd(-2, 2), 1, rnd(-1.5, 2), 26, PARTY, 4.5, 1.6), i * 180);
      for (let i = 0; i < game.stars; i++) setTimeout(() => sound.play.star(i), 250 + i * 250);
    } else {
      sound.play.short();
      $('s-text').textContent = `You earned ${game.coins} of ${game.goal} coins. They are yours to spend.`;
    }
    show();
    send('over');
  }
}

// ---------------------------------------------------------------- controls
/** Everything that can be tapped, with its place on the stall. */
function targets() {
  const all = [];
  game.grill.forEach((c, i) => c && all.push(['take', i, slotAt(i)]));
  game.tray.forEach((f, i) => f !== null && all.push(['fromTray', i, [plateAt(i)[0], 0.15, plateAt(i)[1]]]));
  stands.forEach((_, i) => all.push(['pour', i, [standAt(i, stands.length)[0], 0.5, standAt(i, stands.length)[1]]]));
  raws.forEach((r, i) => all.push(['put', r.food, [crateAt(i, raws.length)[0], 0.2, crateAt(i, raws.length)[1]]]));
  return all;
}
addEventListener('pointerdown', (e) => {
  if (mode !== 'play' || paused || e.target.closest('button')) return;
  sound.unlock();
  let best = null,
    near = Math.max(44, innerWidth * 0.14);
  for (const t of targets()) {
    const [x, y] = toScreen(...t[2]),
      d = Math.hypot(e.clientX - x, e.clientY - y);
    if (d < near) [best, near] = [t, d];
  }
  if (best && game[best[0]](best[1])) taught++;
});
addEventListener('keydown', (e) => {
  if (e.repeat) return;
  if (e.code === 'KeyM') toggle();
  if (e.code === 'Escape') paused ? resume() : pause();
});
function toggle() {
  save.sound = !save.sound;
  sound.mute(!save.sound);
  store();
  show();
}
function pause() {
  if (mode === 'play' && !paused) {
    paused = true;
    show();
    send('paused');
  } else if (mode === 'shop') closeShop();
  sound.sleep(true);
}
function closeShop() {
  mode = before;
  show();
}
function resume() {
  sound.sleep(false);
  if (!paused) return;
  paused = false;
  $('p-title').textContent = 'Paused';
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
btn('next', again);
btn('again', again);
btn('restart', () => {
  sound.sleep(false);
  start();
});
btn('to-shop', openShop);
btn('w-shop', openShop);
btn('s-shop', openShop);
btn('shop-done', closeShop);
btn('settings', () => send('settings'));
btn('resume', resume);
btn('sound', toggle);
btn('double', () => send('reward', { kind: 'coins' }));
btn('rescue', () => send('reward', { kind: 'rescue' }));
document.addEventListener('visibilitychange', () => (document.hidden ? pause() : !paused && sound.sleep(false)));

// ---------------------------------------------------------------- every frame
const debug = { bot: 0 };
let last = 0,
  height = innerHeight,
  ratio = Math.min(2, devicePixelRatio || 1),
  lag = 0,
  think = 0;
const TILT = 0.7,
  eye = new THREE.Vector3(),
  aim = new THREE.Vector3();
/** Fits the stall and the orders under the numbers at the top. */
function frameStall() {
  const top = 1 - (2 * 88) / height,
    low = -1 + (2 * 10) / height,
    set = (d, z) => {
      camera.position.set(0, Math.sin(TILT) * d, z + Math.cos(TILT) * d);
      camera.lookAt(0, 0, z);
      camera.updateMatrixWorld();
    },
    y = (h, z) => v3.set(0, h, z).project(camera).y,
    ends = () => [y(game.seats === 4 ? 3.05 : 2.25, -2.3), y(0, 3.45)];
  let a = 6,
    b = 50,
    z = 0.5;
  for (let i = 0; i < 22; i++) {
    const d = (a + b) / 2;
    for (let j = 0; j < 5; j++) {
      set(d, z);
      const [p, q] = ends(),
        spare = Math.max(0, top - low - (p - q));
      // Any room left over goes above the customers, where the lights are.
      z -= ((q - low - spare * 0.35) * d * Math.tan((camera.fov * Math.PI) / 360)) / Math.sin(TILT);
    }
    set(d, z);
    const [p, q] = ends();
    p - q < top - low && v3.set(2.62, 0, 3.2).project(camera).x < 1 && v3.set(2.62, 1.2, -1).project(camera).x < 1.02 ? (b = d) : (a = d);
  }
  eye.copy(camera.position);
  aim.set(0, 0, z);
}
let size = '';
function layout() {
  // The app takes the banner off the screen while a night is on.
  const h = innerHeight - (mode === 'play' && !paused ? 0 : inset),
    key = `${innerWidth} ${h} ${ratio} ${game.seats}`;
  if (key === size) return;
  size = key;
  height = h;
  canvas.style.height = `${h}px`;
  renderer.setPixelRatio(ratio);
  renderer.setSize(innerWidth, h, false);
  camera.aspect = innerWidth / h;
  camera.updateProjectionMatrix();
  frameStall();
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
  renderer.render(scene, camera);
}
const TIPS = { put: 'Tap the satay to put it on the grill', wait: 'Wait until it turns golden...', take: 'Golden! Tap it to serve', fromTray: 'Tap the plate to serve it' };
function step(dt) {
  clock += dt;
  if (mode === 'play') {
    if (debug.bot && (think -= dt) < 0) {
      think = debug.bot;
      const a = bot(game);
      if (a) game[a[0]](a[1]);
    }
    game.update(dt);
    for (const e of game.events.splice(0)) onEvent(e);
  }
  if (mode === 'play') {
    $('goal-n').textContent = `${game.coins} / ${game.goal}`;
    $('goal').style.setProperty('--fill', Math.min(1, game.coins / game.goal));
    $('goal').classList.toggle('met', game.coins >= game.goal);
    lightStars($('goal'), game.stars);
    $('info').textContent = `Night ${game.night}: ${game.waiting} ${game.waiting === 1 ? 'customer' : 'customers'} left`;
    sound.setHurry(game.desk.some((g) => g && g.here && !g.bye && g.left / g.max < 0.25));
  }
  drawPeople(dt);
  drawStall(dt);
  drawFlying(dt);
  drawBits(dt);
  // The first night points at what to do next.
  const teach = mode === 'play' && game.night === 1 && taught < 6,
    a = teach ? bot(game) : null,
    t = a && targets().find((q) => q[0] === a[0] && q[1] === a[1]);
  $('hand').hidden = !t;
  $('tip').hidden = !(teach && clock > talking && (a || game.grill.some((c) => c)));
  if (!$('tip').hidden) $('tip').textContent = TIPS[a ? a[0] : 'wait'];
  if (t) {
    const [x, y] = toScreen(...t[2]);
    $('hand').style.left = `${x}px`;
    $('hand').style.top = `${y}px`;
  }
  arm.rotation.z = -0.2 + Math.sin(clock * 3) * 0.06;
  if (mode === 'start' || (mode === 'shop' && before === 'start')) {
    hero.children.forEach((m, i) => {
      m.position.y = Math.abs(Math.sin(clock * 2.6 + i * 1.3)) * 0.07;
      m.rotation.z = Math.sin(clock * 1.7 + i) * 0.03;
    });
    const d = 10.4 * Math.max(1, 0.6 / camera.aspect);
    camera.position.set(60 + Math.sin(clock * 0.3) * 0.5, 0.9, d);
    camera.lookAt(60, -0.2, 0);
    sun.target.position.set(60, 0, 0);
    sun.position.set(57, 9, 8);
  } else {
    camera.position.copy(eye);
    camera.lookAt(aim);
    sun.target.position.set(0, 0, 0.3);
    sun.position.set(-3.5, 12, 5);
  }
}

/** Pictures on a clear background, for the store art. */
function portraits(pixels) {
  const s = new THREE.Scene(),
    c = new THREE.PerspectiveCamera(20, 1, 1, 60),
    light = new THREE.DirectionalLight('#ffe8c8', 1.5);
  s.environment = scene.environment;
  light.position.set(-3, 7, 7);
  s.add(light, new THREE.HemisphereLight('#fff', '#d8c0e8', 0.8));
  renderer.setPixelRatio(1);
  renderer.setSize(pixels, pixels, false);
  renderer.setClearColor(0, 0);
  const snapshot = (o, y, tall, tip) => {
    s.add(o);
    const d = tall * 3.4;
    c.position.set(0, y + d * tip, d);
    c.lookAt(0, y, 0);
    renderer.render(s, c);
    s.remove(o);
    const p = document.createElement('canvas');
    p.width = p.height = pixels;
    p.getContext('2d').drawImage(canvas, 0, 0);
    return p.toDataURL();
  };
  const chef = hero.children[2].clone();
  chef.position.set(0, 0, 0);
  chef.rotation.set(0, 0, 0);
  hero.position.set(0, 0, 0);
  hero.children.forEach((m) => (m.position.y = 0));
  return {
    hero: snapshot(hero, 1.15, 3.5, 0.08),
    chef: snapshot(chef, 1.2, 2.7, 0.08),
    guests: Array.from({ length: KINDS }, (_, i) => snapshot(new THREE.Mesh(once(`g${i}`, () => M.guest(i)), mat), 1.05, 2.4, 0.1)),
    foods: FOODS.map((f, i) => snapshot(new THREE.Mesh(foodGeo(i), mat), f.grill ? 0.12 : 0.4, 1.25, f.grill ? 0.85 : 0.3)),
  };
}

// ---------------------------------------------------------------- called by the app
window.SatayDash = {
  /** Saved values from the phone, sent once after "ready". */
  configure(json) {
    try {
      const s = JSON.parse(json || '{}');
      if ((s.night || 0) >= save.night) save = { ...save, ...s };
    } catch {
      /* nothing saved yet */
    }
    document.body.classList.add('in-app');
    sound.mute(!save.sound);
    if (mode === 'start') {
      game.load(save.night, save.up);
      setup();
    }
    show();
  },
  start,
  pause,
  resume,
  setRewarded(ready) {
    rewarded = ready;
    show();
  },
  /** The player watched a whole rewarded video. A night then waits for a tap, because the ad may still be open. */
  reward(kind) {
    if (kind === 'coins') {
      if (doubled || game.over !== 'won') return;
      doubled = true;
      save.coins += banked;
      store();
      sound.play.buy();
    } else if (kind === 'rescue') {
      if (!game.rescue()) return;
      mode = 'play';
      paused = true;
      $('p-title').textContent = '5 more customers!';
      send('paused');
    }
    show();
  },
  /** Height of the banner ad. The game and its buttons stay clear of it. */
  setInset(pixels) {
    inset = pixels;
    document.documentElement.style.setProperty('--inset', `${pixels}px`);
    layout();
  },
  mute: (quiet) => sound.sleep(quiet),
  get state() {
    return {
      mode,
      paused,
      night: game.night,
      earned: game.coins,
      goal: game.goal,
      over: game.over,
      stars: game.stars,
      save,
      triangles: renderer.info.render.triangles,
      calls: renderer.info.render.calls,
    };
  },
};
if (new URLSearchParams(location.search).has('debug'))
  window.SatayDash.debug = Object.assign(debug, {
    game,
    portraits,
    targets,
    toScreen,
    draw: () => renderer.render(scene, camera),
    /** Runs the game ahead without drawing it. */
    skip(seconds) {
      for (let t = 0; t < seconds; t += 1 / 30) step(1 / 30);
    },
    go(night, up = {}) {
      save.night = night;
      save.up = up;
      start();
    },
  });
setup();
sound.mute(!save.sound);
show();
requestAnimationFrame(frame);
send('ready');
