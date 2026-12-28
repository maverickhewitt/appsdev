import * as THREE from 'three';
import { Dive, FISH, UPGRADES, WIDE, ZONES, bot, metres, price, zoneAt } from './core.js';
import * as M from './models.js';
import * as sound from './sound.js';
const $ = (id) => document.getElementById(id),
  rnd = (a, b) => a + Math.random() * (b - a),
  clamp = (v, a, b) => Math.max(a, Math.min(b, v)),
  UNITS = ['', 'K', 'M', 'B', 'T', 'Qa', 'Qi', 'Sx', 'Sp', 'Oc'],
  /** 1234567 becomes 1.23M. */
  short = (n) => {
    let k = 0;
    while (n >= 999.5 && k < UNITS.length - 1) {
      n /= 1000;
      k++;
    }
    return k ? `${n.toFixed(n < 9.995 ? 2 : n < 99.95 ? 1 : 0)}${UNITS[k]}` : String(Math.round(n));
  };
// ---------------------------------------------------------------- host app
// Inside the Android app, Flutter adds a "Mav" channel and handles ads, saving
// and settings. In a plain browser the game does without it.
const send = (type, data = {}) => window.Mav && window.Mav.postMessage(JSON.stringify({ type, ...data }));
let save = { coins: 0, up: {}, best: 0, dives: 0, seen: [], sound: true };
try {
  save = { ...save, ...JSON.parse(localStorage.getItem('big_beak_dive') || '{}') };
} catch {
  /* first run or private mode */
}
function store() {
  try {
    localStorage.setItem('big_beak_dive', JSON.stringify(save));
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
let rewarded = false,
  inset = 0,
  mode = 'start', // start, play, won, shop
  from = 'start', // where the shop was opened
  paused = false,
  clock = 0,
  leap = 0, // jumping in, before the dive begins
  party = 0, // bursting out of the water, before the result
  prize = 0,
  doubled = false,
  boosted = false, // an ad paid for a deeper next dive
  talking = 0,
  shake = 0,
  coinRun = 0;
let dive = new Dive(save.up);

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
const sun = new THREE.DirectionalLight('#fff0d8', 1.3);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
sun.shadow.radius = 3;
sun.shadow.normalBias = 0.04;
Object.assign(sun.shadow.camera, { near: 1, far: 34, left: -7, right: 7, top: 10, bottom: -10 });
scene.add(sun, sun.target, new THREE.HemisphereLight('#ffffff', '#8fd0f0', 0.75));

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
  once = (key, make) => cache.get(key) || cache.set(key, make()).get(key);

// ---------------------------------------------------------------- the sea and the sky
const T = new THREE.Object3D(),
  back = new THREE.Mesh(new THREE.PlaneGeometry(90, 44, 1, 6), new THREE.MeshBasicMaterial({ vertexColors: true, fog: false })),
  COLORS = M.SEA.map((s) => new THREE.Color(s.water)),
  ROCKS = M.SEA.map((s) => new THREE.Color(s.rock)),
  fogged = new THREE.Color(),
  mix = new THREE.Color();
scene.fog = new THREE.Fog('#35c9e8', 27, 52);
back.geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(14 * 3), 3));
back.position.z = -13;
scene.add(back);
/** Colour of the water at a height: it blends from zone to zone. */
function water(y, to) {
  const m = dive.depth(Math.max(0, -y)),
    z = zoneAt(m),
    next = ZONES[z + 1];
  to.copy(COLORS[z]);
  if (next) to.lerp(COLORS[z + 1], ((m - ZONES[z].from) / (next.from - ZONES[z].from)) ** 2);
  return to;
}
{
  // The sky, only above the water.
  const g = new THREE.PlaneGeometry(90, 30, 1, 1),
    top = new THREE.Color('#4fbcff'),
    low = new THREE.Color('#dff8ff'),
    c = new Float32Array(12);
  [top, top, low, low].forEach((k, i) => k.toArray(c, i * 3));
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  const sky = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }));
  sky.position.set(0, 15, -12.5);
  scene.add(sky);
}
const far = (g, x, y, z, s) => {
  const m = put(g, x, y, z, s);
  m.castShadow = m.receiveShadow = false;
  return m;
};
const isle = far(M.island(), -3.4, 0.1, -9, 1),
  clouds = [
    [-2.6, 6.2, 0.8],
    [3.3, 5.1, 0.65],
    [0.4, 8.2, 0.9],
  ].map(([x, y, s]) => far(once('cloud', M.cloud), x, y, -11, s));
