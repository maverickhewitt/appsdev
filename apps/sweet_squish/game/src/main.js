import * as THREE from 'three';
import { DROP_Y, Game, LINE, NAMES, R, RUSH_TIME, W } from './core.js';
import { merge, part, rainbow, sweets, vinyl } from './models.js';
import * as sound from './sound.js';
const $ = (id) => document.getElementById(id),
  rnd = (a, b) => a + Math.random() * (b - a);
// ---------------------------------------------------------------- host app
// Inside the Android app, Flutter adds a "Mav" channel and handles ads, saving
// and settings. In a plain browser the game does without it.
const send = (type, data = {}) => window.Mav && window.Mav.postMessage(JSON.stringify({ type, ...data }));
const game = new Game();
let mode = 'start',
  paused = false,
  rewarded = false,
  inset = 0,
  passedBest = false,
  slow = 0;
let save = { best: 0, sound: true, day: '', streak: 0 };
try {
  save = { ...save, ...JSON.parse(localStorage.getItem('sweet_squish') || '{}') };
} catch {
  /* first run or private mode */
}
function store() {
  try {
    localStorage.setItem('sweet_squish', JSON.stringify(save));
  } catch {
    /* private mode */
  }
  send('save', { save: JSON.stringify(save) });
}
/** Playing on consecutive days starts each run with more shakes, up to three. */
const dayName = (offset = 0) => {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
};
const streak = () => (save.day === dayName() ? save.streak : save.day === dayName(-1) ? save.streak + 1 : 1);
const freeShakes = () => Math.min(3, streak());

// ---------------------------------------------------------------- scene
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
  camera = new THREE.PerspectiveCamera(26, 0.5, 1, 120);
const room = new THREE.Scene();
room.add(
  new THREE.Mesh(
    new THREE.SphereGeometry(10, 16, 12),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      vertexShader:
        'varying vec3 p; void main(){ p = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader:
        'varying vec3 p; void main(){ vec3 c = mix(vec3(.8,.6,.68), vec3(.95,.9,.95), smoothstep(-.3,.5,p.y)); c += vec3(5.) * smoothstep(.93,.97,dot(p, normalize(vec3(-.5,.75,.5)))); gl_FragColor = vec4(c,1.); }',
    }),
  ),
);
const pm = new THREE.PMREMGenerator(renderer);
scene.environment = pm.fromScene(room, 0.02).texture;
const sun = new THREE.DirectionalLight('#fff0dc', 1.5);
sun.position.set(-4, 13, 12);
sun.target.position.set(0, 3, 0);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
sun.shadow.radius = 4;
sun.shadow.normalBias = 0.04;
Object.assign(sun.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: 1, far: 35 });
scene.add(sun, sun.target, new THREE.HemisphereLight('#fff4fb', '#ffb9cf', 0.62));

const geo = [...sweets(), rainbow()],
  RAINBOW = 10,
  mat = vinyl({ roughness: 0.34 });
const goldMat = vinyl({
  roughness: 0.18,
  color: '#ffd75e',
  emissive: '#ff9d00',
  emissiveIntensity: 0.32,
  envMapIntensity: 1,
});
/** Which model a sweet uses: rainbow ones have their own. */
const look = (o) => (o.joker ? RAINBOW : o.tier);
const mesh = (tier) => {
  const m = new THREE.Mesh(geo[tier], mat);
  m.castShadow = m.receiveShadow = true;
  const tilt = new THREE.Group();
  tilt.add(m);
  const root = new THREE.Group();
  root.add(tilt);
  root.userData = { m, tilt };
  return root;
};

