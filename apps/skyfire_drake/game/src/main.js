import * as THREE from 'three';
import { Game, POWERS, RUSH_TIME, FLY, LANE } from './core.js';
import { Film, Sparks, U, glow, look, road, sea, sky, solid } from './fx.js';
import * as M from './models.js';
import * as sound from './sound.js';
const $ = (id) => document.getElementById(id),
  rnd = (a, b) => a + Math.random() * (b - a),
  mixf = (a, b, k) => a + (b - a) * k,
  C = (c) => new THREE.Color(c);
// ---------------------------------------------------------------- host app
// Inside the Android app, Flutter adds a "Mav" channel and handles ads, saving
// and settings. In a plain browser the game does without it.
const send = (type, data = {}) => window.Mav && window.Mav.postMessage(JSON.stringify({ type, ...data }));
/** Best score, sound, gems and everything the player owns. */
let save = {
  best: 0,
  sound: true,
  gems: 0,
  titans: 0,
  deep: 0,
  skin: 'sky',
  place: 'sunset',
  own: ['sky', 'sunset'],
};
try {
  save = { ...save, ...JSON.parse(localStorage.getItem('skyfire_drake') || '{}') };
} catch {
  /* first run or private mode */
}
function keep() {
  try {
    localStorage.setItem('skyfire_drake', JSON.stringify(save));
  } catch {
    /* private mode */
  }
  send('save', { save: JSON.stringify(save) });
}
const buzz = (strong) => (window.Mav ? send('haptic', { strong }) : navigator.vibrate?.(strong ? 50 : 20));
let rewarded = false,
  inset = 0;
const owned = (it) => (it.goal ? save[it.goal[0]] >= it.goal[1] : !it.cost || save.own.includes(it.id)),
  by = (list, id) =>
    Math.max(
      0,
      list.findIndex((x) => x.id === id),
    );
M.paint(M.SKINS[by(M.SKINS, save.skin)]);
const game = new Game();
let place = by(M.LANDS, save.place),
  mode = 'start',
  paused = false,
  passed = false,
  dying = 0;

// ---------------------------------------------------------------- stage
const canvas = $('scene');
// Android can take the graphics memory back while the app is hidden.
canvas.addEventListener('webglcontextrestored', () => location.reload());
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
} catch (error) {
  send('failed');
  throw error;
}
const scene = new THREE.Scene(),
  camera = new THREE.PerspectiveCamera(62, 1, 0.3, 420),
  film = new Film(renderer),
  sparks = new Sparks(720);
const sun = new THREE.DirectionalLight('#fff', 2.6),
  fill = new THREE.DirectionalLight('#fff', 1),
  amb = new THREE.HemisphereLight('#fff', '#fff', 1.6);
sun.position.set(2, 5, -14);
fill.position.set(-4, 7, 12);
scene.add(sun, fill, amb, sky(), sea(), road(), sparks.mesh);
const T = new THREE.Object3D(),
  E = new THREE.Euler(),
  white = C('#fff');
