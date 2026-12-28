import * as THREE from 'three';
import * as C from './core.js';
import * as M from './models.js';
import * as X from './textures.js';
import * as sound from './sound.js';
const $ = (id) => document.getElementById(id),
  rnd = (a, b) => a + Math.random() * (b - a),
  clamp = (v, a, b) => Math.max(a, Math.min(b, v)),
  { PRODUCTS, COLORS, WOODS, STEPS, BX, BZ } = C;
// ---------------------------------------------------------------- host app
// Inside the Android app, Flutter adds a "Mav" channel and handles ads, saving
// and settings. In a plain browser the game does without it.
const send = (type, data = {}) => window.Mav && window.Mav.postMessage(JSON.stringify({ type, ...data }));
let save = { shop: null, sound: true };
try {
  save = { ...save, ...JSON.parse(localStorage.getItem('splinter_street') || '{}') };
} catch {
  /* first run or private mode */
}
let shop = new C.Shop(save.shop || {});
function store() {
  save.shop = shop.s;
  try {
    localStorage.setItem('splinter_street', JSON.stringify(save));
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
  mode = 'start', // start, greet, work, cans, reveal, won, shop
  from = 'start', // where the shop was opened
  paused = false,
  clock = 0,
  job = null,
  rest = 0, // the pause after a finished job
  shown = 0, // time since the finished piece was shown
  result = null,
  doubled = false,
  shake = 0;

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
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.02;
const scene = new THREE.Scene(),
  camera = new THREE.PerspectiveCamera(50, 1, 0.5, 60);
scene.background = new THREE.Color('#0d0907');
{
  // What shiny things reflect: a dark room, a warm lamp above and a cool window.
  const room = new THREE.Scene();
  room.add(
    new THREE.Mesh(
      new THREE.SphereGeometry(10, 32, 20),
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        vertexShader: 'varying vec3 p; void main(){ p = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader:
          'varying vec3 p; void main(){ vec3 c = mix(vec3(.1,.075,.055), vec3(.34,.27,.21), smoothstep(-.4,.7,p.y)); c += vec3(9.,6.2,3.4) * smoothstep(.93,.985,dot(p, normalize(vec3(.1,1.,.25)))); c += vec3(1.1,1.6,2.4) * smoothstep(.86,.93,dot(p, normalize(vec3(-1.,.35,-.5)))); gl_FragColor = vec4(c,1.); }',
      }),
    ),
  );
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(room, 0.02).texture;
}
const lamp = new THREE.SpotLight('#ffd3a0', 180, 26, 0.72, 0.65, 1.9);
lamp.position.set(0.6, 8.6, 1.4);
lamp.target.position.set(0, 0, -0.6);
lamp.castShadow = true;
lamp.shadow.mapSize.set(1024, 1024);
lamp.shadow.radius = 4;
lamp.shadow.bias = -0.0006;
lamp.shadow.normalBias = 0.03;
Object.assign(lamp.shadow.camera, { near: 2, far: 18 });
const front = new THREE.PointLight('#ffd9b4', 26, 18, 1.5), // lights the faces of customers
  moon = new THREE.DirectionalLight('#7fa4d8', 0.65);
front.position.set(2, 4.4, 1.6);
moon.position.set(-8, 6, -5);
scene.add(lamp, lamp.target, front, moon, new THREE.HemisphereLight('#7a6a5c', '#2a1c12', 0.75));
const mesh = (g, m, parent = scene, shadow = true) => {
    const x = new THREE.Mesh(g, m);
    x.castShadow = x.receiveShadow = shadow;
    parent.add(x);
    return x;
  },
  bare = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.8, ...o });

// ---------------------------------------------------------------- the workshop
const benchWood = M.wood('#6b4a30', { roughness: 0.55 }),
  darkWood = M.wood('#4a3323', { roughness: 0.75 });