far(M.island(), 5.4, 0, -11, 0.6);
/** Two strips of waves: one behind the pelican and one in front of it. */
const waves = [
  [-3, '#5fdcf5', 0.95, 0.12],
  [2.2, '#8fecff', 0.55, 0],
].map(([z, color, opacity, y]) => {
  const s = new THREE.Shape();
  s.moveTo(-24, -0.75);
  for (let x = -24; x <= 24; x += 0.25) s.lineTo(x, Math.abs(Math.sin(x * 1.31)) * -0.22 + 0.15);
  s.lineTo(24, -0.75);
  const m = new THREE.Mesh(new THREE.ShapeGeometry(s), new THREE.MeshBasicMaterial({ color, transparent: true, opacity, fog: false }));
  m.position.set(0, y, z);
  m.userData.y = y;
  scene.add(m);
  return m;
});
const rays = [-3.4, -1, 1.6, 3.9].map((x, i) => {
  const g = new THREE.CylinderGeometry(0.35, 1.5, 17, 4, 1, true).scale(1, 1, 0.05),
    m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.1, depthWrite: false, fog: false }));
  m.position.set(x, -8.4, -5 - i * 0.3);
  m.rotation.z = 0.2;
  scene.add(m);
  return m;
});
const batch = (geometry, n, material = mat, shadow = true) => {
  const x = new THREE.InstancedMesh(geometry, material, n);
  x.castShadow = x.receiveShadow = shadow;
  x.frustumCulled = false;
  x.count = 0;
  x.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  scene.add(x);
  return x;
};
const add = (b, color) => {
    if (b.count >= b.instanceMatrix.count) return;
    T.updateMatrix();
    b.setMatrixAt(b.count, T.matrix);
    if (color) b.setColorAt(b.count, color);
    b.count++;
  },
  glass = new THREE.MeshStandardMaterial({ color: '#c8f6ff', transparent: true, opacity: 0.22, roughness: 0.1, envMapIntensity: 1.4, depthWrite: false }),
  glow = M.vinyl({ emissive: '#ffffff', emissiveIntensity: 0.12 }),
  WHITE = new THREE.Color('#ffffff'),
  GOLD = new THREE.Color('#ffd84a'),
  B = {
    rock: batch(M.rock(), 80, M.vinyl({ roughness: 0.9, envMapIntensity: 0.2, flatShading: false })),
    decor: M.SEA.map((_, z) => batch(M.decor(z), 30, z > 3 ? glow : mat)),
    fish: FISH.map((_, k) => batch(M.fish(k), 70, k > 7 ? glow : mat)),
    halo: batch(M.halo(), 30, glow, false),
    jelly: batch(M.jelly(), 16),
    coin: batch(M.coin(), 40, glow),
    bubble: batch(M.bubble(), 50, glass, false),
    shine: batch(M.shine(), 50, glow, false),
  },
  ALL = Object.values(B).flat();
B.rock.setColorAt(0, WHITE);
B.fish.forEach((b) => b.setColorAt(0, WHITE));
const bed = put(M.seabed(), 0, 0, 0),
  box = put(M.chest(), 0, 0, 0);
const hash = (n) => {
  const s = Math.sin(n * 127.1) * 43758.5453;
  return s - Math.floor(s);
};
/** The rocky walls repeat for ever: each place always grows the same thing. */
function drawWalls(cy) {
  const a = Math.max(1, Math.floor((-cy - 11) / 1.9)),
    b = Math.floor((-cy + 11) / 1.9);
  for (let i = a; i <= b; i++)
    for (const k of [-1, 1]) {
      const n = i * 2 + (k > 0 ? 1 : 0),
        r = hash(n),
        y = -i * 1.9 - r * 0.7,
        z = zoneAt(dive.depth(-y));
      if (-y > dive.length + 1.6) continue;
      T.position.set(k * (4.35 + r * 0.55), y, -1.2 - hash(n + 9) * 1.2);
      T.rotation.set(0, k > 0 ? Math.PI : 0, r * 2 - 1);
      T.scale.setScalar(1.15 + hash(n + 4) * 0.55);
      add(B.rock, ROCKS[z]);
      // A darker row further back.
      T.position.set(k * (4.9 + r * 2.2), y - 0.8, -6);
      T.scale.setScalar(2 + r);
      add(B.rock, mix.copy(ROCKS[z]).multiplyScalar(0.55));
      if (hash(n + 2) < 0.62) {
        T.position.set(k * (3.62 + r * 0.45), y + 0.35, 0.1);
        T.rotation.set(0, 0, k * 0.35 + Math.sin(clock * 1.3 + n) * 0.06);
        T.scale.setScalar(0.72 + hash(n + 5) * 0.4);
        add(B.decor[z]);
      }
    }
}

// ---------------------------------------------------------------- splashes, bubbles and confetti
const BITS = 300,
  live = [],
  bits = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 7, 5), new THREE.MeshStandardMaterial({ roughness: 0.3 }), BITS),
  paint = (...c) => c.map((x) => new THREE.Color(x)),
  PARTY = paint('#ff5c8a', '#ffcf3f', '#58d06c', '#3fb4ff', '#8f7bff', '#ffffff'),
  GOLDS = paint('#ffd23c', '#fff3b0', '#ffb52e'),
  FOAM = paint('#ffffff', '#c8f6ff', '#8fe8ff'),
  PINK = paint('#ff5cc0', '#ffa3e0', '#ffffff');
