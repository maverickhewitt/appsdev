import * as THREE from 'three';
import * as C from './core.js';
import * as M from './models.js';
import * as X from './textures.js';
import * as sound from './sound.js';
import { POSE, STAND } from './poses.js';
const $ = (id) => document.getElementById(id),
  rnd = (a, b) => a + Math.random() * (b - a),
  clamp = (v, a, b) => Math.max(a, Math.min(b, v)),
  ease = (t) => t * t * (3 - 2 * t),
  PI = Math.PI,
  { P, N, B, R, Q, K, kind, side, from, to, promo, mark, RIVALS, ARMIES, BOUNTY } = C,
  { spot, CELL } = M,
  V = (x, y, z) => new THREE.Vector3(x, y, z),
  turnTo = (a, b) => ((((b - a) % (2 * PI)) + 3 * PI) % (2 * PI)) - PI;
// ---------------------------------------------------------------- host app
// Inside the Android app, Flutter adds a "Mav" channel and handles ads, saving
// and settings. In a plain browser the game does without it.
const send = (type, data = {}) => window.Mav && window.Mav.postMessage(JSON.stringify({ type, ...data }));
let save = { career: null, sound: true };
try {
  save = { ...save, ...JSON.parse(localStorage.getItem('pawnfall') || '{}') };
} catch {
  /* first run or private mode */
}
let career = new C.Career(save.career || {});
function store() {
  save.career = career.s;
  try {
    localStorage.setItem('pawnfall', JSON.stringify(save));
  } catch {
    /* private mode */
  }
  send('save', { save: JSON.stringify(save) });
}
const buzz = (strong) => (window.Mav ? send('haptic', { strong }) : navigator.vibrate?.(strong ? 30 : 10));
let rewarded = false,
  inset = 0,
  mode = 'start', // start, two, play, promo, over (the last scene), won, army
  paused = false,
  clock = 0,
  slow = 0, // seconds of slow motion left
  hurry = false,
  shake = 0,
  still = new URLSearchParams(location.search).has('still'), // only for checks
  pick = career.s.step, // the rival on the start screen
  result = null,
  doubled = false;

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
renderer.shadowMap.autoUpdate = false; // every second picture is enough
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
const scene = new THREE.Scene(),
  MANY = 760; // sparks at the same time
{
  // What steel reflects: a dark court with a cold sky and warm fires.
  const room = new THREE.Scene();
  room.add(
    new THREE.Mesh(
      new THREE.SphereGeometry(10, 32, 20),
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        vertexShader: 'varying vec3 p; void main(){ p = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: `varying vec3 p; void main(){ vec3 c = mix(vec3(.07,.06,.055), vec3(.2,.26,.36), smoothstep(-.2,.9,p.y));
          float a = atan(p.x, p.z); c += vec3(3.4,1.5,.5) * smoothstep(.75,1.,cos(a * 4.)) * smoothstep(.22,.0,abs(p.y - .08));
          c += vec3(1.6,2.,2.8) * smoothstep(.9,.97,dot(p, normalize(vec3(-.5,.8,-.3)))); gl_FragColor = vec4(c,1.); }`,
      }),
    ),
  );
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(room, 0.03).texture;
  scene.environmentIntensity = 0.75;
}
const moon = new THREE.DirectionalLight('#9db8e8', 1.5),
  sky = new THREE.HemisphereLight('#7688a8', '#46362a', 1.25),
  fires = [-1, 1].map((k) => {
    const l = new THREE.PointLight('#ff9040', 90, 34, 1.5);
    l.position.set(k * 13.4, 3.4, 0);
    scene.add(l);
    return l;
  }),
  flash = new THREE.PointLight('#ffffff', 0, 26, 1.4);
moon.castShadow = true;
moon.shadow.mapSize.set(1536, 1536);
moon.shadow.bias = -0.0008;
moon.shadow.normalBias = 0.03;
Object.assign(moon.shadow.camera, { left: -15, right: 15, top: 15, bottom: -15, near: 4, far: 50 });
scene.add(moon, moon.target, sky, flash);

// The two armies share these colours, so a new uniform needs no new models.
const TEAM = [0, 1].map(() => ({ cloth: { value: new THREE.Color() }, trim: { value: new THREE.Color() } }));
function dress() {
  const a = ARMIES[career.s.army];
  TEAM[0].cloth.value.set(a.cloth);
  TEAM[0].trim.value.set(a.trim);
  TEAM[1].cloth.value.set('#3b2b31');
  TEAM[1].trim.value.set('#8f2f27');
}
const RIM = [new THREE.Color('#3a4a66').multiplyScalar(0.7), new THREE.Color('#ff4a2a').multiplyScalar(0.42)],
  glowMap = X.texture(X.canvas(64, 64, (x) => {
    const g = x.createRadialGradient(32, 32, 1, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.25, 'rgba(255,255,255,.55)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g;
    x.fillRect(0, 0, 64, 64);
  }), { color: true }),
  glow = (color, size, o = {}) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowMap, color, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, ...o }));
    s.scale.setScalar(size);
    return s;
  };
let place = null,
  court = null,
  people = null,
  flames = [],
  joy = 0; // how loud the audience is
function build(n) {
  if (place === M.PLACES[n]) return;
  place = M.PLACES[n];
  if (court) {
    scene.remove(court);
    court.traverse((o) => (o.geometry?.dispose(), o.material?.dispose?.()));
  }
  court = M.arena(place);
  const { W } = court.userData;
  people = M.crowd(W);
  court.add(people);
  for (const [k, t] of [[0, 1], [PI, 0]])
    for (const x of [-7, 7]) {
      const b = M.banner(TEAM[t]);
      b.userData.flag = t;
      b.position.set(x, 5.4, W + 5.5).applyAxisAngle(V(0, 1, 0), k);
      b.rotation.y = k + PI;
      court.add(b);
    }
  flames = [];
  for (const k of [-1, 1])
    for (const z of [-10.5, -3.5, 3.5, 10.5]) {
      const t = M.torch();
      t.position.set(k * 13.7, 0, z);
      court.add(t);
      const f = [glow('#ff7a1e', 1.5, { fog: false }), glow('#ffd27a', 0.7, { fog: false })];
      f.forEach((s) => (s.position.set(k * 13.7, 2.5, z), court.add(s)));
      flames.push({ f, a: rnd(0, 9) });
    }
  scene.add(court);
  scene.fog = new THREE.FogExp2(place.fog, place.snow ? 0.017 : 0.0105);
  moon.color.set(place.moon);
  moon.intensity = place.power;
  fires.forEach((l) => (l.power0 = 95 * place.warm));
}

// ---------------------------------------------------------------- symbols of the pieces, for the map and above the heads
const DRAWN = {
  [P]: (x) => (x.arc(50, 31, 15, 0, 7), x.closePath(), x.moveTo(30, 76), x.quadraticCurveTo(44, 62, 41, 47), x.lineTo(59, 47), x.quadraticCurveTo(56, 62, 70, 76), x.closePath()),
  [N]: (x) => (x.moveTo(32, 76), x.quadraticCurveTo(33, 58, 47, 49), x.lineTo(35, 54), x.lineTo(24, 47), x.quadraticCurveTo(29, 30, 45, 22), x.lineTo(48, 12), x.lineTo(56, 21), x.quadraticCurveTo(77, 32, 72, 76), x.closePath()),
  [B]: (x) => (x.arc(50, 15, 6, 0, 7), x.closePath(), x.moveTo(50, 20), x.quadraticCurveTo(76, 42, 60, 60), x.lineTo(68, 76), x.lineTo(32, 76), x.lineTo(40, 60), x.quadraticCurveTo(24, 42, 50, 20)),
  [R]: (x) => (x.moveTo(28, 18), x.lineTo(39, 18), x.lineTo(39, 26), x.lineTo(45, 26), x.lineTo(45, 18), x.lineTo(55, 18), x.lineTo(55, 26), x.lineTo(61, 26), x.lineTo(61, 18), x.lineTo(72, 18), x.lineTo(72, 36), x.lineTo(63, 42), x.lineTo(67, 76), x.lineTo(33, 76), x.lineTo(37, 42), x.lineTo(28, 36), x.closePath()),
  [Q]: (x) => (x.moveTo(33, 76), x.lineTo(20, 30), x.lineTo(35, 48), x.lineTo(37, 20), x.lineTo(50, 45), x.lineTo(63, 20), x.lineTo(65, 48), x.lineTo(80, 30), x.lineTo(67, 76), x.closePath()),
  [K]: (x) => (x.moveTo(45, 9), x.lineTo(55, 9), x.lineTo(55, 16), x.lineTo(63, 16), x.lineTo(63, 25), x.lineTo(55, 25), x.lineTo(55, 34), x.quadraticCurveTo(84, 28, 78, 52), x.lineTo(68, 76), x.lineTo(32, 76), x.lineTo(22, 52), x.quadraticCurveTo(16, 28, 45, 34), x.lineTo(45, 25), x.lineTo(37, 25), x.lineTo(37, 16), x.lineTo(45, 16), x.closePath()),
};
function symbol(x, k, dark, left, top, size) {
  x.save();
  x.translate(left, top);
  x.scale(size / 100, size / 100);
  x.beginPath();
  DRAWN[k](x);
  x.rect(26, 80, 48, 10);
  x.lineJoin = 'round';
  x.lineWidth = 11;
  x.strokeStyle = dark ? '#e6c9b4' : '#15120f';
  x.stroke();
  x.fillStyle = dark ? '#5e1c1a' : '#efe6d2';
  x.fill();
  x.restore();
}
const marks = [0, 1].map((d) => [0, P, N, B, R, Q, K].map((k) => k && X.texture(X.canvas(96, 96, (x) => symbol(x, k, d, 4, 2, 88)), { color: true }))),
  icons = {},
  icon = (k, d) => (icons[k * 2 + d] ??= X.canvas(96, 96, (x) => symbol(x, k, d, 4, 2, 88)).toDataURL());

const middle = V(0, 0, 0);
/** A fighter on the board. */
class Body {
  constructor(p, s) {
    this.kind = kind(p);
    this.side = side(p);
    this.sq = s;
    const n = (s & 7) + (s >> 3) * 3;
    this.mesh = M.fighter(this.kind, TEAM[this.side], n);
    this.mesh.rotation.order = 'YXZ';
    this.mesh.material.userData.rim.value.copy(RIM[this.side]);
    [this.x, this.z] = spot(s);
    this.y = 0;
    this.home = this.side ? PI : 0;
    this.yaw = this.home;
    this.face = this.yaw;
    this.a = rnd(0, 9);
    this.pose = STAND[this.kind];
    this.rate = 9;
    this.going = 0; // how fast the legs walk
    this.steps = 0;
    this.drop = 0;
    this.twist = 0; // round the own axis, on top of the direction
    this.tilt = 0; // -1.5 lies on the back, 1.5 on the face
    this.flat = 1; // how much of the height is left
    this.hop = 0; // jumps for joy
    this.now = Object.fromEntries(M.BONES.map((b) => [b, [...(this.pose[b] || [0, 0, 0])]]));
    this.tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: marks[this.side][this.kind], transparent: true, depthWrite: false, fog: false }));
    this.tag.scale.setScalar(0.42);
    scene.add(this.mesh, this.tag);
  }
  gone() {
    scene.remove(this.mesh, this.tag);
    this.mesh.material.dispose();
    this.mesh.skeleton.dispose();
  }
  strike(name, rate = 16) {
    this.pose = POSE[name] ? { ...STAND[this.kind], ...POSE[name] } : STAND[this.kind];
    this.rate = rate;
  }
  /** The height of the eyes. A little above the real ones, to see more of the board. */
  get eye() {
    return this.kind === R ? 1.98 : 1.82;
  }
  hand(left, along = 0, ahead = 0) {
    const b = this.mesh.userData.bones[left ? 'LP' : 'RP'];
    b.updateWorldMatrix(true, false);
    return b.localToWorld(V(0, -ahead, along));
  }
  step(dt) {
    const { bones, size } = this.mesh.userData,
      k = 1 - Math.exp(-dt * this.rate),
      w = this.going,
      s = Math.sin(this.steps),
      breath = Math.sin(clock * 1.7 + this.a);
    this.yaw += turnTo(this.yaw, this.face) * (1 - Math.exp(-dt * 11));
    for (const b in bones) {
      const n = this.now[b],
        t = this.pose[b];
      for (let i = 0; i < 3; i++) n[i] += ((t ? t[i] : 0) - n[i]) * k;
      let [x, y, z] = n;
      if (b === 'torso') (x += breath * 0.018 + w * 0.14), (y += s * w * 0.12);
      if (b === 'head') (x -= breath * 0.012), (y += Math.sin(clock * 0.5 + this.a * 3) * 0.16);
      if (b === 'RU' || b === 'LU') x += breath * 0.025 + s * w * (b === 'RU' ? -0.3 : 0.3);
      if (b === 'RT') x = x * (1 - w) + s * w * 0.75;
      if (b === 'LT') x = x * (1 - w) - s * w * 0.75;
      if (b === 'RC') x = x * (1 - w) + w * Math.max(0.1, Math.cos(this.steps) * 1.1);
      if (b === 'LC') x = x * (1 - w) + w * Math.max(0.1, -Math.cos(this.steps) * 1.1);
      bones[b].rotation.set(x, y, z);
    }
    this.drop += ((this.pose.drop || 0) - this.drop) * k;
    bones.hips.position.y = bones.hips.userData.y - this.drop * size - Math.abs(s) * w * 0.035;
    const { mesh, tilt, flat } = this,
      hop = this.hop ? Math.max(0, Math.sin(clock * 6.5 + this.a * 3)) * 0.3 * this.hop : 0;
    mesh.rotation.set(tilt, this.yaw + this.twist, 0);
    mesh.scale.set(1 + (1 - flat) * 0.7, flat, 1 + (1 - flat) * 0.7);
    mesh.position.set(this.x, this.y + hop, this.z);
    if (tilt) {
      // They turn around their middle, and end flat on the ground.
      const h = 0.95 * size,
        low = clamp(Math.abs(tilt) / 1.5, 0, 1);
      mesh.position.y += h + (0.17 - h) * low;
      mesh.position.sub(middle.set(0, h, 0).applyEuler(mesh.rotation));
    }
    this.tag.position.set(this.x, this.y + (this.kind === R ? 2.5 : 2.36), this.z);
  }
}

// ---------------------------------------------------------------- the player's own hands, held in front of the camera
const VIEW = {
    // right hand, left hand: place and angles, seen from the eyes
    [P]: { R: [0.115, -0.2, -0.45, 0.35, 0.15, 0.2], L: [-0.115, -0.17, -0.52, 0.35, -0.15, -0.2] },
    [N]: { R: [0.13, -0.27, -0.48, -0.35, 0, 0.12], L: [-0.2, -0.38, -0.45, 0, -0.2, -0.2] },
    [B]: { R: [0.13, -0.25, -0.5, -0.14, 0, 0.11], L: [-0.2, -0.38, -0.45, 0, -0.2, -0.2] },
    [R]: { R: [0.15, -0.26, -0.5, -0.3, 0, 0.16], L: [0.1, -0.42, -0.42, -0.3, 0, 0.16] },
    [Q]: { R: [0.12, -0.21, -0.46, 0.08, 0.06, 0], L: [-0.12, -0.21, -0.46, 0.08, -0.06, 0] },
    [K]: { R: [0.19, -0.36, -0.45, 0, 0.2, 0.2], L: [-0.13, -0.27, -0.5, -0.2, 0, -0.08] },
  },
  ARMED = { [P]: [], [N]: ['sword'], [B]: ['staff'], [R]: ['hammer'], [Q]: ['pistol', 'pistol'], [K]: [null, 'scepter'] },
  BOOT = [0.05, -1.2, -0.3, -0.4, 0, 0],
  FORWARD = V(0, 0, 1);

// ---------------------------------------------------------------- a pair of eyes
/** What one player sees: a camera, hands, a map and marks. Split screen has two of them. */
class View {
  constructor(i) {
    this.i = i;
    this.el = i ? $('h0').cloneNode(true) : $('h0');
    if (i) {
      this.el.id = 'h1';
      $('h0').after(this.el);
    }
    this.pen = this.q('map').getContext('2d');
    this.camera = new THREE.PerspectiveCamera(72, 1, 0.06, 200);
    this.camera.rotation.order = 'YXZ';
    this.eyes = new THREE.Group();
    this.camera.add(this.eyes);
    scene.add(this.camera);
    this.sets = {};
    this.look = { yaw: 0, pitch: -0.2 };
    this.cam = { p: V(0, 9, -19), yaw: 0, pitch: -0.4, roll: 0, rate: 7 };
    this.drag = { id: null };
    this.w = this.h = 1;
    this.y = 0; // from the top of the screen
    this.flip = false; // upside down, for someone who sits opposite
    this.reset();
  }
  q(name) {
    return this.el.getElementsByClassName(name)[0];
  }
  reset() {
    this.hero = null; // whose eyes these are
    this.last = null; // the last fighter chosen by the player
    this.mine = null; // the hands in use
    this.goals = []; // allowed moves of the hero
    this.wish = -1; // the square of a hint
    this.shot = null; // a camera that is nobody's eyes
    this.watch = null; // someone to look at
    this.big = false; // the map
    this.fallen = this.fade = this.red = this.kick = 0;
    this.bob = { x: 0, y: 0 };
    this.el.classList.remove('grey');
  }
  /** These hands for this kind of fighter. */
  arm(k, team) {
    const key = k * 2 + team;
    if (!this.sets[key]) {
      const g = new THREE.Group(),
        m = M.skin(TEAM[team]),
        set = { g, m, now: {}, want: VIEW[k], rate: 9, kind: k };
      m.userData.rim.value.set('#1c2230');
      m.transparent = true; // drawn after the marks on the ground
      for (const s of ['R', 'L']) {
        const h = M.hand(k, s === 'L', ARMED[k][s === 'L' ? 1 : 0]);
        h.traverse((o) => o.isMesh && ((o.material = m), (o.renderOrder = 9)));
        // Long weapons are held lower, so that their heads can be seen.
        const prop = h.children[2];
        if (prop && k === B) prop.position.y = -0.62;
        if (prop && k === R) (prop.position.y = -0.22), prop.scale.setScalar(0.54);
        if (prop && k === N) prop.position.y = -0.03;
        set[s] = h;
        set.now[s] = [...VIEW[k][s]];
        g.add(h);
      }
      if (k === K) {
        set.boot = M.boot();
        set.boot.material = m;
        set.boot.renderOrder = 9;
        g.add(set.boot);
        set.now.F = [...BOOT];
      }
      this.eyes.add(g);
      this.sets[key] = set;
    }
    this.mine = this.sets[key];
    this.mine.want = VIEW[k];
  }
  drawHands(dt) {
    const { mine, bob } = this;
    for (const k in this.sets) this.sets[k].g.visible = this.sets[k] === mine;
    if (!mine) return;
    const e = 1 - Math.exp(-dt * mine.rate);
    for (const s of ['R', 'L']) {
      const n = mine.now[s],
        t = mine.want[s],
        h = mine[s];
      for (let i = 0; i < 6; i++) n[i] += (t[i] - n[i]) * e;
      h.position.set(n[0] + bob.x, n[1] + 0.055 + bob.y + Math.sin(clock * 1.7) * 0.004, n[2]);
      h.rotation.set(n[3], n[4], n[5]);
      h.updateMatrix();
      // The arm points from the wrist to an elbow below the camera.
      const { arm } = h.userData;
      elbow.set(s === 'R' ? 0.27 : -0.27, -0.56, 0.02).applyMatrix4(h.matrix.clone().invert()).sub(arm.position).normalize();
      if (elbow.z < 0.35) elbow.setZ(0).normalize().multiplyScalar(0.94).setZ(0.35);
      arm.quaternion.setFromUnitVectors(FORWARD, elbow);
    }
    if (mine.boot) {
      const n = mine.now.F,
        t = mine.want.F || BOOT;
      for (let i = 0; i < 6; i++) n[i] += (t[i] - n[i]) * e;
      mine.boot.position.set(n[0], n[1], n[2]);
      mine.boot.rotation.set(n[3], n[4], n[5]);
    }
  }
  /** Something held in a hand, in the world. */
  tip(o) {
    this.camera.updateMatrixWorld();
    return this.camera.localToWorld(V(...o));
  }
  /** Where a point of the world is in this part of the screen. */
  place(x, y, z) {
    S3.set(x, y, z).project(this.camera);
    return [(S3.x * 0.5 + 0.5) * this.w, (-S3.y * 0.5 + 0.5) * this.h];
  }
  /** A point of the screen, as this player sees it. */
  local(x, y) {
    y -= this.y;
    return this.flip ? [this.w - x, this.h - y] : [x, y];
  }
  /** Stops being anybody's eyes and looks at `at` from `p`. `move(t, shot)` can change both. */
  film(p, at, move, { rate = 9, cut = true } = {}) {
    this.shot = { p, at, move, rate, t: 0, cut };
  }
  shout(text, small = '') {
    const b = this.q('banner');
    b.className = 'banner outlined';
    b.textContent = text;
    if (small) b.append(Object.assign(document.createElement('small'), { textContent: small }));
    void b.offsetWidth;
    b.classList.add('go');
  }
  pop(text, x, y, cls = '') {
    const el = document.createElement('div'),
      box = this.q('pops');
    el.className = `pop ${cls}`;
    el.textContent = text;
    el.style.left = `${clamp(x, 95, this.w - 95)}px`;
    el.style.top = `${clamp(y, split ? 60 : 110, this.h - (split ? 90 : 260))}px`;
    box.append(el);
    el.addEventListener('animationend', () => el.remove());
    while (box.children.length > 4) box.firstChild.remove();
  }
}
const elbow = V(0, 0, 0),
  S3 = V(0, 0, 0);
let duel = false, // two players
  split = false; // each with a part of the screen
const views = [new View(0), new View(1)],
  live = () => (split ? views : [views[0]]),
  /** The players who look through the eyes of this fighter right now. */
  seers = (b) => live().filter((v) => v.hero === b && !v.shot),
  /** Moves the hands of this fighter, if a player sees them: only the ones named, the others go back. */
  show = (b, o, rate = 18) => {
    for (const v of seers(b)) if (v.mine) (v.mine.want = { ...VIEW[b.kind], ...o }), (v.mine.rate = rate);
  },
  /** Turns a hand all the way round. */
  twirl = (b, s, axis, turns = 1) => {
    for (const v of seers(b)) if (v.mine) v.mine.now[s][axis] -= turns * 2 * PI;
  };

// ---------------------------------------------------------------- sparks, smoke, lightning
const bits = [],
  T3 = new THREE.Object3D(),
  tint = new THREE.Color(),
  sparks = new THREE.InstancedMesh(new THREE.TetrahedronGeometry(0.035, 0), new THREE.MeshBasicMaterial({ toneMapped: false }), MANY);
sparks.frustumCulled = false;
for (let i = 0; i < MANY; i++) sparks.setColorAt(i, tint.set('#fff'));
scene.add(sparks);
function burst(at, n, { color = ['#ffb14a', '#ff7a1e', '#ffe6a8'], power = 3, up = 2.4, size = 1, life = 0.9, fall = 9 } = {}) {
  for (let i = 0; i < n; i++) {
    if (bits.length >= MANY) bits.shift();
    const a = rnd(0, 6.28),
      l = rnd(0.2, 1) * power;
    bits.push({ p: at.clone(), v: V(Math.cos(a) * l, rnd(0.1, 1) * up, Math.sin(a) * l), s: rnd(0.5, 1.5) * size, c: color[i % color.length], t: 0, life: life * rnd(0.6, 1.3), fall });
  }
}
const puffs = [];
function puff(at, color = '#6a6258', size = 0.5, { life = 0.9, rise = 0.7, add = false, grow = 1.6 } = {}) {
  const s = glow(color, size, add ? {} : { blending: THREE.NormalBlending, opacity: 0.55 });
  s.position.copy(at);
  s.userData = { t: 0, life, rise, size, grow, o: s.material.opacity };
  scene.add(s);
  puffs.push(s);
}
const bolt = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.03, 0.03, 1, 5), new THREE.MeshBasicMaterial({ color: '#bfe2ff', toneMapped: false }), 40);
bolt.frustumCulled = false;
bolt.visible = false;
scene.add(bolt);
let zap = null,
  light = 0;
function flare(at, color, power) {
  flash.position.copy(at);
  flash.color.set(color);
  light = power;
}
function drawEffects(dt) {
  sparks.count = bits.length;
  for (let i = bits.length - 1; i >= 0; i--) {
    const b = bits[i];
    b.t += dt;
    if (b.t > b.life) {
      bits.splice(i, 1);
      continue;
    }
    b.v.y -= b.fall * dt;
    b.p.addScaledVector(b.v, dt);
    if (b.p.y < 0.03) (b.p.y = 0.03), (b.v.y *= -0.35), (b.v.x *= 0.6), (b.v.z *= 0.6);
  }
  sparks.count = bits.length;
  bits.forEach((b, i) => {
    T3.position.copy(b.p);
    T3.rotation.set(b.t * 9, b.t * 7 + i, 0);
    T3.scale.setScalar(b.s * (1 - (b.t / b.life) ** 2));
    T3.updateMatrix();
    sparks.setMatrixAt(i, T3.matrix);
    sparks.setColorAt(i, tint.set(b.c));
  });
  sparks.instanceMatrix.needsUpdate = true;
  sparks.instanceColor.needsUpdate = true;
  for (let i = puffs.length - 1; i >= 0; i--) {
    const s = puffs[i],
      u = s.userData;
    u.t += dt;
    s.position.y += u.rise * dt;
    s.scale.setScalar(u.size * (1 + (u.t / u.life) * u.grow));
    s.material.opacity = u.o * (1 - u.t / u.life);
    if (u.t > u.life) {
      scene.remove(s);
      s.material.dispose();
      puffs.splice(i, 1);
    }
  }
  bolt.visible = !!zap;
  if (zap) {
    // A new crooked way on every picture.
    let n = 0;
    const [a, b] = zap;
    for (const w of [0.28, 0.5, 0.8]) {
      let last = a.clone();
      const len = w === 0.8 ? 0.6 : 1;
      for (let i = 1; i <= 13; i++) {
        const p = a.clone().lerp(b, (i / 13) * len),
          off = i === 13 && len === 1 ? 0 : w * 0.5 * Math.min(1, i / 5);
        p.add(V(rnd(-off, off), rnd(-off, off), rnd(-off, off)));
        const d = p.clone().sub(last);
        T3.position.copy(last).addScaledVector(d, 0.5);
        T3.quaternion.setFromUnitVectors(V(0, 1, 0), d.clone().normalize());
        // Equally thick on the screen, near or far.
        const wide = clamp(Math.min(...live().map((v) => p.distanceTo(v.camera.position))) * 0.16, 0.12, 1.8) * (w === 0.28 ? 1 : 0.45);
        T3.scale.set(wide, d.length(), wide);
        T3.updateMatrix();
        bolt.setMatrixAt(n++, T3.matrix);
        last = p;
      }
    }
    bolt.count = n;
    bolt.instanceMatrix.needsUpdate = true;
  }
  light *= Math.exp(-dt * 11);
  flash.intensity = light;
}

/** A ring that runs over the ground. */
const rings = [],
  ringShape = new THREE.RingGeometry(0.8, 1, 40).rotateX(-PI / 2);
function ring(x, z, color = '#e8d8b8', far = 3.2, y = 0.06) {
  const m = new THREE.Mesh(ringShape, new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  m.position.set(x, y, z);
  m.userData = { t: 0, far };
  scene.add(m);
  rings.push(m);
}
/** Broken or burnt stone. It stays for a while. */
const crackMap = X.texture(X.canvas(256, 256, (x) => {
    const line = (px, py, a, w, n) => {
      if (n < 1 || w < 0.7) return;
      const l = rnd(9, 20),
        qx = px + Math.cos(a) * l,
        qy = py + Math.sin(a) * l;
      x.lineWidth = w;
      x.beginPath();
      x.moveTo(px, py);
      x.lineTo(qx, qy);
      x.stroke();
      line(qx, qy, a + rnd(-0.6, 0.6), w * 0.82, n - 1);
      if (Math.random() < 0.4) line(qx, qy, a + rnd(-1.3, 1.3), w * 0.55, n - 2);
    };
    const g = x.createRadialGradient(128, 128, 4, 128, 128, 100);
    g.addColorStop(0, 'rgba(6,5,4,.85)');
    g.addColorStop(0.5, 'rgba(6,5,4,.3)');
    g.addColorStop(1, 'rgba(6,5,4,0)');
    x.fillStyle = g;
    x.fillRect(0, 0, 256, 256);
    x.strokeStyle = 'rgba(5,4,3,.95)';
    x.lineCap = 'round';
    for (let i = 0; i < 11; i++) line(128, 128, (i / 11) * 6.28 + rnd(-0.2, 0.2), 6, 9);
  }), { color: true }),
  scars = [];
function scar(x, z, size = 3) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ map: crackMap, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
  m.position.set(x, 0.02 + scars.length * 0.0015, z);
  m.rotation.y = rnd(0, 6);
  m.userData.t = 0;
  scene.add(m);
  scars.push(m);
  if (scars.length > 6) drop(scars, 0);
}
/** Hats, weapons and bullets that fly about by themselves. */
const things = [];
function toss(m, v, w, o = {}) {
  scene.add(m);
  const t = { m, v, w, t: 0, life: 2.6, fall: 10, r: 0.07, hits: 0, ...o };
  things.push(t);
  return t;
}
const stoneSkin = new THREE.MeshStandardMaterial({ color: '#5f574d', roughness: 0.95 }),
  rock = new THREE.DodecahedronGeometry(0.16, 0),
  bulletShape = M.merge([M.part(new THREE.SphereGeometry(0.035, 12, 8), '#e0b860', { metal: 0.8 }), M.part(new THREE.CylinderGeometry(0.035, 0.035, 0.07, 12), '#b88a3a', { metal: 0.8, rotate: [PI / 2, 0, 0], at: [0, 0, -0.035] })]);
function rocks(x, z, n, up = 5) {
  for (let i = 0; i < n; i++) {
    const m = new THREE.Mesh(rock, stoneSkin),
      a = rnd(0, 6.28);
    m.scale.setScalar(rnd(0.4, 1.4));
    m.position.set(x + Math.cos(a) * 0.5, 0.1, z + Math.sin(a) * 0.5);
    m.castShadow = true;
    toss(m, V(Math.cos(a) * rnd(0.6, 2.4), rnd(0.5, 1) * up, Math.sin(a) * rnd(0.6, 2.4)), V(rnd(-8, 8), rnd(-8, 8), 0), { life: rnd(1.2, 1.8), shared: true });
  }
}
function drop(list, i) {
  const m = list[i].m || list[i];
  scene.remove(m);
  if (!list[i].shared) m.material.dispose();
  list.splice(i, 1);
}
/** Rockets behind the walls, for a winner. */
const rockets = [];
let party = 0, // fireworks left
  partyColors = ['#ffd98a'];
function firework(at, color) {
  sound.play.boom();
  puff(at, color, 5, { add: true, life: 0.5, rise: 0, grow: 0.8 });
  flare(V(at.x * 0.5, 8, at.z * 0.5), color, 380);
  for (let i = 0; i < 46; i++) {
    if (bits.length >= MANY) bits.shift();
    const v = V(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).normalize().multiplyScalar(rnd(5.5, 7.5));
    bits.push({ p: at.clone(), v, s: rnd(3, 5.5), c: i % 4 ? color : '#fff4d8', t: 0, life: rnd(1.1, 1.8), fall: 3.2 });
  }
}
function drawThings(dt) {
  for (let i = rings.length - 1; i >= 0; i--) {
    const m = rings[i],
      k = (m.userData.t += dt * 2.1);
    if (k >= 1) {
      drop(rings, i);
      continue;
    }
    m.scale.setScalar(0.3 + m.userData.far * (1 - (1 - k) ** 3));
    m.material.opacity = (1 - k) * 0.8;
  }
  for (let i = scars.length - 1; i >= 0; i--) {
    const t = (scars[i].userData.t += dt);
    scars[i].material.opacity = clamp((26 - t) / 3, 0, 0.9);
    if (t > 26) drop(scars, i);
  }
  for (let i = things.length - 1; i >= 0; i--) {
    const t = things[i],
      { m, v, w } = t;
    t.t += dt;
    if (t.t > t.life) {
      drop(things, i);
      continue;
    }
    if (!t.rest) {
      v.y -= t.fall * dt;
      m.position.addScaledVector(v, dt);
      spinner.set(w.x * dt, w.y * dt, w.z * dt);
      m.quaternion.premultiply(spinQ.setFromEuler(spinner));
      if (m.position.y < t.r && v.y < 0) {
        m.position.y = t.r;
        t.hits++;
        if (t.metal && v.y < -0.8) sound.play.clink(Math.min(0.14, -v.y * 0.025));
        v.y *= -0.42;
        v.x *= 0.62;
        v.z *= 0.62;
        w.multiplyScalar(0.62);
        if (Math.abs(v.y) < 0.7) (v.y = 0), (t.rest = !t.roll);
      }
    }
    if (t.life - t.t < 0.4) m.scale.multiplyScalar(Math.exp(-dt * 7));
  }
  if (party > 0 && Math.random() < dt * 2.6) {
    party--;
    const a = rnd(0, 6.28),
      m = glow('#ffe0a0', 0.6, { fog: false });
    m.position.set(Math.cos(a) * 27, 6, Math.sin(a) * 27);
    scene.add(m);
    rockets.push({ m, up: rnd(13, 21), c: partyColors[party % partyColors.length] });
    sound.play.rocket();
  }
  for (let i = rockets.length - 1; i >= 0; i--) {
    const { m, up, c } = rockets[i];
    m.position.y += dt * 17;
    if (Math.random() < 0.7) burst(m.position, 1, { power: 0.4, up: 0.2, size: 1.6, life: 0.5, fall: 1 });
    if (m.position.y > up) {
      firework(m.position, c);
      drop(rockets, i);
    }
  }
}
const spinner = new THREE.Euler(),
  spinQ = new THREE.Quaternion();

// ---------------------------------------------------------------- the match
let board = new C.Board(),
  on = {}, // the fighters by square
  dying = [],
  script = null, // what is happening right now
  brain = null, // the thinking opponent
  thought = 0,
  answer = null, // what it has decided
  rival = 0,
  taken = [], // every capture: [prey, side, by]
  asked = 0,
  promotion = [],
  freeze = 0, // the short stop when a blow lands
  gloom = 0, // darkness before a thunderbolt
  crown = null; // of the fallen king
const me = (v = views[0]) => (split ? v.i : duel ? board.turn : 0),
  myTurn = (v = views[0]) => mode === 'play' && !script && (split ? board.turn === v.i : duel || board.turn === 0);
function clear() {
  for (const s in on) on[s].gone();
  dying.forEach((d) => d.body.gone());
  for (const l of [things, rings, scars, rockets]) while (l.length) drop(l, 0);
  on = {};
  dying = [];
  script = brain = zap = crown = null;
  party = gloom = freeze = slow = 0;
  views.forEach((v) => v.reset());
  court?.traverse((o) => o.userData.flag !== undefined && (o.material.userData.gone.value = 0));
}
function setUp() {
  clear();
  for (let s = 0; s < 64; s++) if (board.at[s]) on[s] = new Body(board.at[s], s);
}
/** `two`: null against a rival, 'pass' or 'split' for two players. */
function begin(two, index, moves = []) {
  sound.unlock();
  duel = !!two;
  split = two === 'split';
  rival = index;
  build(two ? 0 : RIVALS[index].place);
  board = new C.Board();
  taken = [];
  for (const m of moves) {
    note(m);
    board.make(m);
  }
  setUp();
  mode = 'play';
  asked = moves.length || duel ? 9 : 0;
  joy = 1;
  for (const v of live()) {
    v.fade = 1;
    become(v, first(v), true);
    if (!moves.length) v.shout('Fight!', split ? `You lead the ${v.i ? 'dark' : 'light'} army` : '');
  }
  screen();
  send('start');
  if (!myTurn() && !split) reply();
}
/** Remembers what a move takes, for the prize. */
function note(m) {
  const prey = mark(m) === 2 ? P : kind(board.at[to(m)]);
  if (prey) taken.push([prey, board.turn, kind(board.at[from(m)]), board.past.length]);
}
/** Someone who can do something: the last one chosen, or the best placed. */
function first(v) {
  const w = me(v);
  // Whoever has to wait can be anybody.
  if (w !== board.turn) return v.last && on[v.last.sq] === v.last ? v.last : on[w ? 51 : 11] || on[board.kings[w]];
  const l = board.moves(),
    count = {};
  for (const m of l) count[from(m)] = (count[from(m)] || 0) + 1;
  if (v.last && on[v.last.sq] === v.last && v.last.side === w && count[v.last.sq]) return v.last;
  if (board.past.length < 2) return on[w ? 51 : 12] || on[l.length ? from(l[0]) : board.kings[w]];
  const s = Object.keys(count).sort((a, b) => count[b] - count[a])[0];
  return on[s ?? board.kings[w]];
}
/** Looks through the eyes of this fighter. */
function become(v, b, quick) {
  if (!b) return;
  const same = v.hero === b && !quick && !v.shot;
  v.hero = b;
  v.shot = v.watch = null;
  v.fallen = 0;
  v.el.classList.remove('grey');
  if (b.side === me(v)) v.last = b;
  v.look.yaw = b.face = outlook(b);
  v.look.pitch = -0.21;
  v.arm(b.kind, b.side);
  if (!same) for (const s of ['R', 'L']) v.mine.now[s] = [...VIEW[b.kind][s]].map((x, i) => (i === 1 ? x - 0.35 : x));
  if (quick) {
    v.cam.p.set(b.x, b.eye, b.z);
    v.cam.yaw = v.look.yaw;
    v.cam.pitch = v.look.pitch;
    v.cam.roll = 0;
    v.cam.rate = 7;
  } else if (same) v.cam.rate = 6;
  else {
    // The soul flies over.
    v.cam.rate = 1.6;
    sound.play.soul();
  }
  v.wish = -1;
  choose(v);
}
/** Where to look first: ahead, but not at the wall behind the enemy. */
function outlook(b) {
  const row = b.side ? 7 - (b.sq >> 3) : b.sq >> 3;
  if (row < 5) return b.home;
  let x = 0,
    z = 0;
  for (const m of board.moves())
    if (from(m) === b.sq) {
      const [u, w] = spot(to(m)),
        k = board.at[to(m)] ? 6 : 1;
      x += (u - b.x) * k;
      z += (w - b.z) * k;
    }
  if (Math.hypot(x, z) < 1) [x, z] = [-b.x, -b.z];
  return Math.atan2(x, z);
}
function choose(v) {
  v.goals = myTurn(v) && v.hero ? board.moves().filter((m) => from(m) === v.hero.sq) : [];
  drawMap(v);
  screen();
}
/** May this player change bodies? In split screen also while the other one thinks. */
const free = (v) => mode === 'play' && !script && (split || myTurn(v));
/** The next or previous fighter that can move. */
function other(v, d) {
  if (!free(v)) return;
  const l = myTurn(v) ? [...new Set(board.moves().map(from))] : Object.keys(on).map(Number).filter((s) => on[s].side === me(v));
  l.sort((a, b) => a - b);
  const i = l.indexOf(v.hero?.sq);
  become(v, on[l[(i + d + l.length) % l.length]]);
  asked = Math.max(asked, 2);
}
function go(v, m) {
  if (!myTurn(v)) return;
  if (promo(m)) {
    promotion = v.goals.filter((x) => to(x) === to(m));
    mode = 'promo';
    return screen();
  }
  perform(m);
}
function perform(m) {
  hurry = false;
  asked++;
  live().forEach((v) => Object.assign(v, { goals: [], big: false, wish: -1 }));
  const words = praise(m);
  note(m);
  const prey = mark(m) === 2 ? to(m) - (board.turn ? -8 : 8) : to(m);
  board.make(m);
  if (!duel) {
    career.s.game = { rival, moves: board.past.map((p) => p[0]) };
    store();
  }
  script = act(m, prey, words);
  live().forEach(drawMap);
  screen();
}
/** A few extra words for a special capture. */
function praise(m) {
  const at = board.past.length,
    who = board.turn,
    prey = mark(m) === 2 ? P : kind(board.at[to(m)]);
  if (!prey) return '';
  const by = kind(board.at[from(m)]),
    own = taken.filter((t) => t[1] === who),
    last = taken.at(-1);
  let row = 1;
  for (let i = own.length - 1; i >= 0 && own[i][3] === at - row * 2; i--) row++;
  if (row > 1) return `${row} in a row!`;
  if (!taken.length) return 'First strike!';
  if (last[1] !== who && last[3] === at - 1 && to(board.past.at(-1)[0]) === to(m)) return 'Revenge!';
  if (C.VALUE[prey] >= C.VALUE[by] * 1.6 && by !== K) return 'Giant slayer!';
  return prey === Q ? 'The queen is down!' : '';
}
function reply() {
  if (mode !== 'play' || duel || board.turn === 0) return;
  brain = C.think(board, RIVALS[rival].brain);
  thought = 0;
  answer = null;
}
/** After every move. */
function settle() {
  script = null;
  hurry = false;
  const end = board.end();
  if (end) return finale(end);
  const check = board.check();
  if (check) {
    for (const v of live()) v.shout('Check!', me(v) === board.turn ? 'Your king is in danger' : '');
    sound.play.check();
    buzz(true);
  } else if (duel && !split) views[0].shout(board.turn ? 'Dark army' : 'Light army', 'Pass the phone');
  for (const v of live()) {
    if (duel && !split) v.last = null;
    if (split || duel || board.turn === 0) become(v, first(v));
    else choose(v);
  }
  if (!duel && board.turn) reply();
}

// ---------------------------------------------------------------- scripts: every yield waits for the next picture and returns its time
function* wait(s) {
  while (s > 0) s -= yield;
}
function* both(...l) {
  const run = l.map((g) => (g.next(), g));
  while (run.length) {
    const dt = yield;
    for (const g of [...run]) if (g.next(dt).done) run.splice(run.indexOf(g), 1);
  }
}
/** Calls `f` with 0 to 1 for a while. */
function* over(time, f) {
  for (let t = 0; t < time; ) {
    t += yield;
    f(clamp(t / time, 0, 1));
  }
}
/** Turns to a place, with the eyes too. */
function* turn(b, x, z, time = 0.28) {
  if (Math.hypot(x - b.x, z - b.z) < 0.05) return;
  const yaw = Math.atan2(x - b.x, z - b.z),
    l = seers(b).map((v) => [v, v.look.yaw, turnTo(v.look.yaw, yaw), v.look.pitch]);
  b.face = yaw;
  if (!l.length) return yield* wait(time * 0.6);
  yield* over(time, (t) => {
    for (const [v, y, d, p] of l) {
      v.look.yaw = y + d * ease(t);
      v.look.pitch = p + (-0.1 - p) * ease(t);
    }
  });
}
function* walk(b, x, z, speed = 4.6, leap = 0) {
  const x0 = b.x,
    z0 = b.z,
    far = Math.hypot(x - x0, z - z0);
  if (far < 0.05) return;
  const time = clamp(far / speed, 0.3, 2.3);
  let foot = 0;
  yield* over(time, (k) => {
    const e = leap ? k : k < 0.12 ? (k * k) / 0.2256 : k > 0.88 ? 1 - ((1 - k) * (1 - k)) / 0.2256 : (k - 0.06) / 0.88;
    b.x = x0 + (x - x0) * e;
    b.z = z0 + (z - z0) * e;
    b.y = leap * 4 * k * (1 - k);
    b.going = leap ? 0.15 : Math.min(1, Math.min(k, 1 - k) * 9);
    b.steps = far * e * 2.5;
    if (!leap)
      for (const v of seers(b)) {
        v.bob.x = Math.sin(b.steps) * 0.012 * b.going;
        v.bob.y = -Math.abs(Math.cos(b.steps)) * 0.014 * b.going;
      }
    const f = Math.floor(b.steps / PI);
    if (f !== foot && !leap) {
      foot = f;
      sound.play.step(b.kind === R);
      if (b.kind === R) shake = Math.max(shake, 0.016);
    }
  });
  b.going = b.y = 0;
  live().forEach((v) => (v.bob.x = v.bob.y = 0));
}
/** Someone is hit: sparks, a stagger and a very short stop of the time. */
function hurt(foe, power, { at, pose = 'hurt', stop = 0.05 } = {}) {
  foe.mesh.material.userData.rim.value.copy(RIM[foe.side]).multiplyScalar(0.3);
  foe.strike(pose, 28);
  freeze = Math.max(freeze, stop);
  shake = Math.max(shake, power);
  burst(at || V(foe.x, 1.5 + foe.y, foe.z), 14, { color: ['#ffdf9a', '#ffb14a', '#fff'], power: 2.6, size: 0.7, life: 0.4 });
  puff(at || V(foe.x, 1.5 + foe.y, foe.z), '#ffe2b0', 0.7, { add: true, life: 0.12, rise: 0, grow: 1 });
  buzz(power > 0.05);
  for (const v of seers(foe)) v.red = Math.max(v.red, 0.5);
}
/**
 * The last blow. `how`: push and up are speeds, spin turns round, flips are somersaults,
 * way 1 falls on the face, star flies out of the castle, squash flattens, wait is a delay.
 */
function down(foe, by, how, word = '') {
  const dx = foe.x - by.x,
    dz = foe.z - by.z,
    l = Math.hypot(dx, dz) || 1,
    { push = 3, up = 2.5, wait: pause = 0 } = how,
    king = foe.kind === K,
    // Every second time the camera leaves the eyes, to see the fall from the side.
    side = !how.film && !split && taken.length % 2 === 0 && !king;
  slow = king ? 0.9 : 0.42;
  freeze = 0.09;
  joy = 1;
  sound.play.cheer(king ? 0.9 : 0.5);
  if (!how.keep) foe.face = foe.yaw = Math.atan2(-dx, -dz);
  foe.strike(how.pose || 'limp', 12);
  foe.tag.visible = false;
  const d = { body: foe, v: [(dx / l) * push, up, (dz / l) * push], t: -pause, lie: 0, how, air: Math.max(0.42, (up * 2) / 10) };
  dying.push(d);
  // The hat and the weapons go their own ways.
  if (!how.star)
    for (const [bone, r] of [['hat', king ? 0.05 : 0.09], ['RP', 0.04], ['LP', 0.04]]) {
      const m = M.loosen(foe.mesh, bone);
      if (!m) continue;
      const hat = bone === 'hat',
        t = toss(m, V((dx / l) * push * 0.5 + rnd(-1.2, 1.2), up * 0.5 + rnd(2, 3.4), (dz / l) * push * 0.5 + rnd(-1.2, 1.2)), V(rnd(-9, 9), rnd(-5, 5), rnd(-9, 9)), { r, metal: foe.kind !== B || !hat, life: king && hat ? 60 : 3.2 });
      if (king && hat) (crown = t), (t.fall = 7), t.v.setY(5.5);
    }
  for (const v of seers(foe)) {
    v.fallen = 0.001;
    v.red = 1;
    shake = 0.16;
    if (how.star) v.film(v.cam.p.clone(), V(0, 0, 0), (t, s) => s.p.set(foe.x, foe.y + 1.2, foe.z), { cut: false, rate: 14 });
  }
  for (const v of live())
    if (v.hero !== foe && word) {
      v.kick = 1;
      v.pop(word, v.w * 0.5, v.h * 0.3, 'gold');
      if (v.hero !== by || v.shot) continue;
      if (side) {
        const k = Math.random() < 0.5 ? 1 : -1,
          a = Math.atan2(dx, dz) + (k * PI) / 2,
          c = V((foe.x + by.x) / 2, 1.15, (foe.z + by.z) / 2);
        v.film(V(0, 0, 0), V(0, 0, 0), (t, s) => {
          const w = a - k * t * 0.35;
          s.p.set(c.x + Math.sin(w) * 3.1, 1.25 + t * 0.25, c.z + Math.cos(w) * 3.1);
          s.at.set(c.x + (foe.x - c.x) * 0.6, 1 + foe.y * 0.5, c.z + (foe.z - c.z) * 0.6);
        });
      }
    }
  buzz(true);
}
/** From far away a duel is small: the camera of the attacker goes to the enemy. */
function close(b, foe, { high = 1.1, turn: w = 0.5, dist = 3 } = {}) {
  const [x, z, l] = way(b, foe);
  if (l < 4.5) return;
  const a = Math.atan2(-x, -z);
  for (const v of seers(b))
    v.film(V(0, 0, 0), V(foe.x, 1.2, foe.z), (t, s) => {
      const k = a + w + t * 0.22;
      s.p.set(foe.x + Math.sin(k) * dist, high + t * 0.1, foe.z + Math.cos(k) * dist);
      s.at.set(foe.x, 1.1 + foe.y * 0.75, foe.z);
    });
}
/** A strike of the arm: the body, the hands seen by the player, and the sound of the air. */
function* blow(b, pose, view, time, rate = 30) {
  b.strike(pose, rate);
  show(b, view, rate + 3);
  yield* wait(time);
}
/** Lightning between two points for a while. */
function* thunder(foe, a, time) {
  yield* over(time, (t) => {
    const h = V(foe.x, 1.3 + foe.y, foe.z);
    zap = [a(), h];
    flare(h, '#9fd0ff', 260);
    foe.y = Math.min(0.35, t * 0.5);
    foe.yaw += rnd(-0.05, 0.05);
    burst(h, 3, { color: ['#9fd4ff', '#fff'], power: 3, up: 2, size: 0.6, life: 0.4 });
    for (const v of seers(foe)) v.red = Math.max(v.red, 0.25);
  });
  zap = null;
}
/** The way from one to the other: [x, z, distance]. */
const way = (a, b) => {
  const x = b.x - a.x,
    z = b.z - a.z,
    l = Math.hypot(x, z) || 1;
  return [x / l, z / l, l];
};
const orb = (b) => {
    const [v] = seers(b);
    return v ? v.tip([0.1, 0.16, -0.75]) : b.hand(false, 1.03);
  },
  muzzle = (b, left) => {
    const [v] = seers(b);
    return v ? v.tip([left ? -0.055 : 0.055, -0.04, -1]) : b.hand(left, 0.075, 0.36);
  };
/** The shine of a blade: `tilt` 1 falls to the right, -1 rises. */
function arc(b, foe, tilt = 1) {
  const c = V((b.x + foe.x) / 2, 1.35 + foe.y * 0.7, (b.z + foe.z) / 2),
    a = Math.atan2(foe.x - b.x, foe.z - b.z);
  for (let i = -6; i <= 6; i++) puff(c.clone().add(V(Math.cos(a) * i * -0.13, -i * 0.1 * tilt, Math.sin(a) * i * 0.13)), '#cfe2ff', 0.24, { add: true, life: 0.2, rise: 0, grow: 0.2 });
}
/** One shot of a pistol. */
function bang(b, foe, left, power = 0.06) {
  const p = muzzle(b, left),
    h = V(foe.x, 1.35, foe.z);
  sound.play.shot();
  b.strike(left ? 'bangL' : 'bangR', 34);
  show(b, left ? { L: [-0.06, -0.03, -0.42, 0.7, -0.03, 0], R: [0.1, -0.15, -0.52, 0, 0.06, 0] } : { R: [0.06, -0.03, -0.42, 0.7, 0.03, 0], L: [-0.1, -0.15, -0.52, 0, -0.06, 0] }, 34);
  flare(p, '#ffc070', 200);
  puff(p, '#ffcf7a', 0.55, { add: true, life: 0.12, rise: 0 });
  for (let i = 0; i < 3; i++) puff(p.clone().add(V(rnd(-0.1, 0.1), rnd(0, 0.1), rnd(-0.1, 0.1))), '#8a857c', 0.3, { life: 1.1 });
  for (let i = 1; i < 8; i++) burst(p.clone().lerp(h, i / 8), 1, { color: ['#ffe2a0'], power: 0.1, up: 0.1, size: 0.8, life: 0.16, fall: 0 });
  hurt(foe, power, { at: h, pose: left ? 'hurtL' : 'hurtR', stop: 0.03 });
}
const jab = { L: [-0.02, -0.07, -0.8, 0.1, 0.1, -0.9] },
  cross = { R: [0.02, -0.07, -0.82, 0.1, -0.1, 0.9] };

/** Three ways to win a duel for every kind. `reach` is where they stop in front of the enemy. */
const HOW = {
  [P]: [
    /** Three punches, the last one from below. */
    function* (b, foe) {
      yield* blow(b, 'jab', jab, 0.1);
      sound.play.punch();
      hurt(foe, 0.04, { pose: 'hurtR' });
      yield* wait(0.12);
      yield* blow(b, 'cross', cross, 0.1);
      sound.play.punch();
      hurt(foe, 0.05, { pose: 'hurtL' });
      yield* wait(0.15);
      yield* blow(b, 'dip', { R: [0.14, -0.42, -0.4, 0.8, 0, 0.2] }, 0.24, 16);
      sound.play.whoosh(0.5);
      yield* blow(b, 'upper', { R: [0.01, 0.1, -0.68, 1.1, 0, 0] }, 0.09);
      sound.play.punch(true);
      hurt(foe, 0.1, { at: V(foe.x, 1.6, foe.z) });
      down(foe, b, { push: 1.8, up: 5, flips: 1 }, 'Knockout!');
    },
    /** Ducks, turns all the way round and lets the fist fly. */
    function* (b, foe) {
      yield* blow(b, 'dip', { R: [0.2, -0.36, -0.3, 0.4, 0.6, 0.2], L: [-0.1, -0.3, -0.4, 0.6, 0, 0] }, 0.2, 16);
      sound.play.spin();
      b.strike('hookL', 16);
      let done = 0;
      yield* over(0.32, (t) => {
        const a = ease(t) * 2 * PI;
        b.twist = a;
        for (const v of seers(b)) (v.look.yaw += a - done), (v.cam.yaw += a - done);
        done = a;
      });
      b.twist = 0;
      yield* blow(b, 'hookR', { R: [-0.12, -0.05, -0.72, 0.1, 1.1, 0.9] }, 0.06, 40);
      sound.play.punch(true);
      hurt(foe, 0.1, { pose: 'hurtR' });
      ring(foe.x, foe.z, '#ffd9a0', 1.6, 1.4);
      down(foe, b, { push: 1.6, up: 2.4, spin: 17, keep: true }, 'Spun out!');
    },
    /** Too many punches to count, then both fists. */
    function* (b, foe) {
      for (let i = 0; i < 9; i++) {
        const t = 0.085 - i * 0.005;
        yield* blow(b, i % 2 ? 'cross' : 'jab', i % 2 ? cross : jab, t, 40);
        sound.play.punch();
        hurt(foe, 0.03 + i * 0.004, { pose: i % 2 ? 'hurtL' : 'hurtR', stop: 0.012, at: V(foe.x + rnd(-0.15, 0.15), rnd(1.1, 1.65), foe.z) });
        yield* wait(t * 0.5);
      }
      yield* blow(b, 'dip', { R: [0.1, -0.3, -0.34, 0.5, 0, 0.3], L: [-0.1, -0.3, -0.34, 0.5, 0, -0.3] }, 0.22, 16);
      sound.play.whoosh(0.6);
      yield* blow(b, 'push', { R: [0.07, -0.08, -0.84, 0.1, 0, 0.9], L: [-0.07, -0.08, -0.84, 0.1, 0, -0.9] }, 0.08, 36);
      sound.play.punch(true);
      hurt(foe, 0.12);
      ring(foe.x, foe.z, '#ffd9a0', 2, 1.3);
      down(foe, b, { push: 7, up: 2.4 }, 'Too fast!');
    },
  ],
  [N]: [
    /** The leap has brought him here with the sword held high. */
    function* (b, foe) {
      show(b, { R: [0.16, 0.08, -0.5, 0.5, 0, -0.35] }, 20);
      b.strike('raise', 22);
      sound.play.draw();
      yield* wait(0.2);
      sound.play.whoosh(0.5);
      yield* blow(b, 'slash', { R: [-0.13, -0.22, -0.62, -1.25, 0.3, 0.9] }, 0.11, 26);
      sound.play.slash();
      arc(b, foe);
      hurt(foe, 0.09);
      down(foe, b, { push: 2.6, up: 1.8, spin: 6, keep: true }, 'Cut down!');
    },
    /** One line of light. For a moment nothing seems to have happened. */
    function* (b, foe) {
      const [x, z] = way(b, foe),
        x0 = b.x,
        z0 = b.z;
      sound.play.draw();
      yield* blow(b, 'sheath', { R: [-0.12, -0.26, -0.4, -0.2, 0.4, 1.4] }, 0.5, 10);
      sound.play.slash();
      flare(V(foe.x, 1.4, foe.z), '#cfe2ff', 240);
      b.strike('through', 40);
      yield* over(0.1, (t) => {
        b.x = x0 + x * 3.5 * t;
        b.z = z0 + z * 3.5 * t;
        puff(V(b.x, 1.2, b.z), '#cfe2ff', 0.5, { add: true, life: 0.4, rise: 0, grow: 0.3 });
      });
      for (const v of live())
        if (v.hero !== foe)
          v.film(V(b.x + x * 2.5 + z * 0.9, 1.25, b.z + z * 2.5 - x * 0.9), V((b.x + foe.x) / 2, 1.15, (b.z + foe.z) / 2), (t, s) => {
            s.p.x += x * 0.002;
            s.p.y = 1.25 + t * 0.06;
          });
      sound.play.heart();
      yield* wait(0.6);
      sound.play.clink(0.1);
      yield* wait(0.12);
      const c = V(foe.x, 1.3, foe.z);
      for (let i = -7; i <= 7; i++) puff(c.clone().add(V(z * i * 0.12, i * 0.07, -x * i * 0.12)), '#fff', 0.22, { add: true, life: 0.35, rise: 0, grow: 0 });
      sound.play.slash();
      hurt(foe, 0.06, { stop: 0.09 });
      down(foe, b, { push: 0.3, up: 0.4, pose: 'kneel', way: 1, wait: 0.35, film: true }, 'Too late!');
      yield* wait(0.75);
    },
    /** Up into the air, and down again. */
    function* (b, foe) {
      yield* blow(b, 'sheath', { R: [0.18, -0.42, -0.4, -0.9, 0, 0.5] }, 0.26, 14);
      sound.play.whoosh(0.6);
      yield* blow(b, 'rise', { R: [0.02, 0.1, -0.62, 0.35, 0, -0.3] }, 0.09, 30);
      sound.play.slash();
      arc(b, foe, -1);
      hurt(foe, 0.07, { pose: 'float' });
      const x0 = b.x,
        z0 = b.z,
        [x, z] = way(b, foe);
      yield* over(0.42, (t) => {
        foe.y = 2.9 * (1 - (1 - t) ** 2);
        foe.tilt = -t * 1.3;
        b.y = 1.7 * ease(clamp(t * 1.4 - 0.4, 0, 1));
        b.x = x0 + x * 0.25 * t;
        b.z = z0 + z * 0.25 * t;
        for (const v of seers(b)) v.look.pitch = -0.1 + 0.42 * ease(t);
      });
      yield* wait(0.1);
      b.strike('raise', 26);
      show(b, { R: [0.14, 0.12, -0.5, 0.6, 0, -0.3] }, 26);
      yield* wait(0.14);
      yield* blow(b, 'slash', { R: [-0.1, -0.24, -0.62, -1.3, 0.2, 0.7] }, 0.08, 34);
      sound.play.slash();
      arc(b, foe);
      hurt(foe, 0.08, { stop: 0.1 });
      down(foe, b, { push: 1, up: -13, slam: true }, 'Sky strike!');
      yield* over(0.28, (t) => {
        b.y = 1.7 * (1 - t * t);
        for (const v of seers(b)) v.look.pitch = 0.32 - 0.6 * t;
      });
      sound.play.step(true);
    },
  ],
  [B]: [
    /** Lightning from the staff. */
    function* (b, foe) {
      show(b, { R: [0.09, -0.06, -0.52, -0.1, 0, 0], L: [-0.12, -0.2, -0.5, 0.5, -0.2, -0.4] }, 9);
      b.strike('call', 10);
      sound.play.charge();
      yield* over(0.55, (t) => {
        const p = orb(b);
        flare(p, '#7fc0ff', 14 + t * 22);
        if (Math.random() < 0.6) burst(p, 1, { color: ['#9fd4ff', '#e8f6ff'], power: 0.8, up: 0.8, size: 0.5, life: 0.4, fall: 0 });
      });
      yield* blow(b, 'cast', { R: [0.04, -0.2, -0.66, -0.75, 0, 0] }, 0.09, 26);
      sound.play.thunder();
      foe.strike('shock', 30);
      shake = 0.07;
      close(b, foe);
      yield* thunder(foe, () => orb(b), 0.45);
      hurt(foe, 0.06);
      down(foe, b, { push: 4.5, up: 2.6, pose: 'shock', flips: 1 }, 'Struck down!');
    },
    /** The sky itself answers. */
    function* (b, foe) {
      show(b, { R: [0.08, 0.04, -0.5, 0.15, 0, 0], L: [-0.15, -0.02, -0.5, 0.3, 0, -0.5] }, 8);
      b.strike('call', 9);
      sound.play.charge();
      foe.strike('beg', 6);
      yield* over(0.85, (t) => {
        gloom = t;
        if (t > 0.45 && seers(b).length) close(b, foe, { high: 0.7, turn: -0.4, dist: 3.4 });
        for (const v of seers(b)) v.look.pitch = -0.1 + 0.3 * ease(t);
        if (Math.random() < 0.5) burst(V(foe.x + rnd(-0.8, 0.8), 0.1, foe.z + rnd(-0.8, 0.8)), 1, { color: ['#9fd4ff'], power: 0.1, up: 2.4, size: 0.5, life: 0.7, fall: -2 });
        flare(orb(b), '#7fc0ff', 8 + t * 22);
      });
      show(b, { R: [0.1, -0.3, -0.56, -0.3, 0, 0] }, 30);
      b.strike('cast', 30);
      sound.play.thunder();
      shake = 0.2;
      ring(foe.x, foe.z, '#9fd4ff', 4);
      scar(foe.x, foe.z, 3.4);
      foe.strike('shock', 40);
      for (const v of seers(b)) v.look.pitch = -0.08;
      yield* thunder(foe, () => V(foe.x + rnd(-1, 1), 21, foe.z + rnd(-1, 1)), 0.5);
      sound.play.thunder();
      gloom = 0.6;
      hurt(foe, 0.12, { stop: 0.09 });
      burst(V(foe.x, 0.3, foe.z), 40, { color: ['#9fd4ff', '#fff', '#6a6258'], power: 4, up: 5 });
      down(foe, b, { push: 0.2, up: 0.2, pose: 'kneel', way: 1, wait: 0.15 }, 'Judgement!');
    },
    /** No weight at all. Then a lot of it. */
    function* (b, foe) {
      show(b, { L: [-0.1, -0.1, -0.62, 0.9, 0, -0.3], R: [0.13, -0.14, -0.5, -0.05, 0, 0.05] }, 8);
      b.strike('call', 8);
      foe.strike('float', 5);
      sound.play.lift();
      yield* over(1.0, (t) => {
        foe.y = 2.7 * ease(t);
        foe.twist = t * t * 7;
        for (const v of seers(b)) v.look.pitch = -0.1 + 0.34 * ease(t);
        if (t > 0.3) close(b, foe, { high: 1.3, dist: 3.8 });
        const a = t * 26;
        puff(V(foe.x + Math.cos(a) * 0.7, foe.y + 0.4 + (t % 0.3) * 3, foe.z + Math.sin(a) * 0.7), '#8f7bff', 0.3, { add: true, life: 0.5, rise: 0.6, grow: 0.2 });
        flare(V(foe.x, foe.y + 1, foe.z), '#8f7bff', 40);
      });
      yield* wait(0.12);
      sound.play.whoosh(0.7);
      yield* blow(b, 'slam', { L: [-0.1, -0.4, -0.55, -0.5, 0, -0.3], R: [0.1, -0.34, -0.55, -0.4, 0, 0] }, 0.08, 34);
      for (const v of seers(b)) v.look.pitch = -0.16;
      down(foe, b, { push: 0.1, up: -17, slam: true }, 'Grounded!');
    },
  ],
  [R]: [
    /** One blow from above. */
    function* (b, foe) {
      foe.strike('beg', 9);
      yield* blow(b, 'lift', { R: [0.1, 0.12, -0.45, 0.75, 0, 0.1], L: [0.0, 0.02, -0.4, 0.75, 0, 0.1] }, 0.46, 10);
      sound.play.whoosh(0.7);
      yield* blow(b, 'slam', { R: [0.05, -0.2, -0.62, -1.25, 0, 0], L: [0.0, -0.3, -0.5, -1.25, 0, 0] }, 0.12, 24);
      sound.play.slam();
      sound.play.squash();
      hurt(foe, 0.22, { stop: 0.1 });
      for (let i = 0; i < 9; i++) puff(V(foe.x + Math.sin(i * 0.7) * 0.9, 0.2, foe.z + Math.cos(i * 0.7) * 0.9), '#7a7064', 0.9, { rise: 0.5, life: 0.9 });
      rocks(foe.x, foe.z, 7, 4);
      ring(foe.x, foe.z);
      scar(foe.x, foe.z, 3.2);
      down(foe, b, { push: 0, up: 0, squash: true }, 'Flattened!');
    },
    /** Out of the castle. */
    function* (b, foe) {
      yield* blow(b, 'wind', { R: [0.3, -0.12, -0.36, -0.2, 0, -1.1], L: [0.2, -0.26, -0.36, -0.2, 0, -1.1] }, 0.55, 9);
      sound.play.whoosh(0.8);
      yield* blow(b, 'swing', { R: [-0.12, 0.02, -0.62, -0.5, 0, 1.2], L: [-0.14, -0.1, -0.5, -0.5, 0, 1.2] }, 0.1, 30);
      sound.play.slam();
      hurt(foe, 0.16, { stop: 0.13 });
      sound.play.star();
      ring(foe.x, foe.z, '#ffd9a0', 2.4, 1.2);
      down(foe, b, { push: 13, up: 14, star: true, film: true }, 'Home run!');
      for (const v of seers(b)) v.watch = foe;
      yield* wait(0.2);
      b.strike('proud', 6);
      show(b, { R: [0.24, -0.34, -0.42, -0.2, 0, 0.3], L: [0.2, -0.5, -0.4, -0.2, 0, 0.3] }, 9);
      yield* wait(0.95);
      for (const v of live()) if (v.watch === foe) v.watch = null;
    },
    /** The ground does the work. */
    Object.assign(
      function* (b, foe) {
        yield* blow(b, 'lift', { R: [0.1, 0.12, -0.45, 0.75, 0, 0.1], L: [0.0, 0.02, -0.4, 0.75, 0, 0.1] }, 0.42, 10);
        sound.play.whoosh(0.7);
        yield* blow(b, 'slam', { R: [0.05, -0.34, -0.55, -1.35, 0, 0], L: [0.0, -0.42, -0.45, -1.35, 0, 0] }, 0.12, 24);
        sound.play.slam();
        shake = 0.18;
        freeze = 0.06;
        const [x, z, l] = way(b, foe),
          x0 = b.x + x * 1.1,
          z0 = b.z + z * 1.1;
        scar(x0, z0, 2.4);
        for (let i = 0; i < 5; i++) {
          const k = (i / 4) * (l - 1.1);
          puff(V(x0 + x * k, 0.25, z0 + z * k), '#7a7064', 0.8, { rise: 0.6 });
          rocks(x0 + x * k, z0 + z * k, 2, 2.6 + i * 0.4);
          sound.play.step(true);
          shake = 0.1;
          yield* wait(0.07);
        }
        sound.play.slam();
        rocks(foe.x, foe.z, 9, 8);
        scar(foe.x, foe.z, 3);
        ring(foe.x, foe.z);
        hurt(foe, 0.16, { at: V(foe.x, 0.4, foe.z), stop: 0.08 });
        down(foe, b, { push: 1.4, up: 8.5, flips: 2 }, 'Earthquake!');
        yield* wait(0.5);
      },
      { reach: 3 },
    ),
  ],
  [Q]: [
    /** Two pistols, two shots. */
    function* (b, foe) {
      sound.play.draw();
      yield* blow(b, 'aim', { R: [0.055, -0.115, -0.56, 0, 0.03, 0], L: [-0.12, -0.16, -0.5, 0.05, -0.1, 0] }, 0.32, 14);
      bang(b, foe, false);
      yield* wait(0.18);
      show(b, { L: [-0.055, -0.115, -0.56, 0, -0.03, 0] }, 20);
      b.strike('aim', 20);
      yield* wait(0.18);
      close(b, foe, { turn: -0.6 });
      bang(b, foe, true);
      down(foe, b, { push: 3.4, up: 2.2, spin: 7, keep: true }, 'Double tap!');
    },
    /** They dance to it. */
    function* (b, foe) {
      twirl(b, 'R', 3);
      twirl(b, 'L', 3);
      sound.play.spin();
      yield* blow(b, 'aim', { R: [0.07, -0.115, -0.56, 0, 0.03, 0], L: [-0.07, -0.115, -0.56, 0, -0.03, 0] }, 0.42, 9);
      const [x, z] = way(b, foe);
      for (let i = 0; i < 7; i++) {
        if (i === 2) close(b, foe, { turn: 0.9 });
        bang(b, foe, i % 2 === 1, 0.04 + i * 0.006);
        foe.x += x * 0.12;
        foe.z += z * 0.12;
        yield* wait(0.13 - i * 0.008);
      }
      yield* blow(b, 'aim', { R: [0.05, -0.11, -0.58, 0, 0.03, 0], L: [-0.05, -0.11, -0.58, 0, -0.03, 0] }, 0.26, 20);
      bang(b, foe, false);
      bang(b, foe, true, 0.12);
      down(foe, b, { push: 6.5, up: 3, flips: 1 }, 'Lead storm!');
    },
    /** We travel with the bullet. */
    function* (b, foe) {
      sound.play.heart();
      yield* blow(b, 'aim', { R: [0.0, -0.1, -0.52, 0, 0, 0] }, 0.5, 10);
      const p = muzzle(b, false),
        h = V(foe.x, 1.42, foe.z),
        q = h.clone().sub(p).normalize(),
        m = new THREE.Mesh(bulletShape, M.skin(TEAM[b.side]));
      sound.play.shot();
      b.strike('bangR', 34);
      flare(p, '#ffc070', 200);
      puff(p, '#ffcf7a', 0.55, { add: true, life: 0.12, rise: 0 });
      m.position.copy(p);
      m.scale.z = 2;
      m.lookAt(h);
      toss(m, V(0, 0, 0), V(0, 0, 0), { fall: 0, life: 9 });
      foe.strike('beg', 5);
      for (const v of live())
        if (v.hero !== foe)
          v.film(V(0, 0, 0), h, (t, s) => {
            s.p.copy(m.position).addScaledVector(q, -0.62);
            s.p.x -= q.z * (0.13 + t * 0.07);
            s.p.z += q.x * (0.13 + t * 0.07);
            s.p.y += 0.1;
          }, { rate: 30 });
      const l = p.distanceTo(h);
      yield* over(0.95, (t) => {
        m.position.copy(p).addScaledVector(q, l * (0.12 * t + 0.88 * t ** 5));
        m.rotateZ(0.5);
        if (Math.random() < 0.8) puff(m.position, '#c8d4e8', 0.07, { life: 0.5, rise: 0, grow: 2.5 });
      });
      things.splice(things.findIndex((t) => t.m === m), 1);
      scene.remove(m);
      sound.play.punch(true);
      for (const v of live()) if (v.hero !== foe) v.film(V(foe.x - q.x * 2.7 - q.z * 1.4, 1.5, foe.z - q.z * 2.7 + q.x * 1.4), V(foe.x, 1.1, foe.z), (t, s) => s.at.set(foe.x, 1 + foe.y * 0.5, foe.z));
      hurt(foe, 0.1, { at: h, stop: 0.12 });
      down(foe, b, { push: 4.5, up: 3.4, flips: 1, film: true }, 'Bullseye!');
    },
  ],
  [K]: [
    /** The royal boot. */
    function* (b, foe) {
      yield* blow(b, 'chamber', { F: [0.06, -0.5, -0.45, 0.25, 0, 0] }, 0.3, 13);
      sound.play.whoosh(0.6);
      yield* blow(b, 'boot', { F: [0.02, -0.17, -0.95, 0.1, 0, 0] }, 0.1, 27);
      sound.play.kick();
      hurt(foe, 0.13, { at: V(foe.x, 1.2, foe.z), stop: 0.08 });
      down(foe, b, { push: 9, up: 3.4, flips: 1 }, 'Kicked out!');
    },
    /** On the head. Twice. And once more. */
    function* (b, foe) {
      for (let i = 0; i < 3; i++) {
        yield* blow(b, 'bonkUp', { L: [-0.06, 0.1, -0.5, 0.5, 0, 0] }, i === 2 ? 0.42 : 0.2, i === 2 ? 9 : 16);
        yield* blow(b, 'bonk', { L: [-0.03, -0.1, -0.66, -1.15, 0, -0.05] }, 0.08, 34);
        sound.play.bonk();
        hurt(foe, 0.04 + i * 0.04, { at: V(foe.x, 1.85, foe.z), pose: 'shock', stop: 0.05 });
        foe.flat = 0.78 - i * 0.12;
        for (let k = 0; k < 6; k++) puff(V(foe.x + Math.cos(k) * 0.35, 2.05, foe.z + Math.sin(k) * 0.35), '#ffe27a', 0.2, { add: true, life: 0.5, rise: 0.5, grow: 0 });
        if (i < 2) yield* wait(0.08);
      }
      down(foe, b, { push: 0.6, up: 0.6, pose: 'float', wait: 0.3 }, 'Royal bonk!');
    },
    /** Left, right, and round. */
    function* (b, foe) {
      const right = { R: [-0.16, -0.08, -0.62, 0.2, 1.2, 0.3] },
        left = { R: [0.26, -0.08, -0.5, 0.2, -0.9, 0.3] };
      yield* blow(b, 'slapL', left, 0.22, 14);
      for (let i = 0; i < 3; i++) {
        yield* blow(b, i % 2 ? 'slapL' : 'slapR', i % 2 ? left : right, 0.09, 32);
        sound.play.slap();
        hurt(foe, 0.05, { pose: i % 2 ? 'hurtL' : 'hurtR', stop: 0.05, at: V(foe.x, 1.68, foe.z) });
        yield* wait(0.13);
      }
      yield* blow(b, 'slapL', { R: [0.34, -0.02, -0.4, 0.2, -1.2, 0.3] }, 0.36, 10);
      sound.play.whoosh(0.6);
      yield* blow(b, 'slapR', right, 0.07, 40);
      sound.play.slap();
      sound.play.spin();
      hurt(foe, 0.1, { pose: 'hurtR', stop: 0.1, at: V(foe.x, 1.68, foe.z) });
      down(foe, b, { push: 0.8, up: 1.6, spin: 24, keep: true, wait: 0 }, 'Royal slap!');
    },
  ],
};
const REACH = { [P]: 1.02, [N]: 1.25, [B]: 0, [R]: 1.35, [Q]: 0, [K]: 1.12 },
  turnOf = {}; // so that nobody does the same twice in a row
let forced = null; // for checks
const pickHow = (k) => {
  turnOf[k] = ((turnOf[k] ?? Math.floor(rnd(0, 3))) + 1 + Math.floor(rnd(0, 2))) % 3;
  return HOW[k][forced ?? turnOf[k]];
};
/** A gesture for the winner of a duel. */
function* flair(b) {
  const l = {
    [P]: () => (show(b, { R: [0.045, -0.16, -0.5, 0.5, 0, 1.2], L: [-0.045, -0.16, -0.5, 0.5, 0, -1.2] }, 14), sound.play.punch()),
    [N]: () => (twirl(b, 'R', 3), sound.play.spin()),
    [B]: () => (show(b, { R: [0.1, -0.14, -0.5, 0, 0, 0] }, 9), sound.play.step(true)),
    [R]: () => (show(b, { R: [0.2, -0.16, -0.46, 0.5, 0, -0.2], L: [0.16, -0.32, -0.4, 0.5, 0, -0.2] }, 9), sound.play.step(true)),
    [Q]: () => (twirl(b, 'R', 3, -2), twirl(b, 'L', 3, -2), sound.play.spin()),
    [K]: () => (twirl(b, 'L', 3), sound.play.clink(0.06)),
  };
  b.strike('proud', 9);
  if (seers(b).length) show(b, {}, 9), l[b.kind]();
  yield* wait(0.4);
}
/** Runs up to the enemy and wins the duel. */
function* fight(one, foe, how = pickHow(one.kind)) {
  const [x, z, l] = way(one, foe);
  foe.face = Math.atan2(-x, -z);
  yield* turn(one, foe.x, foe.z);
  const reach = REACH[one.kind] && (how.reach || REACH[one.kind]);
  if (reach && l > reach) {
    if (one.kind === N) {
      one.strike('raise', 9);
      show(one, { R: [0.15, 0.05, -0.5, 0.4, 0, -0.3] }, 9);
      sound.play.whoosh(0.5);
    }
    yield* walk(one, foe.x - x * reach, foe.z - z * reach, 6.8, one.kind === N ? 1.7 : 0);
    if (one.kind === N) (shake = 0.05), sound.play.step(true), ring(one.x, one.z, '#a89878', 1.4);
  }
  yield* how(one, foe);
}
/** Lets the players who were watching from outside go back into their bodies. */
const back = () => {
  for (const v of live())
    if (v.shot && v.hero && on[v.hero.sq] === v.hero) {
      v.shot = null;
      v.cam.rate = 3.5;
    }
};
/** One whole move, with everything that is seen of it. */
function* act(m, prey, words) {
  const a = from(m),
    b = to(m),
    one = on[a],
    foe = on[prey] && prey !== a && on[prey].side !== one.side ? on[prey] : null,
    [x, z] = spot(b),
    owners = live().filter((v) => (duel && !split) || me(v) === one.side || (!duel && one.side === 0)),
    others = live().filter((v) => !owners.includes(v));
  delete on[a];
  if (foe) {
    delete on[prey];
    foe.tag.visible = false;
  }
  on[b] = one;
  one.sq = b;
  for (const v of owners) if (v.hero !== one) become(v, one);
  if (foe && others.length) {
    // The enemy comes for one of us: see it with their eyes.
    for (const v of others) if (v.hero !== foe) become(v, foe);
    foe.face = Math.atan2(one.x - foe.x, one.z - foe.z);
    if (!owners.length) yield* wait(0.25);
    yield* turn(foe, one.x, one.z, 0.35);
  } else for (const v of others) v.watch = one;
  if (!owners.length && !foe) yield* wait(0.3);
  if (mark(m) === 1) {
    // Castling: the tower goes around the king.
    const [r, t] = b > a ? [b + 1, b - 1] : [b - 2, b + 1],
      tower = on[r],
      [tx, tz] = spot(t),
      behind = one.side ? 1.3 : -1.3;
    delete on[r];
    on[t] = tower;
    tower.sq = t;
    yield* both(
      (function* () {
        yield* turn(one, x, z);
        yield* walk(one, x, z, 3);
      })(),
      (function* () {
        yield* turn(tower, tx, tz + behind);
        yield* walk(tower, tower.x, tz + behind, 4);
        yield* walk(tower, tx, tz + behind, 5);
        yield* walk(tower, tx, tz, 4);
        tower.face = tower.home;
      })(),
    );
  } else if (foe) {
    yield* fight(one, foe);
    yield* wait(0.42);
    if (words) for (const v of owners) v.pop(words, v.w / 2, v.h * 0.42);
    if (words && owners.length) sound.play.buy();
    // The fallen one sees the winner standing over the place.
    for (const v of live())
      if (v.hero === foe) {
        const [dx, dz] = way(one, foe);
        v.fallen = 0;
        one.strike('loom', 5);
        v.el.classList.add('grey');
        v.film(V(foe.x + dx * 1.5 - dz * 0.5, 0.42, foe.z + dz * 1.5 + dx * 0.5), V(one.x, 1.35, one.z), (t, s) => (s.p.y = 0.42 + t * 0.5), { cut: !dying.some((d) => d.body === foe && d.how.star) });
      }
    yield* wait(live().some((v) => v.hero === foe) ? 0.95 : 0.2);
    back();
    gloom = 0;
    if (owners.length) yield* flair(one);
    one.strike('', 8);
    show(one, {}, 7);
    yield* turn(one, x, z, 0.2);
    yield* walk(one, x, z, 4.8);
  } else {
    yield* turn(one, x, z);
    yield* walk(one, x, z, owners.length ? 5.4 : 6.5, one.kind === N ? 1.5 : 0);
    if (one.kind === N) (shake = 0.03), sound.play.step(true);
  }
  one.face = one.home;
  [one.x, one.z] = [x, z];
  if (promo(m)) {
    // A new body in a column of light.
    const n = new Body(board.at[b], b);
    n.yaw = n.face = one.yaw;
    for (let i = 0; i < 12; i++) puff(V(x, i * 0.25, z), '#ffd98a', 1.3, { add: true, life: 0.9, rise: 1 });
    burst(V(x, 1, z), 50, { power: 3.5, up: 5 });
    ring(x, z, '#ffd98a', 4);
    flare(V(x, 1.6, z), '#ffd98a', 300);
    sound.play.mate();
    one.gone();
    on[b] = n;
    n.strike('proud', 9);
    for (const v of live())
      if (v.hero === one) {
        v.hero = null;
        become(v, n, true);
        // See the new body from outside first.
        const f = V(Math.sin(n.yaw), 0, Math.cos(n.yaw));
        v.film(V(0, 0, 0), V(x, 1.3, z), (t, s) => s.p.set(x + f.x * 3 + Math.sin(t) * f.z, 1.3 + t * 0.2, z + f.z * 3 - Math.sin(t) * f.x));
      } else v.watch = n;
    joy = 1;
    yield* wait(1.3);
    n.strike('', 8);
    back();
  }
  const l = seers(on[b]).map((v) => [v, v.look.yaw, turnTo(v.look.yaw, on[b].home)]);
  if (l.length) yield* over(0.3, (t) => l.forEach(([v, y, d]) => (v.look.yaw = y + d * ease(t))));
  yield* wait(owners.length ? 0.2 : 0.35);
  live().forEach((v) => (v.watch = null));
}

// ---------------------------------------------------------------- the end of a match
function finale(end) {
  mode = 'over';
  brain = null;
  live().forEach((v) => Object.assign(v, { goals: [], big: false, watch: null }));
  script = end === 'mate' ? mate(board.turn) : draw2(end);
  screen();
}
/** The last duel, the crown, the fall of an army and a feast. Both sides see their own film. */
function* mate(loser) {
  const king = on[board.kings[loser]],
    hits = board.attackers(king.sq, 1 - loser),
    last = to(board.past.at(-1)[0]),
    killer = on[hits.includes(last) ? last : hits[0]],
    // In a match against a rival the player is always side 0.
    won = (v) => (split ? v.i !== loser : duel || loser === 1),
    lords = live().filter(won),
    losers = live().filter((v) => !won(v));
  yield* wait(0.25);
  live().forEach((v) => v.shout('Checkmate!'));
  sound.play.check();
  slow = 0.5;
  for (const v of losers) become(v, king);
  for (const v of lords) if (v.hero !== killer) become(v, killer);
  king.face = Math.atan2(killer.x - king.x, killer.z - king.z);
  king.strike('beg', 5);
  sound.play.heart();
  yield* turn(king, killer.x, killer.z, 0.5);
  yield* wait(0.45);
  delete on[king.sq];
  king.tag.visible = false;
  // Any way will do, but the king stays in the castle.
  const l = HOW[killer.kind].filter((_, i) => killer.kind !== R || i !== 1);
  yield* fight(killer, king, l[forced ?? Math.floor(rnd(0, l.length))] || l[0]);
  // The crown.
  const film = (v) => {
    const a = rnd(0, 6.28);
    v.film(V(0, 0, 0), V(0, 0, 0), (t, s) => {
      const p = crown.m.position;
      s.at.lerp(p, t ? 0.4 : 1);
      s.p.set(p.x + Math.cos(a + t * 0.5) * (1.25 - t * 0.12), Math.max(0.3, p.y + 0.34 - t * 0.1), p.z + Math.sin(a + t * 0.5) * (1.25 - t * 0.12));
    }, { rate: 30 });
  };
  yield* wait(0.35);
  slow = 0.7;
  if (crown) lords.forEach(film);
  yield* wait(0.75);
  if (losers.length) sound.play.bell();
  for (const v of losers) {
    // From the ground: the crown rolls away.
    v.fallen = 0;
    v.el.classList.add('grey');
    if (crown) film(v);
  }
  yield* wait(0.9);
  // The rest of the army breaks, one after the other.
  const rest = Object.values(on).filter((b) => b.side === loser).sort((a, b) => Math.hypot(a.x - king.x, a.z - king.z) - Math.hypot(b.x - king.x, b.z - king.z)),
    army = Object.values(on).filter((b) => b.side !== loser);
  court.traverse((o) => o.userData.flag === loser && (o.userData.burn = 0));
  const lead = lords.length ? sound.play.mate : sound.play.lose;
  lead();
  joy = 2.5;
  party = lords.length ? 26 : 0;
  partyColors = [`#${TEAM[1 - loser].trim.value.getHexString()}`, '#ffd98a', '#ff8a4a', '#9fd0ff'];
  army.forEach((b) => {
    b.strike(b === killer ? 'proud' : 'cheer', rnd(4, 9));
    b.hop = b === killer ? 0 : rnd(0.6, 1);
    if (b !== killer) b.face = Math.atan2(killer.x - b.x, killer.z - b.z);
  });
  // From above, close enough to see everybody falling.
  const seen = rest.length ? rest : army,
    [cx, cz] = [seen.reduce((a, b) => a + b.x, 0) / seen.length, seen.reduce((a, b) => a + b.z, 0) / seen.length],
    wide = clamp(Math.max(...seen.map((b) => Math.hypot(b.x - cx, b.z - cz))) * 0.9, 1.2, 5) + 4,
    from0 = Math.atan2(-cx, -cz) + rnd(-0.4, 0.4),
    next = V(cx, 0.9, cz); // the camera follows the fall
  for (const v of live())
    v.film(V(0, 0, 0), V(cx, 0.9, cz), (t, s) => {
      const a = from0 + t * 0.22;
      s.p.set(cx + Math.sin(a) * wide, 3.4 - t * 0.35, cz + Math.cos(a) * wide);
      s.at.lerp(next, 0.03);
    });
  for (const b of rest) {
    delete on[b.sq];
    next.set((cx + b.x) / 2, 0.8, (cz + b.z) / 2);
    b.strike('kneel', 9);
    dying.push({ body: b, v: [0, 0, 0], t: -0.45, lie: 0, how: { way: 1 }, air: 0.5 });
    b.tag.visible = false;
    sound.play.step(true);
    yield* wait(Math.min(0.13, 1.6 / rest.length));
  }
  yield* wait(0.8);
  // Around the hero of the day, from below.
  killer.face = killer.home;
  for (const v of lords) {
    const a = killer.home;
    v.shout('Victory!');
    v.film(V(0, 0, 0), V(killer.x, 1.45, killer.z), (t, s) => {
      const w = a - 0.7 + t * 0.32;
      s.p.set(killer.x + Math.sin(w) * 2.9, 0.75 + t * 0.12, killer.z + Math.cos(w) * 2.9);
      s.at.y = 1.5;
    });
  }
  for (const v of losers) {
    v.shout('Defeated');
    v.film(V(king.x, 0.6, king.z), V(killer.x, 1, killer.z), (t, s) => {
      s.p.y = 0.8 + t * 1.1;
      s.at.lerp(V(0, 0, 0), 0.004);
    });
  }
  sound.play.cheer(1);
  yield* wait(2.6);
  award('mate', loser);
}
function* draw2(end) {
  live().forEach((v) => v.shout('Draw', end === 'stalemate' ? 'No move left' : 'Nobody can win'));
  sound.play.cheer(0.4);
  const [a, b] = [0, 1].map((s) => on[board.kings[s]]);
  for (const s in on) on[s].strike('', 5);
  a.face = Math.atan2(b.x - a.x, b.z - a.z);
  b.face = Math.atan2(a.x - b.x, a.z - b.z);
  yield* wait(0.6);
  // Two kings, one bow.
  for (const [i, v] of live().entries()) {
    const k = i ? b : a,
      o = i ? a : b,
      [x, z] = way(k, o);
    v.film(V(k.x + x * 3 + z * 0.8, 1.5, k.z + z * 3 - x * 0.8), V(k.x, 1.2, k.z));
  }
  yield* wait(0.7);
  a.strike('bow', 4);
  b.strike('bow', 4);
  yield* wait(1.4);
  award(end, 0);
}
/** The card at the end. */
function award(end, loser) {
  const win = end !== 'mate' ? 0.5 : loser === 1 ? 1 : 0,
    // The fighter with the most captures.
    side1 = end === 'mate' ? 1 - loser : 0,
    count = {};
  for (const t of taken) if (t[1] === (duel ? side1 : 0)) count[t[2]] = (count[t[2]] || 0) + 1;
  const best = Object.keys(count).sort((x, y) => count[y] - count[x] || y - x)[0];
  result = {
    win,
    end,
    loser,
    side: duel ? side1 : 0,
    best: best && [+best, count[best]],
    moves: Math.ceil(board.past.length / 2),
    count: Object.values(count).reduce((x, y) => x + y, 0),
    ...(duel ? {} : career.finish(win, taken.filter((t) => t[1] === 0).map((t) => t[0]), rival)),
  };
  doubled = false;
  if (result.fresh) pick = Math.min(career.s.step, RIVALS.length - 1);
  store();
  mode = 'won';
  counted = 0;
  live().forEach((v) => (v.q('banner').className = 'banner'));
  send('over');
  if (!duel) sound.play.coins();
  script = null;
  screen();
}
let counted = 1; // the coins on the card run up from nothing
function undo() {
  if (!myTurn(views[split ? board.turn : 0]) || board.past.length < (duel ? 1 : 2)) return sound.play.no();
  if (!duel) {
    if (!career.s.undos) return rewarded ? send('reward', { kind: 'help' }) : sound.play.no();
    career.s.undos--;
  }
  const moves = board.past.map((p) => p[0]).slice(0, duel ? -1 : -2);
  board = new C.Board();
  taken = [];
  for (const m of moves) {
    note(m);
    board.make(m);
  }
  if (!duel) career.s.game = { rival, moves };
  store();
  setUp();
  sound.play.soul();
  for (const v of live()) {
    v.fade = 1;
    become(v, first(v), true);
  }
}
function hint() {
  const v = views[0];
  if (!myTurn() || brain || split) return;
  if (!career.s.hints) return rewarded ? send('reward', { kind: 'help' }) : sound.play.no();
  career.s.hints--;
  store();
  const m = C.choose(board, { depth: 3, nodes: 14000 });
  if (v.hero !== on[from(m)]) become(v, on[from(m)]);
  v.wish = to(m);
  drawMap(v);
  screen();
}

// ---------------------------------------------------------------- marks on the ground
const ringGeo = new THREE.RingGeometry(0.62, 0.92, 32).rotateX(-PI / 2),
  coreGeo = new THREE.CircleGeometry(0.4, 24).rotateX(-PI / 2),
  beamGeo = new THREE.CylinderGeometry(0.9, 0.78, 1.5, 28, 1, true).translate(0, 0.75, 0),
  beamMap = X.texture(X.canvas(4, 64, (x) => {
    const g = x.createLinearGradient(0, 0, 0, 64);
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(1, 'rgba(255,255,255,.75)');
    x.fillStyle = g;
    x.fillRect(0, 0, 4, 64);
  })),
  signs = ['#ffc04a', '#ff3a22', '#6cff9a'].map((color) => ({
    ring: new THREE.MeshBasicMaterial({ color, transparent: true, depthTest: false, depthWrite: false, fog: false, toneMapped: false }),
    beam: new THREE.MeshBasicMaterial({ color, map: beamMap, transparent: true, opacity: color === '#ffc04a' ? 0.16 : 0.5, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false }),
  })),
  spots = Array.from({ length: 28 }, () => {
    const g = new THREE.Group();
    [ringGeo, coreGeo, beamGeo].forEach((geo, i) => {
      const m = new THREE.Mesh(geo, null);
      m.renderOrder = i === 2 ? 6 : 5;
      g.add(m);
    });
    g.visible = false;
    scene.add(g);
    return g;
  });
function drawSpots(v) {
  const { wish } = v,
    l = v.goals.filter((m) => !promo(m) || promo(m) === Q);
  spots.forEach((g, i) => {
    const m = l[i];
    g.visible = m !== undefined;
    if (!g.visible) return;
    const take = board.at[to(m)] || mark(m) === 2,
      s = signs[to(m) === wish ? 2 : take ? 1 : 0],
      [x, z] = spot(to(m)),
      k = 1 + Math.sin(clock * 4 + i) * 0.05;
    g.position.set(x, 0.03, z);
    g.children[0].material = g.children[1].material = s.ring;
    g.children[2].material = s.beam;
    g.children[0].scale.setScalar(k);
    g.children[1].visible = !take;
    g.children[2].scale.set(k, take ? 1.4 : 0.5, k);
    // What lies at our feet must not blind us.
    g.children[1].scale.setScalar(0.55);
  });
  signs.forEach((s, i) => (s.ring.opacity = (i ? 0.7 : 0.38) + Math.sin(clock * 5) * 0.1));
}

// ---------------------------------------------------------------- the map
/** Which square lies in a column and row of the map, seen from the side that plays. */
const cellAt = (v, c, r) => (me(v) ? 7 - c + r * 8 : c + (7 - r) * 8);
function drawMap(v) {
  const S = 47,
    { pen, hero, goals, wish } = v;
  pen.clearRect(0, 0, 376, 376);
  const was = board.past.at(-1)?.[0],
    targets = new Map(goals.map((m) => [to(m), board.at[to(m)] || mark(m) === 2])),
    king = board.check() ? board.kings[board.turn] : -1;
  for (let r = 0; r < 8; r++)
    for (let c = 0; c < 8; c++) {
      const s = cellAt(v, c, r),
        p = board.at[s],
        x = c * S,
        y = r * S;
      pen.fillStyle = ((s & 7) + (s >> 3)) % 2 ? '#8b7f6b' : '#4f4740';
      pen.fillRect(x, y, S, S);
      if (was !== undefined && (s === from(was) || s === to(was))) (pen.fillStyle = '#c0913a66'), pen.fillRect(x, y, S, S);
      if (s === king) (pen.fillStyle = '#d2321ecc'), pen.fillRect(x, y, S, S);
      if (s === wish) (pen.fillStyle = '#4fd07acc'), pen.fillRect(x, y, S, S);
      if (hero && hero.sq === s && on[s] === hero) {
        pen.strokeStyle = '#ffc04a';
        pen.lineWidth = 5;
        pen.strokeRect(x + 3, y + 3, S - 6, S - 6);
      }
      if (p) symbol(pen, kind(p), side(p), x + 1, y + 1, S - 2);
      // A red corner warns: this one can be taken.
      if (p && side(p) === me(v) && myTurn(v) && kind(p) !== K && board.hit(s, 1 - side(p))) {
        pen.fillStyle = '#e2402a';
        pen.beginPath();
        pen.arc(x + S - 9, y + 9, 6.5, 0, 7);
        pen.fill();
        pen.strokeStyle = '#15120f';
        pen.lineWidth = 2.5;
        pen.stroke();
      }
      if (targets.has(s)) {
        pen.beginPath();
        pen.arc(x + S / 2, y + S / 2, targets.get(s) ? S * 0.43 : S * 0.16, 0, 7);
        pen.lineWidth = 5;
        pen.strokeStyle = targets.get(s) ? '#ff4a30' : '#15120f';
        pen.stroke();
        if (!targets.get(s)) (pen.fillStyle = '#ffc04a'), pen.fill();
      }
    }
}
for (const v of views) {
  const map = v.q('map');
  map.addEventListener('click', (e) => {
    if (paused || mode !== 'play') return;
    sound.unlock();
    if (!v.big) {
      v.big = true;
      asked = Math.max(asked, 3);
      sound.play.tap();
      return screen();
    }
    // Inside the map itself, however the map is turned.
    const at = (o, size) => clamp(Math.floor((o / size) * 8), 0, 7);
    touch(v, cellAt(v, at(e.offsetX, map.clientWidth), at(e.offsetY, map.clientHeight)));
  });
}
/** The player means this square: move there, or become who stands there. */
function touch(v, s) {
  if (!free(v)) return;
  const m = v.goals.find((x) => to(x) === s);
  if (m !== undefined) return go(v, m);
  if (on[s] && on[s].side === me(v) && on[s] !== v.hero) become(v, on[s]);
}

// ---------------------------------------------------------------- screens
const NAMES = {
  [P]: ['Pawn', 'Fists: walks ahead, punches diagonally'],
  [N]: ['Knight', 'Sword: leaps over everyone'],
  [B]: ['Bishop', 'Lightning: strikes along diagonals'],
  [R]: ['Rook', 'War hammer: straight lines'],
  [Q]: ['Queen', 'Two pistols: every direction'],
  [K]: ['King', 'Royal boot: one step'],
};
const TIPS = ['Tap a glowing circle to move there', 'Swipe to look around', 'The arrows change who you are', 'Tap the map to see everything'];
function screen() {
  const shown = document.body;
  shown.dataset.screen = paused ? 'paused' : mode;
  shown.classList.toggle('split', split);
  shown.classList.toggle('facing', save.facing !== false);
  shown.classList.toggle('dark', board.turn === 1);
  shown.classList.toggle('scene', !!script);
  $('sound').setAttribute('aria-pressed', String(save.sound));
  const s = career.s;
  $('coins').textContent = s.coins.toLocaleString('en');
  if (mode === 'start') {
    const r = RIVALS[pick];
    $('r-name').textContent = r.name;
    $('r-says').textContent = `"${r.says}"`;
    $('r-prev').disabled = pick === 0;
    $('r-next').disabled = pick >= Math.min(s.step, RIVALS.length - 1);
    $('play').textContent = s.game?.rival === pick && s.game.moves.length ? 'Fight on' : 'Fight';
  }
  if (mode === 'two') {
    $('seats').setAttribute('aria-pressed', String(save.facing !== false));
    $('seats-is').textContent = save.facing !== false ? 'Face to face' : 'Side by side';
  }
  for (const v of live()) {
    const mine = myTurn(v),
      { hero } = v;
    v.q('low').className = `low ${v.big ? 'big' : ''} ${free(v) ? '' : 'quiet'} ${script ? 'scene' : ''}`;
    if (hero) v.q('me').innerHTML = `${NAMES[hero.kind][0]}<small>${NAMES[hero.kind][1]}</small>`;
    v.q('who').textContent = split
      ? mine ? 'Your move' : script ? (board.turn !== v.i ? 'Your move' : taken.at(-1)?.[3] === board.past.length - 1 ? 'Look out!' : 'Their move') : 'Wait...'
      : duel
        ? `${board.turn ? 'Dark' : 'Light'} army to move`
        : board.turn && !script
          ? `${RIVALS[rival].name} thinks…`
          : mine || board.turn ? 'Your move' : RIVALS[rival].name;
    v.q('who').classList.toggle('now', split && mine);
    v.q('lost').innerHTML = taken
      .filter((t) => t[1] === me(v))
      .sort((a, b) => b[0] - a[0])
      .map((t) => `<img alt="" src="${icon(t[0], 1 - me(v))}">`)
      .join('');
    v.q('tip').textContent = mine && !duel && s.wins < 1 ? (v.big ? 'Tap a fighter, then a square' : TIPS[asked] || '') : '';
    v.q('fate').textContent = mode === 'won' && split && result ? (result.end !== 'mate' ? 'Draw' : result.loser === v.i ? 'Defeated' : 'Victory!') : '';
  }
  if (mode === 'play') {
    $('undo').lastElementChild.textContent = duel ? '' : s.undos || (rewarded ? 'ad' : 0);
    $('hint').lastElementChild.textContent = s.hints || (rewarded ? 'ad' : 0);
    $('undo').lastElementChild.hidden = duel;
    const mine = live().some(myTurn);
    $('undo').classList.toggle('idle', !mine || board.past.length < (duel ? 1 : 2));
    $('hint').classList.toggle('idle', !mine);
  }
  if (mode === 'promo') {
    $('p-list').textContent = '';
    for (const m of promotion) {
      const b = document.createElement('button');
      b.dataset.key = promo(m);
      b.innerHTML = `<img alt="" src="${icon(promo(m), board.turn)}">${NAMES[promo(m)][0]}`;
      b.addEventListener('click', () => {
        mode = 'play';
        perform(m);
      });
      $('p-list').append(b);
    }
  }
  if (mode === 'won' && result) {
    const { win, end, best } = result,
      name = RIVALS[rival].name;
    $('w-title').textContent = duel ? (end === 'mate' ? `${result.loser ? 'Light' : 'Dark'} army wins!` : 'A draw') : win === 1 ? 'Victory!' : win ? 'A draw' : 'Defeated';
    $('w-text').textContent = duel ? (split ? '' : 'Again, with the same friend?') : win === 1 ? `${name} has lost the crown.` : win ? 'Nobody falls today.' : `${name} takes the field. Every fight teaches you something.`;
    $('w-coins').hidden = duel;
    $('w-best').hidden = !best;
    if (best) $('w-best').innerHTML = `<img alt="" src="${icon(best[0], result.side)}"><span><b>${NAMES[best[0]][0]}</b> took ${best[1]} of ${result.count}<br>${result.moves} moves</span>`;
    $('w-new').textContent = result.fresh ? (s.step < RIVALS.length ? `Next rival: ${RIVALS[s.step].name}` : 'You have beaten them all!') : '';
    $('w-new').hidden = !result.fresh;
    $('next').textContent = !duel && result.fresh && s.step < RIVALS.length ? 'Next rival' : duel ? 'Rematch' : 'Fight again';
    $('double').hidden = duel || !rewarded || doubled || !result.coins;
    pay();
  }
  if (mode === 'army') {
    $('items').textContent = '';
    for (const [k, a] of Object.entries(ARMIES)) {
      const own = s.armies.includes(k),
        now = s.army === k,
        e = document.createElement('div');
      e.className = 'item';
      e.innerHTML = `<i class="flag" style="background:linear-gradient(135deg, ${a.cloth} 58%, ${a.trim} 60%)"></i><div><b>${a.name}</b></div><button data-key="${k}">${now ? 'In use' : own ? 'Use' : `<i class="coin"></i> ${a.cost.toLocaleString('en')}`}</button>`;
      const b = e.querySelector('button');
      b.disabled = now || (!own && s.coins < a.cost);
      b.addEventListener('click', () => {
        career.buyArmy(k);
        sound.play.buy();
        dress();
        store();
        screen();
      });
      $('items').append(e);
    }
  }
  layout();
}
const pay = () => {
  if (!duel && result) $('w-coins').innerHTML = `<i class="coin"></i> ${Math.round(result.coins * (doubled ? 2 : 1) * counted).toLocaleString('en')}`;
};

// ---------------------------------------------------------------- input: swipe to look, tap to act. Each player has a finger.
const ray = new THREE.Raycaster();
/** Whose part of the screen this is. */
const owner = (y) => (split && y < views[0].y ? views[1] : views[0]);
addEventListener('pointerdown', (e) => {
  const v = owner(e.clientY),
    { drag } = v;
  if (!['play', 'over'].includes(mode) || paused || e.target.closest?.('button, .map') || drag.id !== null) return;
  sound.unlock();
  Object.assign(drag, { id: e.pointerId, x: e.clientX, y: e.clientY, far: 0 });
});
addEventListener('pointermove', (e) => {
  const v = views.find((w) => w.drag.id === e.pointerId);
  if (!v) return;
  const { drag, look, cam } = v,
    k = v.flip ? -1 : 1,
    dx = (e.clientX - drag.x) * k,
    dy = (e.clientY - drag.y) * k;
  drag.far += Math.hypot(dx, dy);
  drag.x = e.clientX;
  drag.y = e.clientY;
  if (!free(v) || drag.far < 8) return;
  cam.rate = Math.max(cam.rate, 14);
  look.yaw += dx * 0.0052;
  look.pitch = clamp(look.pitch + dy * 0.004, -1.2, 0.5);
  if (drag.far > 60 && asked === 1) (asked = 2), screen();
});
['pointerup', 'pointercancel'].forEach((t) =>
  addEventListener(t, (e) => {
    const v = views.find((w) => w.drag.id === e.pointerId);
    if (!v) return;
    v.drag.id = null;
    if (t === 'pointercancel' || v.drag.far > 12 || paused || !['play', 'over'].includes(mode)) return;
    if (v.big) {
      v.big = false;
      return screen();
    }
    if (!free(v)) {
      // A tap makes the others move faster.
      hurry = true;
      return;
    }
    const s = under(v, ...v.local(e.clientX, e.clientY));
    if (s >= 0) touch(v, s);
  }),
);
/** The square that is meant by a point of the screen: a body counts more than the ground. */
function under(v, px, py) {
  ray.setFromCamera(new THREE.Vector2((px / v.w) * 2 - 1, 1 - (py / v.h) * 2), v.camera);
  const { origin: o, direction: d } = ray.ray,
    flat = Math.hypot(d.x, d.z) || 1e-6,
    aim = (s) => v.goals.some((m) => to(m) === s);
  let best = -1,
    near = Infinity;
  for (const s in on) {
    const b = on[s];
    if (b === v.hero) continue;
    const t = ((b.x - o.x) * d.x + (b.z - o.z) * d.z) / (flat * flat),
      off = Math.hypot(o.x + d.x * t - b.x, o.z + d.z * t - b.z),
      y = o.y + d.y * t,
      goal = aim(+s);
    // Those who can be taken are easier to hit.
    if (t > 0 && off < (goal ? 0.75 : 0.42) && y > -0.1 && y < 2.7 && t < near && (goal || b.side === me(v))) (near = t), (best = +s);
  }
  if (best >= 0 && aim(best)) return best;
  if (d.y < 0) {
    const t = -o.y / d.y,
      f = Math.round(3.5 - (o.x + d.x * t) / CELL),
      r = Math.round((o.z + d.z * t) / CELL + 3.5);
    if (f >= 0 && f < 8 && r >= 0 && r < 8 && aim(r * 8 + f) && t < near + 1.5) return r * 8 + f;
  }
  return best;
}
addEventListener('keydown', (e) => {
  if (e.repeat) return;
  const v = views[split ? board.turn : 0];
  if (e.code === 'KeyM') toggle();
  if (e.code === 'Escape') paused ? resume() : pause();
  if (e.code === 'ArrowLeft') other(v, -1);
  if (e.code === 'ArrowRight') other(v, 1);
});
function toggle() {
  save.sound = !save.sound;
  sound.mute(!save.sound);
  store();
  screen();
}
function pause() {
  views.forEach((v) => (v.drag.id = null));
  if (['play', 'promo', 'over'].includes(mode) && !paused) {
    paused = true;
    screen();
    send('paused');
  }
  sound.sleep(true);
}
function resume() {
  sound.sleep(false);
  if (!paused) return;
  paused = false;
  screen();
  send('start');
}
/** The start screen, with both armies waiting. */
function home() {
  paused = duel = split = false;
  sound.sleep(false);
  build(RIVALS[pick].place);
  board = new C.Board();
  taken = [];
  setUp();
  mode = 'start';
  views[0].fade = 1;
  screen();
}
/** Next match, after the app has shown an ad or not. */
function start() {
  if (mode !== 'won') return mode === 'start' && play();
  begin(split ? 'split' : duel ? 'pass' : null, duel ? 0 : result.fresh ? pick : rival);
}
const play = () => {
  const g = career.s.game;
  begin(null, pick, g?.rival === pick ? g.moves : []);
};
const press = (el, f) =>
    el.addEventListener('click', () => {
      sound.unlock();
      sound.play.tap();
      f();
      el.blur();
    }),
  btn = (id, f) => press($(id), f);
btn('play', play);
btn('duel', () => ((mode = 'two'), screen()));
btn('t-pass', () => begin('pass', 0));
btn('t-split', () => begin('split', 0));
btn('t-back', () => ((mode = 'start'), screen()));
btn('seats', () => {
  save.facing = save.facing === false;
  store();
  screen();
});
btn('next', () => (window.Mav ? send('again') : start()));
btn('home', home);
btn('leave', () => (home(), send('over')));
btn('s-army', () => ((mode = 'army'), screen()));
btn('army-done', () => ((mode = 'start'), screen()));
for (const [id, d] of [['r-prev', -1], ['r-next', 1]])
  btn(id, () => {
    pick = clamp(pick + d, 0, Math.min(career.s.step, RIVALS.length - 1));
    if (M.PLACES[RIVALS[pick].place] !== place) home();
    screen();
  });
for (const v of views) {
  press(v.q('prev'), () => other(v, -1));
  press(v.q('after'), () => other(v, 1));
}
btn('undo', undo);
btn('hint', hint);
btn('settings', () => send('settings'));
btn('p-settings', () => send('settings'));
btn('pause', pause);
btn('resume', resume);
btn('sound', toggle);
btn('double', () => send('reward', { kind: 'double' }));
document.addEventListener('visibilitychange', () => (document.hidden ? pause() : !paused && sound.sleep(false)));

// ---------------------------------------------------------------- every frame
let before = 0,
  ratio = Math.min(2, devicePixelRatio || 1),
  lag = 0,
  odd = true,
  size = '';
const busy = () => ['play', 'promo', 'over'].includes(mode) && !paused;
function layout() {
  // The banner is hidden during a match, so the court takes the whole screen.
  const h = innerHeight - (busy() ? 0 : inset),
    w = innerWidth,
    key = `${w} ${h} ${ratio} ${split} ${save.facing}`;
  if (key === size) return;
  size = key;
  canvas.style.height = `${h}px`;
  renderer.setPixelRatio(ratio);
  renderer.setSize(w, h, false);
  document.documentElement.style.setProperty('--high', `${h}px`);
  const part = split ? h / 2 : h;
  for (const v of views) {
    v.w = w;
    v.h = part;
    v.y = split && !v.i ? h - part : 0;
    v.flip = split && v.i === 1 && save.facing !== false;
    const c = v.camera;
    c.aspect = w / part;
    // A tall phone sees more above and below, a wide screen more to the sides.
    v.fov = clamp(74 - (c.aspect - 0.5) * 18, 50, 76);
    c.fov = v.fov;
    c.updateProjectionMatrix();
  }
}
addEventListener('resize', layout);
function render() {
  let done = 0;
  for (const v of live()) {
    prepare(v);
    renderer.setScissorTest(split);
    const y = split ? (v.i ? v.h : 0) : 0;
    renderer.setViewport(0, y, v.w, v.h);
    renderer.setScissor(0, y, v.w, v.h);
    const e = v.camera.projectionMatrix.elements,
      turned = () => {
        // Half a turn of the picture, for the player on the other side of the phone.
        if (v.flip) for (let i = 0; i < 16; i++) if (i % 4 < 2) e[i] *= -1;
      };
    turned();
    renderer.render(scene, v.camera);
    turned();
    if (!done++) renderer.shadowMap.needsUpdate = false;
  }
}
function frame(now) {
  requestAnimationFrame(frame);
  const real = Math.max(0, (now - before) / 1000),
    dt = Math.min(0.05, real);
  before = now;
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
  renderer.shadowMap.needsUpdate = !(odd = !odd);
  render();
}
let pace = 1; // of the time: slow motion and short stops
/** The match, without drawing. */
function step(real) {
  let dt = real;
  if (freeze > 0) {
    freeze -= real;
    dt *= 0.04;
  } else if (slow > 0) {
    slow -= real;
    dt *= 0.26;
  } else if (hurry && script) dt *= 2.6;
  pace = dt / real;
  clock += dt;
  joy = Math.max(0, joy - dt * 0.25);
  if (script && script.next(dt).done && script) settle();
  if (brain) {
    // A few milliseconds per picture, so that nothing stutters.
    const t = performance.now();
    thought += real;
    while (answer === null && (still || performance.now() - t < 7)) {
      const r = brain.next();
      if (r.done) answer = r.value;
    }
    if (answer !== null && thought > 0.55) {
      brain = null;
      perform(answer);
    }
  }
  for (const s in on) on[s].step(dt);
  for (let i = dying.length - 1; i >= 0; i--) if (fall(dying[i], dt)) dying.splice(i, 1);
  if (mode === 'won' && counted < 1 && result) {
    const n = Math.floor(counted * 12);
    counted = Math.min(1, counted + real / 1.1);
    if (!duel && Math.floor(counted * 12) !== n) sound.play.tick();
    pay();
  }
}
/** Someone who flies, lands and burns away. True when nothing is left. */
function fall(d, dt) {
  const { body: b, v, how } = d;
  d.t += dt;
  if (d.t > 0) {
    v[1] -= (how.star ? 7 : 10) * dt;
    b.x += v[0] * dt;
    b.y += v[1] * dt;
    b.z += v[2] * dt;
    if (how.star) {
      b.tilt -= dt * 13;
      if (Math.random() < 0.8) puff(V(b.x, b.y + 1, b.z), '#a89c8c', 0.5, { life: 0.8 });
      if (d.t > 1.35) {
        for (const [c, s] of [['#ffffff', 5], ['#ffe2a0', 9]]) puff(V(b.x, b.y, b.z), c, s, { add: true, life: 0.7, rise: 0, grow: -0.9 });
        flare(V(b.x * 0.5, 9, b.z * 0.5), '#ffffff', 300);
        b.gone();
        return true;
      }
      b.step(dt);
      return false;
    }
    if (how.squash) b.flat += (0.09 - b.flat) * (1 - Math.exp(-dt * 40));
    else {
      b.flat += (1 - b.flat) * (1 - Math.exp(-dt * 9));
      d.lie = Math.min(1, d.lie + dt / (how.way ? 0.5 : d.air));
      const turns = 1.52 + 2 * PI * (how.flips || 0);
      b.tilt = (how.way || -1) * turns * (how.way ? d.lie * d.lie : how.flips ? d.lie : ease(d.lie));
      b.yaw += (how.spin || 0) * dt * (1 - d.lie * 0.75);
      b.face = b.yaw;
    }
    if (b.y <= 0 && v[1] < 0) {
      if (!d.down) {
        d.down = true;
        if (how.way) b.strike('limp', 9);
        if (!how.squash) sound.play.fall();
        puff(V(b.x, 0.2, b.z), '#7a7064', 1.2, { rise: 0.2 });
        if (how.slam) {
          sound.play.slam();
          shake = 0.2;
          ring(b.x, b.z);
          scar(b.x, b.z, 3);
          rocks(b.x, b.z, 7, 4.5);
          v[1] = 2.6; // up once more
          b.y = 0.01;
        } else if (v[1] < -3 && !how.way) (v[1] *= -0.28), (b.y = 0.01);
      } else {
        b.y = 0;
        v[1] = 0;
      }
      v[0] *= Math.exp(-dt * 6);
      v[2] *= Math.exp(-dt * 6);
    }
  }
  b.step(dt);
  const gone = clamp((d.t - (how.squash ? 0.9 : 1.05)) / 1.1, 0, 1);
  if (gone > 0 && !d.burns) (d.burns = true), sound.play.burn();
  b.mesh.material.userData.gone.value = gone;
  b.mesh.castShadow = gone < 0.5;
  if (gone > 0 && gone < 0.9 && Math.random() < 0.7) burst(V(b.x + rnd(-0.6, 0.6), 0.3, b.z + rnd(-0.6, 0.6)), 1, { power: 0.3, up: 1.8, size: 0.7, life: 1.1, fall: -0.8 });
  if (gone < 1 || views.some((w) => w.hero === b)) return false;
  b.gone();
  return true;
}
const want = V(0, 0, 0),
  goal = { yaw: 0, pitch: 0, roll: 0 };
/** Where these eyes are and what they look at. */
function aim(v, dt) {
  const { cam, look, hero, bob, camera } = v;
  let shot = v.shot;
  const k = 1 - Math.exp(-dt * cam.rate);
  cam.rate += (11 - cam.rate) * (1 - Math.exp(-dt * 2.2));
  goal.yaw = look.yaw;
  goal.pitch = look.pitch;
  goal.roll = 0;
  let near = 0,
    fast = k;
  if (!busyScene()) {
    // Slowly past the two armies.
    const a = Math.sin(clock * 0.11 + 0.4);
    cam.p.set(a * 7, 1.95 + Math.sin(clock * 0.13) * 0.15, 2.9);
    want.copy(cam.p);
    cam.yaw = goal.yaw = a * -0.42;
    cam.pitch = goal.pitch = -0.17;
  } else if (shot) {
    shot.t += dt * pace;
    shot.move?.(shot.t, shot);
    if (v.shot) shot = v.shot;
    want.copy(shot.p);
    if (shot.cut) cam.p.copy(shot.p);
    const dx = shot.at.x - cam.p.x,
      dz = shot.at.z - cam.p.z;
    goal.yaw = Math.atan2(dx, dz);
    goal.pitch = Math.atan2(shot.at.y - cam.p.y, Math.hypot(dx, dz));
    fast = 1 - Math.exp(-dt * shot.rate);
    if (shot.cut) {
      cam.yaw = goal.yaw;
      cam.pitch = goal.pitch;
      cam.roll = 0;
      shot.cut = false;
    }
  } else if (hero) {
    near = 1;
    want.set(hero.x + Math.sin(cam.yaw) * 0.12, hero.y + hero.eye - hero.drop, hero.z + Math.cos(cam.yaw) * 0.12);
    if (v.watch && v.watch !== hero) {
      const dx = v.watch.x - hero.x,
        dz = v.watch.z - hero.z;
      goal.yaw = Math.atan2(dx, dz);
      goal.pitch = Math.atan2(1 + v.watch.y - want.y, Math.hypot(dx, dz)) - 0.02;
      if (v.watch.y < 3) look.yaw = goal.yaw;
    }
    if (v.fallen) {
      // Down we go, and the sky comes into view.
      v.fallen = Math.min(1, v.fallen + dt * 1.5 * Math.max(0.3, pace));
      const f = ease(v.fallen);
      want.y = hero.eye * (1 - f) * hero.flat + 0.35 + hero.y * 0.7;
      goal.pitch = look.pitch + f * 0.75;
      goal.roll = f * 0.75;
    }
    // Walking eyes must not lag behind.
    if ((hero.going || hero.y || v.fallen) && cam.rate > 5) fast = 1 - Math.exp(-dt * 40);
  }
  cam.p.lerp(want, fast);
  const turnRate = shot ? fast : k;
  cam.yaw += turnTo(cam.yaw, goal.yaw) * turnRate;
  cam.pitch += (goal.pitch - cam.pitch) * turnRate;
  cam.roll += (goal.roll - cam.roll) * k;
  v.kick = Math.max(0, v.kick - dt * 3.5);
  const fov = v.fov - v.kick * v.kick * 9;
  if (Math.abs(camera.fov - fov) > 0.01) {
    camera.fov = fov;
    camera.updateProjectionMatrix();
  }
  camera.position.set(cam.p.x + rnd(-shake, shake), Math.max(0.12, cam.p.y + rnd(-shake, shake) + Math.sin(clock * 1.7) * 0.012 * near + bob.y), cam.p.z + rnd(-shake, shake));
  camera.rotation.set(cam.pitch + rnd(-shake, shake) * 0.4, cam.yaw + PI, cam.roll + rnd(-shake, shake) * 0.4);
  camera.updateMatrixWorld();
  // While the soul flies, all bodies are visible and no hands.
  v.inside = !!near && Math.hypot(cam.p.x - hero.x, cam.p.z - hero.z) < 0.55;
  v.eyes.visible = v.inside && !v.fallen && !!on[hero.sq];
  v.drawHands(dt);
  v.red = Math.max(0, v.red - dt * 2.4);
  v.fade = Math.max(0, v.fade - dt * 2.4);
  const el = v.q('flash');
  el.style.background = v.fade > 0.02 ? '#000' : '#a01408';
  el.style.opacity = v.fade > 0.02 ? v.fade : v.red * 0.6;
}
const busyScene = () => ['play', 'promo', 'over', 'won'].includes(mode);
/** Shows and hides what this player may see, right before the picture is made. */
function prepare(v) {
  const { cam, hero, goals } = v,
    playing = mode === 'play' && !v.shot;
  for (const s in on) {
    const b = on[s],
      far = Math.hypot(b.x - cam.p.x, b.z - cam.p.z),
      foe = b.side !== me(v),
      t = goals.length && foe && goals.some((m) => to(m) === b.sq);
    b.mesh.visible = !(b === hero && v.inside) && !(v.shot && far < 0.8);
    b.tag.visible = playing && b !== hero && far > (!foe || script ? 4.4 : 2);
    b.tag.scale.setScalar(t ? 0.62 + Math.sin(clock * 6) * 0.05 : 0.4);
    b.tag.material.opacity = t ? 1 : 0.8;
    b.mesh.material.userData.rim.value.copy(RIM[b.side]).multiplyScalar(t ? 3.2 + Math.sin(clock * 6) : clamp(far / 9, 0.12, 1));
  }
  for (const { body } of dying) {
    body.mesh.visible = !(body === hero && !v.shot);
    body.mesh.material.userData.rim.value.copy(RIM[body.side]).multiplyScalar(0.3);
  }
  for (const w of views) w.eyes.parent.visible = w === v;
  drawSpots(v);
  air.position.set(cam.p.x, 5, cam.p.z);
}
/** Everything that moves by itself. */
function draw(dt) {
  const t = dt * pace;
  shake *= Math.exp(-dt * 8);
  for (const v of live()) aim(v, dt);
  drawEffects(t);
  drawThings(t);
  gloom = script ? gloom : Math.max(0, gloom - dt * 2);
  dim += (gloom - dim) * (1 - Math.exp(-dt * 6));
  moon.intensity = place.power * (1 - dim * 0.75);
  sky.intensity = 1.25 * (1 - dim * 0.6);
  scene.environmentIntensity = 0.75 * (1 - dim * 0.6);
  // Fire, audience, snow or embers.
  fires.forEach((l, i) => (l.intensity = l.power0 * (1 - dim * 0.6) * (0.86 + 0.14 * Math.sin(clock * 11 + i * 2) * Math.sin(clock * 7.3 + i))));
  const high = 1 + Math.min(1, joy) * 0.25;
  for (const { f, a } of flames) {
    const q = 1 + Math.sin(clock * 13 + a) * 0.09 + Math.sin(clock * 21 + a * 2) * 0.06;
    f[0].scale.set(1.35 * q, 1.9 * (2 - q) * high, 1);
    f[1].scale.set(0.6 * q, 0.95 * q * high, 1);
  }
  court.traverse((o) => {
    if (o.userData.burn === undefined) return;
    // The banners of the losers burn.
    o.userData.burn += t * 0.4;
    o.material.userData.gone.value = clamp(o.userData.burn, 0, 1);
    if (o.userData.burn > 1.1) delete o.userData.burn;
  });
  const { list } = people.userData;
  list.forEach(([x, y, z, a], i) => {
    T3.position.set(x, y + Math.max(0, Math.sin(clock * (5 + (i % 5)) + i)) * 0.28 * Math.min(1, joy) + Math.sin(clock + i) * 0.015, z);
    T3.rotation.set(0, a, 0);
    T3.scale.setScalar(0.95 + (i % 4) * 0.05);
    T3.updateMatrix();
    people.setMatrixAt(i, T3.matrix);
  });
  people.instanceMatrix.needsUpdate = true;
  drawAir(t);
}
let dim = 0;
/** Snow, embers or dust around the camera. */
const air = (() => {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(220 * 3).map(() => rnd(-1, 1)), 3));
  const m = new THREE.Points(g, new THREE.PointsMaterial({ map: glowMap, size: 0.08, transparent: true, depthWrite: false, opacity: 0.7 }));
  m.frustumCulled = false;
  scene.add(m);
  return m;
})();
function drawAir(dt) {
  const p = air.geometry.attributes.position,
    v = place.ember ? 0.05 : place.snow ? -0.09 : -0.01;
  air.material.color.set(place.ember ? '#ff8a3a' : place.snow ? '#e8f2f8' : '#ffc890');
  air.material.size = place.snow ? 0.09 : 0.05;
  for (let i = 0; i < p.count; i++) {
    let y = p.getY(i) + v * dt * (1 + (i % 5) * 0.3);
    if (y < -1) y = 1;
    if (y > 1) y = -1;
    p.setY(i, y);
    p.setX(i, p.getX(i) + Math.sin(clock * 0.6 + i) * dt * 0.01);
  }
  p.needsUpdate = true;
  air.scale.set(14, 6, 14);
}
moon.position.set(-13, 19, -7);