let board, shelfRow;
{
  const planks = [-2.35, -1.2, -0.05, 1.1, 2.25].map((z) => M.woody(M.box(10, 0.4, 1.12, 0.03, 0.9), 'x').translate(0, -0.2, z));
  mesh(M.merge(planks), benchWood);
  mesh(M.woody(M.box(10, 1, 0.2, 0.03, 1), 'x').translate(0, -0.85, 2.7), darkWood);
  const brick = bare('#ffffff', { map: X.texture(X.brick, { color: true, repeat: [2.6, 1.7] }), bumpMap: X.texture(X.brick, { repeat: [2.6, 1.7] }), bumpScale: 3, roughness: 0.95 });
  mesh(new THREE.PlaneGeometry(22, 15).translate(0, 3, -9), brick, scene, false).receiveShadow = true;
  mesh(new THREE.PlaneGeometry(22, 12).rotateX(-Math.PI / 2).translate(0, -4.4, -4), darkWood).castShadow = false;
  // A window with the last blue light of the evening.
  const sky = X.canvas(64, 128, (x) => {
    const g = x.createLinearGradient(0, 0, 0, 128);
    g.addColorStop(0, '#20344f');
    g.addColorStop(0.6, '#4a6076');
    g.addColorStop(0.85, '#a8785a');
    x.fillStyle = g;
    x.fillRect(0, 0, 64, 128);
    x.fillStyle = '#171c24';
    [[0, 96, 18], [18, 84, 15], [33, 101, 12], [45, 90, 19]].forEach(([a, b, w]) => x.fillRect(a, b, w, 50));
    x.fillStyle = '#f2c070';
    [[4, 102], [10, 108], [22, 92], [27, 101], [50, 98], [57, 106]].forEach(([a, b]) => x.fillRect(a, b, 3, 4));
  });
  mesh(new THREE.PlaneGeometry(3, 4), new THREE.MeshBasicMaterial({ map: X.texture(sky, { color: true }) }), scene, false).position.set(-2.95, 4.2, -8.9);
  const frame = [[0, 2.05, 3.4, 0.24], [0, -2.05, 3.7, 0.3], [-1.6, 0, 0.24, 4.2], [1.6, 0, 0.24, 4.2], [0, 0, 0.1, 4], [0, 0.6, 3, 0.1]].map(([x, y, w, h]) => M.woody(M.box(w, h, 0.22, 0.03, 0.8), w > h ? 'x' : 'y').translate(x - 2.95, y + 4.2, -8.8));
  mesh(M.merge(frame), darkWood);
  // Shelves: the last things you made stand here.
  shelfRow = new THREE.Group();
  scene.add(shelfRow);
  for (const y of [3.05, 5.35]) {
    mesh(M.woody(M.box(3.5, 0.14, 1.1, 0.02, 0.9), 'x').translate(2.75, y, -8.35), darkWood);
    for (const x of [1.4, 4.1]) mesh(new THREE.BoxGeometry(0.08, 0.5, 0.8).translate(x, y - 0.3, -8.5), bare('#1f1d1c', { metalness: 0.6, roughness: 0.5 }));
  }
  // Tools on the wall and clutter on the bench.
  const hang = (t, x, y, r, s = 0.62) => {
    t.position.set(x, y, -8.8);
    t.rotation.set(0, 0, 0);
    t.rotation.set(...r);
    t.scale.setScalar(s);
    scene.add(t);
  };
  hang(M.TOOL.saw(), -0.35, 3.1, [-1.57, 0, 1.57], 0.72);
  hang(M.TOOL.hammer(), 0.5, 3.5, [0, 1.57, 0], 0.8);
  const jar = new THREE.Group();
  mesh(new THREE.CylinderGeometry(0.34, 0.31, 0.85, 26, 1, true).translate(0, 0.43, 0), bare('#5a6a70', { metalness: 0.7, roughness: 0.42, side: THREE.DoubleSide }), jar);
  [['#a5642a', -0.1, 0.1], ['#2f4a5a', 0.12, -0.05], ['#8a3a2a', 0, 0.14]].forEach(([c, x, z], i) => {
    const p = mesh(new THREE.CylinderGeometry(0.045, 0.045, 1.25, 6).translate(0, 0.75, 0), bare(c), jar);
    p.position.set(x, 0, z);
    p.rotation.set(z * 1.4, 0, -x * 1.6 + i * 0.05);
  });
  jar.position.set(-2.55, 0, -2.05);
  scene.add(jar);
  const mug = new THREE.Group(),
    clay = bare('#4f6a62', { roughness: 0.35 });
  mesh(new THREE.LatheGeometry([[0, 0.03], [0.25, 0.03], [0.29, 0.1], [0.3, 0.6], [0.26, 0.6], [0.25, 0.12], [0, 0.1]].map((p) => new THREE.Vector2(...p)), 30), clay, mug);
  mesh(new THREE.TorusGeometry(0.17, 0.045, 10, 22, 3.6).rotateZ(-1.8).translate(0.32, 0.32, 0), clay, mug);
  mesh(new THREE.CircleGeometry(0.255, 26).rotateX(-1.5708).translate(0, 0.5, 0), bare('#20120a', { roughness: 0.15 }), mug);
  mug.position.set(2.65, 0, -2.0);
  scene.add(mug);
  // The lamp over the bench.
  const shadeOf = mesh(new THREE.LatheGeometry([[0.16, 0.8], [0.22, 0.62], [0.95, 0.05], [1, 0]].map((p) => new THREE.Vector2(...p)), 36), bare('#24332f', { metalness: 0.5, roughness: 0.4, side: THREE.DoubleSide }), scene, false);
  shadeOf.position.set(0.25, 6.3, -4);
  mesh(new THREE.SphereGeometry(0.27, 20, 14), new THREE.MeshBasicMaterial({ color: '#ffdca0', toneMapped: false }), scene, false).position.set(0.25, 6.4, -4);
  mesh(new THREE.CylinderGeometry(0.025, 0.025, 6, 6), bare('#111'), scene, false).position.set(0.25, 10.05, -4);
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: X.texture(X.canvas(64, 64, (x) => {
    const g = x.createRadialGradient(32, 32, 1, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,205,130,.75)');
    g.addColorStop(0.3, 'rgba(255,170,90,.22)');
    g.addColorStop(1, 'rgba(255,150,70,0)');
    x.fillStyle = g;
    x.fillRect(0, 0, 64, 64);
  }), { color: true }), blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
  glow.scale.setScalar(5);
  glow.position.set(0.25, 6.15, -3.8);
  scene.add(glow);
}
const smokeMap = X.texture(X.canvas(64, 64, (x) => {
  const g = x.createRadialGradient(32, 32, 2, 32, 32, 31);
  g.addColorStop(0, 'rgba(200,190,180,.5)');
  g.addColorStop(1, 'rgba(180,170,160,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, 64, 64);
}), { color: true });
/** Dust that drifts through the lamplight. */
const motes = (() => {
  const g = new THREE.BufferGeometry(),
    p = new Float32Array(70 * 3).map((_, i) => (i % 3 === 0 ? rnd(-4, 4) : i % 3 === 1 ? rnd(0.5, 6) : rnd(-6, 2)));
  g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  const m = new THREE.Points(g, new THREE.PointsMaterial({ color: '#ffd9a0', map: smokeMap, size: 0.09, transparent: true, opacity: 0.8, depthWrite: false }));
  m.frustumCulled = false;
  scene.add(m);
  return m;
})();
function restock() {
  shelfRow.clear();
  shop.s.shelf.forEach((o, i) => {
    const p = M.product(o.id, { color: WOODS[o.wood].color });
    coat(p, o.can);
    p.scale.setScalar(0.37);
    p.position.set(1.62 + (i % 3) * 1.1, i < 3 ? 3.12 : 5.42, -8.2);
    p.rotation.y = -0.25;
    p.traverse((m) => (m.castShadow = false));
    shelfRow.add(p);
  });
}
function coat(p, can) {
  const { painted } = p.userData;
  if (!painted) return;
  if (!can) return;
  painted.material.userData.paint.value.set(COLORS[can].hex);
  painted.geometry.attributes.aPaint.array.fill(1);
  painted.geometry.attributes.aPaint.needsUpdate = true;
}

// ---------------------------------------------------------------- the board on the bench: its top is a drawing that changes while you work
const BW = 512,
  BH = 640,
  bx = (x) => ((x + BX) / (BX * 2)) * BW,
  bz = (z) => ((z + BZ) / (BZ * 2)) * BH,
  unit = BW / (BX * 2),
  smooth = X.canvas(BW, BH),
  crust = X.canvas(BW, BH),
  marks = X.canvas(BW, BH),
  face = X.canvas(BW, BH),
  art = X.canvas(512, 512),
  AS = 512 / 2.7, // pixels for one unit of the drawing
  faceMap = X.texture(face, { color: true }),
  artMap = X.texture(art, { color: true }),
  topMat = new THREE.MeshStandardMaterial({ map: faceMap, bumpMap: X.texture(X.grain), bumpScale: 0.8, roughness: 0.6 }),
  edgeMat = M.wood('#c99a5e'),
  T = 0.24;
let dirty = false,
  pieces = [];
const tinted = (c, color, dark = 1) => {
  const x = c.getContext('2d');
  x.globalCompositeOperation = 'source-over';
  x.globalAlpha = 1;
  x.fillStyle = color;
  x.fillRect(0, 0, BW, BH);
  x.globalCompositeOperation = 'multiply';
  x.globalAlpha = dark;
  x.drawImage(X.grain, 0, 0, BW, BH);
  x.globalAlpha = 1;
  x.globalCompositeOperation = 'source-over';
  return x;
};
function newBoard(kind) {
  const w = WOODS[shop.s.wood];
  tinted(smooth, w.color);
  edgeMat.color.set(w.color);
  const x = crust.getContext('2d'),
    m = marks.getContext('2d');
  x.globalCompositeOperation = 'source-over';
  x.clearRect(0, 0, BW, BH);
  m.clearRect(0, 0, BW, BH);
  art.getContext('2d').clearRect(0, 0, 512, 512);
  if (kind === 'sand' || kind === 'plane') {
    tinted(crust, kind === 'sand' ? '#8d8172' : '#7d6d59');
    for (let i = 0; i < 150; i++) {
      x.globalAlpha = rnd(0.05, 0.2);
      x.strokeStyle = i % 3 ? '#1d150e' : '#d8c8ac';
      x.lineWidth = rnd(1, 3.5);
      x.beginPath();
      const a = rnd(-40, BW),
        b = rnd(0, BH);
      if (kind === 'plane') {
        // Round marks of the big saw at the mill.
        x.arc(BW / 2 + rnd(-30, 30), b + 700, 700, -1.95, -1.2);
      } else {
        x.moveTo(a, b);
        x.lineTo(a + rnd(20, 90), b + rnd(-30, 30));
      }
      x.stroke();
    }
    for (let i = 0; i < 16; i++) {
      x.globalAlpha = 0.12;
      x.fillStyle = '#1a120c';
      x.beginPath();
      x.ellipse(rnd(0, BW), rnd(0, BH), rnd(15, 60), rnd(15, 60), 0, 0, 7);
      x.fill();
    }
    x.globalAlpha = 1;
  }
  if (kind === 'saw') {
    m.strokeStyle = '#eef4f6';
    m.lineWidth = 5;
    m.setLineDash([17, 11]);
    m.beginPath();
    for (let i = 0; i <= 60; i++) m.lineTo(bx(C.lineAt(job.cut, i / 60)), bz(BZ - (i / 60) * BZ * 2));
    m.stroke();
    m.setLineDash([]);
  }
  if (kind === 'burn') {
    m.strokeStyle = '#f4ead6';
    m.lineWidth = 4.5;
    m.lineCap = 'round';
    m.setLineDash([2, 12]);
    for (const s of job.strokes) {
      m.beginPath();
      for (const [a, b] of s) m.lineTo(bx(a), bz(b));
      m.stroke();
    }
    m.setLineDash([]);
  }
  pieces.forEach((p) => scene.remove(p));
  pieces = M.halves().map((g) => {
    const p = mesh(g, [topMat, edgeMat]);
    p.userData.v = [0, 0, 0];
    return p;
  });
  dirty = true;
  slide = 1;
}
let slide = 0;
function redraw() {
  dirty = false;
  const x = face.getContext('2d');
  x.drawImage(smooth, 0, 0);
  x.drawImage(crust, 0, 0);
  x.drawImage(marks, 0, 0);
  if (job instanceof C.Burn) x.drawImage(art, bx(-1.35), bz(-1.35), 2.7 * unit, 2.7 * unit);
  faceMap.needsUpdate = true;
}

// ---------------------------------------------------------------- hands and tools
const right = new THREE.Group(),
  left = new THREE.Group(),
  fist = M.hand('fist'),
  palm = M.hand('open'),
  leftPalm = M.hand('open', true),
  tools = Object.fromEntries(['saw', 'plane', 'sand', 'hammer', 'drill', 'chisel', 'burn', 'paint'].map((k) => [k, M.TOOL[k]()])),
  hairs = mesh(M.TOOL.bristles(), new THREE.MeshStandardMaterial({ color: '#8f2a20', roughness: 0.5 }), tools.paint);
scene.add(right, left);
right.add(fist, palm, ...Object.values(tools));
left.add(leftPalm);
const at = new THREE.Vector3(0, 0.24, 1), // where the tool works
  R = right.rotation,
  want = { r: new THREE.Vector3(), l: new THREE.Vector3(), rr: new THREE.Euler(), lr: new THREE.Euler() };
/** Things that stay on the bench for one job. */
const extra = new THREE.Group();
scene.add(extra);
let nails = [],
  wood3 = null, // the piece on the lathe
  thing = null, // the finished piece
  guest = null,
  aside = 0,
  stage = 0,
  strokeZ = 0,
  shaving = null,
  loose = [];
const AXIS = 1.25; // height of the lathe

// ---------------------------------------------------------------- sawdust, chips and smoke
const T3 = new THREE.Object3D(),
  tint = new THREE.Color(),
  chips = new THREE.InstancedMesh(new THREE.TetrahedronGeometry(0.045, 0), new THREE.MeshStandardMaterial({ roughness: 1 }), 420),
  bits = [],
  puffs = [];
chips.frustumCulled = false;
chips.receiveShadow = true;
for (let i = 0; i < 420; i++) chips.setColorAt(i, tint.set('#c99a5e'));
scene.add(chips);
function dust(x, y, z, n, { power = 1, size = 1, up = 1.4, color, to = 0 } = {}) {
  const w = WOODS[shop.s.wood];
  for (let i = 0; i < n; i++) {
    const a = rnd(0, 6.28),
      l = rnd(0.2, 1) * power;
    if (bits.length >= 420) bits.shift();
    bits.push({ x, y, z, vx: Math.cos(a) * l, vy: rnd(0.4, 1) * up, vz: Math.sin(a) * l + to, s: rnd(0.5, 1.2) * size, a: rnd(0, 6), c: color || (i % 3 ? w.color : w.dark), t: 0, down: false });
  }
}
function drawDust(dt) {
  chips.count = bits.length;
  for (let i = bits.length - 1; i >= 0; i--) {
    const b = bits[i];
    b.t += dt;
    if (!b.down) {
      b.vy -= 9 * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.z += b.vz * dt;
      const floor = Math.abs(b.x) < BX && Math.abs(b.z) < BZ && pieces.length && mode === 'work' ? T : 0;
      if (b.y < floor + 0.012 && b.vy < 0) {
        b.y = floor + 0.012;
        b.down = true;
      }
    }
  }
  bits.forEach((b, i) => {
    T3.position.set(b.x, b.y, b.z);
    T3.rotation.set(b.a, b.a * 2 + (b.down ? 0 : b.t * 7), 0);
    T3.scale.setScalar(b.s);
    T3.updateMatrix();
    chips.setMatrixAt(i, T3.matrix);
    chips.setColorAt(i, tint.set(b.c));
  });
  chips.instanceMatrix.needsUpdate = true;
  chips.instanceColor.needsUpdate = true;
}
function smoke(x, y, z, s = 0.3) {
  if (puffs.length > 24) return;
  const p = new THREE.Sprite(new THREE.SpriteMaterial({ map: smokeMap, transparent: true, depthWrite: false }));
  p.position.set(x, y, z);
  p.userData = { t: 0, s, dx: rnd(-0.15, 0.15) };
  scene.add(p);
  puffs.push(p);
}
function drawSmoke(dt) {
  for (let i = puffs.length - 1; i >= 0; i--) {
    const p = puffs[i],
      u = p.userData;
    u.t += dt;
    p.position.y += dt * 1.1;
    p.position.x += u.dx * dt;
    p.scale.setScalar(u.s + u.t * 0.8);
    p.material.opacity = 0.5 * (1 - u.t / 1.4);
    if (u.t > 1.4) {
      scene.remove(p);
      p.material.dispose();
      puffs.splice(i, 1);
    }
  }
}

// ---------------------------------------------------------------- little pictures of the products
const pictures = {};
let borrowed = false;
function picture(id, pixels = 160, more = {}) {
  const key = `${id} ${pixels} ${JSON.stringify(more)}`;
  if (pictures[key]) return pictures[key];
  const s = new THREE.Scene(),
    c = new THREE.PerspectiveCamera(22, 1, 0.1, 60),
    key1 = new THREE.DirectionalLight('#ffe0b8', 2.6),
    face = /^guest/.test(id),
    g = id === 'hero' ? hero() : face ? M.person(+id.slice(5)) : M.TOOL[id] ? M.TOOL[id]() : M.product(id, { color: '#c08e54', art: artOf(id) }),
    b = new THREE.Box3(),
    q = new THREE.Sphere();
  if (face) g.rotation.x = 0;
  else if (!M.TOOL[id]) coat(g, more.can === undefined ? { car: 'red', birdhouse: 'teal', horse: 'cream', skateboard: 'blue', chest: 'green' }[id] : more.can);
  else g.rotation.set(0.4, 0.7, -0.8);
  if (face) g.children.slice(1).forEach((o) => (o.visible = !more.head));
  if (!M.TOOL[id]) g.rotation.y = more.turn ?? -0.45;
  s.environment = scene.environment;
  key1.position.set(-3, 6, 6);
  s.add(key1, new THREE.HemisphereLight('#cfc0b0', '#4a3a2c', 1.6), g);
  g.updateMatrixWorld(true);
  b.setFromObject(face && more.head ? g.userData.head : g).getBoundingSphere(q);
  const d = (q.radius * (more.head ? 0.75 : 0.93)) / Math.sin((11 * Math.PI) / 180);
  c.position.set(q.center.x, q.center.y + d * 0.3, q.center.z + d * 0.954);
  c.lookAt(q.center);
  renderer.setPixelRatio(1);
  renderer.setSize(pixels, pixels, false);
  renderer.setClearColor(0, 0);
  renderer.render(s, c);
  const o = X.canvas(pixels, pixels, (x) => x.drawImage(canvas, 0, 0));
  g.traverse((m) => m.geometry?.dispose());
  borrowed = true;
  return (pictures[key] = o.toDataURL());
}
/** The gloved hand with the hammer, for the icon. */
function hero() {
  const g = new THREE.Group(),
    h = M.hand('fist');
  h.rotation.y = 0.9;
  h.userData.arm.rotation.set(0.75, 0.1, 0);
  h.userData.arm.children[1].scale.setScalar(0.82);
  g.add(M.TOOL.hammer(), h);
  const o = new THREE.Group();
  g.rotation.set(0.1, 1.25, 0);
  o.add(g);
  return o;
}
/** A perfect copy of the drawing, for pictures. */
function artOf(id) {
  const p = PRODUCTS[id];
  if (!p?.art) return null;
  return X.texture(X.canvas(256, 256, (x) => {
    x.strokeStyle = '#24140b';
    x.lineWidth = 13;
    x.lineCap = x.lineJoin = 'round';
    for (const s of C.ART[p.art]) {
      x.beginPath();
      for (const [a, b] of s) x.lineTo(128 + a * 109, 128 + b * 109);
      x.stroke();
    }
  }), { color: true });
}

// ---------------------------------------------------------------- one order, from hello to goodbye
const VIEWS = {
  start: [[0.4, 3.3, 6.6], [0.2, 2.9, -6], 7.2],
  greet: [[0, 3.15, 6.3], [0, 1.75, -4.2], 4.9],
  board: [[0, 7.4, 4.7], [0, 0, 0.12], 4.15],
  lathe: [[0, 4.6, 6.9], [0, 0.85, 0], 4.5],
  paint: [[0, 4.3, 7.4], [0, 1.05, 0], 4.5],
  reveal: [[0, 3.5, 7.0], [0, 1.9, -2.2], 5.2],
};
let view = 'start';
const cam = { p: new THREE.Vector3(...VIEWS.start[0]), l: new THREE.Vector3(...VIEWS.start[1]), w: 6 };
function greet() {
  sound.unlock();
  if (guest) scene.remove(guest);
  if (thing) scene.remove(thing);
  thing = null;
  const o = shop.next();
  guest = M.person(o.face + 1);
  guest.position.set(6.5, 0, -4.4);
  scene.add(guest);
  clearBench();
  job = null;
  mode = 'greet';
  view = 'greet';
  stage = 0;
  sound.play.bell();
  show();
  send('start');
}
function clearBench() {
  pieces.forEach((p) => scene.remove(p));
  pieces = [];
  extra.clear();
  nails = [];
  wood3 = null;
  loose = [];
  bits.length = 0;
  if (shaving) scene.remove(shaving);
  shaving = null;
}
function work() {
  const { kind, order } = shop,
    p = PRODUCTS[order.id];
  clearBench();
  rest = 0;
  drag.on = false;
  strokeZ = 0;
  if (kind === 'paint' && !order.can) {
    mode = 'cans';
    view = 'paint';
    job = null;
    build();
    return show();
  }
  mode = 'work';
  if (kind === 'paint') {
    if (!thing) build();
    // The underside does not need paint.
    const n = thing.userData.painted.geometry.attributes.normal;
    spots = [];
    for (let i = 0; i < n.count; i++) if (n.getY(i) > -0.35) spots.push(i);
    job = shop.begin(spots.length);
    hairs.material.color.set(COLORS[order.can].hex);
    thing.userData.painted.material.userData.paint.value.set(COLORS[order.can].hex);
    at.set(0, 1.1, 1.6);
  } else {
    job = shop.begin();
    if (kind !== 'lathe') newBoard(kind);
    at.set({ saw: job.x || 0, plane: -1.1, sand: 0.4 }[kind] ?? 0.3, T, kind === 'saw' ? BZ : 1.4);
    if (kind === 'burn') at.set(job.next[0] + 0.15, T, job.next[1] + 0.25);
  }
  if (kind === 'hammer') {
    // Two boards that become one.
    const g = M.woody(M.box(BX * 2, 0.2, 0.62, 0.02, 0.4), 'x'),
      top = mesh(g, edgeMat, extra);
    top.position.set(0, T + 0.1, 0);
    nails = job.nails.map((_, i) => {
      const o = M.nail();
      o.position.set(((i + 0.5) / p.nails - 0.5) * 2.7, T + 0.2, 0);
      extra.add(o);
      return o;
    });
  }
  if (kind === 'drill') {
    nails = job.holes.map((_, i) => {
      const n = p.holes,
        x = n === 1 ? 0 : n === 4 ? (i % 2 ? 0.8 : -0.8) : ((i + 0.5) / n - 0.5) * 2.6,
        z = n === 4 ? (i < 2 ? 0.75 : -0.75) : -0.1,
        c = marks.getContext('2d');
      c.strokeStyle = '#eef4f6';
      c.lineWidth = 4;
      c.beginPath();
      c.arc(bx(x), bz(z), 21, 0, 7);
      c.moveTo(bx(x) - 30, bz(z));
      c.lineTo(bx(x) + 30, bz(z));
      c.moveTo(bx(x), bz(z) - 30);
      c.lineTo(bx(x), bz(z) + 30);
      c.stroke();
      return { x, z };
    });
    dirty = true;
  }
  if (kind === 'lathe') {
    const iron = bare('#3a4644', { metalness: 0.6, roughness: 0.45 });
    mesh(M.box(5, 0.24, 0.8, 0.05, 1).translate(0, 0.12, 0), iron, extra);
    for (const k of [-1, 1]) {
      mesh(M.box(0.62, 1.75, 0.8, 0.1, 0.6).translate(k * 2.25, 0.9, 0), iron, extra);
      mesh(new THREE.CylinderGeometry(0.2, 0.14, 0.32, 24).rotateZ((k * Math.PI) / 2).translate(k * 1.83, AXIS, 0), bare('#a5abb4', { metalness: 0.9, roughness: 0.3 }), extra);
    }
    mesh(M.box(3.5, 0.1, 0.22, 0.04, 1).translate(0, AXIS - 0.3, 1.02), bare('#8d929b', { metalness: 0.9, roughness: 0.35 }), extra);
    mesh(M.box(0.18, 0.8, 0.18, 0.04, 0.6).translate(0, 0.55, 1.02), iron, extra);
    wood3 = mesh(M.blank(), M.wood(WOODS[shop.s.wood].color, { vertexColors: true }), extra);
    const n = wood3.geometry.attributes.position.count;
    wood3.geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).fill(1), 3));
    const uv = wood3.geometry.attributes.uv;
    for (let i = 0; i < n; i++) uv.setXY(i, uv.getX(i) * 0.8, uv.getY(i) * 0.4);
    wood3.position.y = AXIS;
    guide.visible = true;
    const pos = [];
    for (const k of [1, -1]) for (let i = 0; i < job.goal.length - 1; i++) for (const j of [i, i + 1]) pos.push((j / (job.goal.length - 1) - 0.5) * C.LONG, job.goal[j] * k, 0);
    guide.geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    at.set(0, 0.95, 0);
    turn();
  }
  guide.visible = kind === 'lathe';
  view = kind === 'lathe' ? 'lathe' : kind === 'paint' ? 'paint' : 'board';
  $('banner').className = 'outlined';
  $('banner').textContent = `${STEPS[kind].name}!`;
  void $('banner').offsetWidth;
  $('banner').classList.add('go');
  sound.play.place();
  show();
}
const guide = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: '#ffd98a', depthTest: false, transparent: true, toneMapped: false }));
guide.renderOrder = 9;
guide.frustumCulled = false;
guide.position.y = AXIS;
guide.visible = false;
scene.add(guide);
let spots = [];
/** The turned piece takes the shape the chisel has cut. */
function turn() {
  const g = wood3.geometry,
    p = g.attributes.position,
    c = g.attributes.color,
    n = job.r.length;
  g.userData.ring ??= Array.from({ length: p.count }, (_, i) => {
    const x = p.getX(i),
      l = Math.hypot(p.getY(i), p.getZ(i)) || 1;
    return { k: Math.round((x + 0.5) * (n - 1)), y: p.getY(i) / l, z: p.getZ(i) / l, r: Math.min(1, Math.hypot(p.getY(i), p.getZ(i))) };
  });
  g.userData.ring.forEach(({ k, y, z, r }, i) => {
    const a = job.r[k] * r,
      raw = clamp((job.r[k] - job.goal[k] - 0.02) / 0.1, 0, 1);
    p.setXYZ(i, (k / (n - 1) - 0.5) * C.LONG, y * a, z * a);
    // Uncut wood is darker.
    c.setXYZ(i, 1 - raw * 0.42, 1 - raw * 0.48, 1 - raw * 0.54);
  });
  p.needsUpdate = c.needsUpdate = true;
  g.computeVertexNormals();
}
let turnedShape = null;
function build() {
  if (thing) scene.remove(thing);
  thing = M.product(shop.order.id, { r: turnedShape, art: PRODUCTS[shop.order.id].art ? artTexture() : null, color: WOODS[shop.s.wood].color });
  scene.add(thing);
}
/** What was burned in, kept while the board is used again. */
let kept = null;
const artTexture = () => kept || artMap;
const WORDS = [
  [0.9, 'Perfect!'],
  [0.7, 'Great!'],
  [0, 'Good enough'],
];
function jobDone() {
  const { kind } = shop,
    s = job.score,
    [x, y] = [innerWidth / 2, height * 0.4];
  rest = kind === 'saw' ? 1.5 : 1.15;
  drag.on = false;
  pop(WORDS.find(([k]) => s >= k)[1], x, y, s >= 0.9 ? 'gold' : '');
  s >= 0.9 ? sound.play.perfect() : sound.play.good(s >= 0.7 ? 3 : 0);
  buzz(true);
  if (kind === 'saw') {
    // Two real pieces: the right one falls off the bench.
    pieces.forEach((p) => scene.remove(p));
    pieces = M.halves(job.path).map((g, i) => {
      const p = mesh(g, [topMat, edgeMat]);
      p.userData.v = i ? [1.3, 0.6, 0.35] : [0, 0, 0];
      return p;
    });
    marks.getContext('2d').clearRect(0, 0, BW, BH);
    dirty = true;
    sound.play.drop();
  }
  if (kind === 'sand' || kind === 'plane') {
    crust.getContext('2d').clearRect(0, 0, BW, BH);
    dirty = true;
  }
  if (kind === 'burn') {
    marks.getContext('2d').clearRect(0, 0, BW, BH);
    dirty = true;
    kept = X.texture(X.canvas(512, 512, (c) => c.drawImage(art, 0, 0)), { color: true });
  }
  if (kind === 'lathe') turnedShape = [...job.r];
  if (kind === 'paint') coat(thing, shop.order.can);
}
function nextStep() {
  if (shop.complete()) return reveal();
  if (shop.kind === 'paint') thing = null;
  work();
}
function reveal() {
  clearBench();
  guide.visible = false;
  build();
  coat(thing, shop.order.can);
  thing.rotation.y = -0.85;
  mode = 'reveal';
  view = 'reveal';
  job = null;
  shown = 0;
  sound.play.tada();
  result = shop.sell();
  doubled = false;
  store();
  show();
}
const THANKS = [
  ['Well, it is a start!', 'It has character. A lot of character.'],
  ['Very nice work!', 'Oh, that will do nicely. Thank you!'],
  ['A masterpiece!', 'I have never seen better work on this street!'],
];
function won() {
  mode = 'won';
  turnedShape = null;
  kept = null;
  send('over');
  sound.play.coins();
  for (let i = 0; i < result.stars; i++) setTimeout(() => sound.play.star(i), 150 + i * 260);
  if (result.level) setTimeout(sound.play.level, 1000);
  restock();
  show();
}
const next = () => (window.Mav ? send('again') : start());
function start() {
  paused = false;
  if (mode === 'paused') return;
  greet();
}