// thumbnails for the "next" box and the dessert ladder
function portraits(size) {
  const s = new THREE.Scene();
  s.environment = scene.environment;
  s.add(new THREE.HemisphereLight('#fff', '#ffc9d6', 0.9));
  const light = new THREE.DirectionalLight('#fff0dc', 1.3);
  light.position.set(-3, 6, 7);
  s.add(light);
  const c = new THREE.PerspectiveCamera(20, 1, 1, 30);
  c.position.set(0, 0.5, 8);
  c.lookAt(0, 0.08, 0);
  renderer.setPixelRatio(1);
  renderer.setSize(size, size, false);
  renderer.setClearColor(0, 0);
  return geo.map((g) => {
    const m = new THREE.Mesh(g, mat);
    s.add(m);
    renderer.render(s, c);
    s.remove(m);
    const o = document.createElement('canvas');
    o.width = o.height = size;
    o.getContext('2d').drawImage(canvas, 0, 0);
    return o.toDataURL();
  });
}
const thumbs = portraits(144);
$('ladder').innerHTML = thumbs
  .slice(0, 10)
  .map((t, i) => `<img src="${t}" alt="${NAMES[i]}" data-tier="${i}">`)
  .join('');
$('parade').innerHTML = [1, 5, 9, 7, 3].map((i) => `<img src="${thumbs[i]}" alt="">`).join('');

const bowl = new THREE.Group();
scene.add(bowl);
{
  // glass bowl: a rounded U, with candy-striped base
  const c = 0.9,
    T = 0.2,
    H = LINE + 0.75,
    s = new THREE.Shape();
  s.moveTo(-W - T, H);
  s.lineTo(-W - T, c);
  s.quadraticCurveTo(-W - T, -T, -W + c, -T);
  s.lineTo(W - c, -T);
  s.quadraticCurveTo(W + T, -T, W + T, c);
  s.lineTo(W + T, H);
  s.lineTo(W, H);
  s.lineTo(W, c);
  s.absarc(W - c, c, c, 0, -Math.PI / 2, true);
  s.lineTo(-W + c, 0);
  s.absarc(-W + c, c, c, -Math.PI / 2, -Math.PI, true);
  s.lineTo(-W, H);
  s.closePath();
  const glass = new THREE.Mesh(
    new THREE.ExtrudeGeometry(s, {
      depth: 1.7,
      bevelEnabled: true,
      bevelSize: 0.05,
      bevelThickness: 0.05,
      bevelSegments: 3,
      curveSegments: 20,
    }).translate(0, 0, -0.85),
    new THREE.MeshStandardMaterial({
      color: '#8fdcff',
      transparent: true,
      opacity: 0.62,
      roughness: 0.08,
      envMapIntensity: 1.3,
      depthWrite: false,
    }),
  );
  glass.renderOrder = 5;
  bowl.add(glass);
  const b = new THREE.Shape();
  b.moveTo(-W, H);
  b.lineTo(-W, c);
  b.absarc(-W + c, c, c, Math.PI, Math.PI * 1.5);
  b.lineTo(W - c, 0);
  b.absarc(W - c, c, c, -Math.PI / 2, 0);
  b.lineTo(W, H);
  const back = new THREE.Mesh(
    new THREE.ShapeGeometry(b, 16),
    new THREE.MeshStandardMaterial({ color: '#ffe3ef', transparent: true, opacity: 0.55, roughness: 0.5 }),
  );
  back.position.z = -1.6;
  back.receiveShadow = true;
  bowl.add(back);
  for (const k of [-1, 1]) {
    const rim = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.15, 1.7, 6, 14).rotateX(Math.PI / 2),
      new THREE.MeshStandardMaterial({ color: '#ff7fb2', roughness: 0.25 }),
    );
    rim.position.set(k * (W + T / 2), H + 0.05, 0);
    rim.castShadow = true;
    bowl.add(rim);
  }
  const base = merge([
    part(new THREE.CylinderGeometry(2.2, 2.6, 0.42, 44), '#ff7fb2', { at: [0, -0.46, 0] }),
    part(new THREE.CylinderGeometry(5.6, 5.6, 0.3, 60), '#fff1dc', { at: [0, -0.86, 0] }),
    ...Array.from({ length: 30 }, (_, i) => {
      const a = (i / 30) * 6.283;
      return part(new THREE.SphereGeometry(0.34, 12, 9), i % 2 ? '#ffd0e2' : '#fff1dc', {
        at: [Math.cos(a) * 5.55, -0.92, Math.sin(a) * 5.55],
      });
    }),
  ]);
  const bm = new THREE.Mesh(base, vinyl({ roughness: 0.45 }));
  bm.receiveShadow = true;
  scene.add(bm);
}
// far candy hills
{
  const hill = new THREE.SphereGeometry(1, 28, 16);
  [
    ['#f7a8c9', -7, -3, -14, 6],
    ['#d9b2f2', 6.5, -3.5, -16, 7],
    ['#ffc7a3', 0, -5, -19, 8],
  ].forEach(([c, x, y, z, s]) => {
    const m = new THREE.Mesh(hill, new THREE.MeshBasicMaterial({ color: c }));
    m.position.set(x, y, z);
    m.scale.set(s * 1.2, s, 2);
    scene.add(m);
  });
}
const line = new THREE.Group();
scene.add(line);
const lineMat = new THREE.MeshBasicMaterial({ color: '#ff4f7b', transparent: true, opacity: 0.35 });
for (let i = 0; i < 10; i++) {
  const m = new THREE.Mesh(new THREE.CapsuleGeometry(0.035, 0.24, 4, 8).rotateZ(Math.PI / 2), lineMat);
  m.position.set(-W + 0.25 + i * 0.5, LINE, 1.0);
  line.add(m);
}
const guide = new THREE.InstancedMesh(
  new THREE.SphereGeometry(0.055, 8, 6),
  new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.85 }),
  24,
);
guide.frustumCulled = false;
scene.add(guide);

