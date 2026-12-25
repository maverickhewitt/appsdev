import * as THREE from 'three';
import * as C from './core.js';
import * as M from './models.js';
import * as X from './textures.js';
import * as sound from './sound.js';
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
  mode = 'start', // start, play, promo, over (the last scene), won, army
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
  camera = new THREE.PerspectiveCamera(72, 1, 0.06, 200);
camera.rotation.order = 'YXZ';
scene.add(camera);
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

// ---------------------------------------------------------------- how they stand and strike: angles of the joints
const STAND = {
    [P]: { torso: [0.1, 0.2, 0], RU: [-0.6, 0, -0.1], RL: [-1.95, 0, 0.2], LU: [-0.95, 0, 0.1], LL: [-1.7, 0, -0.2], RT: [0.2, 0, -0.08], RC: [0.2, 0, 0], LT: [-0.3, 0, 0.08], LC: [0.25, 0, 0] },
    [N]: { torso: [0.04, -0.15, 0], RU: [-0.45, 0, -0.2], RL: [-1.0, 0, 0.1], RP: [0.25, 0, 0], LU: [0.1, 0, 0.2], LL: [-0.4, 0, 0], RT: [0.12, 0, -0.1], LT: [-0.18, 0, 0.08], LC: [0.12, 0, 0] },
    [B]: { torso: [0.05, 0, 0], RU: [-0.6, 0, -0.25], RL: [-0.95, 0, 0], RP: [0.05, 0, 0], LU: [-0.25, 0, 0.1], LL: [-1.3, 0, -0.7] },
    [R]: { torso: [0.08, 0.1, 0], RU: [-0.5, 0, -0.15], RL: [-1.15, 0, 0.35], RP: [0.1, 0.25, 0], LU: [-0.55, 0, 0.05], LL: [-0.95, 0, -0.75], RT: [0.05, 0, -0.16], LT: [-0.12, 0, 0.16] },
    [Q]: { torso: [-0.03, 0.25, 0], RU: [-0.3, 0, -0.15], RL: [-1.0, 0, 0.1], LU: [-0.15, 0, 0.35], LL: [-1.5, 0, -0.9], RT: [0.08, 0, -0.04], LT: [-0.1, 0, 0.05] },
    [K]: { torso: [-0.05, 0, 0], RU: [0.15, 0, -0.55], RL: [-0.9, 0, 0.9], LU: [-0.5, 0, 0.2], LL: [-1.1, 0, 0], RT: [0.05, 0, -0.1], LT: [-0.05, 0, 0.1] },
  },
  POSE = {
    jab: { torso: [0.15, -0.45, 0], LU: [-1.5, 0, -0.05], LL: [-0.08, 0, 0], RU: [-0.5, 0, -0.1], RL: [-2, 0, 0.2] },
    cross: { torso: [0.2, 0.6, 0], RU: [-1.5, 0, 0.05], RL: [-0.08, 0, 0], LU: [-0.7, 0, 0.1], LL: [-2, 0, -0.2] },
    dip: { torso: [0.55, -0.6, 0], RU: [0.5, 0, -0.1], RL: [-1.7, 0, 0], LU: [-0.9, 0, 0.1], LL: [-1.8, 0, 0], RT: [-0.6, 0, 0], RC: [1, 0, 0], LT: [-0.7, 0, 0], LC: [1.1, 0, 0], drop: 0.14 },
    upper: { torso: [-0.25, 0.6, 0], RU: [-2.5, 0, 0.1], RL: [-0.7, 0, 0], LU: [-0.5, 0, 0.2], LL: [-1.6, 0, 0] },
    raise: { torso: [-0.3, -0.35, 0], RU: [-2.9, 0, -0.15], RL: [-0.8, 0, 0], RP: [0.4, 0, 0], LU: [-0.8, 0, 0.5], LL: [-0.8, 0, 0], RT: [0.5, 0, 0], RC: [0.9, 0, 0], LT: [-0.9, 0, 0], LC: [1.2, 0, 0] },
    slash: { torso: [0.5, 0.5, 0], RU: [-0.85, 0, 0.35], RL: [-0.1, 0, 0], RP: [1.15, 0, 0], LU: [0.5, 0, 0.5], LL: [-0.3, 0, 0], RT: [0.4, 0, 0], RC: [0.6, 0, 0], LT: [-0.8, 0, 0], LC: [0.9, 0, 0], drop: 0.12 },
    call: { torso: [-0.2, 0, 0], RU: [-2.5, 0, -0.2], RL: [-0.35, 0, 0], RP: [1.3, 0, 0], LU: [-1.4, 0, 0.6], LL: [-0.4, 0, 0] },
    cast: { torso: [0.2, 0.35, 0], RU: [-1.45, 0, 0.1], RL: [-0.1, 0, 0], RP: [0.75, 0, 0], LU: [0.4, 0, 0.5], LL: [-0.6, 0, 0], LT: [-0.45, 0, 0], LC: [0.4, 0, 0], drop: 0.04 },
    lift: { torso: [-0.35, 0, 0], RU: [-2.7, 0, 0.25], RL: [-0.75, 0, 0], RP: [0.2, 0, 0], LU: [-2.7, 0, -0.25], LL: [-0.75, 0, 0], RT: [0.2, 0, -0.1], LT: [-0.3, 0, 0.1] },
    slam: { torso: [0.75, 0, 0], RU: [-1.05, 0, 0.3], RL: [-0.1, 0, 0], RP: [1.35, 0, 0], LU: [-1.05, 0, -0.3], LL: [-0.1, 0, 0], RT: [-0.7, 0, -0.1], RC: [1, 0, 0], LT: [-0.9, 0, 0.1], LC: [1.1, 0, 0], drop: 0.17 },
    aim: { torso: [0, 0.1, 0], RU: [-1.55, 0, 0.12], RL: [-0.04, 0, 0], LU: [-1.55, 0, -0.12], LL: [-0.04, 0, 0], RT: [0.15, 0, -0.1], LT: [-0.2, 0, 0.1] },
    bangR: { torso: [-0.1, -0.1, 0], RU: [-2.05, 0, 0.1], RL: [-0.25, 0, 0], LU: [-1.55, 0, -0.12], LL: [-0.04, 0, 0] },
    bangL: { torso: [-0.1, 0.25, 0], RU: [-1.6, 0, 0.12], RL: [-0.1, 0, 0], LU: [-2.05, 0, -0.1], LL: [-0.25, 0, 0] },
    chamber: { torso: [-0.2, 0, 0], RT: [-1.5, 0, 0], RC: [1.9, 0, 0], RU: [-0.4, 0, -0.7], LU: [-0.4, 0, 0.6] },
    boot: { torso: [-0.55, 0, 0], RT: [-1.65, 0, 0], RC: [0.05, 0, 0], RU: [0.3, 0, -0.9], RL: [-0.6, 0, 0], LU: [0.2, 0, 0.9], LC: [0.15, 0, 0] },
    hurt: { torso: [-0.5, 0.2, 0], head: [-0.4, 0, 0], RU: [-1.0, 0, -0.9], RL: [-0.6, 0, 0], LU: [-1.1, 0, 0.8], LL: [-0.7, 0, 0], RT: [-0.4, 0, 0], RC: [0.5, 0, 0], LT: [0.2, 0, 0], LC: [0.4, 0, 0] },
    limp: { torso: [-0.15, 0.2, 0.1], head: [-0.3, 0.4, 0], RU: [-0.4, 0, -1.3], RL: [-0.5, 0, 0], LU: [-0.3, 0, 1.4], LL: [-0.4, 0, 0], RT: [-0.5, 0, -0.2], RC: [0.8, 0, 0], LT: [-0.1, 0, 0.2], LC: [0.2, 0, 0] },
    shock: { torso: [-0.35, 0, 0], head: [-0.5, 0, 0], RU: [-0.4, 0, -1.4], RL: [-0.8, 0, 0], LU: [-0.4, 0, 1.4], LL: [-0.8, 0, 0], RC: [0.4, 0, 0], LC: [0.4, 0, 0] },
    kneel: { torso: [0.45, 0, 0], head: [0.5, 0, 0], RU: [-0.4, 0, -0.1], RL: [-0.4, 0, 0], LU: [-0.4, 0, 0.1], LL: [-0.4, 0, 0], RT: [0.1, 0, 0], RC: [1.55, 0, 0], LT: [-1.5, 0, 0], LC: [1.5, 0, 0], drop: 0.43 },
    cheer: { torso: [-0.15, 0, 0], head: [-0.2, 0, 0], RU: [-2.9, 0, -0.2], RL: [-0.2, 0, 0], RP: [1.4, 0, 0], LU: [-2.7, 0, 0.4], LL: [-0.3, 0, 0] },
  };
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
    this.mesh.position.set(this.x, this.y, this.z);
    this.mesh.rotation.y = this.yaw;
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
  eyes = new THREE.Group(),
  sets = {};
