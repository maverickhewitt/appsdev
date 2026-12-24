import * as THREE from 'three';
import { FLY_TIME, Game, H, HELPERS, KINDS, UPGRADES, W, awayCoins, bot, need, price } from './core.js';
import * as M from './models.js';
import * as sound from './sound.js';
const $ = (id) => document.getElementById(id),
  rnd = (a, b) => a + Math.random() * (b - a),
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
let save = { level: 1, xp: 0, coins: 0, up: {}, meter: 0, seen: 0, sound: true };
try {
  save = { ...save, ...JSON.parse(localStorage.getItem('posy_burst') || '{}') };
} catch {
  /* first run or private mode */
}
function store() {
  // Until play begins, `seen` stays the time of the last visit: the bees are paid from it.
  Object.assign(save, { level: game.level, xp: game.xp, coins: game.coins, up: game.up, meter: game.rush ? 0 : game.meter });
  if (mode !== 'start') save.seen = Date.now();
  try {
    localStorage.setItem('posy_burst', JSON.stringify(save));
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
  mode = 'start',
  paused = false,
  clock = 0,
  prize = 0,
  doubled = false,
  away = 0,
  boostAt = 45, // when the "rush now" offer may show again
  owed = false, // a rush paid for with an ad starts when play goes on
  taught = 0,
  talking = 0,
  shake = 0,
  wave = 0,
  saved = 0;
let game = new Game(save);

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
  camera = new THREE.PerspectiveCamera(28, 1, 1, 120);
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
Object.assign(sun.shadow.camera, { near: 1, far: 40, left: -6, right: 6, top: 8, bottom: -7 });
scene.add(sun, sun.target, new THREE.HemisphereLight('#ffffff', '#cdeccb', 0.5));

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

// ---------------------------------------------------------------- the place
const G = {
    grass: new THREE.MeshStandardMaterial({ roughness: 0.95, envMapIntensity: 0.2 }),
    dark: new THREE.MeshStandardMaterial({ roughness: 0.95, envMapIntensity: 0.2 }),
  },
  X = (c) => c.x - (W - 1) / 2,
  Z = (c) => c.y - (H - 1) / 2;
const lawn = new THREE.Mesh(new THREE.PlaneGeometry(180, 34).rotateX(-Math.PI / 2), G.grass);
lawn.position.set(30, -0.22, 6);
lawn.receiveShadow = true;
scene.add(lawn);
const patches = new THREE.InstancedMesh(new THREE.CircleGeometry(1, 20).rotateX(-Math.PI / 2), G.dark, 40),
  T = new THREE.Object3D(),
  up = new THREE.Vector3(0, 1, 0);
patches.receiveShadow = true;
patches.frustumCulled = false;
for (let i = 0; i < 40; i++) {
  T.position.set((i % 2) * 60 + Math.sin(i * 12.9) * 9, -0.21 + (i % 5) * 0.001, Math.cos(i * 7.7) * 10);
  T.scale.set(0.6 + (i % 4) * 0.35, 1, 0.35 + (i % 3) * 0.2);
  T.updateMatrix();
  patches.setMatrixAt(i, T.matrix);
}
scene.add(patches);
put(M.frame(W, H), 0, -0.02, 0);
for (const x of [0, 60]) {
  put(once('fence', M.fence), x, -0.22, x ? -3.6 : -7.6).castShadow = false;
  [
    [-4.3, '#4fae58', '#ff9fc4'],
    [4.4, '#5fc064', '#ffe14d'],
  ].forEach(([bx, c, d], i) => put(once(`bush${i}`, () => M.bush(c, d)), x + bx, -0.2, x ? -2.9 : -5.9, 1.1));
}
let trees = [];
const decor = M.DECOR.map((d) => {
  const m = put(d.geometry(), d.at[0], -0.2, d.at[1], d.at[2]);
  m.userData.pop = 0;
  return m;
});
const gardenOf = (level) => M.GARDENS[Math.floor((level - 1) / 5) % 4];
function dress() {
  const g = gardenOf(game.level);
  G.grass.color.set(g.grass);
  G.dark.color.set(g.dark);
  document.body.style.setProperty('--sky1', g.sky[0]);
  document.body.style.setProperty('--sky2', g.sky[1]);
  trees.forEach((t) => scene.remove(t));
  const geometry = once(`tree${g.name}`, () => M.tree(...g.tree));
  trees = [
    [-5.2, -9.4, 1.5],
    [-1.9, -10, 1.25],
    [1.4, -9.6, 1.45],
    [4.9, -9.8, 1.6],
    [55.6, -5.6, 1.25],
    [58.2, -6.4, 1.1],
    [61.6, -6.2, 1.15],
    [64.4, -5.5, 1.3],
  ].map(([x, z, s]) => {
    const t = put(geometry, x, -0.2, z, s);
    t.castShadow = false;
    return t;
  });
  decor.forEach((m, i) => (m.visible = game.level >= M.DECOR[i].level));
}

// ---------------------------------------------------------------- plants, all drawn as instances
const batch = (geometry, material, n) => {
    const x = new THREE.InstancedMesh(geometry, material, n);
    x.castShadow = x.receiveShadow = true;
    x.frustumCulled = false;
    scene.add(x);
    return x;
  },
  N = W * H,
  WHITE = new THREE.Color('#ffffff'),
  GOLDEN = new THREE.Color('#ffc928'),
  tiles = batch(M.tile(), M.vinyl({ roughness: 0.85, envMapIntensity: 0.15 }), N),
  sprouts = batch(M.sprout(), mat, N),
  buds = batch(M.bud(), mat, N),
  tint = M.FLOWERS.map((f) => new THREE.Color(f.color)),
  light = M.FLOWERS.map((f) => new THREE.Color(f.light)),
  flowers = M.FLOWERS.map((_, k) => batch(M.flower(k), mat, N)),
  crowns = batch(M.crown(), M.vinyl({ roughness: 0.22, envMapIntensity: 0.9, emissive: '#8a5200', emissiveIntensity: 0.5 }), N),
  helpers = Object.fromEntries(Object.entries(M.HELPER).map(([k, f]) => [k, batch(f(), mat, 12)]));
[tiles, buds].forEach((b) => b.setColorAt(0, WHITE));
const looks = Array.from({ length: N }, () => ({ pop: 0, no: 0, size: 1, glow: 0 })),
  soilA = new THREE.Color(),
  soilB = new THREE.Color(),
  mix = new THREE.Color(),
  axis = new THREE.Vector3(0, 0, 1);
let sizing = 0;
function drawPlants(dt) {
  // How big each ripe group is, a few times a second. The soil lights up to show it.
  if ((sizing -= dt) < 0) {
    sizing = 0.12;
    const seen = new Set();
    for (const c of game.cells) {
      if (seen.has(c)) continue;
      const list = game.ripe(c) && !c.helper ? game.group(c) : [c];
      list.forEach((o) => {
        seen.add(o);
        looks[o.i].size = game.ripe(c) && !c.helper ? list.length : 0;
      });
    }
  }
  const g = gardenOf(game.level),
    n = { s: 0, g: 0, f: flowers.map(() => 0), h: { can: 0, bees: 0, sun: 0 } };
  soilA.set(g.soil[0]);
  soilB.set(g.soil[1]);
  for (const c of game.cells) {
    const l = looks[c.i];
    l.pop = Math.max(0, l.pop - dt * 3.6);
    l.no = Math.max(0, l.no - dt * 3);
    const big = l.size >= HELPERS.can ? 0.62 + Math.sin(clock * 6) * 0.16 : l.size > 1 ? 0.2 : 0;
    l.glow += (big - l.glow) * Math.min(1, dt * 9);
    mix.copy((c.x + c.y) % 2 ? soilA : soilB).lerp(light[c.kind], c.helper ? 0 : l.glow);
    T.position.set(X(c), 0, Z(c));
    T.quaternion.identity();
    T.scale.setScalar(1);
    T.updateMatrix();
    tiles.setMatrixAt(c.i, T.matrix);
    tiles.setColorAt(c.i, mix);
    const bounce = 1 + Math.sin(l.pop * Math.PI) * 0.3,
      sway = Math.sin(clock * 2.2 + c.x * 0.9 + c.y * 0.7) * 0.07 + Math.sin(clock * 40) * 0.16 * l.no;
    T.quaternion.setFromAxisAngle(axis, sway);
    if (c.helper) {
      T.quaternion.setFromAxisAngle(axis, Math.sin(clock * 5 + c.i) * 0.1);
      T.position.y = Math.abs(Math.sin(clock * 4 + c.i)) * 0.09;
      T.scale.setScalar(1.08 * bounce);
      T.updateMatrix();
      if (n.h[c.helper] < 12) helpers[c.helper].setMatrixAt(n.h[c.helper]++, T.matrix);
    } else if (c.g < 1) {
      const k = 0.3 + 0.6 * c.g;
      T.scale.set(k, k * (1 + Math.sin(clock * 5 + c.i) * 0.04), k);
      T.updateMatrix();
      sprouts.setMatrixAt(n.s, T.matrix);
      buds.setMatrixAt(n.s, T.matrix);
      buds.setColorAt(n.s++, c.gold ? GOLDEN : tint[c.kind]);
    } else {
      const hop = l.size >= HELPERS.can ? Math.abs(Math.sin(clock * 5 + (c.x + c.y) * 0.5)) * 0.07 : 0;
      T.position.y = hop;
      T.scale.setScalar(1.13 * bounce);
      T.updateMatrix();
      flowers[c.kind].setMatrixAt(n.f[c.kind]++, T.matrix);
      if (c.gold) crowns.setMatrixAt(n.g++, T.matrix);
    }
  }
  tiles.instanceMatrix.needsUpdate = tiles.instanceColor.needsUpdate = true;
  sprouts.count = buds.count = n.s;
  sprouts.instanceMatrix.needsUpdate = buds.instanceMatrix.needsUpdate = true;
  if (buds.instanceColor) buds.instanceColor.needsUpdate = true;
  crowns.count = n.g;
  crowns.instanceMatrix.needsUpdate = true;
  flowers.forEach((b, k) => {
    b.count = n.f[k];
    b.instanceMatrix.needsUpdate = true;
  });
  for (const k in helpers) {
    helpers[k].count = n.h[k];
    helpers[k].instanceMatrix.needsUpdate = true;
  }
}

// ---------------------------------------------------------------- flying petals
const BITS = 340,
  live = [],
  bits = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 6, 4).scale(1, 0.35, 0.7), new THREE.MeshStandardMaterial({ roughness: 0.5 }), BITS);