bits.frustumCulled = false;
bits.setColorAt(0, WHITE);
scene.add(bits);
/** `fall` pulls bits down (water in the air, confetti); a negative one lets bubbles rise. */
function burst(x, y, z, n, colors, power, size = 1, fall = 2) {
  for (let i = 0; i < n; i++) {
    if (live.length >= BITS) live.shift();
    const a = rnd(0, 6.283),
      v = rnd(0.25, 1) * power;
    live.push({ x, y, z: z + rnd(-0.3, 0.6), vx: Math.cos(a) * v, vy: Math.sin(a) * v + (fall > 4 ? power * 0.8 : 0), s: rnd(0.05, 0.13) * size, t: rnd(0.4, 1), fall, c: colors[i % colors.length] });
  }
}
function drawBits(dt) {
  for (let i = live.length - 1; i >= 0; i--) {
    const b = live[i];
    b.vy -= b.fall * dt;
    b.vx *= 1 - dt * 1.5;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    if ((b.t -= dt) <= 0) live.splice(i, 1);
  }
  T.rotation.set(0, 0, 0);
  live.forEach((b, i) => {
    T.position.set(b.x, b.y, b.z);
    T.scale.setScalar(b.s * Math.min(1, b.t * 4));
    T.updateMatrix();
    bits.setMatrixAt(i, T.matrix);
    bits.setColorAt(i, b.c);
  });
  bits.count = live.length;
  bits.instanceMatrix.needsUpdate = bits.instanceColor.needsUpdate = true;
}

// ---------------------------------------------------------------- the pelican
const bird = new THREE.Group(),
  pouch = put(M.pouch(), 0, 0.84, 0.14, 1, bird),
  wings = [1, -1].map((k) => {
    const g = new THREE.Group();
    mesh(once('wing', M.wing), mat, g);
    g.position.set(k * 0.36, -0.12, -0.05);
    g.scale.x = k;
    bird.add(g);
    return g;
  }),
  guard = mesh(once('bubble', M.bubble), glass, bird);
put(M.swimmer(), 0, 0, 0, 1, bird);
wings[1].children[0].material = M.vinyl({ side: THREE.DoubleSide });
guard.scale.setScalar(3.4);
guard.position.y = 0.35;
guard.castShadow = guard.receiveShadow = false;
scene.add(bird);
const hero = new THREE.Group();
put(once('stander', M.stander), 0, 0.06, 0, 1, hero);
put(M.buoy(), 0, 0, 0, 1.05, hero);
scene.add(hero);
const held = [], // the fish on top of the beak
  flying = []; // the catch, thrown into the air at the end
let swell = 0,
  roll = Math.PI,
  lean = 0,
  gulp = 0,
  camY = 2.15,
  camD = 15.2,
  lastX = 0;