camera.add(eyes);
function hands(k, team) {
  const key = k * 2 + team;
  if (sets[key]) return sets[key];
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
    set.now.F = [0.05, -1.2, -0.3, -0.4, 0, 0];
  }
  eyes.add(g);
  return (sets[key] = set);
}
let mine = null; // the hands in use
/** Moves the hands somewhere: only the ones named, the others go back. */
const show = (o, rate = 18) => {
  if (!mine) return;
  mine.want = { ...VIEW[mine.kind], ...o };
  mine.rate = rate;
};
const elbow = V(0, 0, 0),
  FORWARD = V(0, 0, 1),
  bob = { x: 0, y: 0 };
function drawHands(dt) {
  for (const k in sets) sets[k].g.visible = sets[k] === mine;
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
      t = mine.want.F || [0.05, -1.2, -0.3, -0.4, 0, 0];
    for (let i = 0; i < 6; i++) n[i] += (t[i] - n[i]) * e;
    mine.boot.position.set(n[0], n[1], n[2]);
    mine.boot.rotation.set(n[3], n[4], n[5]);
  }
}
/** Something held in the right (or left) hand, in the world. */
const tip = (o) => {
  camera.updateMatrixWorld();
  return camera.localToWorld(V(...o));
};

// ---------------------------------------------------------------- sparks, smoke, lightning
const bits = [],
  T3 = new THREE.Object3D(),
  tint = new THREE.Color(),
  MANY = 360,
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
        const wide = clamp(p.distanceTo(camera.position) * 0.16, 0.12, 1.8) * (w === 0.28 ? 1 : 0.45);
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

// ---------------------------------------------------------------- the match
let board = new C.Board(),
  on = {}, // the fighters by square
  dying = [],
  hero = null, // the one whose eyes we use
  last = null, // the last fighter chosen by the player
  script = null, // what is happening right now
  brain = null, // the thinking opponent
  thought = 0,
  answer = null, // what it has decided
  duel = false,
  rival = 0,
  taken = [],
  goals = [], // allowed moves of the hero
  wish = -1, // the square of a hint
  asked = 0,
  bigMap = false,
  shot = null, // a camera that is nobody's eyes
  watch = null, // someone to look at
  fallen = 0, // the hero is falling
  black = 0,
  fade = 0;
const look = { yaw: 0, pitch: -0.2 },
  cam = { p: V(0, 9, -19), yaw: 0, pitch: -0.4, roll: 0, rate: 7 };
const me = () => (duel ? board.turn : 0),
  myTurn = () => mode === 'play' && !script && (duel || board.turn === 0);
function clear() {
  for (const s in on) on[s].gone();
  dying.forEach((d) => d.body.gone());
  on = {};
  dying = [];
  hero = shot = watch = script = brain = null;
  fallen = 0;
  mine = null;
  zap = null;
}
function setUp() {
  clear();
  for (let s = 0; s < 64; s++) if (board.at[s]) on[s] = new Body(board.at[s], s);
}
function begin(two, index, moves = []) {
  sound.unlock();
  duel = two;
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
  bigMap = false;
  fade = 1;
  asked = moves.length ? 9 : 0;
  become(first(), true);
  if (!moves.length) shout('Fight!');
  joy = 1;
  screen();
  send('start');
  if (!myTurn()) reply();
}
/** Remembers what a move takes, for the prize. */
function note(m) {
  const prey = mark(m) === 2 ? P : kind(board.at[to(m)]);
  if (prey) taken.push([prey, board.turn]);
}
/** Someone who can do something: the last one chosen, or the best placed. */
function first() {
  const l = board.moves(),
    count = {};
  for (const m of l) count[from(m)] = (count[from(m)] || 0) + 1;
  if (last && on[last.sq] === last && last.side === board.turn && count[last.sq]) return last;
  if (board.past.length < 2) return on[board.turn ? 51 : 12] || on[l.length ? from(l[0]) : board.kings[board.turn]];
  const s = Object.keys(count).sort((a, b) => count[b] - count[a])[0];
  return on[s ?? board.kings[me()]];
}
/** Looks through the eyes of this fighter. */
function become(b, quick) {
  if (!b) return;
  const same = hero === b && !quick;
  hero = b;
  shot = null;
  watch = null;
  fallen = 0;
  if (b.side === me()) last = b;
  look.yaw = b.face = outlook(b);
  look.pitch = -0.21;
  mine = hands(b.kind, b.side);
  mine.want = VIEW[b.kind];
  if (!same) for (const s of ['R', 'L']) mine.now[s] = [...VIEW[b.kind][s]].map((v, i) => (i === 1 ? v - 0.35 : v));
  if (quick) {
    cam.p.set(b.x, b.eye, b.z);
    cam.yaw = look.yaw;
    cam.pitch = look.pitch;
    cam.rate = 7;
  } else if (same) cam.rate = 6;
  else {
    // The soul flies over.
    cam.rate = 1.5;
    sound.play.soul();
  }
  wish = -1;
  choose();
}
/** Where to look first: ahead, but not at the wall behind the enemy. */
function outlook(b) {
  const row = b.side ? 7 - (b.sq >> 3) : b.sq >> 3;
  if (row < 5) return b.home;
  let x = 0,
    z = 0;
  for (const m of board.moves())
    if (from(m) === b.sq) {
      const [u, v] = spot(to(m)),
        k = board.at[to(m)] ? 6 : 1;
      x += (u - b.x) * k;
      z += (v - b.z) * k;
    }
  if (Math.hypot(x, z) < 1) [x, z] = [-b.x, -b.z];
  return Math.atan2(x, z);
}
function choose() {
  goals = myTurn() && hero ? board.moves().filter((m) => from(m) === hero.sq) : [];
  drawMap();
  screen();
}
/** The next or previous fighter that can move. */
function other(d) {
  if (!myTurn()) return;
  const l = [...new Set(board.moves().map(from))].sort((a, b) => ((a >> 3) - (b >> 3)) * 8 + (a & 7) - (b & 7)),
    i = l.indexOf(hero?.sq);
  become(on[l[(i + d + l.length) % l.length]]);
  asked = Math.max(asked, 2);
}
function go(m) {
  if (!myTurn()) return;
  if (promo(m)) {
    promotion = goals.filter((x) => to(x) === to(m));
    mode = 'promo';
    return screen();
  }
  perform(m);
}
let promotion = [];
function perform(m) {
  goals = [];
  bigMap = false;
  hurry = false;
  asked++;
  wish = -1;
  const own = duel || board.turn === 0;
  note(m);
  const prey = mark(m) === 2 ? to(m) - (board.turn ? -8 : 8) : to(m);
  board.make(m);
  if (!duel) {
    career.s.game = { rival, moves: board.past.map((p) => p[0]) };
    store();
  }
  script = act(m, prey, own);
  drawMap();
  screen();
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
  if (board.check()) {
    shout(duel || board.turn === 0 ? 'Check!' : 'Check!', board.turn === 0 && !duel ? 'Your king is in danger' : '');
    sound.play.check();
    buzz(true);
  }
  if (duel) {
    last = null;
    become(first());
  } else if (board.turn === 0) become(first(), black > 0.5);
  else {
    choose();
    reply();
  }
  drawMap();
}