const N = 130,
  bitMesh = new THREE.InstancedMesh(
    new THREE.SphereGeometry(1, 8, 6),
    new THREE.MeshStandardMaterial({ roughness: 0.3 }),
    N,
  );
bitMesh.frustumCulled = false;
scene.add(bitMesh);
const bits = Array.from({ length: N }, () => ({
  l: 0,
  m: 1,
  s: 0,
  p: new THREE.Vector3(),
  v: new THREE.Vector3(),
}));
let nb = 0;
const col = new THREE.Color();
for (let i = 0; i < N; i++) bitMesh.setColorAt(i, col);
const COLORS = [
  '#3fb4ff',
  '#ff3b55',
  '#f3dcc0',
  '#a884f0',
  '#ff9a3d',
  '#ff7fb2',
  '#ffd35c',
  '#7fe3c0',
  '#b56a42',
  '#ffe14d',
];
function burst(x, y, n, colors, power) {
  for (let i = 0; i < n; i++) {
    const b = bits[nb],
      a = rnd(0, 6.28);
    b.p.set(x, y, 0.5);
    b.v.set(Math.cos(a) * rnd(1, power), Math.sin(a) * rnd(1, power) + 1.5, rnd(0, 3));
    b.l = b.m = rnd(0.5, 0.95);
    b.s = rnd(0.05, 0.13);
    bitMesh.setColorAt(nb, col.set(colors[i % colors.length]));
    nb = (nb + 1) % N;
  }
  bitMesh.instanceColor.needsUpdate = true;
}

// ---------------------------------------------------------------- views
const views = new Map();
let held = mesh(0),
  heldGrow = 0,
  clock = 0,
  kick = 0;