/** How high the bird is while it jumps in or bursts out. */
const height3 = () => (leap > 0 ? Math.sin((leap / 0.75) * Math.PI * 0.86) * 2.1 : party > 0 ? Math.sin(clamp((1.7 - party) / 1.5, 0, 1) * Math.PI) * 3.2 : 0);
function drawBird(dt) {
  const start = mode === 'start' || (mode === 'shop' && from === 'start') || (mode === 'won' && !party) || (mode === 'shop' && from === 'won');
  hero.visible = start;
  bird.visible = !start;
  hero.position.y = 0.15 + Math.sin(clock * 1.8) * 0.07;
  hero.rotation.z = Math.sin(clock * 1.3) * 0.035;
  hero.children[0].position.y = 0.06 + Math.abs(Math.sin(clock * 2.6)) * 0.05;
  if (start) return;
  const up = dive.phase === 'up' || dive.phase === 'done' || party > 0,
    goal = up ? 0 : dive.phase === 'turn' ? Math.PI * clamp((dive.turn / 0.55) * 1.2 - 0.2, 0, 1) : Math.PI;
  roll += (goal - roll) * Math.min(1, dt * 16);
  const vx = (dive.x - lastX) / Math.max(dt, 0.001);
  lastX = dive.x;
  lean += (clamp(vx * 0.07, -0.55, 0.55) - lean) * Math.min(1, dt * 12);
  bird.position.set(dive.x, -dive.y + height3(), 0.2);
  bird.rotation.z = roll + (roll > 1.57 ? lean : -lean);
  bird.scale.setScalar(0.82);
  const flap = Math.sin(clock * (dive.full ? 26 : up ? 13 : 7)) * (up ? 0.55 : 0.2);
  wings.forEach((w, i) => (w.rotation.z = (i ? 1 : -1) * ((up ? 0.25 : 0.95) + flap)));
  gulp = Math.max(0, gulp - dt * 5);
  const fill = dive.full ? 1 : dive.beak / dive.room;
  swell += (fill - swell) * Math.min(1, dt * 9);
  const s = 1 + swell * 1.35 + Math.sin(gulp * Math.PI) * 0.22;
  pouch.scale.set(s, 0.9 + swell * 0.3, s);
  guard.visible = !!dive.shield && dive.phase !== 'done' && !leap;
  bird.visible = !(dive.safe && dive.phase === 'up' && !dive.full && Math.sin(clock * 34) > 0.55 && blink > 0);
  if (Math.random() < dt * (dive.full ? 60 : 14) && dive.phase !== 'done' && !leap) burst(dive.x + rnd(-0.4, 0.4), -dive.y + (up ? -0.9 : 0.9), 0, 1, dive.full ? PARTY : FOAM, 0.5, dive.full ? 1.7 : 0.8, dive.full ? 0 : -3);
}
let blink = 0;
function drawFish(o, y, turned, s = 1, tilt = 0) {
  T.position.set(o.x, y, o.z || 0);
  T.rotation.set(0, turned ? Math.PI - 0.25 : 0.25, tilt + Math.sin(clock * 9 + o.phase * 3) * 0.08);
  T.scale.setScalar(s);
  add(B.fish[o.kind], o.gold ? GOLD : WHITE);
  if (o.gold && s > 0.7) {
    T.rotation.set(0, 0, clock * 2);
    add(B.halo);
  }
}
function drawItems(cy) {
  T.scale.setScalar(1);
  for (const o of dive.items) {
    if (o.gone || Math.abs(-o.y - cy) > 11) continue;
    const y = -o.y,
      bob = Math.sin(clock * 2 + o.phase) * 0.06;
    if (o.type === 'fish') drawFish(o, y + bob, Math.cos(dive.time * o.speed + o.phase) < 0);
    if (o.type === 'jelly') {
      const k = Math.sin(clock * 4 + o.phase) * 0.09;
      T.position.set(o.x, y + 0.1 + bob, 0);
      T.rotation.set(0, Math.sin(clock + o.phase) * 0.25, Math.sin(clock * 1.7 + o.phase) * 0.08);
      T.scale.set(1.08 + k, 1.08 - k, 1.08 + k);
      add(B.jelly);
    }
    if (o.type === 'coin') {
      T.position.set(o.x, y + bob, 0);
      T.rotation.set(0, clock * 2.5 + o.y, 0);
      T.scale.setScalar(1.05);
      add(B.coin);
    }
    if (o.type === 'shield') {
      T.position.set(o.x, y + bob, 0);
      T.rotation.set(0, 0, 0);
      T.scale.setScalar(1.35 + Math.sin(clock * 5) * 0.06);
      add(B.bubble);
      add(B.shine);
    }
  }
  // Tails and heads that stick out of the beak.
  if (bird.visible || blink > 0) {
    const s = pouch.scale.x;
    held.forEach((h, i) => {
      const px = ((i % 3) - 1) * 0.2 * s * 0.8,
        py = (0.84 + 0.98 * pouch.scale.y) + (i > 2 ? 0.16 : 0),
        c = Math.cos(bird.rotation.z),
        n = Math.sin(bird.rotation.z);
      drawFish({ ...h, x: bird.position.x + (px * c - py * n) * 0.82, z: 0.35 - (i > 2 ? 0.25 : 0), gold: h.gold }, bird.position.y + (px * n + py * c) * 0.82, i % 2, 0.62, ((i % 2 ? -1 : 1) * Math.PI) / 2.6);
    });
  }
  const chest = dive.items.at(-1);
  bed.position.y = -dive.length - 1.15;
  box.visible = chest?.type === 'chest' && !chest.gone;
  box.position.set(0, -dive.length - 1.1, 0.3);
  box.scale.setScalar(1 + Math.sin(clock * 5) * 0.04);
}