// ---------------------------------------------------------------- scripts: every yield waits for the next picture and returns its time
function* wait(s) {
  while (s > 0) s -= yield;
}
function* both(...l) {
  const live = l.map((g) => (g.next(), g));
  while (live.length) {
    const dt = yield;
    for (const g of [...live]) if (g.next(dt).done) live.splice(live.indexOf(g), 1);
  }
}
const seen = (b) => hero === b && !shot;
/** Turns to a place, with the eyes too. */
function* turn(b, x, z, time = 0.28) {
  const yaw = Math.atan2(x - b.x, z - b.z);
  if (Math.hypot(x - b.x, z - b.z) < 0.05) return;
  b.face = yaw;
  if (seen(b)) {
    const from1 = look.yaw,
      p = look.pitch,
      d = turnTo(look.yaw, yaw);
    for (let t = 0; t < time; ) {
      t += yield;
      const k = ease(clamp(t / time, 0, 1));
      look.yaw = from1 + d * k;
      look.pitch = p + (-0.1 - p) * k;
    }
  } else yield* wait(time * 0.6);
}
function* walk(b, x, z, speed = 4.6, leap = 0) {
  const x0 = b.x,
    z0 = b.z,
    far = Math.hypot(x - x0, z - z0);
  if (far < 0.05) return;
  const time = clamp(far / speed, 0.3, 2.3);
  let foot = 0;
  for (let t = 0; t < time; ) {
    t += yield;
    const k = clamp(t / time, 0, 1),
      e = leap ? k : k < 0.12 ? (k * k) / 0.2256 : k > 0.88 ? 1 - ((1 - k) * (1 - k)) / 0.2256 : (k - 0.06) / 0.88;
    b.x = x0 + (x - x0) * e;
    b.z = z0 + (z - z0) * e;
    b.y = leap * 4 * k * (1 - k);
    b.going = leap ? 0.15 : Math.min(1, Math.min(k, 1 - k) * 9);
    b.steps = far * e * 2.5;
    if (seen(b) && !leap) {
      bob.x = Math.sin(b.steps) * 0.012 * b.going;
      bob.y = -Math.abs(Math.cos(b.steps)) * 0.014 * b.going;
    }
    const f = Math.floor(b.steps / PI);
    if (f !== foot && !leap) {
      foot = f;
      sound.play.step(b.kind === R);
      if (b.kind === R) shake = Math.max(shake, seen(b) ? 0.02 : 0.012);
    }
  }
  b.going = b.y = 0;
  bob.x = bob.y = 0;
}
/** The one who is hit staggers. */
function hurt(foe, power, at) {
  foe.mesh.material.userData.rim.value.copy(RIM[foe.side]).multiplyScalar(0.3);
  foe.strike('hurt', 26);
  shake = Math.max(shake, power);
  burst(at || V(foe.x, 1.5, foe.z), 14, { color: ['#ffdf9a', '#ffb14a', '#fff'], power: 2.4, size: 0.7, life: 0.4 });
  buzz(power > 0.05);
  if (seen(foe)) redden(0.5);
}
let red = 0;
const redden = (v) => (red = Math.max(red, v));
/** The last blow: a slow moment, then the fallen one flies and burns away. */
function down(foe, by, how, word) {
  const dx = foe.x - by.x,
    dz = foe.z - by.z,
    l = Math.hypot(dx, dz) || 1,
    { push = 3, up = 2.5, spin = 0, wait: pause = 0 } = how;
  slow = 0.4;
  joy = 1;
  sound.play.cheer(0.5);
  foe.face = foe.yaw = Math.atan2(-dx, -dz);
  foe.strike(how.pose || 'limp', 12);
  foe.tag.visible = false;
  dying.push({ body: foe, v: [(dx / l) * push, up, (dz / l) * push], spin, t: -pause, lie: 0, how });
  if (seen(foe)) {
    fallen = 0.001;
    redden(1);
    shake = 0.16;
  } else if (word) {
    const [x, y] = place2d(foe.x, 2.1, foe.z);
    pop(word, x, y, 'gold');
  }
  buzz(true);
}
const HOW = {
  /** Three punches, the last one from below. */
  *[P](b, foe) {
    b.strike('jab', 30);
    show({ L: [-0.02, -0.07, -0.8, 0.1, 0.1, -0.9] }, 34);
    sound.play.whoosh();
    yield* wait(0.1);
    sound.play.punch();
    hurt(foe, 0.04);
    yield* wait(0.13);
    b.strike('cross', 30);
    show({ R: [0.02, -0.07, -0.82, 0.1, -0.1, 0.9] }, 34);
    sound.play.whoosh();
    yield* wait(0.1);
    sound.play.punch();
    hurt(foe, 0.05);
    yield* wait(0.16);
    b.strike('dip', 18);
    show({ R: [0.14, -0.42, -0.4, 0.8, 0, 0.2] }, 18);
    yield* wait(0.24);
    b.strike('upper', 30);
    show({ R: [0.01, 0.1, -0.68, 1.1, 0, 0] }, 30);
    sound.play.whoosh(0.5);
    yield* wait(0.09);
    sound.play.punch(true);
    hurt(foe, 0.1, V(foe.x, 1.6, foe.z));
    down(foe, b, { push: 1.8, up: 4.4, spin: -2 }, 'Knockout!');
  },
  /** The leap has brought him here with the sword held high. */
  *[N](b, foe) {
    b.strike('raise', 22);
    show({ R: [0.16, 0.08, -0.5, 0.5, 0, -0.35] }, 20);
    sound.play.draw();
    yield* wait(0.2);
    b.strike('slash', 28);
    show({ R: [-0.13, -0.22, -0.62, -1.25, 0.3, 0.9] }, 26);
    sound.play.whoosh(0.5);
    yield* wait(0.11);
    sound.play.slash();
    arc(b, foe);
    hurt(foe, 0.09);
    down(foe, b, { push: 2.4, up: 1.4, spin: 0.5 }, 'Cut down!');
  },
  /** Lightning from the staff. */
  *[B](b, foe) {
    b.strike('call', 10);
    show({ R: [0.09, -0.06, -0.52, -0.1, 0, 0], L: [-0.12, -0.2, -0.5, 0.5, -0.2, -0.4] }, 9);
    sound.play.charge();
    for (let t = 0; t < 0.55; ) {
      const dt = yield;
      t += dt;
      const p = orb(b);
      flare(p, '#7fc0ff', 14 + t * 40);
      if (Math.random() < 0.6) burst(p, 1, { color: ['#9fd4ff', '#e8f6ff'], power: 0.8, up: 0.8, size: 0.5, life: 0.4, fall: 0 });
    }
    b.strike('cast', 26);
    show({ R: [0.04, -0.2, -0.66, -0.75, 0, 0] }, 26);
    yield* wait(0.09);
    sound.play.thunder();
    foe.strike('shock', 30);
    shake = 0.07;
    for (let t = 0; t < 0.42; ) {
      const h = V(foe.x, 1.3, foe.z);
      zap = [orb(b), h];
      flare(h, '#9fd0ff', 260);
      foe.y = Math.min(0.35, t * 1.2);
      foe.yaw += rnd(-0.05, 0.05);
      burst(h, 3, { color: ['#9fd4ff', '#fff'], power: 3, up: 2, size: 0.6, life: 0.4 });
      if (seen(foe)) redden(0.25);
      t += yield;
    }
    zap = null;
    hurt(foe, 0.06);
    down(foe, b, { push: 1.2, up: 0.5, pose: 'shock' }, 'Struck down!');
  },
  /** One blow with the great hammer. */
  *[R](b, foe) {
    b.strike('lift', 11);
    show({ R: [0.1, 0.12, -0.45, 0.75, 0, 0.1], L: [0.0, 0.02, -0.4, 0.75, 0, 0.1] }, 10);
    yield* wait(0.42);
    b.strike('slam', 26);
    show({ R: [0.05, -0.2, -0.62, -1.25, 0, 0], L: [0.0, -0.3, -0.5, -1.25, 0, 0] }, 24);
    sound.play.whoosh(0.7);
    yield* wait(0.12);
    sound.play.slam();
    hurt(foe, 0.2);
    for (let i = 0; i < 9; i++) puff(V(foe.x + Math.sin(i * 0.7) * 0.9, 0.2, foe.z + Math.cos(i * 0.7) * 0.9), '#7a7064', 0.9, { rise: 0.5, life: 0.9 });
    burst(V(foe.x, 0.2, foe.z), 34, { color: ['#8a8072', '#5f574d', '#b0a48f'], power: 4, up: 5, size: 1.5, life: 1.1 });
    down(foe, b, { push: 0.6, up: 2.2, spin: -0.6 }, 'Smashed!');
  },
  /** Two pistols. */
  *[Q](b, foe) {
    b.strike('aim', 14);
    show({ R: [0.055, -0.115, -0.56, 0, 0.03, 0], L: [-0.12, -0.16, -0.5, 0.05, -0.1, 0] }, 14);
    sound.play.draw();
    yield* wait(0.32);
    for (const left of [false, true]) {
      if (left) {
        show({ L: [-0.055, -0.115, -0.56, 0, -0.03, 0] }, 20);
        yield* wait(0.2);
      }
      const p = muzzle(b, left),
        h = V(foe.x, 1.35, foe.z);
      sound.play.shot();
      b.strike(left ? 'bangL' : 'bangR', 34);
      show(left ? { L: [-0.06, -0.03, -0.42, 0.7, -0.03, 0] } : { R: [0.06, -0.03, -0.42, 0.7, 0.03, 0], L: [-0.1, -0.15, -0.52, 0, -0.06, 0] }, 34);
      flare(p, '#ffc070', 200);
      puff(p, '#ffcf7a', 0.55, { add: true, life: 0.12, rise: 0 });
      for (let i = 0; i < 3; i++) puff(p.clone().add(V(rnd(-0.1, 0.1), rnd(0, 0.1), rnd(-0.1, 0.1))), '#8a857c', 0.3, { life: 1.1 });
      for (let i = 1; i < 8; i++) burst(p.clone().lerp(h, i / 8), 1, { color: ['#ffe2a0'], power: 0.1, up: 0.1, size: 0.8, life: 0.16, fall: 0 });
      hurt(foe, 0.06, h);
      if (left) down(foe, b, { push: 2.8, up: 1.6 }, 'Bullseye!');
      else yield* wait(0.16);
    }
  },
  /** The royal boot. */
  *[K](b, foe) {
    b.strike('chamber', 14);
    show({ F: [0.06, -0.5, -0.45, 0.25, 0, 0] }, 12);
    yield* wait(0.3);
    b.strike('boot', 30);
    show({ F: [0.02, -0.17, -0.95, 0.1, 0, 0] }, 26);
    sound.play.whoosh(0.6);
    yield* wait(0.1);
    sound.play.kick();
    hurt(foe, 0.12, V(foe.x, 1.2, foe.z));
    down(foe, b, { push: 8.5, up: 3.2, spin: -1.2 }, 'Kicked out!');
  },
};
const orb = (b) => (seen(b) ? tip([0.1, 0.16, -0.75]) : b.hand(false, 1.03)),
  muzzle = (b, left) => (seen(b) ? tip([left ? -0.055 : 0.055, -0.04, -1]) : b.hand(left, 0.075, 0.36));