// ---------------------------------------------------------------- called by the app
window.Pawnfall = {
  /** Saved values from the phone, sent once after "ready". */
  configure(json) {
    try {
      const s = JSON.parse(json || '{}');
      if (s.career && s.career.played >= career.s.played) {
        save = { ...save, ...s };
        career = new C.Career(save.career);
      } else if ('sound' in s) save.sound = s.sound;
    } catch {
      /* nothing saved yet */
    }
    document.body.classList.add('in-app');
    sound.mute(!save.sound);
    pick = Math.min(career.s.step, RIVALS.length - 1);
    if (career.s.game) pick = career.s.game.rival;
    dress();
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
    if (k === 'double' && mode === 'won' && !doubled && !duel) {
      doubled = true;
      counted = 0.5;
      career.s.coins += result.coins;
      sound.play.coins();
    } else if (k === 'help') {
      career.s.undos += 3;
      career.s.hints += 3;
      sound.play.buy();
    }
    store();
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
    const { hero, goals } = views[split ? board.turn : 0];
    return { mode, split, paused, turn: board.turn, moves: board.past.length, busy: !!script || !!brain, hero: hero && [hero.kind, C.name(hero.sq)].join(' '), goals: goals.map((m) => C.name(to(m))), coins: career.s.coins, step: career.s.step, undos: career.s.undos, triangles: renderer.info.render.triangles, calls: renderer.info.render.calls, memory: [renderer.info.memory.geometries, renderer.info.memory.textures] };
  },
};
if (new URLSearchParams(location.search).has('debug')) {
  const debug = (window.Pawnfall.debug = {
    skip(seconds) {
      let i = 0;
      for (let t = 0; t < seconds; t += 1 / 60) {
        step(1 / 60);
        // The hands and eyes move with the time as well.
        if (i++ % 3 === 0) draw(1 / 20);
      }
    },
    draw(n = 1) {
      for (let i = 0; i < n; i++) draw(0.016);
      renderer.shadowMap.needsUpdate = true;
      render();
    },
    /** A position, seen by the one on this square. `two`: 'pass' or 'split'. */
    go(fen, s, o = {}) {
      build(o.place ?? 0);
      begin(o.two || null, o.rival ?? 0);
      if (o.place !== undefined) build(o.place);
      board = new C.Board(fen);
      asked = 9;
      setUp();
      taken = o.taken || [];
      for (const v of live()) {
        v.q('banner').className = 'banner';
        v.q('pops').textContent = '';
        v.fade = 0;
        const b = on[C.square(s)];
        become(v, me(v) === b.side ? b : first(v), true);
      }
      debug.skip(0.8);
    },
    move(a, b, p = 0) {
      const m = board.moves().find((x) => from(x) === C.square(a) && to(x) === C.square(b) && (!p || promo(x) === p));
      perform(m);
    },
    play: perform,
    /** Until it is the player's turn again, or the match is over. */
    settle(limit = 40) {
      for (let t = 0; t < limit && (script || brain) && mode !== 'won'; t += 0.25) debug.skip(0.25);
      return mode;
    },
    /** Where a square is on the screen. */
    where: (s, i = 0, high = 0) => {
      const v = views[i],
        [x, z] = spot(C.square(s));
      v.camera.updateMatrixWorld();
      let [a, b] = v.place(x, high, z);
      if (v.flip) [a, b] = [v.w - a, v.h - b];
      return [a, b + v.y];
    },
    views,
    look: views[0].look,
    cam: views[0].cam,
    shot: (p, at) => views[0].film(V(...p), V(...at), null, { rate: 99 }),
    pose: (s, name) => on[C.square(s)].strike(name, 99),
  });
  Object.defineProperties(debug, { still: { set: (v) => (still = v) }, how: { set: (v) => (forced = v) }, board: { get: () => board }, career: { get: () => career }, on: { get: () => on }, dying: { get: () => dying }, script: { get: () => !!script } });
}
sound.mute(!save.sound);
if (career.s.game) pick = career.s.game.rival;
pick = Math.min(pick, RIVALS.length - 1);
dress();
home();
requestAnimationFrame(frame);
send('ready');