scene.add(held);
function holdNow() {
  held.userData.m.geometry = geo[look(game.now)];
  held.userData.m.material = game.now.gold ? goldMat : mat;
  heldGrow = 0;
  $('next').src = thumbs[look(game.next)];
  $('nextbox').classList.toggle('gold', game.next.gold || game.next.joker);
}
function draw(dt) {
  clock += dt;
  const live = new Set();
  for (const o of game.b) {
    live.add(o.id);
    let v = views.get(o.id);
    if (!v) {
      v = mesh(look(o));
      views.set(o.id, v);
      scene.add(v);
    }
    if (o.gold) {
      v.userData.m.material = goldMat;
      if (Math.random() < dt * 5) burst(o.x + rnd(-1, 1) * o.r, o.y + rnd(-1, 1) * o.r, 1, ['#fff3b0'], 1);
    }
    const ax = o.ax;
    v.position.set(o.x, o.y, 0);
    v.rotation.z = ax;
    v.userData.tilt.rotation.z = o.a - ax;
    const j = o.sq + Math.sin(clock * 3 + o.id) * 0.008;
    v.scale.set(o.r * (1 - j), o.r * (1 + j * 0.6), o.r * (1 + j * 0.5) * 0.96);
    if (o.high > 0.35) v.position.x += Math.sin(clock * 45) * 0.03;
  }
  for (const [id, v] of views)
    if (!live.has(id)) {
      scene.remove(v);
      views.delete(id);
    }
  heldGrow = Math.min(1, heldGrow + dt * 5);
  const show = mode === 'play' && game.cool < 0.25;
  held.visible = show;
  if (show) {
    const e = 1 - (1 - heldGrow) ** 3,
      r = Game.radius(game.now) * e;
    held.position.set(game.aim, DROP_Y + Math.sin(clock * 4) * 0.05, 0);
    held.scale.setScalar(Math.max(0.01, r));
    held.rotation.z = Math.sin(clock * 3) * 0.08;
  }
  guide.visible = show;
  if (show) {
    const m = new THREE.Matrix4();
    let floor = 0;
    const r = Game.radius(game.now);
    for (const o of game.b) {
      const d = Math.abs(o.x - game.aim),
        rr = o.r + r;
      if (d < rr && o.hit) floor = Math.max(floor, o.y + Math.sqrt(rr * rr - d * d) - r);
    }
    for (let i = 0; i < 24; i++) {
      const y = DROP_Y - r - 0.2 - i * 0.3 - ((clock * 0.6) % 0.3),
        s = y > floor + 0.1 ? 1 : 0;
      m.makeScale(s, s, s).setPosition(game.aim, y, 0.2);
      guide.setMatrixAt(i, m);
    }
    guide.instanceMatrix.needsUpdate = true;
  }
  if (game.rush > 0 && Math.random() < dt * 22) burst(rnd(-3.2, 3.2), rnd(6.5, 8.5), 1, COLORS, 1.5);
  lineMat.opacity = game.danger > 0.1 ? 0.6 + Math.sin(clock * 16) * 0.4 : 0.3;
  const m = new THREE.Matrix4();
  bits.forEach((b, i) => {
    if (b.l > 0) {
      b.l -= dt;
      b.v.y -= 9 * dt;
      b.p.addScaledVector(b.v, dt);
    }
    const s = b.l > 0 ? b.s * Math.min(1, (b.l / b.m) * 1.8) : 0;
    m.makeScale(s, s, s).setPosition(b.p);
    bitMesh.setMatrixAt(i, m);
  });
  bitMesh.instanceMatrix.needsUpdate = true;
  kick *= Math.exp(-7 * dt);
  bowl.position.x = game.shakeT > 0 ? Math.sin(game.shakeT * 26) * 0.12 : 0;
  camera.position.y = 5.2 + kick * Math.sin(clock * 60) * 0.12;
  camera.lookAt(0, 3.86 + kick * 0.05, 0);
  renderer.render(scene, camera);
}
let ratio = Math.min(devicePixelRatio || 1, 2),
  lag = 0;
/** Drops the resolution a step if the phone cannot keep up. */
function watchSpeed(dt) {
  lag += (dt - lag) * 0.03;
  if (lag > 0.021 && ratio > 1 && clock > 3) {
    ratio = Math.max(1, ratio - 0.25);
    lag = 0;
    resize();
  }
}
function resize() {
  const w = innerWidth,
    h = innerHeight - inset;
  canvas.style.height = `${h}px`;
  renderer.setPixelRatio(ratio);
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  const t = Math.tan(THREE.MathUtils.degToRad(13));
  camera.position.set(0, 5.2, Math.max(6.55 / t, 3.15 / (t * camera.aspect)));
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
resize();
const screen2 = (x, y) => {
  const v = new THREE.Vector3(x, y, 0).project(camera);
  return { x: ((v.x + 1) / 2) * innerWidth, y: ((1 - v.y) / 2) * (innerHeight - inset) };
};
const ray = new THREE.Raycaster(),
  plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0),
  hitP = new THREE.Vector3();