bits.frustumCulled = false;
bits.setColorAt(0, WHITE);
scene.add(bits);
const PARTY = ['#ff5c8a', '#ffcf3f', '#58d06c', '#3fb4ff', '#8f7bff', '#ffffff'].map((c) => new THREE.Color(c)),
  GOLD = ['#ffd23c', '#fff3b0', '#ffb52e'].map((c) => new THREE.Color(c)),
  WATER = ['#5fc8f5', '#d8f6ff'].map((c) => new THREE.Color(c)),
  PETALS = M.FLOWERS.map((f, i) => [tint[i], light[i], tint[i]]);
function burst(x, y, z, n, colors, power, size = 1) {
  for (let i = 0; i < n; i++) {
    if (live.length >= BITS) live.shift();
    const a = rnd(0, 6.283),
      v = rnd(0.3, 1) * power;
    live.push({ x, y, z, vx: Math.cos(a) * v, vy: rnd(0.9, 1.8) * power, vz: Math.sin(a) * v, s: rnd(0.07, 0.15) * size, t: rnd(0.5, 1.1), a: rnd(0, 6), w: rnd(-9, 9), c: colors[i % colors.length] });
  }
}
function drawBits(dt) {
  for (let i = live.length - 1; i >= 0; i--) {
    const b = live[i];
    b.t -= dt;
    b.vy -= 9.5 * dt;
    b.vx *= 1 - dt * 1.4;
    b.vz *= 1 - dt * 1.4;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.z += b.vz * dt;
    b.a += b.w * dt;
    if (b.t <= 0) live.splice(i, 1);
  }
  live.forEach((b, i) => {
    T.position.set(b.x, b.y, b.z);
    T.rotation.set(b.a, b.a * 0.7, 0);
    T.scale.setScalar(b.s * Math.min(1, b.t * 4));
    T.updateMatrix();
    bits.setMatrixAt(i, T.matrix);
    bits.setColorAt(i, b.c);
  });
  T.rotation.set(0, 0, 0);
  bits.count = live.length;
  bits.instanceMatrix.needsUpdate = bits.instanceColor.needsUpdate = true;
}