// ---------------------------------------------------------------- screens
const STAR = '<path d="M12 2.300l2.900 6.300 6.800.8-5 4.700 1.300 6.800L12 17.500l-6 3.400 1.300-6.800-5-4.700 6.800-.8z"/>';
function show() {
  document.body.dataset.screen = paused ? 'paused' : mode;
  $('sound').setAttribute('aria-pressed', String(save.sound));
  const s = shop.s;
  for (const id of ['coins', 'coins2']) $(id).textContent = s.coins.toLocaleString('en');
  $('level-n').textContent = `Level ${s.level}`;
  $('level').style.setProperty('--fill', s.xp / shop.need());
  if (mode === 'start') $('where').textContent = s.made ? `${s.made} made · Level ${s.level}` : 'Your hands, your tools, your shop';
  const o = shop.order;
  if (o) {
    const p = PRODUCTS[o.id];
    $('steps').innerHTML = p.steps.map((k, i) => `<span class="${i < o.step ? 'ok' : i === o.step && mode !== 'greet' ? 'now' : ''}">${STEPS[k].name}</span>`).join('');
  }
  if (mode === 'greet' && o) {
    $('o-pic').src = picture(o.id, 200, o.want ? { can: o.want } : {});
    $('o-ask').textContent = `"${PRODUCTS[o.id].ask}"`;
    $('o-want').hidden = !o.want;
    if (o.want) {
      $('o-want').firstElementChild.style.background = COLORS[o.want].hex;
      $('o-want').lastElementChild.textContent = `In ${COLORS[o.want].name}, please!`;
    }
    $('go').innerHTML = `Build it · <i class="coin"></i> ${o.pay}`;
  }
  if (mode === 'cans') {
    $('c-list').textContent = '';
    for (const k of o.cans) {
      const b = document.createElement('button');
      b.style.background = COLORS[k].hex;
      b.dataset.key = k;
      b.setAttribute('aria-label', COLORS[k].name);
      b.addEventListener('click', () => {
        sound.play.tap();
        o.can = k;
        work();
      });
      $('c-list').append(b);
    }
  }
  if (mode === 'won' && result) {
    const [title, words] = THANKS[result.stars - 1];
    $('w-stars').innerHTML = [0, 1, 2].map((i) => `<svg viewBox="0 0 24 24" class="${i < result.stars ? 'on' : ''}" style="animation-delay:${0.15 + i * 0.26}s">${STAR}</svg>`).join('');
    $('w-title').textContent = title;
    $('w-text').textContent = o.want && o.can !== o.want ? `But I asked for ${COLORS[o.want].name}…` : `"${words}"`;
    $('w-coins').innerHTML = `<i class="coin"></i> ${(result.coins * (doubled ? 2 : 1)).toLocaleString('en')}`;
    const news = result.fresh.length ? `Level ${result.level}! New: ${result.fresh.map((k) => PRODUCTS[k].name).join(', ')}` : result.level ? `Level ${result.level}! Orders pay more now.` : '';
    $('w-new').textContent = shop.vip ? 'A big spender is on the way: triple pay!' : news;
    $('w-new').hidden = !$('w-new').textContent;
    $('double').hidden = !rewarded || doubled;
    // One ad button at a time.
    $('vip').hidden = !rewarded || !doubled || shop.vip;
  }
  if (mode === 'shop') drawShop();
  layout();
}
let tab = 'tools';
function drawShop() {
  const box = $('items'),
    y = box.scrollTop;
  box.textContent = '';
  for (const k of ['tools', 'woods']) $(`t-${k}`).className = tab === k ? 'on' : '';
  const row = (pic, name, text, label, f, off, key) => {
    const e = document.createElement('div');
    e.className = 'item';
    e.innerHTML = `${pic}<div><b>${name}</b>${text}</div><button data-key="${key}">${label}</button>`;
    const b = e.querySelector('button');
    b.disabled = off;
    b.addEventListener('click', () => {
      f();
      sound.play.buy();
      store();
      show();
    });
    box.append(e);
  };
  if (tab === 'tools')
    for (const [k, t] of Object.entries(C.UPGRADES)) {
      const l = shop.tool(k),
        c = C.toolCost(k, l),
        max = l >= C.MAX;
      row(`<img alt="" src="${k === 'counter' ? picture('chest') : picture({ sander: 'plane', brush: 'paint' }[k] || k)}">`, t.name, `${t.text}<br>Level ${l} of ${C.MAX}`, max ? 'Best' : `<i class="coin"></i> ${c.toLocaleString('en')}`, () => shop.buyTool(k), max || shop.s.coins < c, k);
    }
  else
    for (const [k, w] of Object.entries(WOODS)) {
      const own = shop.s.woods.includes(k),
        now = shop.s.wood === k;
      row(`<img alt="" src="${plank(w.color)}">`, w.name, `Orders pay x${w.pay}`, now ? 'In use' : own ? 'Use' : `<i class="coin"></i> ${w.cost.toLocaleString('en')}`, () => shop.buyWood(k), now || (!own && shop.s.coins < w.cost), k);
    }
  box.scrollTop = y;
}
const planks = {};
const plank = (color) =>
  (planks[color] ??= X.canvas(104, 92, (x) => {
    x.fillStyle = color;
    x.fillRect(0, 0, 104, 92);
    x.globalCompositeOperation = 'multiply';
    x.drawImage(X.grain, 0, 0, 200, 200, 0, 0, 104, 92);
  }).toDataURL());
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