const aimAt = (e) => {
  ray.setFromCamera(
    new THREE.Vector2((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / (innerHeight - inset)) * 2),
    camera,
  );
  if (ray.ray.intersectPlane(plane, hitP)) game.setAim(hitP.x);
};

// ---------------------------------------------------------------- screens
function show() {
  document.body.dataset.screen = paused ? 'paused' : mode;
  $('score').textContent = game.score;
  $('best').textContent = `Best ${save.best}`;
  $('best').hidden = !save.best;
  $('streak').textContent = `Day ${streak()} streak: ${freeShakes()} free shakes`;
  $('streak').hidden = streak() < 2;
  const ad = !game.shakes && rewarded;
  $('shake').disabled = !game.shakes && !ad;
  $('shake').classList.toggle('ad', ad);
  $('shake-n').textContent = ad ? 'AD' : game.shakes;
  $('shake').setAttribute('aria-label', ad ? 'Watch an ad for a shake' : 'Shake the bowl');
  $('rescue').hidden = game.rescued || !rewarded;
  $('sound').setAttribute('aria-pressed', String(save.sound));
  document
    .querySelectorAll('#ladder img')
    .forEach((i) => i.classList.toggle('got', +i.dataset.tier <= Math.max(game.biggest, 2)));
  document.body.classList.toggle('rush', mode === 'play' && game.rush > 0);
  sound.setRush(mode === 'play' && !paused && game.rush > 0);
}
function start() {
  save.streak = streak();
  save.day = dayName();
  store();
  game.reset(freeShakes());
  queued = false;
  passedBest = false;
  slow = 0;
  mode = 'play';
  paused = false;
  $('pops').textContent = '';
  holdNow();
  show();
  send('start');
}
/** Play again. The app may show an ad first, then calls SweetSquish.start(). */
const again = () => (window.Mav ? send('again') : start());
function pause() {
  sound.sleep(true);
  down = false;
  if (mode !== 'play' || paused) return;
  paused = true;
  show();
  send('paused');
}
function resume() {
  sound.sleep(false);
  if (!paused) return;
  paused = false;
  show();
  send('start');
}
function banner(text, kind) {
  const el = $('banner');
  el.textContent = text;
  el.className = `outlined ${kind}`;
  void el.offsetWidth;
  el.classList.add('go');
}
function pop(text, p, small) {
  const el = document.createElement('div');
  el.className = `pop ${small ? 'star' : 'big'}`;
  el.textContent = text;
  el.style.top = `${p.y}px`;
  if ($('pops').childElementCount > 6) $('pops').firstChild.remove();
  el.addEventListener('animationend', () => el.remove());
  $('pops').append(el);
  // Long words shrink to fit, and every word stays on the screen.
  const room = (innerWidth - 24) / 1.2;
  if (el.offsetWidth > room) el.style.fontSize = `${(40 * room) / el.offsetWidth}px`;
  const half = el.offsetWidth * 0.6 + 8;
  el.style.left = `${Math.min(innerWidth - half, Math.max(half, p.x))}px`;
}
const WORDS = ['', '', 'Yummy', 'Delicious', 'Scrumptious', 'Unbelievable'];
const GIFT_WORDS = {
  rainbow: 'Rainbow sweet!',
  gold: 'Golden sweets!',
  shake: '+1 Shake!',
  pop: 'Pop pop pop!',
  rush: 'Instant rush!',
};
const buzz = (strong) => (window.Mav ? send('haptic', { strong }) : navigator.vibrate?.(strong ? 30 : 12));
function onEvent(e) {
  if (e.type === 'drop') {
    sound.play.drop();
    holdNow();
  }
  if (e.type === 'thud') sound.play.thud(e.tier, e.speed);
  if (e.type === 'shake') {
    sound.play.shake();
    buzz(true);
  }
  if (e.type === 'merge') onMerge(e);
  if (e.type === 'rush') {
    sound.play.rush();
    banner('Sugar Rush! x2', 'rushing');
    burst(0, 4, 40, COLORS, 7);
    buzz(true);
    show();
  }
  if (e.type === 'rushEnd') show();
  if (e.type === 'gift') {
    sound.play.gift();
    if (e.kind !== 'rush') banner(GIFT_WORDS[e.kind], 'gifted');
    buzz(true);
    e.gone.forEach((o) => burst(o.x, o.y, 5, [COLORS[o.tier], '#ffffff'], 4));
    burst(0, 7.4, 16, ['#ffe14d', '#ff7fb2', '#ffffff'], 5);
    if (game.cool < 0.25) holdNow();
    else $('next').src = thumbs[look(game.next)];
    show();
  }
  if (e.type === 'rescue') {
    e.gone.forEach((o) => burst(o.x, o.y, 5, [COLORS[o.tier], '#ffffff'], 4));
    sound.play.fresh();
  }
  if (e.type === 'over') onOver();
}
function onMerge(e) {
  const at = screen2(e.x, e.y),
    big = e.tier > 5;
  sound.play.merge(e.tier, e.chain);
  if (e.gold) sound.play.gold();
  burst(
    e.x,
    e.y,
    8 + e.tier * 2,
    e.gold ? ['#ffd02e', '#fff3b0', '#ffffff'] : [COLORS[e.tier % 10], '#ffffff', '#ffe14d'],
    3 + e.tier * 0.45,
  );
  buzz(big);
  if (e.tier > 4) kick = 1;
  if (big && e.first) slow = 0.45; // a moment of slow motion for a new big one
  if (e.tier >= R.length) banner('Party time! +' + e.points, 'gifted');
  else if (e.first && e.tier > 3) {
    pop(`${NAMES[e.tier]}!`, at);
    sound.play.fresh();
  } else if (e.chain > 1) pop(`${WORDS[Math.min(e.chain, 5)]} x${e.chain}!`, at);
  pop(`+${e.points}`, { x: at.x, y: at.y + 34 }, true);
  if (!passedBest && save.best >= 100 && game.score > save.best) {
    passedBest = true;
    banner('New best!', 'gifted');
    sound.play.fresh();
    burst(0, 5, 30, COLORS, 7);
  }
  $('score').classList.remove('bump');
  void $('score').offsetWidth;
  $('score').classList.add('bump');
  show();
}
function onOver() {
  mode = 'over';
  down = false;
  sound.play.over();
  const record = game.score > save.best,
    short = save.best - game.score;
  if (record) {
    save.best = game.score;
    store();
  }
  $('o-title').textContent = record ? 'New best!' : 'Too many sweets!';
  $('o-score').textContent = game.score;
  $('o-best').textContent =
    !record && short > 0 && short < save.best * 0.2
      ? `So close! Only ${short} from your best.`
      : `Best ${save.best}`;
  $('o-img').src = thumbs[Math.min(9, game.biggest)];
  $('o-big').textContent = NAMES[Math.min(9, game.biggest)];
  show();
  send('over', { score: game.score });
}
// ---------------------------------------------------------------- input
let down = false,
  queued = false;