// ---------------------------------------------------------------- screens and words
function show() {
  document.body.dataset.screen = paused ? 'paused' : mode === 'won' && party > 0 ? 'party' : mode;
  $('coins').textContent = short(mode === 'play' ? dive.earned : save.coins);
  $('sound').setAttribute('aria-pressed', String(save.sound));
  $('where').textContent = save.dives ? `Best: ${save.best} m, fish: ${save.seen.length} / ${FISH.length}` : 'Dive deep. Scoop big!';
  $('s-shop').hidden = !save.dives;
  $('w-coins').innerHTML = `<i class="coin"></i> +${short(prize * (doubled ? 2 : 1))}`;
  $('double').hidden = doubled || !rewarded || !prize;
  // Offered once the coins are doubled, so there is only one ad button at a time.
  $('deep').hidden = !rewarded || !$('double').hidden || boosted;
  for (const id of ['s-shop', 'w-shop']) $(id).classList.toggle('ready', canBuy());
  if (mode === 'shop') shop();
  layout();
}
const canBuy = () => Object.keys(UPGRADES).some((k) => price(save.up, k) !== null && price(save.up, k) <= save.coins);
function buy(key) {
  const cost = price(save.up, key);
  if (cost === null || cost > save.coins) return;
  save.coins -= cost;
  save.up = { ...save.up, [key]: (save.up[key] || 0) + 1 };
  store();
  sound.unlock();
  sound.play.buy();
  buzz(true);
  show();
}
function shop() {
  $('items').replaceChildren(
    ...Object.entries(UPGRADES).map(([key, u]) => {
      const lv = save.up[key] || 0,
        cost = price(save.up, key),
        row = document.createElement('div');
      row.className = 'item';
      row.innerHTML = `<div><b>${u.name} ${lv || ''}</b>${key === 'lungs' ? `now ${metres(lv)} m, next ${metres(lv + 1)} m` : u.text}</div><button data-key="${key}">${cost === null ? 'Full' : `<i class="coin"></i> ${short(cost)}`}</button>`;
      const b = row.querySelector('button');
      b.disabled = cost === null || cost > save.coins;
      b.setAttribute('aria-label', `Buy ${u.name}`);
      b.addEventListener('click', () => buy(key));
      return row;
    }),
  );
}
function bump(id) {
  $(id).classList.remove('bump');
  void $(id).offsetWidth;
  $(id).classList.add('bump');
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
function pop(text, x, y, z, kind = '', big = 0) {
  const [px, py] = toScreen(x, y, z),
    el = document.createElement('div');
  el.className = `pop ${kind}`;
  el.textContent = text;
  el.style.top = `${py}px`;
  el.style.setProperty('--big', big);
  if ($('pops').childElementCount > 7) $('pops').firstChild.remove();
  el.addEventListener('animationend', () => el.remove());
  $('pops').append(el);
  const half = el.offsetWidth * 0.6 + 8;
  el.style.left = `${Math.min(innerWidth - half, Math.max(half, px))}px`;
}
/** Begins a dive. The app may show an ad first, then calls BigBeakDive.start(). */
function start() {
  dive = new Dive(save.up, Math.random, boosted ? 3 : 0);
  boosted = false;
  mode = 'play';
  paused = false;
  leap = 0.75;
  party = 0;
  roll = Math.PI * 0.6;
  swell = 0;
  lastX = 0;
  coinRun = 0;
  held.length = flying.length = 0;
  drag.on = false;
  sound.unlock();
  show();
  send('start');
}
const again = () => (window.Mav ? send('again') : start());
const openShop = () => {
  from = mode;
  mode = 'shop';
  show();
};
const CHEERS = [
  [30, 'Legendary!'],
  [20, 'Unbeakable!'],
  [15, 'Fantastic!'],
  [10, 'Super scoop!'],
  [5, 'Nice scoop!'],
];
function onEvent(e) {
  const o = e.o,
    y = o ? -o.y : -dive.y;
  if (e.type === 'fish') {
    gulp = 1;
    held.unshift(o);
    if (held.length > Math.min(5, 1 + Math.floor(dive.beak / 4))) held.pop();
    sound.play.fish(e.chain - 1, o.gold);
    burst(o.x, y, 0, o.gold ? 14 : 5, o.gold ? GOLDS : FOAM, o.gold ? 3 : 1.6, 1, -1);
    buzz(o.gold);
    bump('wallet');
    if (o.gold) pop(`Golden! +${short(e.coins)}`, o.x, y, 0, 'gold', 8);
    else if (e.chain % (dive.full ? 5 : 2) === 0) pop(`+${short(e.coins)}`, o.x, y + 0.4, 0, '', Math.min(12, e.chain - 4));
    if (e.chain > 4) bump('chain');
    const word = CHEERS.find(([n]) => n === e.chain);
    if (word && clock > talking) banner(word[1], e.chain > 14 ? 'gold' : '');
  }
  if (e.type === 'coin') {
    sound.play.coin(coinRun++);
    burst(o.x, y, 0, 4, GOLDS, 1.6);
    buzz(false);
    bump('wallet');
  }
  if (e.type === 'close') {
    sound.play.close();
    pop(`Close! +${short(e.coins)}`, (o.x + dive.x) / 2, y, 0, 'gold');
  }
  if (e.type === 'shield') {
    sound.play.shield();
    burst(o.x, y, 0, 12, FOAM, 2.4);
    pop('Bubble shield', o.x, y, 0);
  }
  if (e.type === 'saved') {
    sound.play.saved();
    burst(dive.x, -dive.y, 0, 26, FOAM, 4, 1.3);
    pop('Phew!', dive.x, -dive.y, 0, 'gold', 6);
    shake = 0.15;
    buzz(true);
  }
  if (e.type === 'sting') {
    sound.play.sting();
    burst(o.x, y, 0, 26, PINK, 4, 1.3);
    shake = 0.45;
    blink = 1.1;
    buzz(true);
    if (e.lost) {
      held.length = 0;
      pop(`-${e.lost} fish`, dive.x, -dive.y + 1, 0);
    }
  }
  if (e.type === 'pop') {
    sound.play.pop();
    burst(o.x, y, 0, 18, PINK, 4, 1.2);
  }
  if (e.type === 'zone') {
    sound.play.zone();
    banner(ZONES[e.zone].name, '', `${ZONES[e.zone].from} m`);
  }
  if (e.type === 'chest') {
    sound.play.chest();
    burst(0, -dive.length, 0.5, 60, GOLDS, 5, 1.5);
    pop(`+${short(e.coins)}`, 0, -dive.length, 0, 'gold', 14);
    shake = 0.2;
    buzz(true);
  }
  if (e.type === 'turn') {
    if (e.why === 'deep') banner('Treasure!', 'gold', 'now race back up');
    else banner('Ouch!', 'hard', 'back up we go');
  }
  if (e.type === 'up') sound.play.turn();
  if (e.type === 'full') {
    sound.play.full();
    banner('Full beak!', 'gold', 'dash to the top!');
    burst(dive.x, -dive.y, 0, 50, PARTY, 6, 1.5);
    shake = 0.3;
    buzz(true);
  }
  if (e.type === 'done') finish(e);
}
/** The pelican bursts out of the water and throws its catch into the air. */
function finish(e) {
  prize = e.earned;
  doubled = false;
  save.coins += prize;
  save.dives++;
  const record = e.best > save.best,
    fresh = FISH.filter((_, k) => dive.caught[k] && !save.seen.includes(k)),
    n = dive.caught.reduce((a, b) => a + b, 0);
  save.best = Math.max(save.best, e.best);
  dive.caught.forEach((c, k) => c && !save.seen.includes(k) && save.seen.push(k));
  store();
  $('w-title').textContent = record && save.dives > 1 ? 'New record!' : n > 40 ? 'Monster catch!' : n > 15 ? 'Great catch!' : 'Back for air!';
  $('w-text').textContent = `${e.best} m deep, ${n} fish`;
  $('new').textContent = fresh.length ? `New: ${fresh.slice(0, 2).join(' and ')}${fresh.length > 2 ? ` and ${fresh.length - 2} more` : ''}!` : '';
  $('new').hidden = !fresh.length;
  mode = 'won';
  party = 1.7;
  held.length = 0;
  dive.caught.forEach((c, kind) => {
    for (let i = 0; i < Math.min(c, 7) && flying.length < 34; i++) flying.push({ kind, x: dive.x, y: 1.5, z: rnd(0, 1.5), vx: rnd(-3.6, 3.6), vy: rnd(5, 9.5), phase: rnd(0, 6), a: 0, w: rnd(-7, 7), t: -rnd(0.1, 0.7) });
  });
  sound.play.splash();
  sound.play.won();
  shake = 0.35;
  buzz(true);
  burst(dive.x, 0.2, 0.5, 60, FOAM, 5.5, 1.6, 9);
  banner(`+${short(prize)}`, 'gold', 'coins');
  show();
  send('over');
}
function drawCatch(dt) {
  for (const f of flying) {
    if ((f.t += dt) < 0) continue;
    f.vy -= 10 * dt;
    f.x += f.vx * dt;
    f.y += f.vy * dt;
    f.a += f.w * dt;
    if (f.y > -1) drawFish(f, f.y, f.vx < 0, 0.95, f.a);
  }
}

// ---------------------------------------------------------------- controls: drag anywhere
const drag = { on: false, x: 0 },
  keys = {};
addEventListener('pointerdown', (e) => {
  if (mode !== 'play' || paused || !e.isPrimary || e.target.closest('button')) return;
  sound.unlock();
  Object.assign(drag, { on: true, x: e.clientX });
});
addEventListener('pointermove', (e) => {
  if (!drag.on || !e.isPrimary || mode !== 'play' || paused) return;
  dive.steer(dive.aim + ((e.clientX - drag.x) / Math.min(innerWidth, 480)) * WIDE * 2.9);
  drag.x = e.clientX;
});
['pointerup', 'pointercancel'].forEach((t) => addEventListener(t, (e) => e.isPrimary && (drag.on = false)));
addEventListener('keydown', (e) => {
  keys[e.code] = true;
  if (e.repeat) return;
  if (e.code === 'KeyM') toggle();
  if (e.code === 'Escape') paused ? resume() : pause();
});
addEventListener('keyup', (e) => (keys[e.code] = false));
function toggle() {
  save.sound = !save.sound;
  sound.mute(!save.sound);
  store();
  show();
}
function pause() {
  drag.on = false;
  if (mode === 'play' && !paused) {
    paused = true;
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
btn('next', again);
btn('s-shop', openShop);
btn('w-shop', openShop);
btn('shop-done', () => {
  mode = from;
  show();
});
btn('settings', () => send('settings'));
btn('resume', resume);
btn('sound', toggle);
btn('double', () => send('reward', { kind: 'double' }));
btn('deep', () => send('reward', { kind: 'deep' }));
document.addEventListener('visibilitychange', () => (document.hidden ? pause() : !paused && sound.sleep(false)));

// ---------------------------------------------------------------- every frame
const debug = { bot: false, see: 5, miss: 0 };
let last = 0,
  height = innerHeight,
  ratio = Math.min(2, devicePixelRatio || 1),
  lag = 0,
  size = '';
function layout() {
  // The banner is hidden during a dive, so the sea takes the whole screen.
  const h = innerHeight - (mode === 'play' ? 0 : inset),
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
  renderer.render(scene, camera);
}
function step(dt) {
  clock += dt;
  shake *= Math.exp(-dt * 7);
  blink = Math.max(0, blink - dt);
  if (mode === 'play') {
    const k = (keys.ArrowRight ? 1 : 0) - (keys.ArrowLeft ? 1 : 0);
    if (k) dive.steer(dive.aim + k * dt * 7);
    if (debug.bot) dive.steer(bot(dive, debug.see, debug.miss));
    if (leap > 0) {
      if ((leap -= dt) <= 0) {
        leap = 0;
        sound.play.splash();
        burst(0, 0.1, 0.5, 40, FOAM, 4.5, 1.4, 9);
        shake = 0.12;
      }
    } else dive.update(dt);
    for (const e of dive.events.splice(0)) onEvent(e);
  } else if (party > 0 && (party -= dt) <= 0) {
    party = 0;
    burst(dive.x, 0.1, 0.5, 20, FOAM, 3, 1.3, 9);
    dive = new Dive(save.up);
    show();
  }
  if (mode === 'play') {
    const down = dive.phase === 'down' || dive.phase === 'turn';
    $('coins').textContent = short(dive.earned);
    $('depth').textContent = `${dive.depth()} m`;
    $('bar-n').textContent = down ? `Treasure at ${dive.deep} m` : dive.full ? 'Full beak dash!' : `Beak: ${dive.beak} / ${dive.room}`;
    $('progress').style.setProperty('--fill', down ? Math.min(1, dive.y / dive.length) : dive.full ? 1 : dive.beak / dive.room);
    $('chain').hidden = dive.chain < 5;
    $('chain').textContent = `x${Math.min(3, 1 + Math.floor(dive.chain / 5) * 0.25)}`;
    const teach = save.dives < 2 && clock > talking;
    $('tip').hidden = !teach || !(down ? dive.y < 24 : dive.beak < 6);
    if (!$('tip').hidden) $('tip').textContent = down ? (dive.y < 11 ? 'Drag left and right' : 'Dodge the pink jellyfish!') : 'Scoop up the fish!';
    $('hand').hidden = !(save.dives < 1 && down && dive.y < 11);
    if (!$('hand').hidden) {
      $('hand').style.left = `${innerWidth * (0.5 + Math.sin(clock * 3) * 0.22)}px`;
      $('hand').style.top = `${height * 0.68}px`;
    }
  }
  const dash = mode === 'play' && dive.full;
  document.body.classList.toggle('rush', dash);
  document.body.classList.toggle('up', mode === 'play' && dive.phase === 'up');
  sound.setRush(dash);

  // The camera looks ahead: below the pelican on the way down, above it on the way up.
  const calm = mode === 'play' && !leap,
    wide = 3.75 / (Math.tan((camera.fov * Math.PI) / 360) * Math.min(camera.aspect, 0.62)),
    lead = dive.phase === 'down' ? -0.42 : dive.phase === 'turn' ? 0 : 0.3,
    halfTall = wide * Math.tan((camera.fov * Math.PI) / 360),
    goalD = calm || party ? wide : 15.2 * Math.max(1, 0.5 / camera.aspect),
    goalY = calm ? -dive.y + lead * halfTall : party ? 2.4 : mode === 'play' ? 0 : 2.15;
  camD += (goalD - camD) * Math.min(1, dt * 3.2);
  camY += (goalY - camY) * Math.min(1, dt * (calm ? 5 : 4));
  camera.position.set(rnd(-shake, shake), camY + rnd(-shake, shake), camD);
  camera.lookAt(camera.position.x, camY, 0);
  sun.position.set(-4, camY + 13, 10);
  sun.target.position.set(0, camY, 0);
  ALL.forEach((b) => (b.count = 0));
  drawBird(dt);
  drawWalls(camY);
  drawItems(camY);
  if (party > 0) drawCatch(dt);
  drawBits(dt);
  for (const b of ALL) {
    b.visible = b.count > 0;
    b.instanceMatrix.needsUpdate = true;
    if (b.instanceColor) b.instanceColor.needsUpdate = true;
  }
  // Water, darker with depth.
  back.position.y = camY;
  const c = back.geometry.attributes.color;
  for (let i = 0; i < 7; i++) {
    water(camY + 22 - (i * 44) / 6, mix).multiplyScalar(1.08 - i * 0.03);
    c.setXYZ(i * 2, mix.r, mix.g, mix.b);
    c.setXYZ(i * 2 + 1, mix.r, mix.g, mix.b);
  }
  c.needsUpdate = true;
  scene.fog.color.copy(water(camY, fogged));
  rays.forEach((r, i) => (r.material.opacity = Math.max(0, 0.13 + Math.sin(clock * 0.8 + i) * 0.04) * clamp(1.2 + camY / 16, 0, 1)));
  waves.forEach((w, i) => {
    w.position.x = Math.sin(clock * (i ? 0.7 : 0.45)) * 1.4 * (i ? 1 : -1);
    w.position.y = w.userData.y + Math.sin(clock * 1.7 + i) * 0.05;
  });
  clouds.forEach((k, i) => (k.position.x += Math.sin(clock * 0.2 + i) * dt * 0.12));
  isle.visible = camY > -14;
}

/** Pictures on a clear background, for the store art. */
function portraits(pixels) {
  const s = new THREE.Scene(),
    c = new THREE.PerspectiveCamera(20, 1, 1, 60),
    lamp = new THREE.DirectionalLight('#fff0d8', 1.5);
  s.environment = scene.environment;
  lamp.position.set(-3, 7, 7);
  s.add(lamp, new THREE.HemisphereLight('#fff', '#c8e8ff', 0.8));
  renderer.setPixelRatio(1);
  renderer.setSize(pixels, pixels, false);
  renderer.setClearColor(0, 0);
  const snapshot = (g, y, tall, turn = 0) => {
    const o = new THREE.Mesh(g, mat),
      d = tall * 3.4;
    o.rotation.y = turn;
    s.add(o);
    c.position.set(0, y + d * 0.06, d);
    c.lookAt(0, y, 0);
    renderer.render(s, c);
    s.remove(o);
    const p = document.createElement('canvas');
    p.width = p.height = pixels;
    p.getContext('2d').drawImage(canvas, 0, 0);
    return p.toDataURL();
  };
  return { hero: snapshot(once('stander', M.stander), 1.32, 3.1, -0.22), fish: FISH.map((_, k) => snapshot(M.fish(k), 0.05, 1.5, 0.2)), jelly: snapshot(M.jelly(), -0.1, 1.6), coin: snapshot(M.coin(), 0, 0.65, 0.5), chest: snapshot(M.chest(), 0.55, 1.8, 0.35) };
}

// ---------------------------------------------------------------- called by the app
window.BigBeakDive = {
  /** Saved values from the phone, sent once after "ready". */
  configure(json) {
    try {
      const s = JSON.parse(json || '{}');
      if ((s.dives || 0) >= save.dives) save = { ...save, ...s };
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
    rewarded = ready;
    show();
  },
  /** The player watched a whole rewarded video. */
  reward(kind) {
    if (mode !== 'won') return;
    if (kind === 'double' && !doubled) {
      doubled = true;
      save.coins += prize;
      sound.play.buy();
    } else if (kind === 'deep') {
      boosted = true;
      $('new').hidden = false;
      $('new').textContent = `Next dive goes to ${metres((save.up.lungs || 0) + 3)} m!`;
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
    return { mode, paused, phase: dive.phase, y: dive.y, x: dive.x, beak: dive.beak, full: dive.full, earned: dive.earned, deep: dive.deep, prize, party, save, triangles: renderer.info.render.triangles, calls: renderer.info.render.calls };
  },
};
if (new URLSearchParams(location.search).has('debug')) {
  // A getter, because every dive is a new one.
  Object.defineProperty(debug, 'dive', { get: () => dive });
  window.BigBeakDive.debug = Object.assign(debug, {
    portraits,
    draw: () => renderer.render(scene, camera),
    /** Runs the game ahead without drawing it. */
    skip(seconds) {
      for (let t = 0; t < seconds; t += 1 / 60) step(1 / 60);
    },
    go(up = {}, dives = 9) {
      save.up = up;
      save.dives = dives;
      start();
    },
  });
}
sound.mute(!save.sound);
show();
requestAnimationFrame(frame);
send('ready');