const rock = solid(),
  glowMat = glow(),
  fleshMat = solid({ rim: 0.45 }),
  wingMat = glow({ side: THREE.DoubleSide }),
  wingSolid = solid({ side: THREE.DoubleSide, rim: 0.9 }),
  addMat = glow({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
/** Many copies of one model in a single draw call. */
class Pool {
  constructor(geo, mat, max) {
    this.m = new THREE.InstancedMesh(geo, mat, max);
    this.m.frustumCulled = false;
    this.m.setColorAt(0, white);
    this.max = max;
    this.n = 0;
    scene.add(this.m);
  }
  put(color = white) {
    if (this.n >= this.max) return;
    T.updateMatrix();
    this.m.setMatrixAt(this.n, T.matrix);
    this.m.setColorAt(this.n++, color);
  }
  end() {
    this.m.count = this.n;
    this.m.visible = this.n > 0;
    this.m.instanceMatrix.needsUpdate = true;
    this.m.instanceColor.needsUpdate = true;
    this.n = 0;
  }
}
const P = {
  gem: new Pool(M.gem(), glowMat, 90),
  heart: new Pool(M.heart(), glowMat, 4),
  bat: new Pool(M.batBody(), rock, 50),
  batG: new Pool(M.batGlow(), glowMat, 50),
  batW: new Pool(M.batWing(), wingMat, 100),
  golem: new Pool(M.golem(), rock, 8),
  golemG: new Pool(M.golemGlow(), glowMat, 8),
  shard: new Pool(M.shard(), solid({ rim: 1.4, emissive: '#2a7f9a', emissiveIntensity: 0.7 }), 24),
  pillar: new Pool(M.pillar(), rock, 40),
  runes: new Pool(M.runes(), glowMat, 40),
  torch: new Pool(M.torch(), glowMat, 30),
  gate: new Pool(M.gate(), rock, 10),
  gateG: new Pool(M.gateGlow(), glowMat, 10),
  orb: new Pool(M.orb(), glowMat, 90),
  bolt: new Pool(M.bolt(), addMat, 90),
  portal: new Pool(
    M.merge([
      M.part(new THREE.TorusGeometry(1.35, 0.1, 6, 6), '#ffffff', { k: 1.2 }),
      M.part(new THREE.TorusGeometry(1.05, 0.035, 5, 24), '#ffffff', { k: 1.4 }),
      ...[0, 1, 2].map((i) =>
        M.part(new THREE.OctahedronGeometry(0.2), '#ffffff', {
          k: 1.6,
          at: [Math.cos(i * 2.094) * 1.35, Math.sin(i * 2.094) * 1.35, 0],
        }),
      ),
    ]),
    glowMat,
    3,
  ),
  ring: new Pool(new THREE.TorusGeometry(1, 0.05, 5, 36), addMat, 16),
  bit: new Pool(M.merge([M.part(new THREE.TetrahedronGeometry(0.3), '#8a7aa5')]), rock, 70),
  streak: new Pool(
    M.merge([M.part(new THREE.BoxGeometry(0.03, 0.03, 7), '#ffffff', { k: 1.4 })]),
    addMat,
    46,
  ),
  spire: new Pool(M.spire(), rock, 46),
  isle: new Pool(M.isle(), rock, 9),
  arch: new Pool(M.arch(), rock, 2),
};
{
  const g = P.ring.m.geometry.toNonIndexed();
  g.setAttribute(
    'color',
    new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(2), 3),
  );
  P.ring.m.geometry = g;
}
for (const [name, p] of Object.entries(P))
  if (['gem', 'orb', 'bolt', 'ring'].includes(name)) p.m.renderOrder = 4;

// ---------------------------------------------------------------- the dragon
const SIZE = 0.62,
  drake = new THREE.Group(),
  N = 17,
  seg = new Pool(M.segment(), fleshMat, N),
  fin = new Pool(M.spine(), glowMat, N),
  past = Array.from({ length: 80 }, () => ({ x: 0, y: FLY }));
let pastAcc = 0;
const headG = new THREE.Group();
headG.add(new THREE.Mesh(M.head(), fleshMat), new THREE.Mesh(M.headGlow(), glowMat));
headG.position.set(0, 0.12, -1.15);
const tailMesh = new THREE.Mesh(M.tail(), glowMat);
scene.add(drake, tailMesh);
drake.add(headG);
drake.scale.setScalar(SIZE);
const wings = [-1, 1].map((k) => {
  const root = new THREE.Group(),
    [b1, m1] = M.wingIn(),
    [b2, m2] = M.wingOut(),
    tip = new THREE.Group();
  root.scale.x = k;
  root.add(new THREE.Mesh(b1, wingSolid), new THREE.Mesh(m1, wingMat));
  tip.position.set(1.75, 0.1, -0.5);
  tip.add(new THREE.Mesh(b2, wingSolid), new THREE.Mesh(m2, wingMat));
  root.add(tip);
  root.position.set(k * 0.32, 0.2, 0.1);
  drake.add(root);
  return { root, tip, k };
});
let trail = '#ff9a4a';
/** Rebuilds the dragon in another set of colours. */
function dress(s) {
  M.paint(s);
  trail = s.colors[3];
  const put = (m, g) => {
    m.geometry.dispose();
    m.geometry = g;
  };
  put(seg.m, M.segment());
  put(fin.m, M.spine());
  put(headG.children[0], M.head());
  put(headG.children[1], M.headGlow());
  put(tailMesh, M.tail());
  put(P.bolt.m, M.bolt());
  for (const w of wings) {
    const [a, b] = M.wingIn(),
      [c, d] = M.wingOut();
    put(w.root.children[0], a);
    put(w.root.children[1], b);
    put(w.tip.children[0], c);
    put(w.tip.children[1], d);
  }
}
/** Light ribbons from the wing tips. */
class Ribbon {
  constructor(color) {
    this.n = 26;
    this.pts = [];
    const g = new THREE.BufferGeometry();
    this.pos = new Float32Array(this.n * 6);
    this.col = new Float32Array(this.n * 6);
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(this.col, 3));
    const ix = [];
    for (let i = 0; i < this.n - 1; i++)
      ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    g.setIndex(ix);
    this.c = C(color);
    this.m = new THREE.Mesh(g, addMat.clone());
    this.m.material = look(
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
      { rim: 0 },
    );
    this.m.frustumCulled = false;
    this.m.renderOrder = 5;
    scene.add(this.m);
  }
  step(p, dt, flow, k) {
    for (const q of this.pts) q.z += flow * dt * 0.42;
    this.pts.unshift({ x: p.x, y: p.y, z: p.z });
    this.pts.length = Math.min(this.pts.length, this.n);
    for (let i = 0; i < this.n; i++) {
      const q = this.pts[Math.min(i, this.pts.length - 1)],
        f = 1 - i / (this.n - 1),
        w = 0.075 * f * (1 + k);
      this.pos.set([q.x, q.y - w, q.z, q.x, q.y + w, q.z], i * 6);
      for (const j of [0, 3])
        this.col.set(
          [
            this.c.r * f * f * (0.7 + k * 2),
            this.c.g * f * f * (0.7 + k * 2),
            this.c.b * f * f * (0.7 + k * 2),
          ],
          i * 6 + j,
        );
    }
    this.m.geometry.attributes.position.needsUpdate = this.m.geometry.attributes.color.needsUpdate = true;
  }
}
const ribbons = [new Ribbon('#ff9a4a'), new Ribbon('#ff9a4a')],
  ward = new THREE.Mesh(
    new THREE.IcosahedronGeometry(1.35, 1),
    new THREE.MeshBasicMaterial({
      color: '#59dcff',
      wireframe: true,
      transparent: true,
      opacity: 0.35,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
scene.add(ward);

// ---------------------------------------------------------------- titans
const titans = M.titan.map((f) => {
  const { rock: r, glow: g } = f(),
    o = new THREE.Group(),
    m1 = solid({ rim: 0.9, far: 0.3 }),
    m2 = glow();
  o.add(new THREE.Mesh(r, m1), new THREE.Mesh(g, m2));
  o.children.forEach((c) => (c.frustumCulled = false));
  const hands = [-1, 1].map((k) => {
    const h = new THREE.Mesh(M.hand(), m1);
    h.frustumCulled = false;
    h.userData.k = k;
    scene.add(h);
    h.visible = false;
    return h;
  });
  o.visible = false;
  scene.add(o);
  return { o, m1, m2, hands };
});

// ---------------------------------------------------------------- scenery
const spires = Array.from({ length: 44 }, (_, i) => ({
    x: (i % 2 ? 1 : -1) * (15 + (i % 7) * 8 + rnd(0, 5)),
    z: -i * 4.8 + rnd(-2, 2),
    s: rnd(2.2, 4.6) * (1 + (i % 7) * 0.32),
    a: rnd(0, 6),
  })),
  isles = Array.from({ length: 8 }, (_, i) => ({
    x: (i % 2 ? 1 : -1) * rnd(11, 34),
    y: rnd(10, 23),
    z: -i * 27,
    s: rnd(1.4, 3.2),
    a: rnd(0, 6),
  })),
  arches = [{ z: -120 }, { z: -330 }],
  streaks = Array.from({ length: 46 }, () => ({ a: rnd(0, 6.283), r: rnd(3.5, 13), z: rnd(-90, 5) }));
let land = -1;
const now = {},
  goal = {},
  KEYS = {
    top: U.uTop,
    mid: U.uMid,
    haze: U.uHaze,
    sun: U.uSunCol,
    deep: U.uDeep,
    sea: U.uSea,
    glow: U.uGlow,
  };
function setLand(i, instant) {
  land = i;
  const L = M.LANDS[i % M.LANDS.length];
  for (const k in KEYS) {
    goal[k] = C(L[k]);
    if (instant) KEYS[k].value.copy(goal[k]);
  }
  goal.amb = C(L.amb);
  for (const k of ['fog', 'stars', 'aurora', 'crack']) {
    goal[k] = L[k];
    if (instant) now[k] = L[k];
  }
  if (instant) now.amb = goal.amb.clone();
}
function drawLand(dt, flow) {
  const k = 1 - Math.exp(-dt * 1.1);
  for (const n in KEYS) KEYS[n].value.lerp(goal[n], k);
  now.amb.lerp(goal.amb, k);
  for (const n of ['fog', 'stars', 'aurora', 'crack']) now[n] = mixf(now[n], goal[n], k);
  U.uFog.value = now.fog;
  U.uStars.value = now.stars;
  U.uAurora.value = now.aurora;
  U.uCrack.value = now.crack;
  sun.color.copy(U.uSunCol.value);
  amb.color.copy(now.amb);
  amb.groundColor.copy(U.uHaze.value);
  fill.color.copy(now.amb).lerp(white, 0.35);
  for (const s of spires) {
    s.z += flow * dt;
    if (s.z > 16) {
      s.z -= 212;
      s.s = rnd(2.2, 4.6) * (1 + Math.abs(s.x) / 40);
    }
    T.position.set(s.x, -2.5, s.z);
    T.rotation.set(0, s.a, 0);
    T.scale.set(s.s, s.s * 1.7, s.s);
    P.spire.put();
  }
  for (const s of isles) {
    s.z += flow * dt;
    if (s.z > 16) {
      s.z -= 216;
      s.y = rnd(10, 23);
    }
    T.position.set(s.x, s.y + Math.sin(clock * 0.7 + s.a) * 0.6, s.z);
    T.rotation.set(0, s.a, 0);
    T.scale.setScalar(s.s);
    P.isle.put();
  }
  for (let i = 0; i < 30; i++) {
    T.position.set(i % 2 ? 4.95 : -4.95, 0.3, 8 - (i >> 1) * 16 + (U.uDist.value % 16));
    T.rotation.set(0, 0, 0);
    T.scale.setScalar(1);
    P.torch.put();
  }
  for (const s of arches) {
    const z = s.z;
    s.z += flow * dt;
    if (z < 0 && s.z >= 0 && mode === 'play') {
      sound.play.close();
      shake = Math.max(shake, 0.12);
    }
    if (s.z > 22) s.z -= 420;
    if (s.z > -215) {
      T.position.set(0, 0, s.z);
      T.rotation.set(0, 0, 0);
      T.scale.setScalar(1.1);
      P.arch.put();
    }
  }
}

// ---------------------------------------------------------------- explosions
const HOT = ['#fff0b0', '#ff9a2e', '#ff4a1a'].map(C),
  PINK = ['#ff9ad0', '#c04aff', '#ff3d7f'].map(C),
  ICE = ['#e0fbff', '#59dcff', '#8f7bff'].map(C),
  GOLD = ['#fff3b0', '#ffcf3f'].map(C),
  rings = [],
  bitsL = [];
function boom(x, y, z, size, colors, chunks = 0) {
  sparks.burst(
    x,
    y,
    z,
    Math.round(9 + size * 9),
    colors,
    5 + size * 4,
    0.55 + size * 0.22,
    0.5 + size * 0.14,
  );
  sparks.add(x, y, z, 0, 0, 0, 2.6 + size * 2, 0.22, colors[1], 1.5, 1.2);
  for (let i = 0; i < 3 + size * 2; i++)
    sparks.add(
      x + rnd(-1, 1) * size * 0.5,
      y + rnd(-1, 1) * size * 0.5,
      z,
      rnd(-2, 2),
      rnd(0, 3),
      rnd(-2, 2),
      1 + size * 0.8,
      rnd(0.3, 0.7),
      colors[2],
      0.55,
      1.4,
    );
  if (rings.length < 16) rings.push({ x, y, z, t: 0, s: size, c: colors[1] });
  for (let i = 0; i < chunks && bitsL.length < 70; i++)
    bitsL.push({
      x: x + rnd(-1, 1),
      y: y + rnd(-1, 1),
      z,
      vx: rnd(-9, 9),
      vy: rnd(-2, 11),
      vz: rnd(-6, 10),
      a: rnd(0, 6),
      s: rnd(0.6, 1.5) * (0.7 + size * 0.2),
      t: 1.6,
    });
}
function drawFx(dt, flow) {
  for (let i = rings.length - 1; i >= 0; i--) {
    const r = rings[i];
    r.t += dt * 2.4;
    if (r.t > 1) {
      rings.splice(i, 1);
      continue;
    }
    r.z += flow * dt;
    T.position.set(r.x, r.y, r.z);
    T.rotation.set(0, 0, 0);
    const k = 1 - (1 - r.t) ** 3;
    T.scale.setScalar(0.3 + k * (1.8 + r.s * 1.9));
    P.ring.put(tmp.copy(r.c).multiplyScalar((1 - r.t) ** 2));
  }
  for (let i = bitsL.length - 1; i >= 0; i--) {
    const b = bitsL[i];
    if ((b.t -= dt) <= 0 || b.z > 12) {
      bitsL.splice(i, 1);
      continue;
    }
    b.vy -= 18 * dt;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.z += (b.vz + flow * 0.8) * dt;
    T.position.set(b.x, b.y, b.z);
    T.rotation.set(b.a + b.t * 7, b.a, b.t * 5);
    T.scale.setScalar(b.s);
    P.bit.put();
  }
  const w = U.uWarp.value;
  for (const s of streaks) {
    s.z += (flow * 1.6 + 30) * dt;
    if (s.z > 8) {
      s.z -= 100;
      s.a = rnd(0, 6.283);
    }
    T.position.set(game.px * 0.7 + Math.cos(s.a) * s.r, 4.5 + Math.sin(s.a) * s.r, s.z);
    T.rotation.set(0, 0, 0);
    T.scale.set(1, 1, 0.5 + w * 1.5);
    P.streak.put(tmp.copy(U.uSunCol.value).multiplyScalar(0.12 + w * 0.8));
  }
  if (Math.random() < dt * 40)
    sparks.add(
      rnd(-9, 9) + game.px,
      rnd(0, 12),
      -60,
      rnd(-1, 1),
      rnd(-0.5, 1),
      0,
      rnd(0.12, 0.3),
      2.5,
      now.crack > 1 ? HOT[1] : U.uSunCol.value,
      0.9,
      0,
      0,
    );
}
const tmp = new THREE.Color();

// ---------------------------------------------------------------- drawing the world
function drawEnts(dt) {
  for (const e of game.ents) {
    if (e.dead || e.z < -130) continue;
    const near = Math.min(1, (e.z + 130) / 25),
      hot = tmp.setScalar(1 + e.flash * 2.5);
    T.position.set(e.x, e.y, e.z);
    T.rotation.set(0, 0, 0);
    T.scale.setScalar(near);
    if (e.kind === 'gem') {
      T.rotation.y = clock * 4 + e.id * 0.5;
      P.gem.put();
    } else if (e.kind === 'heart') {
      T.rotation.y = clock * 2;
      T.scale.setScalar(1 + Math.sin(clock * 9) * 0.12);
      P.heart.put();
    } else if (e.kind === 'orb') {
      T.scale.setScalar(1 + Math.sin(clock * 24 + e.id) * 0.14);
      P.orb.put();
    } else if (e.kind === 'bat') {
      T.scale.setScalar(1.3);
      T.rotation.z = Math.sin(e.t * 2) * 0.2;
      P.bat.put(hot);
      P.batG.put();
      const flap = Math.sin(e.t * 13) * 0.75;
      for (const k of [-1, 1]) {
        T.scale.set(1.3 * k, 1.3, 1.3);
        T.rotation.z = k * flap + 0.1 * k;
        P.batW.put(hot);
      }
    } else if (e.kind === 'golem') {
      T.rotation.set(Math.sin(e.t * 2) * 0.08, (game.px - e.x) * 0.04, Math.sin(e.t * 1.3) * 0.08);
      T.scale.setScalar(1.05);
      P.golem.put(hot);
      P.golemG.put(tmp.setScalar(e.gun < 0.35 && e.z > -31 ? 2.2 : 1));
    } else if (e.kind === 'shard') {
      T.rotation.y = clock + e.id;
      P.shard.put(hot);
    } else if (e.kind === 'pillar') {
      T.scale.set(e.r, 0.36, e.r);
      T.position.y = 1;
      P.pillar.put();
      P.runes.put();
    } else if (e.kind === 'gate') {
      T.rotation.z = clock * 0.25 + e.id;
      P.gate.put();
      P.gateG.put(tmp.setScalar(1 + Math.sin(clock * 6) * 0.3));
    } else if (e.kind === 'boss') drawBoss(e, dt);
  }
  T.rotation.set(0, 0, 0);
  for (const b of game.bolts) {
    T.position.set(b.x, b.y, b.z);
    T.rotation.set(-b.vy * 0.01, b.vx * -0.01, 0);
    T.scale.setScalar(1 + game.powers.force * 0.16);
    P.bolt.put(
      game.powers.force ? tmp.set(game.powers.force > 2 ? '#7fd8ff' : '#ffd9a0').multiplyScalar(1.2) : white,
    );
  }
}
let bossShown = null,
  sink = null;
function drawBoss(e, dt) {
  const t = titans[e.form];
  bossShown = t;
  t.o.visible = true;
  const hurt = e.flash;
  t.o.position.set(e.x, e.y + (e.z < -37 ? (e.z + 37) * -0.05 : 0), e.z);
  t.o.rotation.set(
    Math.sin(e.t * 1.3) * 0.08 - hurt * 0.05,
    (game.px - e.x) * 0.045,
    Math.sin(e.t * 0.9) * 0.09,
  );
  t.o.scale.setScalar(1.5 + hurt * 0.03);
  t.m1.color.setScalar(1 + hurt * 1.6);
  t.m2.color.setScalar(e.gun < 0.35 ? 1.9 : 1 + Math.sin(e.t * 5) * 0.15);
  t.hands.forEach((h) => {
    const k = h.userData.k;
    h.visible = true;
    h.position.set(
      e.x + k * (8.6 + Math.sin(e.t * 1.7) * 0.7),
      e.y - 2 + Math.sin(e.t * 2 + k) * 1.4,
      e.z + 3 + (e.gun < 0.3 ? 2 : 0),
    );
    h.rotation.set(-0.3 + Math.sin(e.t * 2) * 0.2, 0, k * -0.3);
    h.scale.setScalar(1.35);
  });
}
const tipW = new THREE.Vector3();
function drawDrake(dt, flow) {
  const vx = game.tx - game.px,
    vy = 0,
    rush = game.rush > 0,
    flap = clock * (rush ? 15 : 8.5 + vy * 0.8),
    roll = THREE.MathUtils.clamp(-vx * 0.42, -1.1, 1.1);
  drake.position.set(game.px, game.py + Math.sin(clock * 3) * 0.09, 0);
  E.set(
    THREE.MathUtils.clamp(vy * 0.22, -0.6, 0.6),
    roll * -0.18,
    mixf(drake.rotation.z, roll, 1 - Math.exp(-dt * 13)) + spin,
  );
  if (spin > 0) spin = Math.max(0, spin - dt * 13);
  drake.rotation.x = mixf(drake.rotation.x, E.x, 1 - Math.exp(-dt * 12));
  drake.rotation.y = E.y;
  drake.rotation.z = spin > 0 ? spin : E.z;
  if (mode === 'dying') drake.rotation.z += dying * 5;
  headG.rotation.set(-drake.rotation.x * 0.5, -vx * 0.12, -drake.rotation.z * 0.5);
  const f = Math.sin(flap),
    f2 = Math.sin(flap - 0.9);
  wings.forEach((w) => {
    w.root.rotation.z = w.k * (rush ? -0.1 + f * 0.2 : 0.1 + f * 0.55);
    w.root.rotation.y = w.k * (rush ? -0.55 : -0.1);
    w.tip.rotation.z = rush ? f2 * 0.2 : f2 * 0.6 - 0.12;
    w.tip.rotation.y = rush ? -0.5 : 0;
  });
  pastAcc += dt;
  while (pastAcc > 1 / 60) {
    pastAcc -= 1 / 60;
    past.unshift({ x: game.px, y: game.py });
    past.pop();
  }
  const blink = game.inv > 0 && !rush && mode === 'play' && Math.sin(clock * 34) > 0.2;
  drake.visible = !blink;
  let px, py, pz;
  for (let i = 0; i < N; i++) {
    const q = past[Math.min(79, Math.round(i * 1.5))],
      k = i / (N - 1),
      s = i < 4 ? 0.36 + i * 0.05 : 0.52 * (1 - (k - 0.2) * 1.08),
      wave = Math.sin(clock * 6 - i * 0.55) * 0.2 * k;
    px = q.x + Math.sin(clock * 4 - i * 0.5) * 0.16 * k;
    py = q.y + wave;
    pz = -0.7 + i * 0.27;
    T.position.set(px, py, pz * SIZE);
    T.rotation.set(-wave * 0.6, 0, i < 4 ? drake.rotation.z * 0.8 : drake.rotation.z * (1 - k) * 0.7);
    T.scale.setScalar(Math.max(0.08, s) * SIZE);
    if (!blink) {
      seg.put(tmp.setScalar(rush ? 1.8 : 1));
      if (i > 0 && i < N - 2) fin.put(tmp.setScalar(rush ? 2 : 1));
    }
  }
  tailMesh.position.set(px, py, (pz + 0.35) * SIZE);
  tailMesh.rotation.set(0, 0, Math.sin(clock * 5) * 0.5);
  tailMesh.scale.setScalar(0.5 * SIZE);
  tailMesh.visible = !blink;
  seg.end();
  fin.end();
  drake.updateMatrixWorld(true);
  wings.forEach((w, i) => {
    tipW.set(2.05, 0, 0.45).applyMatrix4(w.tip.matrixWorld);
    ribbons[i].c.set(rush ? ['#59dcff', '#ff6fd0'][i] : trail);
    ribbons[i].step(tipW, dt, flow, rush ? 1 : 0);
  });
  if (rush)
    for (let i = 0; i < 2; i++)
      sparks.add(
        game.px + rnd(-0.5, 0.5),
        game.py + rnd(-0.4, 0.4),
        rnd(1, 3),
        rnd(-3, 3),
        rnd(-3, 3),
        0,
        rnd(0.25, 0.6),
        0.35,
        [ICE, PINK, GOLD][i + (Math.random() < 0.3 ? 1 : 0)][1],
        0.7,
      );
  ward.visible = game.shield && mode === 'play';
  ward.position.copy(drake.position);
  ward.rotation.set(clock, clock * 0.7, 0);
}

// ---------------------------------------------------------------- words and screens
const HEART =
  '<svg viewBox="0 0 24 24"><path d="M12 20.5C5 15.5 2.5 12 2.5 8.5a4.8 4.8 0 0 1 9.5-1.6 4.8 4.8 0 0 1 9.5 1.6c0 3.5-2.5 7-9.5 12z"/></svg>';
let hudKey = '';
function hud() {
  const k = `${game.hp}/${game.maxHp}/${game.shield}`;
  if (k !== hudKey) {
    hudKey = k;
    $('hearts').innerHTML =
      Array.from({ length: game.maxHp }, (_, i) =>
        HEART.replace('<svg', `<svg class="${i < game.hp ? '' : 'no'}"`),
      ).join('') +
      (game.shield
        ? '<svg class="st" viewBox="0 0 24 24"><path d="M12 3l7.5 3v5.5c0 5-3.5 8-7.5 9.5-4-1.5-7.5-4.5-7.5-9.5V6z"/></svg>'
        : '');
  }
  $('score').textContent = game.score;
  const m = `x${game.mult}`;
  if ($('mult').textContent !== m) {
    $('mult').textContent = game.mult > 1 ? m : '';
    $('mult').classList.remove('bump');
    void $('mult').offsetWidth;
    $('mult').classList.add('bump');
  }
  $('xp').style.setProperty('--fill', Math.min(1, game.xp / game.need));
  $('lv').textContent = `Level ${game.level}`;
  $('meter').style.setProperty('--fill', game.rush > 0 ? game.rush / RUSH_TIME : game.meter);
  $('foe').hidden = !game.boss;
  if (game.boss) {
    $('foe-n').textContent = M.LANDS[game.boss.form].foe;
    $('foe-hp').style.setProperty('--fill', Math.max(0, game.boss.hp / game.boss.max));
  }
  document.body.classList.toggle('rush', game.rush > 0 && mode === 'play');
}
function show() {
  document.body.dataset.screen = paused ? 'paused' : mode === 'dying' ? 'none' : mode;
  $('best').hidden = !save.best;
  $('best').textContent = `Best ${save.best}`;
  $('sound').setAttribute('aria-pressed', String(save.sound));
  // Rewarded extras only show when the app has a video ready.
  $('rescue').hidden = !rewarded || game.rescued;
  $('double').hidden = !rewarded || !$('rescue').hidden || doubled || game.gems < 10;
  $('purse').textContent = save.gems;
  $('new').hidden = !M.SKINS.some((i) => i.cost && !owned(i) && i.cost <= save.gems);
  $('new2').hidden = !M.LANDS.some((i) => i.cost && !owned(i) && i.cost <= save.gems);
}
function banner(text, kind, sub = '') {
  const el = $('banner');
  el.textContent = text;
  if (sub) {
    const s = document.createElement('small');
    s.textContent = sub;
    el.append(s);
  }
  el.className = `outlined ${kind}`;
  void el.offsetWidth;
  el.classList.add('go');
}
const v3 = new THREE.Vector3();
function pop(text, x, y, kind) {
  const p = v3.set(x, y, 0).project(camera),
    el = document.createElement('div');
  el.className = `pop ${kind}`;
  el.textContent = text;
  el.style.left = '0px';
  el.style.top = `${((1 - p.y) / 2) * (innerHeight - inset) - 40}px`;
  if ($('pops').childElementCount > 5) $('pops').firstChild.remove();
  el.addEventListener('animationend', () => el.remove());
  $('pops').append(el);
  const half = el.offsetWidth * 0.6 + 8;
  el.style.left = `${Math.min(innerWidth - half, Math.max(half, ((p.x + 1) / 2) * innerWidth))}px`;
}
const ICON = {
  flame: [
    '#ff8a3a',
    'M9 20c-3-1-5-4-4-7 1 1 2 1 2 1 0-4 2-6 4-9 0 4 4 5 4 10M15 20c4-1 5-5 3-9-.5 1.5-1 2-2 2',
  ],
  rapid: ['#ffcf3f', 'M4 7h9M4 12h13M4 17h9M15 5l6 7-6 7'],
  force: ['#6fc8ff', 'M12 3l7 9-7 9-7-9zM12 8l3 4-3 4-3-4z'],
  seek: ['#ff7f9f', 'M12 5a7 7 0 1 0 0 14 7 7 0 0 0 0-14M12 2v5M12 17v5M2 12h5M17 12h5'],
  chain: [
    '#ffa24a',
    'M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5L18 18M18 6l-2.5 2.5M8.5 15.5L6 18',
  ],
  ward: ['#7df3e4', 'M12 3l7.5 3v5.5c0 5-3.5 8-7.5 9.5-4-1.5-7.5-4.5-7.5-9.5V6z'],
  pull: ['#c9a2ff', 'M5 4v8a7 7 0 0 0 14 0V4h-4v8a3 3 0 0 1-6 0V4zM5 8h4M15 8h4'],
  fury: ['#ff6fb0', 'M13 2L5 14h6l-1 8 9-13h-6z'],
  heal: [
    '#ff6f86',
    'M12 20C5 15 3 12 3 8.5a4.5 4.5 0 0 1 9-1.5 4.5 4.5 0 0 1 9 1.5c0 3.5-2 6.5-9 11.5zM12 9v6M9 12h6',
  ],
};
const icon = (k) =>
  `<i style="--c:${ICON[k][0]}"><svg viewBox="0 0 24 24"><path d="${ICON[k][1]}"/></svg></i>`;
/** The names sit in a row at the top, left to right like the rings. The lit one is where you are heading. */
function deal() {
  $('offer').innerHTML = game.offer.list
    .map(
      ({ k }) =>
        `<div class="pick" data-k="${k}">${icon(k)}<b>${POWERS[k].name}</b><span>${POWERS[k].text}</span></div>`,
    )
    .join('');
  $('offer').classList.add('on');
}
function drawOffer() {
  const o = game.offer;
  if (!o || mode !== 'play') {
    if ($('offer').classList.contains('on')) $('offer').classList.remove('on');
    return;
  }
  const to = game.pick;
  o.list.forEach((r, i) => {
    const on = r === to,
      near = Math.min(1, Math.max(0, (o.z + 170) / 40));
    T.position.set(r.x, FLY + 0.1, o.z);
    T.rotation.set(0, 0, clock * (on ? 3 : 1));
    T.scale.setScalar(near * (on ? 1.08 + Math.sin(clock * 12) * 0.05 : 0.92));
    P.portal.put(tmp.set(ICON[r.k][0]).multiplyScalar(on ? 2.6 : 1.1));
    $('offer').children[i]?.classList.toggle('lit', on);
  });
}
let lastSlow = -9,
  shake = 0,
  slow = 0,
  slowK = 1,
  kick = 0,
  hurt = 0,
  flash = 0,
  cine = 0,
  spin = 0,
  camK = 0;
function start() {
  game.reset();
  mode = 'play';
  paused = false;
  passed = false;
  dying = 0;
  finger.on = false;
  place = by(M.LANDS, save.place);
  setLand(place);
  banked = 0;
  doubled = false;
  titans.forEach(hide);
  cine = 0;
  document.body.classList.remove('cine');
  show();
  banner('Fly!', 'gifted', 'burn everything');
  sound.play.rush();
  kick = 1;
  send('start');
}
/** Fly again. The app may show an ad first, then calls SkyfireDrake.start(). */
const again = () => (window.Mav ? send('again') : start());
const hide = (t) => {
  t.o.visible = false;
  t.hands.forEach((h) => (h.visible = false));
};
let banked = 0,
  doubled = false;
/** Pays in what this run has collected since the last time. */
function bank() {
  save.gems += game.gems - banked;
  banked = game.gems;
  keep();
}
function goalText() {
  const next = [...M.SKINS, ...M.LANDS].filter((i) => i.cost && !owned(i)).sort((a, b) => a.cost - b.cost)[0];
  return !next
    ? 'You own everything!'
    : next.cost <= save.gems
      ? `You can unlock ${next.name}!`
      : `${next.cost - save.gems} more to unlock ${next.name}`;
}
function over() {
  mode = 'over';
  const rec = game.score > save.best,
    short = save.best - game.score;
  if (rec) save.best = game.score;
  bank();
  $('o-title').textContent = rec ? 'New best!' : 'Burned out!';
  $('o-score').textContent = game.score;
  $('o-best').textContent =
    !rec && short > 0 && short < save.best * 0.2
      ? `So close! Only ${short} from your best.`
      : `Best ${save.best}`;
  $('o-boss').textContent = game.stage;
  $('o-gems').textContent = `+${game.gems}`;
  $('o-next').textContent = goalText();
  $('o-combo').textContent = game.best;
  show();
  send('over');
}
const CHEER = { 24: 'On fire!', 48: 'Blazing!', 72: 'Inferno!', 108: 'Dragon King!' };
let lastCheer = 0;
function onEvent(e) {
  if (e.type === 'shot') {
    sound.play.shot();
    return;
  }
  if (e.type === 'spark') {
    sparks.burst(e.x, e.y, e.z, 2, HOT, 5, 0.5, 0.25);
    if (Math.random() < 0.4) sound.play.spark();
  }
  if (e.type === 'gem') {
    sound.play.gem(e.combo);
    sparks.add(e.x, e.y, 0.3, 0, 2, 0, 1.4, 0.2, GOLD[1], 0.9, 0.8);
  }
  if (e.type === 'kill') {
    if (e.kind === 'boss') return;
    const big = e.kind === 'golem',
      stone = e.kind === 'pillar' || e.kind === 'gate';
    boom(
      e.x,
      e.y || 4,
      e.z,
      big ? 3 : stone ? 2.6 : 1.1,
      e.kind === 'bat' ? PINK : e.kind === 'shard' ? ICE : HOT,
      big || stone ? 9 : e.kind === 'shard' ? 4 : 0,
    );
    sound.play.boom(big || stone);
    if (big) {
      slow = 0.12;
      slowK = 0.3;
    }
    shake = Math.max(shake, big || stone ? 0.35 : e.z > -25 ? 0.1 : 0.04);
    if (big) pop(`+${e.points}`, game.px, game.py + 1.4, 'big');
  }
  if (e.type === 'ring') rings.length < 16 && rings.push({ x: e.x, y: e.y, z: e.z, t: 0, s: 1.6, c: HOT[1] });
  if ((e.type === 'gem' || e.type === 'kill') && clock > lastCheer + 3 && !game.offer)
    for (const n in CHEER)
      if (e.combo >= n && e.combo < +n + 3) {
        lastCheer = clock;
        banner(CHEER[n], 'gifted', `${e.combo} combo, points x${game.mult}`);
      }
  if (e.type === 'close') {
    sound.play.close();
    if (clock > lastSlow + 5) {
      lastSlow = clock;
      slow = 0.12;
      slowK = 0.35;
    }
    pop('Close one!', e.x, e.y + 1.2, 'cool');
    kick = 0.5;
  }
  if (e.type === 'gate') {
    sound.play.gate();
    pop('Perfect!', e.x, e.y + 1.4, 'big');
    kick = 0.8;
    spin = 6.283;
    rings.push({ x: e.x, y: e.y, z: 0, t: 0, s: 1.6, c: ICE[1] });
  }
  if (e.type === 'hurt') {
    sound.play.hurt();
    hurt = 1;
    shake = 0.7;
    slow = 0.3;
    slowK = 0.25;
    boom(game.px, game.py, -0.6, 1.2, HOT);
    buzz(true);
  }
  if (e.type === 'block') {
    sound.play.block();
    boom(game.px, game.py, -0.6, 1.6, ICE);
    shake = 0.3;
    pop('Blocked!', game.px, game.py + 1.2, 'cool');
  }
  if (e.type === 'heart') {
    sound.play.heart();
    pop('+1 heart', game.px, game.py + 1.2, 'big');
  }
  if (e.type === 'rush') {
    sound.play.rush();
    banner('Dragon Rush!', 'rushing', 'smash through everything');
    kick = 1.6;
    flash = 0.3;
    spin = 6.283;
    rings.push({ x: game.px, y: game.py, z: -1, t: 0, s: 5, c: ICE[1] });
    buzz(false);
  }
  if (e.type === 'rushEnd') sparks.burst(game.px, game.py, 0, 26, ICE, 9, 0.9, 0.6);
  if (e.type === 'gun') sound.play.gun();
  if (e.type === 'level') {
    sound.play.level();
    pop(`Level ${e.level}!`, game.px, game.py + 1.4, 'cool');
    rings.push({ x: game.px, y: game.py, z: 0, t: 0, s: 1.8, c: ICE[1] });
  }
  if (e.type === 'offer') deal();
  if (e.type === 'take') {
    const c = C(ICON[e.k][0]);
    sound.play.take();
    banner(POWERS[e.k].name + '!', 'gifted', POWERS[e.k].text);
    kick = 1;
    flash = 0.12;
    sparks.burst(game.px, game.py, 0, 34, [c, white], 10, 0.8, 0.7);
    rings.push({ x: e.x, y: FLY, z: 0, t: 0, s: 2.4, c });
    buzz(false);
  }
  if (e.type === 'warn') {
    sound.play.warn();
    banner('Titan ahead!', 'danger');
  }
  if (e.type === 'boss') {
    sound.play.roar();
    cine = 2.3;
    document.body.classList.add('cine');
    banner(M.LANDS[e.form].foe, 'danger');
    setTimeout(() => {
      shake = Math.max(shake, 0.8);
    }, 700);
  }
  if (e.type === 'bossDown') {
    sound.play.bossDown();
    slow = 1.5;
    slowK = 0.22;
    flash = 1;
    shake = 1.2;
    const t = bossShown;
    if (t) {
      hide(t);
      bossShown = null;
    }
    for (let i = 0; i < 7; i++)
      sink.push({
        t: i * 0.09,
        x: e.x + rnd(-4, 4) * (i > 0),
        y: e.y + rnd(-3, 3) * (i > 0),
        z: e.z,
        s: i ? 3.5 : 8,
      });
    banner('Titan down!', 'rushing', `next: ${M.LANDS[(place + e.stage) % M.LANDS.length].name}`);
    setLand(place + e.stage);
    save.titans++;
    save.deep = Math.max(save.deep, e.stage);
    keep();
    buzz(true);
  }
  if (e.type === 'over') {
    mode = 'dying';
    dying = 0.01;
    sound.play.over();
    slow = 0.9;
    slowK = 0.3;
    boom(game.px, game.py, 0, 3, HOT, 6);
    show();
  }
  if (!passed && save.best > 300 && game.score > save.best) {
    passed = true;
    banner('New best!', 'gifted');
    sound.play.level();
  }
}
sink = [];

// ---------------------------------------------------------------- controls
const finger = { on: false, x: 0, y: 0 },
  keys = new Set();
addEventListener('pointerdown', (e) => {
  if (mode !== 'play' || paused || !e.isPrimary || e.target.closest('button')) return;
  Object.assign(finger, { on: true, x: e.clientX, y: e.clientY });
});
addEventListener('pointermove', (e) => {
  if (!finger.on || !e.isPrimary || paused) return;
  const k = 12 / Math.min(innerWidth, 520);
  game.aim(game.tx + (e.clientX - finger.x) * k);
  finger.x = e.clientX;
});
for (const n of ['pointerup', 'pointercancel'])
  addEventListener(n, (e) => {
    if (e.isPrimary) finger.on = false;
  });
addEventListener('keydown', (e) => {
  if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault();
  if (e.repeat) return;
  sound.unlock();
  keys.add(e.code);
  if (mode === 'play' && !paused) {
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') game.step(-1);
    if (e.code === 'ArrowRight' || e.code === 'KeyD') game.step(1);
  }
  if (e.code === 'KeyM') toggle();
  if (e.code === 'Escape') paused ? resume() : pause();
  if ((e.code === 'Space' || e.code === 'Enter') && !(document.activeElement instanceof HTMLButtonElement)) {
    if (paused) resume();
    else if (mode === 'start') start();
    else if (mode === 'over') again();
    else if (mode === 'shop') browse(1);
  }
});
addEventListener('keyup', (e) => keys.delete(e.code));
addEventListener('blur', () => keys.clear());
function toggle() {
  save.sound = !save.sound;
  sound.mute(!save.sound);
  keep();
  show();
}
function pause() {
  if (mode === 'play' && !paused) {
    paused = true;
    finger.on = false;
    $('p-title').textContent = 'Paused';
    show();
    send('paused');
  }
  sound.sleep(true);
}
function resume() {
  paused = false;
  sound.sleep(false);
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
/** The app plays the video, then calls SkyfireDrake.reward(). */
btn('rescue', () => send('reward', { kind: 'rescue' }));
btn('double', () => send('reward', { kind: 'gems' }));
function reward(kind) {
  if (kind === 'gems') {
    if (doubled) return;
    doubled = true;
    save.gems += game.gems;
    keep();
    $('o-gems').textContent = `+${game.gems * 2}`;
    $('o-next').textContent = goalText();
    show();
  } else if (mode === 'over' && game.rescue()) {
    // The ad may still be open, so the flight waits for a tap.
    mode = 'play';
    dying = 0;
    paused = true;
    $('p-title').textContent = 'Risen again!';
    show();
  }
}
btn('settings', () => send('settings'));
btn('home', () => {
  mode = 'start';
  dying = 0;
  titans.forEach(hide);
  game.reset();
  show();
});
// ---------------------------------------------------------------- dragons and places: the scene itself is the preview
let shop = null,
  at0 = 0;
function browse(k) {
  const { list, key } = shop;
  at0 = (at0 + k + list.length) % list.length;
  const it = list[at0],
    mine = owned(it),
    on = save[key] === it.id;
  if (key === 'skin') {
    dress(it);
    if (k) {
      spin = 6.283;
      sparks.burst(game.px, game.py, 0, 26, [C(it.colors[3]), white], 7, 0.7, 0.7);
    }
  } else setLand(at0);
  $('s-name').textContent = it.name;
  $('s-line').textContent =
    it.goal && !mine ? `${it.line} (${Math.min(save[it.goal[0]], it.goal[1])} of ${it.goal[1]})` : it.line;
  $('s-count').textContent = `${at0 + 1} of ${list.length}`;
  $('purse').textContent = save.gems;
  const b = $('s-buy');
  b.className = `chunky${mine ? ' mint' : ''}`;
  b.disabled = on || (!mine && (it.goal || it.cost > save.gems));
  b.textContent = on
    ? 'Selected'
    : mine
      ? 'Select'
      : it.goal
        ? 'Locked'
        : it.cost > save.gems
          ? `Need ${it.cost - save.gems} more gems`
          : `Unlock for ${it.cost}`;
}
function openShop(key) {
  shop = { key, list: key === 'skin' ? M.SKINS : M.LANDS };
  at0 = by(shop.list, save[key]);
  mode = 'shop';
  $('s-title').textContent = key === 'skin' ? 'Dragons' : 'Places';
  browse(0);
  show();
  send('start');
}
function closeShop() {
  mode = 'start';
  dress(M.SKINS[by(M.SKINS, save.skin)]);
  place = by(M.LANDS, save.place);
  setLand(place);
  show();
  send('paused');
}
btn('dragons', () => openShop('skin'));
btn('places', () => openShop('place'));
btn('s-prev', () => browse(-1));
btn('s-next', () => browse(1));
btn('s-buy', () => {
  const it = shop.list[at0];
  if (!owned(it)) {
    if (it.goal || it.cost > save.gems) return;
    save.gems -= it.cost;
    save.own.push(it.id);
    sound.play.bossDown();
    flash = 0.4;
    banner('Unlocked!', 'gifted', it.name);
  }
  save[shop.key] = it.id;
  keep();
  browse(0);
});
btn('s-back', closeShop);
btn('play', start);
btn('again', again);
btn('resume', resume);
btn('sound', toggle);
document.addEventListener('visibilitychange', () =>
  document.hidden ? pause() : !paused && sound.sleep(false),
);

const debug = { auto: null, view: null };

// ---------------------------------------------------------------- every frame
let last = 0,
  clock = 0,
  ratio = Math.min(1.75, devicePixelRatio || 1),
  lag = 0,
  info = {};
const eye = new THREE.Vector3(4.6, 4.6, 9.3),
  at = new THREE.Vector3(0.2, 3.1, 0.6),
  eye2 = new THREE.Vector3(),
  at2 = new THREE.Vector3();
function resize() {
  renderer.setPixelRatio(ratio);
  const high = innerHeight - inset;
  canvas.style.height = `${high}px`;
  renderer.setSize(innerWidth, high, false);
  film.size(innerWidth, high, ratio);
  camera.aspect = innerWidth / high;
  camera.updateProjectionMatrix();
  sparks.scale.value = high * ratio * 0.83;
}
addEventListener('resize', resize);
resize();
let fov = 62,
  bossK = 0;
function frame(nowT) {
  requestAnimationFrame(frame);
  const real = Math.max(0, (nowT - last) / 1000),
    raw = Math.min(0.1, real);
  last = nowT;
  if (paused) return;
  if (real < 0.2) {
    lag += (real - lag) * 0.03;
    if (lag > 0.0205 && (ratio > 0.6 || film.full.samples) && nowT > 4000) {
      // Too slow for this phone: first no edge smoothing, then fewer pixels.
      if (film.full.samples) film.plain();
      else ratio = Math.max(0.6, ratio - 0.2);
      lag = 0.012;
      resize();
    }
  }
  slow = Math.max(0, slow - raw);
  const dt = raw * (slow > 0 ? slowK : 1);
  clock += dt;
  U.uTime.value = clock;
  if (mode === 'play') {
    if (debug.auto) debug.auto(game);
    else if (!finger.on) game.settle(raw);
    {
      const n = Math.max(1, Math.ceil(dt / (1 / 60) - 0.01));
      for (let i = 0; i < n && mode === 'play'; i++) {
        game.update(dt / n);
        for (const e of game.events.splice(0)) onEvent(e);
      }
    }
    hud();
  } else {
    document.body.classList.remove('rush');
    if (mode === 'dying') {
      dying += dt;
      game.py = Math.max(0.9, game.py - dt * dying * 5);
      if (Math.random() < 0.5) sparks.add(game.px, game.py, 0.5, rnd(-1, 1), 2, 3, 1.5, 0.7, HOT[1], 0.7, 1);
      if (dying > 1.1) over();
    } else if (mode === 'start' || mode === 'shop') {
      game.px = game.tx = Math.sin(clock * 0.6) * 0.8;
      game.py = FLY + 0.5 + Math.sin(clock * 0.9) * 0.3;
    }
  }
  const flow = mode === 'play' ? game.speed : mode === 'over' ? 6 : mode === 'dying' ? 14 : 22;
  U.uDist.value = (U.uDist.value + flow * dt) % 4000;
  for (let i = sink.length - 1; i >= 0; i--)
    if ((sink[i].t -= dt) <= 0) {
      const s = sink[i];
      boom(s.x, s.y, s.z, s.s, i % 2 ? HOT : PINK, 9);
      sound.play.boom(true);
      sink.splice(i, 1);
    }
  if (cine > 0 && (cine -= raw) <= 0) document.body.classList.remove('cine');
  const bend = Math.sin(U.uDist.value * 0.0042) * 0.0012 + Math.sin(U.uDist.value * 0.0017) * 0.0006;
  U.uBend.value.set(bend, -0.0007 + Math.sin(U.uDist.value * 0.0029) * 0.0002);
  const warp = mode === 'play' && game.rush > 0 ? 1 : 0;
  U.uPx.value = game.px;
  U.uLane.value = Math.max(-1, Math.min(1, Math.round(game.px / LANE))) * LANE;
  U.uWarp.value = mixf(U.uWarp.value, warp, 1 - Math.exp(-raw * 5));
  drawLand(dt, flow);
  drawEnts(dt);
  drawOffer();
  drawFx(dt, flow);
  drawDrake(dt, flow);
  sparks.update(dt, flow * 0.55);
  for (const p of Object.values(P)) p.end();
  // camera: a slow orbit on the title, then it swings in behind
  const w = U.uWarp.value;
  shake *= Math.exp(-raw * 5.5);
  kick *= Math.exp(-raw * 3.2);
  hurt *= Math.exp(-raw * 2.6);
  flash *= Math.exp(-raw * 4.5);
  const title = mode === 'start' || mode === 'shop',
    a = Math.sin(nowT * 0.00022) * 0.75 + 0.5;
  if (title) {
    eye2.set(Math.sin(a) * 9.5, 4.6 + Math.sin(nowT * 0.0004) * 0.9, Math.cos(a) * 9.5 + 1);
    at2.set(0.2, mode === 'shop' ? 1.2 : 3.1, 0.6);
  } else {
    const c = cine > 0 ? 1 : 0;
    eye2.set(
      game.px * 0.5,
      8.7 - w * 1.1 - c * 2.2,
      10.6 - w * 1 - c * 1.2 + (mode === 'dying' || mode === 'over' ? 2 : 0),
    );
    at2.set(game.px * 0.42, 2.1 + c * 1.5 + bossK * 1.7, -14);
  }
  bossK = mixf(bossK, game.boss && mode === 'play' ? 1 : 0, 1 - Math.exp(-raw * 1.6));
  camK = mixf(camK, title ? 0 : 1, 1 - Math.exp(-raw * 2));
  const ck = 1 - Math.exp(-raw * (title ? 2.5 : 3 + camK * 10));
  eye.lerp(eye2, ck);
  at.lerp(at2, ck);
  camera.position.set(eye.x + rnd(-1, 1) * shake * 0.5, eye.y + rnd(-1, 1) * shake * 0.5, eye.z);
  camera.up.set(Math.sin(title ? 0 : (game.tx - game.px) * 0.05 + bend * 90), 1, 0);
  camera.lookAt(at);
  fov = mixf(fov, (title ? 50 : 62) + w * 20 + kick * 6 - (cine > 0 ? 9 : 0), 1 - Math.exp(-raw * 6));
  camera.fov = fov;
  camera.updateProjectionMatrix();
  const u = film.out.uniforms;
  u.warp.value = w + kick * 0.25;
  u.hurt.value = hurt;
  u.flash.value = Math.min(0.55, flash * 0.55);
  u.grey.value = mixf(u.grey.value, mode === 'over' ? 0.65 : 0, 0.1);
  u.time.value = clock % 10;
  sound.setMood(
    mode !== 'play' ? 'menu' : game.rush > 0 ? 'rush' : game.boss || game.warn > 0 ? 'boss' : 'fly',
  );
  sound.clear(mode === 'dying' ? 0.12 : slow > 0 ? 0.3 : 1);
  if (debug.view) debug.view(camera);
  info = film.render(scene, camera);
}
dress(M.SKINS[by(M.SKINS, save.skin)]);
setLand(place, true);
sound.mute(!save.sound);
show();
requestAnimationFrame(frame);

// ---------------------------------------------------------------- called by the app
window.SkyfireDrake = {
  /** Saved values from the phone, sent once after "ready". */
  configure(json) {
    try {
      save = { ...save, ...JSON.parse(json || '{}') };
    } catch {
      /* nothing saved yet */
    }
    document.body.classList.add('in-app');
    sound.mute(!save.sound);
    dress(M.SKINS[by(M.SKINS, save.skin)]);
    place = by(M.LANDS, save.place);
    setLand(place, true);
    show();
  },
  start,
  pause,
  resume,
  /** Android's Back button. */
  back: () => (mode === 'shop' ? closeShop() : pause()),
  setRewarded(ready) {
    rewarded = ready;
    show();
  },
  reward,
  /** Height of the banner ad. The game and its buttons stay clear of it. */
  setInset(pixels) {
    inset = pixels;
    document.documentElement.style.setProperty('--inset', `${pixels}px`);
    resize();
  },
  mute: (quiet) => (quiet ? sound.sleep(true) : !paused && sound.sleep(false)),
  get state() {
    return {
      mode,
      paused,
      score: game.score,
      titans: game.stage,
      gems: save.gems,
      calls: info.calls,
      triangles: info.triangles,
    };
  },
};
if (new URLSearchParams(location.search).has('debug'))
  window.SkyfireDrake.debug = Object.assign(debug, { game, setLand, scene, camera, drake, sparks });
send('ready');