/** A tap that comes a moment early still counts. */
const tryDrop = () => {
  if (!game.drop()) queued = true;
};
addEventListener('pointerdown', (e) => {
  sound.unlock();
  if (mode !== 'play' || paused || !e.isPrimary || e.target.closest('button')) return;
  down = true;
  aimAt(e);
});
addEventListener('pointermove', (e) => {
  if (mode === 'play' && !paused && e.isPrimary && (down || e.pointerType === 'mouse')) aimAt(e);
});
addEventListener('pointerup', (e) => {
  if (down && mode === 'play' && e.isPrimary) {
    aimAt(e);
    tryDrop();
  }
  down = false;
});
addEventListener('pointercancel', () => {
  down = false;
});
addEventListener('contextmenu', (e) => e.preventDefault());
const keys = new Set();
addEventListener('keydown', (e) => {
  sound.unlock();
  keys.add(e.code);
  if (e.repeat) return;
  if (e.code === 'KeyM') $('sound').click();
  if (e.code === 'Escape') paused ? resume() : pause();
  if (e.code === 'KeyS' && mode === 'play' && !paused) $('shake').click();
  if (['Space', 'Enter', 'ArrowDown'].includes(e.code)) {
    e.preventDefault();
    if (paused) resume();
    else if (mode === 'play') tryDrop();
    else if (mode === 'over') again();
    else start();
  }
});
addEventListener('keyup', (e) => keys.delete(e.code));
const btn = (id, f) =>
  $(id).addEventListener('click', () => {
    sound.unlock();
    $(id).blur();
    if (id !== 'shake') sound.play.tap();
    f();
  });