// ---------------------------------------------------------------- input: every tool follows the movement of one finger
const drag = { on: false, x: 0, y: 0, id: null },
  ray = new THREE.Raycaster(),
  ground = new THREE.Plane(),
  hitA = new THREE.Vector3(),
  hitB = new THREE.Vector3(),
  ndc = new THREE.Vector2();
/** Where a point of the screen lies on the working surface. */
function onto(px, py, to) {
  ray.setFromCamera(ndc.set((px / innerWidth) * 2 - 1, 1 - (py / height) * 2), camera);
  if (view === 'board') ground.set(new THREE.Vector3(0, 1, 0), -T);
  else ground.setFromNormalAndCoplanarPoint(camera.getWorldDirection(new THREE.Vector3()).negate(), new THREE.Vector3(0, AXIS, 0));
  return ray.ray.intersectPlane(ground, to);
}
addEventListener('pointerdown', (e) => {
  if (mode !== 'work' || paused || rest || e.target.closest('button') || drag.id !== null) return;
  sound.unlock();
  Object.assign(drag, { on: true, id: e.pointerId, x: e.clientX, y: e.clientY });
  job.press?.();
});
addEventListener('pointermove', (e) => {
  if (e.pointerId !== drag.id || mode !== 'work' || paused || rest || !job) return;
  if (!onto(drag.x, drag.y, hitA) || !onto(e.clientX, e.clientY, hitB)) return;
  drag.x = e.clientX;
  drag.y = e.clientY;
  move(hitB.sub(hitA));
});
['pointerup', 'pointercancel'].forEach((t) =>
  addEventListener(t, (e) => {
    if (e.pointerId !== drag.id) return;
    drag.id = null;
    drag.on = false;
    if (mode === 'work' && !rest) {
      job?.release?.();
      if (shop.kind === 'burn') job.lift();
      if (shaving) flyOff();
    }
  }),
);
/** The tool moves by `d` on the working surface. */
function move(d) {
  const { kind } = shop,
    k = 1.15;
  if (kind === 'saw') {
    strokeZ = clamp(strokeZ + d.z * 0.8, -0.8, 0.8);
    const before = job.prog;
    job.drag(d.x * k, d.z);
    const c = marks.getContext('2d');
    c.strokeStyle = '#1a100a';
    c.lineWidth = 6;
    c.lineCap = 'butt';
    c.beginPath();
    c.moveTo(bx(at.x), bz(at.z));
    at.set(job.x, T, BZ - job.prog * BZ * 2);
    c.lineTo(bx(at.x), bz(at.z) - 1);
    c.stroke();
    dirty = true;
    if (job.prog > before && Math.random() < 0.6) dust(at.x, T, at.z + 0.05, 2, { power: 0.5, up: 1.1, size: 0.7 });
  } else if (kind === 'sand' || kind === 'plane') {
    const x = at.x,
      z = at.z;
    at.x = clamp(at.x + d.x * k, -BX + 0.05, BX - 0.05);
    at.z = clamp(at.z + d.z * (kind === 'plane' ? 1.3 : k), -BZ, BZ);
    const w = job.work;
    job.rub(x, z, at.x, at.z);
    const c = crust.getContext('2d'),
      l = Math.hypot(at.x - x, at.z - z);
    if (job.work <= w && kind === 'plane') {
      if (shaving && at.z > z) flyOff();
      return;
    }
    c.globalCompositeOperation = 'destination-out';
    if (kind === 'plane') c.fillRect(bx(at.x - job.r), bz(Math.min(z, at.z)) - 2, job.r * 2 * unit, Math.abs(at.z - z) * unit * (BH / BW / (BZ / BX)) + 6);
    else {
      const n = Math.ceil(l / 0.1);
      for (let i = 1; i <= n; i++) {
        const a = bx(x + ((at.x - x) * i) / n),
          b = bz(z + ((at.z - z) * i) / n),
          r = job.r * unit * 1.1,
          g = c.createRadialGradient(a, b, r * 0.35, a, b, r);
        g.addColorStop(0, 'rgba(0,0,0,.42)');
        g.addColorStop(1, 'rgba(0,0,0,0)');
        c.fillStyle = g;
        c.fillRect(a - r, b - r, r * 2, r * 2);
      }
    }
    c.globalCompositeOperation = 'source-over';
    dirty = true;
    if (kind === 'sand' && Math.random() < l * 3) dust(at.x + rnd(-0.3, 0.3), T, at.z, 2, { power: 0.8, up: 0.7, size: 0.5 });
    if (kind === 'plane' && l > 0.01) {
      if (!shaving) {
        shaving = mesh(curlGeo, curlMat());
        shaving.userData.l = 0;
      }
      shaving.userData.l += l;
      if (Math.random() < 0.2) buzz();
    }
  } else if (kind === 'lathe') {
    at.x = clamp(at.x + d.x * k, -C.LONG / 2, C.LONG / 2);
    at.y = clamp(at.y - d.y * 0.8, 0.05, 0.98);
  } else if (kind === 'burn') {
    at.x = clamp(at.x + d.x, -1.45, 1.45);
    at.z = clamp(at.z + d.z, -1.7, 1.8);
    iron();
  } else if (kind === 'paint') {
    at.x = clamp(at.x + d.x * k, -2, 2);
    at.y = clamp(at.y + (d.y - d.z * 0.35) * k, 0.02, 3.4);
  }
}
function iron() {
  const n = job.lines.length;
  let p = job.lines.at(-1)?.at(-1);
  job.move(at.x, at.z);
  const q = job.lines.at(-1)?.at(-1);
  if (!q || q === p) return;
  if (job.lines.length > n) p = q;
  const c = art.getContext('2d'),
    X1 = (v) => 256 + v * AS;
  c.lineCap = 'round';
  for (const [w, s] of [[21, 'rgba(70,36,14,.22)'], [11, 'rgba(38,20,10,.85)']]) {
    c.strokeStyle = s;
    c.lineWidth = w;
    c.beginPath();
    c.moveTo(X1(p[0]), X1(p[1]));
    c.lineTo(X1(q[0]) + 0.01, X1(q[1]));
    c.stroke();
  }
  dirty = true;
  if (Math.random() < 0.4) smoke(at.x, T + 0.1, at.z, 0.18);
}
const curlGeo = M.curl(),
  curlMat = () => new THREE.MeshStandardMaterial({ color: WOODS[shop.s.wood].color, roughness: 0.7, side: THREE.DoubleSide });