// ---------------------------------------------------------------- bees, the butterfly and the gardener
const swarm = [],
  beeGeo = M.beeMesh();
function sendBee(c, delay = 0) {
  const m = put(beeGeo, 0, -9, 0, 0.8);
  swarm.push({ m, x: X(c), z: Z(c), t: -delay, side: Math.random() < 0.5 ? -6 : 6 });
}
function drawBees(dt) {
  for (let i = swarm.length - 1; i >= 0; i--) {
    const b = swarm[i];
    b.t += dt * 1.9;
    if (b.t > 2) {
      scene.remove(b.m);
      swarm.splice(i, 1);
      continue;
    }
    const k = Math.min(1, Math.abs(1 - Math.max(0, b.t)));
    b.m.position.set(b.x + b.side * k * k * (b.t > 1 ? -1 : 1), 0.8 + k * 1.8 + Math.sin(clock * 20 + i) * 0.06, b.z - k * 1.5);
    b.m.rotation.y = b.side > 0 ? Math.PI : 0;
  }
}
const butterfly = new THREE.Group(),
  wings = [1, -1].map((k) => {
    const g = new THREE.Group();
    mesh(M.wing(), mat, g);
    g.scale.x = k;
    butterfly.add(g);
    return g;
  });
wings.forEach((w) => (w.children[0].material = M.vinyl({ side: THREE.DoubleSide })));
mesh(M.flyBody(), mat, butterfly);
scene.add(butterfly);
function drawFly() {
  const f = game.fly;
  butterfly.visible = !!f && mode === 'play';
  if (!f) return;
  const k = f.t / FLY_TIME;
  butterfly.position.set(f.side * (4.6 - k * 9.2), 1.9 + Math.sin(f.t * 2.4) * 0.3, -1.4 + Math.sin(f.t * 1.5) * 2.1);
  butterfly.rotation.set(0.5, Math.sin(f.t * 1.5) * 0.7, -f.side * 0.3);
  butterfly.scale.setScalar(1.55 + Math.sin(clock * 6) * 0.08);
  wings.forEach((w, i) => (w.rotation.z = (i ? -1 : 1) * (0.25 + Math.sin(clock * 17) * 0.75)));
  if (Math.random() < 0.25) burst(butterfly.position.x, butterfly.position.y, butterfly.position.z, 1, GOLD, 0.5, 0.6);
}
const hog = put(M.hedgehog(), 0, -0.2, -4.55, 0.86),
  hero = new THREE.Group();
{
  put(once('hog', M.hedgehog), 0, 0, 0, 1.25, hero);
  [
    [0, -1.45, 0.5, 1.7],
    [1, 1.35, 0.35, 1.8],
    [3, -0.85, 1.15, 1.35],
    [5, 0.85, 1.15, 1.4],
    [2, 1.95, 0.95, 1.4],
    [4, -2, 1, 1.4],
  ].forEach(([k, x, z, s]) => put(once(`fl${k}`, () => M.flower(k)), x, 0, z, s, hero));
  hero.position.set(60, -0.2, 0);
  scene.add(hero);
}
let cheer = 0;