btn('play', start);
btn('again', again);
btn('resume', resume);
btn('settings', () => send('settings'));
btn('shake', () => {
  if (game.shakes) game.shake();
  else if (rewarded) send('reward', { kind: 'shake' });
  show();
});
btn('rescue', () => send('reward', { kind: 'rescue' }));
btn('sound', () => {
  save.sound = !save.sound;
  sound.mute(!save.sound);
  store();
  show();
});
document.addEventListener('visibilitychange', () => (document.hidden ? pause() : sound.sleep(false)));
// ---------------------------------------------------------------- loop
let last = performance.now(),
  acc = 0,
  warn = 0;
requestAnimationFrame(function tick(now) {
  requestAnimationFrame(tick);
  const real = Math.max(0, (now - last) / 1000),
    dt = Math.min(0.05, real);
  last = now;
  if (paused) return;
  if (real < 0.2) watchSpeed(real);
  if (mode === 'play') {
    const k = (keys.has('ArrowRight') ? 1 : 0) - (keys.has('ArrowLeft') ? 1 : 0);
    if (k) game.setAim(game.aim + k * 4.5 * dt);
    slow = Math.max(0, slow - dt);
    acc += dt * (slow > 0 ? 0.3 : 1);
    while (acc >= 1 / 60) {
      game.update(1 / 60);
      acc -= 1 / 60;
      if (queued && game.drop()) queued = false;
    }
    if (game.danger > 0.25 && now - warn > 320) {
      warn = now;
      sound.play.warn();
    }
    $('meter').style.setProperty('--fill', game.rush > 0 ? game.rush / RUSH_TIME : game.meter);
    $('gift').style.setProperty('--fill', game.giftProgress);
  }
  while (game.events.length) onEvent(game.events.shift());
  draw(dt);
});

// ---------------------------------------------------------------- called by the app
window.SweetSquish = {
  /** Saved values from the phone, sent once after "ready". */
  configure(json) {
    try {
      const s = JSON.parse(json || '{}');
      if ((s.best || 0) >= save.best) save = { ...save, ...s };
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
    if (kind === 'shake') {
      game.addShake();
      show();
    }
    if (kind === 'rescue' && game.rescue()) {
      mode = 'play';
      paused = false;
      holdNow();
      show();
      send('start');
    }
  },
  /** Height of the banner ad. The game and its buttons stay clear of it. */
  setInset(pixels) {
    inset = pixels;
    document.documentElement.style.setProperty('--inset', `${pixels}px`);
    resize();
  },
  mute: (quiet) => sound.sleep(quiet),
  get state() {
    return {
      mode,
      paused,
      score: game.score,
      drops: game.drops,
      shakes: game.shakes,
      rush: game.rush,
      calls: renderer.info.render.calls,
    };
  },
};
if (new URLSearchParams(location.search).has('debug'))
  window.SweetSquish.debug = { pop, game, save, holdNow, show, portraits };
sound.mute(!save.sound);
show();
send('ready');