function flyOff() {
  sound.play.swish();
  shaving.userData.v = [rnd(1.2, 2.4) * (Math.random() < 0.5 ? -1 : 1), 2.4, rnd(-0.5, 0.8)];
  loose.push(shaving);
  shaving = null;
  if (loose.length > 14) scene.remove(loose.shift());
}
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
  drag.id = null;
  job?.release?.();
  sound.rub('', 0, 0);
  if (['greet', 'work', 'cans', 'reveal'].includes(mode) && !paused) {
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
const openShop = () => {
  from = mode;
  mode = 'shop';
  show();
};
btn('play', start);
btn('go', work);
btn('next', next);
btn('s-shop', openShop);
btn('w-shop', openShop);
btn('shop-done', () => {
  mode = from;
  show();
});
btn('t-tools', () => ((tab = 'tools'), show()));
btn('t-woods', () => ((tab = 'woods'), show()));
btn('settings', () => send('settings'));
btn('p-settings', () => send('settings'));
btn('pause', pause);
btn('resume', resume);
btn('sound', toggle);
btn('double', () => send('reward', { kind: 'double' }));
btn('vip', () => send('reward', { kind: 'vip' }));
document.addEventListener('visibilitychange', () => (document.hidden ? pause() : !paused && sound.sleep(false)));

// ---------------------------------------------------------------- every frame
let last = 0,
  height = innerHeight,
  ratio = Math.min(2, devicePixelRatio || 1),
  lag = 0,
  size = '',
  still = false; // only for checks
const busy = () => ['greet', 'work', 'cans', 'reveal'].includes(mode) && !paused;
function layout() {
  // The banner is hidden while working, so the bench takes the whole screen.
  const h = innerHeight - (busy() ? 0 : inset),
    key = `${innerWidth} ${h} ${ratio}`;
  if (key === size) return;
  size = key;
  height = h;
  canvas.style.height = `${h}px`;
  renderer.setPixelRatio(ratio);
  renderer.setSize(innerWidth, h, false);
  camera.aspect = innerWidth / h;
}
addEventListener('resize', layout);
function frame(now) {
  requestAnimationFrame(frame);
  const real = Math.max(0, (now - last) / 1000),
    dt = Math.min(0.05, real);
  last = now;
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
  render();
}
function render() {
  if (borrowed) {
    borrowed = false;
    size = '';
    layout();
    camera.updateProjectionMatrix();
  }
  renderer.render(scene, camera);
}
/** The rules, without drawing. */
function step(dt) {
  clock += dt;
  shake *= Math.exp(-dt * 9);
  if (mode === 'greet' || mode === 'reveal' || mode === 'work' || mode === 'cans') stage += dt;
  if (mode === 'reveal' && (shown += dt) > 2.3) won();
  if (thing && (mode === 'work' || mode === 'cans')) thing.rotation.y += dt * (rest ? 3 : 0.85);
  if (mode !== 'work') return;
  if (rest > 0) {
    if ((rest -= dt) <= 0) {
      rest = 0;
      nextStep();
    }
    return;
  }
  const { kind } = shop;
  job.update(dt);
  if (kind === 'lathe') {
    const had = job.prog;
    job.cut(at.x, drag.on ? at.y : 2, dt);
    if (job.prog !== had || job.work > 0.3) {
      turn();
      if (job.work > 0.3 && Math.random() < 0.7) dust(at.x, AXIS + 0.05, at.y + 0.1, 3, { power: 0.8, up: 2.6, size: 1.2, to: 1.2 });
    }
  }
  if (kind === 'paint' && drag.on) brush(dt);
  for (const e of job.events.splice(0)) {
    if (e.type === 'hit') {
      const n = nails[e.nail].position;
      sound.play.hit(e.good, job.nails[e.nail].depth);
      if (!e.good && e.power > 0.88) sound.play.bent();
      buzz(e.good);
      shake = e.good ? 0.09 : 0.04;
      dust(n.x, T + 0.22, 0, e.good ? 8 : 3, { power: 1.2, up: 1.5, size: 0.7 });
      const [x, y] = screen(n.x, 1.2, 0);
      pop(e.perfect ? 'Perfect!' : e.good ? 'Good!' : e.power > 0.88 ? 'Too hard!' : 'Too soft!', x, y, e.perfect ? 'gold' : '');
      struck = 0.12;
    }
    if (e.type === 'hole') {
      const { x, z } = nails[job.at - 1],
        c = marks.getContext('2d');
      c.fillStyle = '#0c0705';
      c.beginPath();
      c.arc(bx(x), bz(z), 17, 0, 7);
      c.fill();
      dirty = true;
      const [a, b] = screen(x, 1, z);
      pop(e.perfect ? 'Perfect!' : e.good ? 'Good!' : 'Too deep!', a, b, e.perfect ? 'gold' : '');
      e.good ? sound.play.good(3) : sound.play.no();
      buzz(true);
    }
    if (e.type === 'stroke') sound.play.good(1);
    if (e.type === 'done') jobDone();
  }
  if (kind === 'drill' && job.held && Math.random() < 0.5) dust(at.x, T + 0.05, at.z, 2, { power: 0.9, up: 1.2, size: 0.9 });
}
let struck = 0;
const local = new THREE.Vector3(),
  dir = new THREE.Vector3(),
  inv = new THREE.Matrix4();
/** Paints what is under the brush, seen from the camera. */
function brush(dt) {
  const { painted } = thing.userData,
    p = painted.geometry.attributes.position.array,
    n = painted.geometry.attributes.normal.array,
    a = painted.geometry.attributes.aPaint,
    r2 = (0.48 * (1 + job.tool * 0.1)) ** 2,
    k = dt * 9;
  thing.updateMatrixWorld();
  inv.copy(painted.matrixWorld).invert();
  local.copy(camera.position).applyMatrix4(inv);
  dir.set(at.x, at.y, 0).applyMatrix4(inv).sub(local).normalize();
  let any = false;
  for (let j = 0; j < spots.length; j++) {
    if (job.coat[j] >= 1) continue;
    const i = spots[j] * 3,
      x = p[i] - local.x,
      y = p[i + 1] - local.y,
      z = p[i + 2] - local.z,
      t = x * dir.x + y * dir.y + z * dir.z,
      d2 = x * x + y * y + z * z - t * t;
    if (d2 > r2 || n[i] * dir.x + n[i + 1] * dir.y + n[i + 2] * dir.z > 0.12) continue;
    job.dab(j, k * (1.25 - d2 / r2));
    a.array[spots[j]] = job.coat[j];
    any = true;
  }
  if (any) a.needsUpdate = true;
}
const S3 = new THREE.Vector3(),
  screen = (x, y, z) => {
    S3.set(x, y, z).project(camera);
    return [clamp((S3.x * 0.5 + 0.5) * innerWidth, 80, innerWidth - 80), (-S3.y * 0.5 + 0.5) * height];
  };
const Q1 = new THREE.Quaternion(),
  Q2 = new THREE.Quaternion();
function hands(dt) {
  const kind = mode === 'work' ? shop.kind : null,
    tool = kind === 'lathe' ? 'chisel' : kind;
  right.visible = left.visible = !!kind;
  if (!kind) return;
  for (const k in tools) tools[k].visible = k === tool;
  palm.visible = kind === 'sand';
  fist.visible = !palm.visible;
  const { r, l, rr, lr } = want,
    away = rest > 0 ? Math.min(1, (kind === 'saw' ? 1.5 : 1.15) - rest) * 3 : 0;
  fist.rotation.set(0, 0.22, 0);
  palm.rotation.set(0, 0.3, 0);
  l.set(-1.15, T + 0.02, 1.05);
  lr.set(0, -0.32, 0);
  if (kind === 'saw') {
    rr.set(-0.4, clamp((job.x - (job.path.at(-4) ?? job.x)) * -1.5, -0.3, 0.3), 0);
    // The blade turns around the place where it cuts.
    r.set(at.x + Math.sin(rr.y) * (1.46 + strokeZ), T + 0.93 + strokeZ * 0.42, at.z + 1.46 + strokeZ);
    if (at.z < 0) l.z = 0.6;
  } else if (kind === 'plane') {
    const free = drag.on ? 0 : 0.12;
    r.set(at.x, T + 0.425 + free, at.z + 0.55);
    rr.set(0, 0, 0);
    l.set(at.x - 0.04, T + 0.48 + free, at.z - 0.55);
    lr.set(0.1, -0.55, 0);
  } else if (kind === 'sand') {
    r.set(at.x, T + 0.225 + (drag.on ? 0 : 0.1), at.z + 0.12);
    rr.set(0, 0, 0);
    l.set(at.x > -0.3 ? -1.3 : -1.55, T + 0.02, 1.25);
  } else if (kind === 'hammer') {
    const n = nails[Math.min(job.at, nails.length - 1)].position,
      top = T + 0.22 + 0.74 * (1 - job.nails[Math.min(job.at, nails.length - 1)].depth);
    struck = Math.max(0, struck - dt);
    const up = struck ? 0 : job.held ? 0.25 + job.lift * 1.25 : 0.42;
    r.set(n.x, top + 0.5 + up * 0.32, 1.75 + up * 0.12);
    rr.set(-Math.PI / 2 + up, 0, 0);
    fist.rotation.set(0.35, 1.45, 0);
    l.set(n.x - 1.2, T + 0.22, 0.75);
  } else if (kind === 'drill') {
    const h = nails[Math.min(job.at, nails.length - 1)],
      d = job.wait > 0 ? 0 : job.hole.depth;
    at.set(h.x, T, h.z);
    r.set(h.x + (job.held ? Math.sin(clock * 90) * 0.012 : 0), T + 2.22 + (job.held || d > 0.02 ? -d * 0.5 : 0.25), h.z + 0.42);
    rr.set(-Math.PI / 2, 0, 0);
    fist.rotation.set(0.3, 0.9, 0);
    l.set(h.x - 1.25, T + 0.02, 1.2);
  } else if (kind === 'lathe') {
    const tip = drag.on ? Math.max(at.y, job.r[clamp(Math.round((at.x / C.LONG + 0.5) * 55), 0, 55)]) : at.y + 0.25,
      a = -Math.PI / 2 - 0.12;
    rr.set(a, 0, 0.32);
    r.set(at.x + 0.72, AXIS - 0.1 + Math.sin(-a - Math.PI / 2) * 2.3, tip + 0.02 + 2.17);
    if (drag.on && job.work > 0.2) r.x += Math.sin(clock * 80) * 0.01;
    fist.rotation.set(0.2, 2.0, 0);
    l.set(at.x - 0.3, AXIS - 0.16, tip + 0.95);
    lr.set(0.15, -0.5, 0);
  } else if (kind === 'burn') {
    rr.set(0.5, 0, -0.42);
    const lift = drag.on ? 0 : 0.14;
    // The tip of the iron, 1.25 below the grip, is on the wood.
    S3.set(0, -1.25, 0).applyEuler(rr);
    r.set(at.x - S3.x, T + 0.01 - S3.y + lift, at.z - S3.z);
    fist.rotation.set(-0.35, 0.5, 0);
    l.set(-1.35, T + 0.02, 1.5);
  } else {
    rr.set(0.95, 0, -0.35);
    S3.set(0, -1.3, 0).applyEuler(rr);
    // On the line of sight, a little in front of the piece.
    const z = 0.85 + (drag.on ? 0 : 0.35),
      k = z / camera.position.z;
    r.set(at.x + (camera.position.x - at.x) * k - S3.x, at.y + (camera.position.y - at.y) * k - S3.y, z - S3.z);
    fist.rotation.set(-0.55, 0.5, 0);
    l.set(-3, -3, 4);
  }
  r.z += away * 1.6;
  r.y += away * 0.5;
  l.z += away * 1.2;
  l.x -= away * 0.3;
  const quick = kind === 'hammer' ? (struck ? 60 : 16) : kind === 'saw' || drag.on ? 34 : 13,
    e = dt >= 1 ? 1 : 1 - Math.exp(-dt * quick);
  right.position.lerp(r, e);
  right.quaternion.slerp(Q1.setFromEuler(rr), e);
  left.position.lerp(l, dt >= 1 ? 1 : 1 - Math.exp(-dt * (kind === 'plane' ? 34 : 10)));
  left.quaternion.slerp(Q2.setFromEuler(lr), Math.min(1, dt * 14));
  left.visible = kind !== 'paint';
  const [ey, ez] = view === 'board' ? [2.3, 6.2] : [0.9, 8.6];
  aim(fist.visible ? fist : palm, 2.7, kind === 'drill' ? 4.4 : ey, ez);
  aim(leftPalm, -2.7, ey, ez);
}
/** Points the arm from the wrist to the elbow, somewhere below the camera. */
function aim(hand, x, y, z) {
  const { arm } = hand.userData;
  hand.updateWorldMatrix(true, false);
  S3.set(x, y, z);
  hand.worldToLocal(S3).sub(arm.position).normalize();
  // A wrist does not bend further than this.
  if (S3.z < 0.35) {
    S3.z = 0;
    S3.normalize().multiplyScalar(0.94).setZ(0.35);
  }
  arm.quaternion.setFromUnitVectors(FORWARD, S3);
}
const FORWARD = new THREE.Vector3(0, 0, 1);
function draw(dt) {
  const { kind } = shop.order && mode === 'work' ? shop : { kind: null };
  // Camera
  const [p, l, wide] = VIEWS[mode === 'start' || (mode === 'shop' && from === 'start') ? 'start' : view],
    e = dt >= 1 ? 1 : 1 - Math.exp(-dt * 4.2);
  cam.p.lerp(S3.set(...p), e);
  cam.l.lerp(S3.set(...l), e);
  cam.w += (wide - cam.w) * e;
  camera.position.copy(cam.p);
  // Breathing, and the shock of a hammer.
  camera.position.x += Math.sin(clock * 0.7) * 0.035 + rnd(-shake, shake);
  camera.position.y += Math.sin(clock * 1.1) * 0.025 + rnd(-shake, shake);
  camera.lookAt(cam.l);
  const d = cam.p.distanceTo(cam.l);
  camera.fov = clamp((Math.atan(cam.w / 2 / Math.min(camera.aspect, 0.72) / d) * 360) / Math.PI, 30, 72);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
  if (dirty) redraw();
  hands(dt);
  // Boards
  slide = Math.max(0, slide - dt * 3.2);
  pieces.forEach((o) => {
    const v = o.userData.v;
    if (v[0] || v[1]) {
      v[1] -= 9 * dt;
      o.position.x += v[0] * dt;
      o.position.y = Math.max(o.position.x > 1.2 ? -9 : -0.02, o.position.y + v[1] * dt);
      o.rotation.z -= v[2] * dt * 2.6;
    } else o.position.set(0, slide ** 2 * 0.8, -(slide ** 2) * 5);
  });
  extra.position.set(0, 0, 0);
  if (kind === 'hammer') {
    extra.position.set(0, slide ** 2 * 1.6, -(slide ** 2) * 5);
    job.nails.forEach((n, i) => {
      nails[i].position.y = T + 0.2 - n.depth * 0.72;
      nails[i].rotation.z = n.bent;
    });
  }
  if (kind === 'lathe') {
    wood3.rotation.x -= dt * 26;
    wood3.position.y = AXIS + Math.sin(clock * 70) * 0.004;
    guide.quaternion.copy(camera.quaternion);
    guide.material.opacity = 0.65 + Math.sin(clock * 6) * 0.25;
    guide.visible = !rest;
  }
  if (shaving) {
    const k = Math.min(1, shaving.userData.l / 3);
    shaving.scale.set(job.r * 2.4, 0.4 + k * 1.1, 0.4 + k * 1.1);
    shaving.position.set(at.x, T + 0.42, at.z - 0.05);
    shaving.rotation.x = -shaving.userData.l * 3;
  }
  for (const o of loose) {
    const v = o.userData.v;
    if (!v[1]) continue;
    v[1] -= 9 * dt;
    o.position.x += v[0] * dt;
    o.position.y += v[1] * dt;
    o.position.z += v[2] * dt;
    o.rotation.y += dt * 3;
    if (o.position.y < 0.05) {
      o.position.y = 0.05;
      v[1] = 0;
    }
  }
  // The finished piece
  if (thing) {
    const show1 = mode === 'reveal' || mode === 'won' || (mode === 'shop' && from === 'won');
    thing.visible = show1 || kind === 'paint' || mode === 'cans';
    if (show1) {
      const k = clamp(shown * 2.4, 0, 1);
      thing.scale.setScalar(0.82 * (1 - (1 - k) ** 3) + 0.001);
      thing.position.set(0, 0, -0.5);
      thing.rotation.y += dt < 1 ? dt * 0.5 : 0;
    } else {
      thing.scale.setScalar(0.92);
      thing.position.set(0, 0, 0);
    }
  }
  // The customer walks in, looks around and is pleased, or not.
  if (guest) {
    const { head, lids, eyes } = guest.userData,
      in1 = clamp(stage / 1.1, 0, 1),
      x = 6.5 * (1 - in1) ** 2,
      blink = clock % 3.7 < 0.13 ? 1 : 0,
      glad = mode === 'reveal' || mode === 'won';
    guest.visible = mode !== 'start';
    aside += ((mode === 'work' || mode === 'cans' ? 1 : 0) - aside) * (dt >= 1 ? 1 : 1 - Math.exp(-dt * 3));
    guest.position.set(x - aside * 1.3, (in1 < 1 ? Math.abs(Math.sin(stage * 9)) * 0.1 : Math.sin(clock * 1.7) * 0.015) + (glad && result.stars > 1 ? Math.max(0, Math.sin(clock * 7)) * 0.13 * Math.max(0, 1 - shown / 3) : 0), -4.4 - aside * 2.6);
    guest.rotation.y = -0.5 * (1 - in1);
    const talk = mode === 'greet' && stage > 1 && stage < 3 ? 1 : 0;
    head.rotation.set(Math.sin(clock * 0.9) * 0.03 + (glad ? 0.2 + Math.sin(clock * 5) * 0.05 * (result.stars - 1) : 0.03) + talk * Math.sin(clock * 11) * 0.035, Math.sin(clock * 0.6) * 0.1, Math.sin(clock * 0.8) * 0.035 + (glad && result.stars < 2 ? 0.12 : 0));
    lids.rotation.x = blink ? 1.45 : 0.08;
    eyes.children[1].position.x = Math.sin(clock * 0.45) * 0.012;
    if (stage > 1 && !guest.userData.spoke) {
      guest.userData.spoke = true;
      sound.play.talk(shop.order.face);
    }
  }
  const dustP = motes.geometry.attributes.position;
  for (let i = 0; i < dustP.count; i++) {
    dustP.setX(i, dustP.getX(i) + Math.sin(clock * 0.4 + i) * dt * 0.07);
    dustP.setY(i, dustP.getY(i) - dt * 0.05 < 0.3 ? 6 : dustP.getY(i) - dt * 0.05);
  }
  dustP.needsUpdate = true;
  drawDust(dt);
  drawSmoke(dt);
  // The lamp trembles a little when the machines run.
  lamp.intensity = 180 + Math.sin(clock * 13) * 1.5;
  front.intensity = view === 'greet' || view === 'reveal' ? 30 : 12;
  if (kind) {
    const w = rest ? 0 : job.work;
    sound.rub(kind === 'hammer' ? '' : kind === 'paint' ? 'paint' : kind, kind === 'paint' ? (drag.on ? 0.5 : 0) * Math.min(1, w * 3) : w, kind === 'drill' ? job.speed : kind === 'lathe' && !rest ? 1 : 0);
    const g = kind === 'hammer' ? [job.zone[0], job.zone[1], job.lift] : kind === 'drill' ? [job.hole.goal - job.width / 2, job.hole.goal + job.width / 2, job.wait > 0 ? 0 : job.hole.depth] : null;
    $('gauge').hidden = !g || rest > 0;
    if (g) {
      $('zone').style.left = `${g[0] * 100}%`;
      $('zone').style.width = `${(g[1] - g[0]) * 100}%`;
      $('needle').style.left = `${g[2] * 100}%`;
    }
    $('prog').style.setProperty('--fill', job.prog);
    const label = kind === 'hammer' ? `Nail ${Math.min(job.at + 1, nails.length)} of ${nails.length}` : kind === 'drill' ? `Hole ${Math.min(job.at + 1, nails.length)} of ${nails.length}` : `${Math.round(job.prog * 100)}%`;
    if ($('prog-n').textContent !== label) $('prog-n').textContent = label;
    const tip = rest ? '' : STEPS[kind].tip;
    if ($('tip').textContent !== tip) $('tip').textContent = tip;
    teach(kind);
  } else {
    sound.rub('', 0, 0);
    $('hand').hidden = true;
  }
}
/** A hand that shows the movement, the first times a tool is used. */
const known = {};
function teach(kind) {
  const h = $('hand');
  if (drag.on) known[kind] = (known[kind] || 0) + 1;
  h.hidden = shop.s.made > 5 || (known[kind] || 0) > 40 || drag.on || rest > 0;
  if (h.hidden) return;
  const s = Math.sin(clock * 4),
    c = Math.cos(clock * 4);
  let [x, y] = [innerWidth * 0.6, height * 0.62];
  if (kind === 'saw' || kind === 'plane') y += s * 60;
  else if (kind === 'sand' || kind === 'paint') ((x += c * 55), (y += s * 40));
  else if (kind === 'lathe') ((x += c * 90), (y -= 20 + s * 14));
  else if (kind === 'burn') [x, y] = screen(at.x + s * 0.15, T, at.z + 0.5);
  h.style.left = `${x}px`;
  h.style.top = `${y}px`;
  h.style.transform = kind === 'hammer' || kind === 'drill' ? `scale(${s > 0 ? 0.82 : 1})` : '';
}

// ---------------------------------------------------------------- called by the app
window.SplinterStreet = {
  /** Saved values from the phone, sent once after "ready". */
  configure(json) {
    try {
      const s = JSON.parse(json || '{}');
      if (s.shop && s.shop.made >= shop.s.made) {
        save = { ...save, ...s };
        shop = new C.Shop(save.shop);
      } else if ('sound' in s) save.sound = s.sound;
    } catch {
      /* nothing saved yet */
    }
    document.body.classList.add('in-app');
    sound.mute(!save.sound);
    restock();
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
    if (mode !== 'won') return;
    if (kind === 'double' && !doubled) {
      doubled = true;
      shop.s.coins += result.coins;
      sound.play.coins();
    } else if (kind === 'vip') shop.vip = true;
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
    return { mode, paused, order: shop.order?.id, kind: mode === 'work' ? shop.kind : null, prog: job?.prog, score: job?.score, rest, coins: shop.s.coins, made: shop.s.made, level: shop.s.level, triangles: renderer.info.render.triangles, calls: renderer.info.render.calls };
  },
};
if (new URLSearchParams(location.search).has('debug')) {
  const debug = (window.SplinterStreet.debug = {
    picture,
    plank,
    at,
    drag,
    move: (x, y, z) => move(new THREE.Vector3(x, y, z)),
    where: (x, y, z) => screen(x, y, z),
    /** Runs the game ahead without drawing it. */
    skip(seconds) {
      for (let t = 0; t < seconds; t += 1 / 60) {
        step(1 / 60);
        if (mode === 'work' && !rest) hands(1 / 60);
      }
    },
    draw: (n = 2) => {
      for (let i = 0; i < n; i++) draw(1);
      draw(0.0001);
      render();
    },
    /** An order for this product, at this step. */
    go(id, step = 0, s = {}, wants) {
      Object.assign(shop.s, s);
      greet();
      const o = shop.order;
      Object.assign(o, { id, want: PRODUCTS[id].steps.includes('paint') ? wants || 'teal' : null });
      o.cans = o.want && [o.want, 'red', 'cream'].filter((v, i, a) => a.indexOf(v) === i);
      stage = 9;
      if (step < 0) return show();
      o.step = step;
      o.scores = Array(step).fill(1);
      if (shop.kind === 'paint') o.can = o.want;
      work();
    },
    /** Does the job at hand like a careful player. */
    auto(seconds = 1, until = 1) {
      for (let t = 0; t < seconds && mode === 'work' && !rest && job.prog < until; t += 1 / 60) {
        const { kind } = shop;
        drag.on = true;
        if (kind === 'saw') move(new THREE.Vector3((C.lineAt(job.cut, job.prog + 0.02) - job.x) * 0.2, 0, Math.sin(clock * 9) * 0.16));
        else if (kind === 'sand') {
          const row = Math.floor(clock * 2.4) % 5;
          move(new THREE.Vector3((-1.35 + row * 0.67 - at.x) * 0.2, 0, Math.cos(clock * 7.5) * 0.24));
        } else if (kind === 'plane') {
          if (at.z < -1.9) {
            if (shaving) flyOff();
            const lane = Math.floor(clock / 0.7) % 5;
            at.set(-1.3 + lane * 0.64, T, 2);
          } else move(new THREE.Vector3(0, 0, -0.08));
        } else if (kind === 'lathe') {
          const u = 0.5 + 0.5 * Math.sin(clock * 1.4);
          at.set((u - 0.5) * C.LONG, C.SHAPES[job.shape](u), 0);
        } else if (kind === 'burn') {
          const s = job.strokes[job.stroke],
            q = job.on ? s[Math.min(s.length - 1, job.at + 1)] : job.next;
          move(new THREE.Vector3((q[0] - at.x) * 0.5, 0, (q[1] - at.z) * 0.5));
        } else if (kind === 'paint') at.set(Math.sin(clock * 5.3) * 1.5, 1.35 + Math.sin(clock * 3.1) * 1.4, 0);
        else {
          if (!job.held) job.press();
          if (kind === 'hammer' ? job.lift > (job.zone[0] + job.zone[1]) / 2 : job.hole.depth > job.hole.goal) job.release();
        }
        step(1 / 60);
        if (mode === 'work') hands(1 / 60);
      }
    },
  });
  // Getters, because every order has new ones.
  Object.defineProperties(debug, { still: { set: (v) => (still = v) }, job: { get: () => job }, shop: { get: () => shop } });
}
sound.mute(!save.sound);
restock();
show();
requestAnimationFrame(frame);
send('ready');