/** The shine of a blade. */
function arc(b, foe) {
  const c = V((b.x + foe.x) / 2, 1.35, (b.z + foe.z) / 2),
    a = Math.atan2(foe.x - b.x, foe.z - b.z);
  for (let i = -5; i <= 5; i++) puff(c.clone().add(V(Math.cos(a) * i * -0.13, -i * 0.1, Math.sin(a) * i * 0.13)), '#cfe2ff', 0.22, { add: true, life: 0.18, rise: 0, grow: 0.2 });
}
const REACH = { [P]: 1.02, [N]: 1.25, [R]: 1.35, [K]: 1.12 };
/** One whole move, with everything that is seen of it. */
function* act(m, prey, own) {
  const a = from(m),
    b = to(m),
    one = on[a],
    foe = on[prey] && prey !== a && on[prey].side !== one.side ? on[prey] : null,
    [x, z] = spot(b);
  delete on[a];
  if (foe) {
    delete on[prey];
    foe.tag.visible = false;
  }
  on[b] = one;
  one.sq = b;
  if (own) {
    if (hero !== one) become(one);
  } else if (foe) {
    // The enemy comes for one of us: see it with their eyes.
    if (hero !== foe) become(foe);
    foe.face = Math.atan2(one.x - foe.x, one.z - foe.z);
    yield* wait(0.25);
    yield* turn(foe, one.x, one.z, 0.35);
  } else {
    watch = one;
    yield* wait(0.3);
  }
  if (mark(m) === 1) {
    // Castling: the tower goes around the king.
    const [r, t] = b > a ? [b + 1, b - 1] : [b - 2, b + 1],
      tower = on[r],
      [tx, tz] = spot(t),
      back = one.side ? 1.3 : -1.3;
    delete on[r];
    on[t] = tower;
    tower.sq = t;
    yield* both(
      (function* () {
        yield* turn(one, x, z);
        yield* walk(one, x, z, 3);
      })(),
      (function* () {
        yield* turn(tower, tx, tz + back);
        yield* walk(tower, tower.x, tz + back, 4);
        yield* walk(tower, tx, tz + back, 5);
        yield* walk(tower, tx, tz, 4);
        tower.face = tower.home;
      })(),
    );
  } else if (foe) {
    const far = one.kind === B || one.kind === Q,
      dx = foe.x - one.x,
      dz = foe.z - one.z,
      l = Math.hypot(dx, dz);
    foe.face = Math.atan2(-dx, -dz);
    yield* turn(one, foe.x, foe.z);
    if (!far) {
      const k = Math.max(0, 1 - REACH[one.kind] / l);
      if (one.kind === N) {
        one.strike('raise', 9);
        show({ R: [0.15, 0.05, -0.5, 0.4, 0, -0.3] }, 9);
        sound.play.whoosh(0.5);
      }
      yield* walk(one, one.x + dx * k, one.z + dz * k, 6.4, one.kind === N ? 1.7 : 0);
      if (one.kind === N) (shake = 0.05), sound.play.step(true);
    }
    yield* HOW[one.kind](one, foe);
    yield* wait(seen(foe) ? 1.05 : 0.5);
    if (hero === foe) {
      black = 1;
      yield* wait(0.3);
    }
    one.strike('', 8);
    show({}, 7);
    yield* turn(one, x, z, 0.2);
    yield* walk(one, x, z, 4.6);
  } else {
    yield* turn(one, x, z);
    yield* walk(one, x, z, own ? 5.4 : 6.5, one.kind === N ? 1.5 : 0);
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
    flare(V(x, 1.6, z), '#ffd98a', 300);
    sound.play.mate();
    one.gone();
    on[b] = n;
    if (hero === one) {
      hero = null;
      become(n, true);
    }
    joy = 1;
    yield* wait(0.8);
  }
  if (seen(one)) {
    const y0 = look.yaw,
      d = turnTo(look.yaw, one.home);
    for (let t = 0; t < 0.3; ) {
      t += yield;
      look.yaw = y0 + d * ease(clamp(t / 0.3, 0, 1));
    }
  }
  yield* wait(own ? 0.2 : 0.35);
  watch = null;
}
/** The end of the match. */
function finale(end) {
  mode = 'over';
  brain = null;
  goals = [];
  bigMap = false;
  const loser = board.turn;
  script = (function* () {
    screen();
    if (end === 'mate') {
      const king = on[board.kings[loser]];
      yield* wait(0.3);
      if (duel || loser === 1) sound.play.mate();
      else sound.play.lose();
      shout('Checkmate!');
      mine = null;
      king.strike('kneel', 4);
      joy = 1.4;
      sound.play.cheer(0.9);
      for (const s in on)
        if (on[s].side !== loser) {
          on[s].strike('cheer', rnd(4, 9));
          on[s].face = Math.atan2(king.x - on[s].x, king.z - on[s].z);
        }
      const a = king.home + 0.45;
      shot = { p: V(0, 0, 0), at: V(king.x, 0.95, king.z), rate: 2.2 };
      for (let t = 0; t < 4.2; ) {
        const d = 3.3 + t * 0.2;
        shot.p.set(king.x + Math.sin(a + ease(t / 4.2) * 2.3) * d, 1.5 + t * 0.12, king.z + Math.cos(a + ease(t / 4.2) * 2.3) * d);
        if (Math.random() < 0.12) burst(V(king.x + rnd(-6, 6), 5, king.z + rnd(-6, 6)), 5, { color: ['#ffd98a', '#e07a3a', '#fff'], power: 2, up: 1, life: 1.8, fall: 3 });
        t += yield;
      }
    } else {
      shout('Draw', end === 'stalemate' ? 'No move left' : '');
      yield* wait(1.8);
    }
    const win = end !== 'mate' ? 0.5 : loser === 1 ? 1 : 0;
    result = duel ? { duel: true, win, end, loser } : { win, end, ...career.finish(win, taken.filter((t) => t[1] === 0).map((t) => t[0]), rival) };
    doubled = false;
    if (result.fresh) pick = Math.min(career.s.step, RIVALS.length - 1);
    store();
    mode = 'won';
    send('over');
    if (!duel) sound.play.coins();
    script = null;
    screen();
  })();
}
function undo() {
  if (!myTurn() || board.past.length < (duel ? 1 : 2)) return sound.play.no();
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
  fade = 1;
  last = null;
  sound.play.soul();
  become(first(), true);
}
function hint() {
  if (!myTurn() || brain) return;
  if (!career.s.hints) return rewarded ? send('reward', { kind: 'help' }) : sound.play.no();
  career.s.hints--;
  store();
  const m = C.choose(board, { depth: 3, nodes: 14000 });
  if (hero !== on[from(m)]) become(on[from(m)]);
  wish = to(m);
  drawMap();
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
function drawSpots() {
  const l = goals.filter((m) => !promo(m) || promo(m) === Q);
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
const map = $('map'),
  pen = map.getContext('2d'),
  /** Which square lies in a column and row of the map, seen from the side that moves. */
  cellAt = (c, r) => (me() && duel ? 7 - c + r * 8 : c + (7 - r) * 8);
function drawMap() {
  const S = 47;
  pen.clearRect(0, 0, 376, 376);
  const was = board.past.at(-1)?.[0],
    targets = new Map(goals.map((m) => [to(m), board.at[to(m)] || mark(m) === 2])),
    king = board.check() ? board.kings[board.turn] : -1;
  for (let r = 0; r < 8; r++)
    for (let c = 0; c < 8; c++) {
      const s = cellAt(c, r),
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
      if (p && side(p) === me() && myTurn() && kind(p) !== K && board.hit(s, 1 - side(p))) {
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
map.addEventListener('click', (e) => {
  if (paused || mode !== 'play') return;
  sound.unlock();
  if (!bigMap) {
    bigMap = true;
    asked = Math.max(asked, 3);
    sound.play.tap();
    return screen();
  }
  const b = map.getBoundingClientRect(),
    s = cellAt(clamp(Math.floor(((e.clientX - b.left - 4) / (b.width - 8)) * 8), 0, 7), clamp(Math.floor(((e.clientY - b.top - 4) / (b.height - 8)) * 8), 0, 7));
  touch(s);
});
/** The player means this square: move there, or become who stands there. */
function touch(s) {
  if (!myTurn()) return;
  const m = goals.find((x) => to(x) === s);
  if (m !== undefined) return go(m);
  if (on[s] && on[s].side === me() && on[s] !== hero) become(on[s]);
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
  document.body.dataset.screen = paused ? 'paused' : mode;
  $('sound').setAttribute('aria-pressed', String(save.sound));
  const s = career.s;
  $('coins').textContent = s.coins.toLocaleString('en');
  $('low').className = `${bigMap ? 'big' : ''} ${myTurn() ? '' : 'quiet'} ${script ? 'scene' : ''}`;
  if (mode === 'start') {
    const r = RIVALS[pick];
    $('r-name').textContent = r.name;
    $('r-says').textContent = `"${r.says}"`;
    $('r-prev').disabled = pick === 0;
    $('r-next').disabled = pick >= Math.min(s.step, RIVALS.length - 1);
    $('play').textContent = s.game?.rival === pick && s.game.moves.length ? 'Fight on' : 'Fight';
  }
  if (mode === 'play') {
    $('who').textContent = duel ? `${board.turn ? 'Dark' : 'Light'} army to move` : board.turn && !script ? `${RIVALS[rival].name} thinks…` : myTurn() || board.turn ? 'Your move' : RIVALS[rival].name;
    $('lost').innerHTML = taken
      .filter((t) => t[1] === me())
      .sort((a, b) => b[0] - a[0])
      .map((t) => `<img alt="" src="${icon(t[0], 1 - me())}">`)
      .join('');
    if (hero) $('me').innerHTML = `${NAMES[hero.kind][0]}<small>${NAMES[hero.kind][1]}</small>`;
    $('undo').lastElementChild.textContent = duel ? '' : s.undos || (rewarded ? 'ad' : 0);
    $('hint').lastElementChild.textContent = s.hints || (rewarded ? 'ad' : 0);
    $('undo').lastElementChild.hidden = duel;
    $('undo').classList.toggle('idle', !myTurn() || board.past.length < (duel ? 1 : 2));
    $('hint').classList.toggle('idle', !myTurn());
    $('tip').textContent = myTurn() && s.wins < 1 ? (bigMap ? 'Tap a fighter, then a square' : TIPS[asked] || '') : '';
  }
  if (mode === 'promo') {
    $('p-list').textContent = '';
    for (const m of promotion) {
      const b = document.createElement('button');
      b.dataset.key = promo(m);
      b.innerHTML = `<img alt="" src="${icon(promo(m), me())}">${NAMES[promo(m)][0]}`;
      b.addEventListener('click', () => {
        mode = 'play';
        perform(m);
      });
      $('p-list').append(b);
    }
  }
  if (mode === 'won' && result) {
    const { win, end } = result,
      name = RIVALS[rival].name;
    $('w-title').textContent = duel ? (end === 'mate' ? `${result.loser ? 'Light' : 'Dark'} army wins!` : 'A draw') : win === 1 ? 'Victory!' : win ? 'A draw' : 'Defeated';
    $('w-text').textContent = duel ? 'Again, with the same friend?' : win === 1 ? `${name} kneels before you.` : win ? 'Nobody falls today.' : `${name} takes the field. Every fight teaches you something.`;
    $('w-coins').hidden = duel;
    if (!duel) $('w-coins').innerHTML = `<i class="coin"></i> ${(result.coins * (doubled ? 2 : 1)).toLocaleString('en')}`;
    $('w-new').textContent = result.fresh ? (s.step < RIVALS.length ? `Next rival: ${RIVALS[s.step].name}` : 'You have beaten them all!') : '';
    $('w-new').hidden = !result.fresh;
    $('next').textContent = !duel && result.fresh && s.step < RIVALS.length ? 'Next rival' : 'Fight again';
    $('double').hidden = duel || !rewarded || doubled || !result.coins;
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
function shout(text, small = '') {
  const b = $('banner');
  b.className = 'outlined';
  b.textContent = text;
  if (small) b.append(Object.assign(document.createElement('small'), { textContent: small }));
  void b.offsetWidth;
  b.classList.add('go');
}
function pop(text, x, y, cls = '') {
  const el = document.createElement('div');
  el.className = `pop ${cls}`;
  el.textContent = text;
  el.style.left = `${x}px`;
  el.style.top = `${y}px`;
  $('pops').append(el);
  el.addEventListener('animationend', () => el.remove());
  while ($('pops').children.length > 4) $('pops').firstChild.remove();
}

// ---------------------------------------------------------------- input: swipe to look, tap to act
const drag = { id: null, x: 0, y: 0, far: 0, t: 0 },
  ray = new THREE.Raycaster();
addEventListener('pointerdown', (e) => {
  if (mode !== 'play' || paused || e.target.closest?.('button, #map') || drag.id !== null) return;
  sound.unlock();
  Object.assign(drag, { id: e.pointerId, x: e.clientX, y: e.clientY, far: 0, t: performance.now() });
});
addEventListener('pointermove', (e) => {
  if (e.pointerId !== drag.id) return;
  const dx = e.clientX - drag.x,
    dy = e.clientY - drag.y;
  drag.far += Math.hypot(dx, dy);
  drag.x = e.clientX;
  drag.y = e.clientY;
  if (!myTurn() || drag.far < 8) return;
  cam.rate = Math.max(cam.rate, 14);
  look.yaw += dx * 0.0052;
  look.pitch = clamp(look.pitch + dy * 0.004, -1.2, 0.5);
  if (drag.far > 60 && asked === 1) (asked = 2), screen();
});
['pointerup', 'pointercancel'].forEach((t) =>
  addEventListener(t, (e) => {
    if (e.pointerId !== drag.id) return;
    drag.id = null;
    if (t === 'pointercancel' || drag.far > 12 || paused || mode !== 'play') return;
    if (bigMap) {
      bigMap = false;
      return screen();
    }
    if (!myTurn()) {
      // A tap makes the others move faster.
      hurry = true;
      return;
    }
    const s = under(e.clientX, e.clientY);
    if (s >= 0) touch(s);
  }),
);
/** The square that is meant by a point of the screen: a body counts more than the ground. */
function under(px, py) {
  ray.setFromCamera(new THREE.Vector2((px / innerWidth) * 2 - 1, 1 - (py / height) * 2), camera);
  const { origin: o, direction: d } = ray.ray,
    flat = Math.hypot(d.x, d.z) || 1e-6;
  let best = -1,
    near = Infinity;
  for (const s in on) {
    const b = on[s];
    if (b === hero) continue;
    const t = ((b.x - o.x) * d.x + (b.z - o.z) * d.z) / (flat * flat),
      off = Math.hypot(o.x + d.x * t - b.x, o.z + d.z * t - b.z),
      y = o.y + d.y * t,
      goal = goals.some((m) => to(m) === +s);
    // Those who can be taken are easier to hit.
    if (t > 0 && off < (goal ? 0.75 : 0.42) && y > -0.1 && y < 2.7 && t < near && (goal || b.side === me())) (near = t), (best = +s);
  }
  if (best >= 0 && goals.some((m) => to(m) === best)) return best;
  if (d.y < 0) {
    const t = -o.y / d.y,
      x = o.x + d.x * t,
      z = o.z + d.z * t,
      f = Math.round(3.5 - x / CELL),
      r = Math.round(z / CELL + 3.5);
    if (f >= 0 && f < 8 && r >= 0 && r < 8 && goals.some((m) => to(m) === r * 8 + f) && t < near + 1.5) return r * 8 + f;
  }
  return best;
}
addEventListener('keydown', (e) => {
  if (e.repeat) return;
  if (e.code === 'KeyM') toggle();
  if (e.code === 'Escape') paused ? resume() : pause();
  if (e.code === 'ArrowLeft') other(-1);
  if (e.code === 'ArrowRight') other(1);
});
function toggle() {
  save.sound = !save.sound;
  sound.mute(!save.sound);
  store();
  screen();
}
function pause() {
  drag.id = null;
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
  paused = false;
  sound.sleep(false);
  duel = false;
  build(RIVALS[pick].place);
  board = new C.Board();
  goals = [];
  setUp();
  mode = 'start';
  fade = 1;
  screen();
}
/** Next match, after the app has shown an ad or not. */
function start() {
  if (mode !== 'won') return mode === 'start' && fight();
  begin(duel, duel ? 0 : result.fresh ? pick : rival);
}
const fight = () => {
  const g = career.s.game;
  begin(false, pick, g?.rival === pick ? g.moves : []);
};
const btn = (id, f) =>
  $(id).addEventListener('click', () => {
    sound.unlock();
    sound.play.tap();
    f();
    $(id).blur();
  });
btn('play', fight);
btn('duel', () => begin(true, 0));
btn('next', () => (window.Mav ? send('again') : start()));
btn('home', home);
btn('leave', () => (home(), send('over')));
btn('s-army', () => ((mode = 'army'), screen()));
btn('army-done', () => ((mode = 'start'), screen()));
for (const [id, d] of [['r-prev', -1], ['r-next', 1]]) btn(id, () => {
  pick = clamp(pick + d, 0, Math.min(career.s.step, RIVALS.length - 1));
  if (M.PLACES[RIVALS[pick].place] !== place) home();
  screen();
});
btn('prev', () => other(-1));
btn('after', () => other(1));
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
  height = innerHeight,
  ratio = Math.min(2, devicePixelRatio || 1),
  lag = 0,
  odd = true,
  size = '';
const busy = () => ['play', 'promo', 'over'].includes(mode) && !paused;
function layout() {
  // The banner is hidden during a match, so the court takes the whole screen.
  const h = innerHeight - (busy() ? 0 : inset),
    key = `${innerWidth} ${h} ${ratio}`;
  if (key === size) return;
  size = key;
  height = h;
  canvas.style.height = `${h}px`;
  renderer.setPixelRatio(ratio);
  renderer.setSize(innerWidth, h, false);
  camera.aspect = innerWidth / h;
  // A tall phone sees more above and below, a wide screen more to the sides.
  camera.fov = clamp(74 - (camera.aspect - 0.5) * 18, 52, 76);
  camera.updateProjectionMatrix();
}
addEventListener('resize', layout);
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
  renderer.render(scene, camera);
}
/** The match, without drawing. */
function step(real) {
  let dt = real;
  if (slow > 0) {
    slow -= real;
    dt *= 0.28;
  } else if (hurry && script) dt *= 2.6;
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
  for (let i = dying.length - 1; i >= 0; i--) {
    const d = dying[i],
      b = d.body;
    d.t += dt;
    if (d.t > 0) {
      d.v[1] -= 10 * dt;
      b.x += d.v[0] * dt;
      b.y += d.v[1] * dt;
      b.z += d.v[2] * dt;
      d.lie = Math.min(1, d.lie + dt * 2.6);
      b.yaw += d.spin * dt * (1 - d.lie * 0.8);
      b.face = b.yaw;
      if (b.y <= 0.1 && d.v[1] < 0) {
        if (!d.down) {
          d.down = true;
          sound.play.fall();
          puff(V(b.x, 0.2, b.z), '#7a7064', 1, { rise: 0.2 });
          sound.play.burn();
        }
        b.y = 0.1;
        d.v[0] *= Math.exp(-dt * 6);
        d.v[2] *= Math.exp(-dt * 6);
        d.v[1] = 0;
      }
    }
    b.step(dt);
    b.mesh.rotation.x = -1.5 * ease(d.lie);
    const gone = clamp((d.t - 0.75) / 1.1, 0, 1);
    b.mesh.material.userData.gone.value = gone;
    b.mesh.castShadow = gone < 0.5;
    if (gone > 0 && gone < 0.9 && Math.random() < 0.7) burst(V(b.x + rnd(-0.6, 0.6), 0.3, b.z + rnd(-0.6, 0.6)), 1, { power: 0.3, up: 1.8, size: 0.6, life: 1, fall: -0.6 });
    if (gone >= 1 && !(hero === b)) {
      b.gone();
      dying.splice(i, 1);
    }
  }
}
const want = V(0, 0, 0);
function draw(dt) {
  shake *= Math.exp(-dt * 8);
  const k = 1 - Math.exp(-dt * cam.rate);
  cam.rate += (11 - cam.rate) * (1 - Math.exp(-dt * 2.2));
  let yaw = look.yaw,
    pitch = look.pitch,
    roll = 0;
  if (mode === 'start' || mode === 'army') {
    // Slowly past the two armies.
    const a = Math.sin(clock * 0.11 + 0.4);
    want.set(a * 7, 1.95 + Math.sin(clock * 0.13) * 0.15, 2.9);
    yaw = a * -0.42;
    pitch = -0.17;
    cam.p.copy(want);
    cam.yaw = yaw;
    cam.pitch = pitch;
  } else if (shot) {
    want.copy(shot.p);
    const dx = shot.at.x - cam.p.x,
      dz = shot.at.z - cam.p.z;
    yaw = Math.atan2(dx, dz);
    pitch = Math.atan2(shot.at.y - cam.p.y, Math.hypot(dx, dz));
  } else if (hero) {
    const ahead = 0.12;
    want.set(hero.x + Math.sin(cam.yaw) * ahead, hero.y + hero.eye - hero.drop, hero.z + Math.cos(cam.yaw) * ahead);
    if (watch && watch !== hero) {
      const dx = watch.x - hero.x,
        dz = watch.z - hero.z;
      yaw = Math.atan2(dx, dz);
      pitch = Math.atan2(1 - want.y, Math.hypot(dx, dz)) - 0.02;
      look.yaw = yaw;
    }
    if (fallen) {
      // Down we go, and the sky comes into view.
      fallen = Math.min(1, fallen + dt * 1.5);
      const f = ease(fallen);
      want.y = hero.eye * (1 - f) + 0.35 + hero.y * 0.3;
      pitch = look.pitch + f * 0.75;
      roll = f * 0.75;
    }
  }
  // Walking eyes must not lag behind.
  const tight = hero && !shot && (hero.going || hero.y || fallen) && cam.rate > 5 ? 1 - Math.exp(-dt * 40) : k;
  cam.p.lerp(want, shot ? 1 - Math.exp(-dt * shot.rate) : tight);
  cam.yaw += turnTo(cam.yaw, yaw) * k;
  cam.pitch += (pitch - cam.pitch) * k;
  cam.roll += (roll - cam.roll) * k;
  const idle = hero && !shot ? 1 : 0;
  camera.position.set(cam.p.x + rnd(-shake, shake), cam.p.y + rnd(-shake, shake) + Math.sin(clock * 1.7) * 0.012 * idle + bob.y, cam.p.z + rnd(-shake, shake));
  camera.rotation.set(cam.pitch + rnd(-shake, shake) * 0.4, cam.yaw + PI, cam.roll + rnd(-shake, shake) * 0.4);
  camera.updateMatrixWorld();
  // While the soul flies, all bodies are visible and no hands.
  const home1 = hero && !shot && Math.hypot(cam.p.x - hero.x, cam.p.z - hero.z) < 0.55;
  for (const s in on) {
    const b = on[s];
    b.mesh.visible = !(b === hero && home1);
    b.tag.visible = mode === 'play' && b !== hero && Math.hypot(b.x - cam.p.x, b.z - cam.p.z) > (b.side === me() || script ? 4.4 : 2);
    const t = goals.length && b.side !== me() && goals.some((m) => to(m) === b.sq);
    b.tag.scale.setScalar(t ? 0.62 + Math.sin(clock * 6) * 0.05 : 0.4);
    b.tag.material.opacity = t ? 1 : 0.8;
    b.mesh.material.userData.rim.value.copy(RIM[b.side]).multiplyScalar(t ? 3.2 + Math.sin(clock * 6) : clamp(Math.hypot(b.x - cam.p.x, b.z - cam.p.z) / 9, 0.12, 1));
  }
  for (const d of dying) d.body.mesh.material.userData.rim.value.copy(RIM[d.body.side]).multiplyScalar(0.3);
  for (const d of dying) d.body.mesh.visible = !(d.body === hero && !shot);
  eyes.visible = !!home1 && !fallen && mode !== 'over';
  drawHands(dt);
  drawSpots();
  drawEffects(dt);
  // Fire, audience, snow or embers.
  fires.forEach((l, i) => (l.intensity = l.power0 * (0.86 + 0.14 * Math.sin(clock * 11 + i * 2) * Math.sin(clock * 7.3 + i))));
  for (const { f, a } of flames) {
    const q = 1 + Math.sin(clock * 13 + a) * 0.09 + Math.sin(clock * 21 + a * 2) * 0.06;
    f[0].scale.set(1.35 * q, 1.9 * (2 - q), 1);
    f[1].scale.set(0.6 * q, 0.95 * q, 1);
  }
  if (people) {
    const { list } = people.userData;
    list.forEach(([x, y, z, a], i) => {
      T3.position.set(x, y + Math.max(0, Math.sin(clock * (5 + (i % 5)) + i)) * 0.28 * Math.min(1, joy) + Math.sin(clock + i) * 0.015, z);
      T3.rotation.set(0, a, 0);
      T3.scale.setScalar(0.95 + (i % 4) * 0.05);
      T3.updateMatrix();
      people.setMatrixAt(i, T3.matrix);
    });
    people.instanceMatrix.needsUpdate = true;
  }
  drawAir(dt);
  red = Math.max(0, red - dt * 2.4);
  black = Math.max(0, black - (script && black > 0.99 ? 0 : dt * 2.2));
  fade = Math.max(0, fade - dt * 2.4);
  const cover = Math.max(black, fade),
    el = $('flash');
  el.style.background = cover > 0.02 ? '#000' : '#a01408';
  el.style.opacity = cover > 0.02 ? cover : red * 0.6;
  if (mode === 'play') {
    const t = $('who').textContent;
    if (brain && !t.includes('think')) screen();
  }
}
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
  air.position.set(cam.p.x, 5, cam.p.z);
  air.scale.set(14, 6, 14);
}
const S3 = V(0, 0, 0),
  place2d = (x, y, z) => {
    S3.set(x, y, z).project(camera);
    return [clamp((S3.x * 0.5 + 0.5) * innerWidth, 90, innerWidth - 90), clamp((-S3.y * 0.5 + 0.5) * height, 110, height - 260)];
  };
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
    return { mode, paused, turn: board.turn, moves: board.past.length, busy: !!script || !!brain, hero: hero && [hero.kind, C.name(hero.sq)].join(' '), goals: goals.map((m) => C.name(to(m))), coins: career.s.coins, step: career.s.step, undos: career.s.undos, triangles: renderer.info.render.triangles, calls: renderer.info.render.calls };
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
      renderer.render(scene, camera);
    },
    /** A position, seen by the one on this square. */
    go(fen, s, o = {}) {
      build(o.place ?? 0);
      begin(!!o.duel, o.rival ?? 0);
      if (o.place !== undefined) build(o.place);
      board = new C.Board(fen);
      asked = 9;
      setUp();
      script = brain = null;
      taken = o.taken || [];
      $('banner').className = '';
      fade = 0;
      become(on[C.square(s)], true);
      debug.skip(0.8);
    },
    move(a, b, p = 0) {
      const m = board.moves().find((x) => from(x) === C.square(a) && to(x) === C.square(b) && (!p || promo(x) === p));
      perform(m);
    },
    play: perform,
    /** Until it is the player's turn again, or the match is over. */
    settle(limit = 30) {
      for (let t = 0; t < limit && (script || brain) && mode !== 'won'; t += 0.25) debug.skip(0.25);
      return mode;
    },
    where: (s) => {
      camera.updateMatrixWorld();
      const [x, z] = spot(C.square(s));
      S3.set(x, 0, z).project(camera);
      return [(S3.x * 0.5 + 0.5) * innerWidth, (-S3.y * 0.5 + 0.5) * height];
    },
    look,
    cam,
    shot: (p, at) => (shot = { p: V(...p), at: V(...at), rate: 99 }),
    pose: (s, name) => on[C.square(s)].strike(name, 99),
  });
  Object.defineProperties(debug, { still: { set: (v) => (still = v) }, board: { get: () => board }, career: { get: () => career }, on: { get: () => on } });
}
sound.mute(!save.sound);
if (career.s.game) pick = career.s.game.rival;
pick = Math.min(pick, RIVALS.length - 1);
dress();
home();
requestAnimationFrame(frame);
send('ready');