// ---------------------------------------------------------------- screens and words
const barText = () => `Level ${game.level}: ${Math.min(game.xp, need(game.level))} / ${need(game.level)} flowers`;
function show() {
  document.body.dataset.screen = paused ? 'paused' : mode;
  $('coins').textContent = short(game.coins);
  $('sound').setAttribute('aria-pressed', String(save.sound));
  $('where').textContent = `Level ${game.level}: ${gardenOf(game.level).name}`;
  $('l-coins').innerHTML = `<i class="coin"></i> +${short(prize * (doubled ? 2 : 1))}`;
  $('a-coins').innerHTML = `<i class="coin"></i> +${short(away)}`;
  $('double').hidden = doubled || !rewarded;
  $('a-double').hidden = !rewarded;
  if (mode === 'shop') shop();
  layout();
}
const canBuy = () => Object.keys(UPGRADES).some((k) => price(game.up, k) !== null && price(game.up, k) <= game.coins);
function shop() {
  $('items').replaceChildren(
    ...Object.entries(UPGRADES).map(([key, u]) => {
      const lv = game.up[key] || 0,
        cost = price(game.up, key),
        row = document.createElement('div');
      row.className = 'item';
      row.innerHTML = `<div><b>${u.name} ${lv || ''}</b>${u.text}</div><button data-key="${key}">${cost === null ? 'Full' : `<i class="coin"></i> ${short(cost)}`}</button>`;
      const b = row.querySelector('button');
      b.disabled = cost === null || cost > game.coins;
      b.setAttribute('aria-label', `Buy ${u.name}`);
      b.addEventListener('click', () => {
        if (!game.buy(key)) return;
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
/** Begins, or goes on after a level. The app may show an ad first, then calls PosyBurst.start(). */
function start() {
  if (mode === 'start') {
    away = awayCoins(save.seen ? (Date.now() - save.seen) / 1000 : 0, game.level, game.up);
    if (away) {
      mode = 'away';
      show();
      return;
    }
  }
  play();
}
function play() {
  mode = 'play';
  paused = false;
  $('p-title').textContent = 'Paused';
  show();
  store();
  send('start');
  if (owed) {
    owed = false;
    if (!game.rush) game.startRush();
  }
}
const again = () => (window.Mav ? send('again') : start());
function collect() {
  game.coins += away;
  away = 0;
  sound.play.gift();
  play();
}
const CHEERS = [
    [22, 'Legendary!'],
    [16, 'Unbelievable!'],
    [12, 'Bloomtastic!'],
    [9, 'Gorgeous!'],
    [7, 'Beautiful!'],
    [5, 'Lovely!'],
  ],
  GIFT = {
    rain: ['Magic rain!', 'everything blooms'],
    gold: ['Golden seeds!', 'eight times the coins'],
    coins: ['Treasure!', ''],
    helpers: ['Three helpers!', 'tap them'],
    rush: ['Rush boost!', ''],
  };
let sum = null;
function onEvent(e) {
  const c = e.i === undefined ? null : game.cells[e.i];
  if (e.type === 'ripe') looks[e.i].pop = Math.max(looks[e.i].pop, 0.8);
  if (e.type === 'young') {
    sound.play.young();
    looks[e.i].no = 1;
  }
  if (e.type === 'pick') {
    taught++;
    wave = 0;
    sum = { x: X(c), z: Z(c), coins: 0, t: Math.min(0.5, 0.1 + e.n * 0.03), n: e.n };
    if (e.n >= HELPERS.can) {
      sound.play.boom(e.n);
      buzz(true);
      shake = Math.min(0.32, e.n * 0.018);
      cheer = 1;
      if (!game.rush) {
        const word = CHEERS.find(([n]) => e.n >= n);
        banner(word[1], e.n >= 9 ? 'gold' : '', `${e.n} ${M.FLOWERS[e.kind].name}`);
      }
    } else buzz(false);
    if (e.chain > 2) bump('chain');
  }
  if (e.type === 'use') {
    wave = 0;
    cheer = 1;
    sum = { x: X(c), z: Z(c), coins: 0, t: 0.6, n: 12 };
    buzz(true);
    sound.play[e.helper]();
    const at = e.cells.map((i) => game.cells[i]);
    if (e.helper === 'can') {
      shake = 0.12;
      at.forEach((o) => burst(X(o), 1.1, Z(o), 3, WATER, 1.1, 0.8));
    } else if (e.helper === 'bees') at.forEach((o, i) => i < 14 && sendBee(o, i * 0.03));
    else {
      shake = 0.4;
      burst(X(c), 0.5, Z(c), 40, GOLD, 6, 1.5);
    }
  }
  if (e.type === 'burst') {
    burst(X(c), 0.45, Z(c), e.gold ? 14 : game.rush ? 6 : 8, e.gold ? GOLD : PETALS[e.kind], e.gold ? 3.4 : 2.5);
    looks[e.i].pop = 0;
    if (!e.quiet) {
      sound.play.pop(wave++, e.gold);
      buzz(false);
      if (e.gold) pop(`+${short(e.coins)}`, X(c), 0.7, Z(c), 'gold', 8);
      else if (sum) sum.coins += e.coins;
    }
    bump('wallet');
  }
  if (e.type === 'helper') {
    looks[e.i].pop = 1;
    sound.play.helper();
    burst(X(c), 0.4, Z(c), 14, PARTY, 2.8);
  }
  if (e.type === 'rush') {
    sound.play.rush();
    buzz(true);
    shake = 0.3;
    banner('Bloom Rush!', 'gold', 'swipe over everything!');
    for (let i = 0; i < 6; i++) burst(rnd(-3, 3), 0.5, rnd(-3, 3), 14, PARTY, 4.5, 1.3);
  }
  if (e.type === 'calm') {
    sound.play.calm();
    drag.on = false;
    boostAt = clock + 60;
  }
  if (e.type === 'bee') sendBee(c);
  if (e.type === 'fly') sound.play.fly();
  if (e.type === 'gift') {
    sound.play.gift();
    buzz(true);
    burst(butterfly.position.x, butterfly.position.y, butterfly.position.z, 40, PARTY, 4.5, 1.3);
    banner(GIFT[e.kind][0], 'gold', e.kind === 'coins' ? `+${short(e.coins)} coins` : GIFT[e.kind][1]);
    if (e.kind === 'rain') game.cells.forEach((o) => burst(X(o), 1.8, Z(o), 2, WATER, 0.6, 0.8));
  }
  if (e.type === 'level') {
    prize = e.prize;
    doubled = false;
    mode = 'party';
    drag.on = false;
    cheer = 1;
    sound.play.level();
    store();
    for (let i = 0; i < 7; i++) setTimeout(() => burst(rnd(-3, 3), 0.8, rnd(-3.5, 3), 30, PARTY, 5, 1.6), i * 130);
    const place = (e.level - 1) % 5 === 0,
      extra = M.DECOR.find((d) => d.level === e.level);
    $('l-title').textContent = `Level ${e.level}!`;
    $('l-text').textContent = place ? `Welcome to ${gardenOf(e.level).name}!` : e.kinds >= 0 ? `New flowers: ${M.FLOWERS[e.kinds].name}!` : extra ? `You got ${extra.name}!` : ['Your garden is glowing!', 'What a bloom!', 'Green fingers!'][e.level % 3];
    setTimeout(() => {
      mode = 'level';
      dress();
      show();
      send('over');
    }, 900);
  }
}

// ---------------------------------------------------------------- controls
const ray = new THREE.Raycaster(),
  ground = new THREE.Plane(up, -0.35),
  spot = new THREE.Vector3(),
  drag = { on: false, x: 0, y: 0 };
function cellAt(px, py) {
  ray.setFromCamera(new THREE.Vector2((px / innerWidth) * 2 - 1, 1 - (py / height) * 2), camera);
  if (!ray.ray.intersectPlane(ground, spot)) return -1;
  const x = Math.round(spot.x + (W - 1) / 2),
    y = Math.round(spot.z + (H - 1) / 2);
  return x < 0 || y < 0 || x >= W || y >= H ? -1 : y * W + x;
}
addEventListener('pointerdown', (e) => {
  if (mode !== 'play' || paused || e.target.closest('button')) return;
  sound.unlock();
  if (game.fly) {
    const [x, y] = toScreen(butterfly.position.x, butterfly.position.y, butterfly.position.z);
    if (Math.hypot(e.clientX - x, e.clientY - y) < 54) {
      game.catch();
      return;
    }
  }
  Object.assign(drag, { on: e.isPrimary, x: e.clientX, y: e.clientY });
  game.pick(cellAt(e.clientX, e.clientY));
});
addEventListener('pointermove', (e) => {
  if (!drag.on || !e.isPrimary || !game.rush || mode !== 'play' || paused) return;
  const n = Math.ceil(Math.hypot(e.clientX - drag.x, e.clientY - drag.y) / 14);
  for (let i = 1; i <= n; i++) game.pick(cellAt(drag.x + ((e.clientX - drag.x) * i) / n, drag.y + ((e.clientY - drag.y) * i) / n), true);
  drag.x = e.clientX;
  drag.y = e.clientY;
});
['pointerup', 'pointercancel'].forEach((t) => addEventListener(t, (e) => e.isPrimary && (drag.on = false)));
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
  drag.on = false;
  if (mode === 'shop') closeShop();
  if (mode === 'play' && !paused) {
    paused = true;
    show();
    store();
    send('paused');
  }
  sound.sleep(true);
}
function closeShop() {
  mode = 'play';
  show();
  send('start');
}
function resume() {
  sound.sleep(false);
  if (paused) play();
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
btn('collect', collect);
btn('open', () => {
  mode = 'shop';
  show();
});
btn('shop-done', closeShop);
btn('settings', () => send('settings'));
btn('resume', resume);
btn('sound', toggle);
btn('double', () => send('reward', { kind: 'prize' }));
btn('a-double', () => send('reward', { kind: 'away' }));
btn('boost', () => send('reward', { kind: 'rush' }));
document.addEventListener('visibilitychange', () => (document.hidden ? pause() : !paused && sound.sleep(false)));

// ---------------------------------------------------------------- every frame
const debug = { bot: 0, see: N };
let last = 0,
  height = innerHeight,
  ratio = Math.min(2, devicePixelRatio || 1),
  lag = 0,
  think = 0,
  size = '';
const TILT = 1.0,
  eye = new THREE.Vector3(),
  aim = new THREE.Vector3();
/** Fits the garden and the gardener between the level bar and the buttons. */
function frameGarden() {
  const top = 1 - (2 * 96) / height,
    low = -1 + (2 * 84) / height,
    set = (d, z) => {
      camera.position.set(0, Math.sin(TILT) * d, z + Math.cos(TILT) * d);
      camera.lookAt(0, 0, z);
      camera.updateMatrixWorld();
    },
    ends = () => [v3.set(0, 1.35, -4.5).project(camera).y, v3.set(0, 0, H / 2 + 0.4).project(camera).y];
  let a = 8,
    b = 60,
    z = 0;
  for (let i = 0; i < 22; i++) {
    const d = (a + b) / 2;
    for (let j = 0; j < 5; j++) {
      set(d, z);
      const [p, q] = ends(),
        spare = Math.max(0, top - low - (p - q));
      z -= ((q - low - spare * 0.3) * d * Math.tan((camera.fov * Math.PI) / 360)) / Math.sin(TILT);
    }
    set(d, z);
    const [p, q] = ends();
    p - q < top - low && v3.set(W / 2 + 0.36, 0, H / 2).project(camera).x < 1 ? (b = d) : (a = d);
  }
  eye.copy(camera.position);
  aim.set(0, 0, z);
}
function layout() {
  const h = innerHeight - inset,
    key = `${innerWidth} ${h} ${ratio}`;
  if (key === size) return;
  size = key;
  height = h;
  canvas.style.height = `${h}px`;
  renderer.setPixelRatio(ratio);
  renderer.setSize(innerWidth, h, false);
  camera.aspect = innerWidth / h;
  camera.updateProjectionMatrix();
  frameGarden();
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
  cheer = Math.max(0, cheer - dt * 1.6);
  if (mode === 'play') {
    if (debug.bot && (think -= dt) < 0) {
      think = game.rush ? 0.12 : debug.bot;
      const i = bot(game, debug.see);
      if (i >= 0) game.pick(i);
    }
    game.update(dt);
    for (const e of game.events.splice(0)) onEvent(e);
    if ((saved += dt) > 10) {
      saved = 0;
      store();
    }
  }
  if (sum && (sum.t -= dt) < 0) {
    if (sum.coins) pop(`+${short(sum.coins)}`, sum.x, 0.8, sum.z, '', Math.min(20, sum.n));
    sum = null;
  }
  if (mode === 'play') {
    $('coins').textContent = short(game.coins);
    $('level-n').textContent = barText();
    $('progress').style.setProperty('--fill', Math.min(1, game.xp / need(game.level)));
    $('meter').style.setProperty('--fill', game.meter);
    $('meter-n').textContent = game.rush ? 'Swipe, swipe!' : 'Bloom Rush';
    $('open').classList.toggle('ready', canBuy());
    $('open').disabled = !!game.rush;
    $('boost').hidden = !rewarded || !!game.rush || clock < boostAt || game.meter > 0.7;
    $('chain').hidden = game.chain < 3;
    $('chain').textContent = `x${game.multiplier.toFixed(1)}`;
  }
  document.body.classList.toggle('rush', mode === 'play' && game.rush > 0);
  sound.setRush(mode === 'play' && game.rush > 0);
  drawPlants(dt);
  drawBits(dt);
  drawBees(dt);
  drawFly();
  // The first taps are shown, and later the butterfly is.
  const teach = mode === 'play' && game.level === 1 && !game.rush,
    best = teach && taught < 4 ? bot(game) : -1;
  $('hand').hidden = best < 0 || clock < talking;
  $('tip').hidden = !(teach && taught < 9 && clock > talking) && !(mode === 'play' && game.fly && game.level < 3);
  if (!$('tip').hidden) $('tip').textContent = game.fly ? 'Catch the butterfly!' : taught < 4 ? 'Tap flowers that touch and match!' : 'Groups of 5 or more leave a helper!';
  if (best >= 0) {
    const [x, y] = toScreen(X(game.cells[best]), 0.3, Z(game.cells[best]));
    $('hand').style.left = `${x}px`;
    $('hand').style.top = `${y}px`;
  }
  hog.position.y = -0.2 + Math.abs(Math.sin(clock * (cheer ? 9 : 2.5))) * (cheer ? 0.35 : 0.05);
  hog.rotation.z = Math.sin(clock * 2) * 0.04;
  hog.rotation.y = cheer ? Math.sin(cheer * 6.283) * 0.6 : 0;
  if (mode === 'start' || mode === 'away') {
    hero.children.forEach((m, i) => {
      m.position.y = i ? 0 : Math.abs(Math.sin(clock * 2.6)) * 0.08;
      m.rotation.z = Math.sin(clock * 1.9 + i * 1.7) * (i ? 0.1 : 0.03);
    });
    const d = 13.2 * Math.max(1, 0.56 / camera.aspect);
    camera.position.set(60 + Math.sin(clock * 0.3) * 0.5, 2.7, d);
    camera.lookAt(60, 1.25, 0);
    sun.target.position.set(60, 0, 0);
    sun.position.set(56, 10, 8);
  } else {
    camera.position.set(eye.x + rnd(-shake, shake), eye.y, eye.z + rnd(-shake, shake));
    camera.lookAt(aim);
    sun.target.position.set(0, 0, -0.6);
    sun.position.set(-5, 13, 5);
  }
}

/** Pictures on a clear background, for the store art. */
function portraits(pixels) {
  const s = new THREE.Scene(),
    c = new THREE.PerspectiveCamera(20, 1, 1, 60),
    lamp = new THREE.DirectionalLight('#fff0d8', 1.5);
  s.environment = scene.environment;
  lamp.position.set(-3, 7, 7);
  s.add(lamp, new THREE.HemisphereLight('#fff', '#d8f0d0', 0.8));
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
  hero.position.set(0, 0, 0);
  return {
    hero: snapshot(hero, 1.0, 5.2, 0.16),
    hog: snapshot(new THREE.Mesh(once('hog', M.hedgehog), mat), 0.95, 2.1, 0.1),
    flowers: Array.from({ length: KINDS }, (_, k) => snapshot(new THREE.Mesh(M.flower(k), mat), 0.42, 0.95, 0.4)),
    helpers: Object.values(M.HELPER).map((f) => snapshot(new THREE.Mesh(f(), mat), 0.4, 1.1, 0.3)),
  };
}

// ---------------------------------------------------------------- called by the app
window.PosyBurst = {
  /** Saved values from the phone, sent once after "ready". */
  configure(json) {
    try {
      const s = JSON.parse(json || '{}');
      if ((s.level || 0) >= save.level) save = { ...save, ...s };
    } catch {
      /* nothing saved yet */
    }
    document.body.classList.add('in-app');
    sound.mute(!save.sound);
    if (mode === 'start') {
      game = new Game(save);
      dress();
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
  /** The player watched a whole rewarded video. A rush then waits for a tap, because the ad may still be open. */
  reward(kind) {
    if (kind === 'prize') {
      if (doubled || mode !== 'level') return;
      doubled = true;
      game.coins += prize;
      sound.play.buy();
    } else if (kind === 'away') {
      if (mode !== 'away') return;
      away *= 2;
      collect();
      pause();
    } else if (kind === 'rush') {
      owed = true;
      boostAt = clock + 90;
      if (mode === 'play') {
        paused = true;
        $('p-title').textContent = 'Rush is ready!';
        send('paused');
      }
    }
    store();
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
    return { mode, paused, level: game.level, xp: game.xp, coins: game.coins, up: game.up, rush: game.rush, meter: game.meter, prize, away, save, triangles: renderer.info.render.triangles, calls: renderer.info.render.calls };
  },
};
if (new URLSearchParams(location.search).has('debug')) {
  // A getter, because the game is replaced when a save arrives.
  Object.defineProperty(debug, 'game', { get: () => game });
  window.PosyBurst.debug = Object.assign(debug, {
    portraits,
    toScreen,
    butterfly,
    at: (i) => toScreen(X(game.cells[i]), 0.35, Z(game.cells[i])),
    draw: () => renderer.render(scene, camera),
    /** Runs the game ahead without drawing it. */
    skip(seconds) {
      for (let t = 0; t < seconds; t += 1 / 30) step(1 / 30);
    },
    go(level, up = {}) {
      game = new Game({ level, up });
      taught = 9;
      play();
      dress();
      show();
    },
  });
}
dress();
sound.mute(!save.sound);
show();
requestAnimationFrame(frame);
send('ready');
