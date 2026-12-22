import * as THREE from 'three';
import { COUNTS, Game, LAND, RADII, RUSH_TIME, CLOCK } from './core.js';
import { WORLDS, clockModel, frog, merge, model, part, pupils, vinyl } from './models.js';
import * as sound from './sound.js';
const $ = (id) => document.getElementById(id),
  rnd = (a, b) => a + Math.random() * (b - a);
// ---------------------------------------------------------------- host app
// Inside the Android app, Flutter adds a "Mav" channel and handles ads, saving
// and settings. In a plain browser the game does without it.
const send = (type, data = {}) => window.Mav && window.Mav.postMessage(JSON.stringify({ type, ...data }));
let save = { best: 0, sound: true, day: '', streak: 0 };
try {
  save = { ...save, ...JSON.parse(localStorage.getItem('gulp_town') || '{}') };
} catch {
  /* first run or private mode */
}
function store() {
  try {
    localStorage.setItem('gulp_town', JSON.stringify(save));
  } catch {
    /* private mode */
  }
  send('save', { save: JSON.stringify(save) });
}
/** Playing on consecutive days adds seconds to every run, up to ten. */
const dayName = (offset = 0) => {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
};
const streak = () => (save.day === dayName() ? save.streak : save.day === dayName(-1) ? save.streak + 1 : 1);
const bonus = () => Math.min(10, (streak() - 1) * 2);
const buzz = (strong) => (window.Mav ? send('haptic', { strong }) : navigator.vibrate?.(strong ? 25 : 10));
let rewarded = false,
  inset = 0;
let mode = 'start',
  paused = false,
  passed = false,
  clock = 0,
  slow = 0,
  shake = 0,
  chomp = 0,
  zoom = 0;
const game = new Game();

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
  camera = new THREE.PerspectiveCamera(38, 1, 0.5, 140);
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
          'varying vec3 p; void main(){ vec3 c = mix(vec3(.7,.66,.6), vec3(.9,.95,1.), smoothstep(-.3,.5,p.y)); c += vec3(5.) * smoothstep(.93,.97,dot(p, normalize(vec3(-.5,.75,.5)))); gl_FragColor = vec4(c,1.); }',
      }),
    ),
  );
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(room, 0.02).texture;
}
const sun = new THREE.DirectionalLight('#fff0dc', 1.25);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
sun.shadow.radius = 3;
sun.shadow.normalBias = 0.05;
sun.shadow.camera.near = 1;
sun.shadow.camera.far = 70;
scene.add(sun, sun.target, new THREE.HemisphereLight('#ffffff', '#ffd9c0', 0.42));

// The ground has a real opening: pixels inside the mouth are not drawn.
const hole = { value: new THREE.Vector3(0, 0, 0.5) };
const cutOut = (m) => {
  m.onBeforeCompile = (s) => {
    s.uniforms.hole = hole;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vXZ;')
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvXZ = (modelMatrix * vec4(position, 1.0)).xz;',
      );
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vXZ;\nuniform vec3 hole;')
      .replace('void main() {', 'void main() {\nif (distance(vXZ, hole.xy) < hole.z) discard;');
  };
  return m;
};
const landMat = cutOut(
  new THREE.MeshStandardMaterial({ color: '#c9c4c4', roughness: 0.95, envMapIntensity: 0.12 }),
);
const land = new THREE.Mesh(new THREE.CircleGeometry(LAND, 72).rotateX(-Math.PI / 2), landMat);
land.receiveShadow = true;
scene.add(land);
const sideMat = new THREE.MeshStandardMaterial({ roughness: 0.7 });
const side = new THREE.Mesh(new THREE.CylinderGeometry(LAND + 0.02, LAND * 0.86, 3.4, 72, 1, true), sideMat);
side.position.y = -1.7;
scene.add(side);
const lipMat = new THREE.MeshStandardMaterial({ roughness: 0.6 });
const lip = new THREE.Mesh(new THREE.TorusGeometry(LAND, 0.28, 10, 90).rotateX(Math.PI / 2), lipMat);
lip.position.y = -0.1;
lip.receiveShadow = true;
scene.add(lip);
function paint(w) {
  const c = document.createElement('canvas');
  c.width = c.height = 1024;
  const g = c.getContext('2d'),
    k = 512 / LAND;
  g.fillStyle = w.land;
  g.fillRect(0, 0, 1024, 1024);
  g.fillStyle = w.spot;
  for (let i = 0; i < 60; i++) {
    g.beginPath();
    g.ellipse(rnd(0, 1024), rnd(0, 1024), rnd(16, 58), rnd(12, 40), rnd(0, 3), 0, 7);
    g.fill();
  }
  g.strokeStyle = w.path;
  g.lineCap = 'round';
  g.lineWidth = 62;
  g.beginPath();
  g.arc(512, 512, 7.4 * k, 0, 7);
  g.stroke();
  for (let a = 0; a < 4; a++) {
    g.beginPath();
    g.moveTo(512 + Math.cos(a * 1.571) * 7.4 * k, 512 + Math.sin(a * 1.571) * 7.4 * k);
    g.lineTo(512 + Math.cos(a * 1.571) * 560, 512 + Math.sin(a * 1.571) * 560);
    g.stroke();
  }
  g.strokeStyle = '#ffffffaa';
  g.lineWidth = 6;
  g.setLineDash([22, 26]);
  g.beginPath();
  g.arc(512, 512, 7.4 * k, 0, 7);
  g.stroke();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
const puffs = new THREE.InstancedMesh(
  new THREE.SphereGeometry(1, 14, 10),
  new THREE.MeshStandardMaterial({
    color: '#ffffff',
    roughness: 1,
    emissive: '#ffffff',
    emissiveIntensity: 0.25,
  }),
  48,
);
puffs.frustumCulled = false;
scene.add(puffs);
const T = new THREE.Object3D();
for (let i = 0; i < 48; i++) {
  const c = Math.floor(i / 4),
    a = (c / 12) * 6.283;
  T.position.set(
    Math.cos(a) * (LAND + 5 + (c % 3) * 3) + (i % 4) * 1.5,
    -5 - (c % 4),
    Math.sin(a) * (LAND + 5 + (c % 3) * 3),
  );
  T.scale.setScalar(1.3 + ((i * 7) % 4) * 0.35);
  T.updateMatrix();
  puffs.setMatrixAt(i, T.matrix);
}

// ---------------------------------------------------------------- the mouth
const mat = vinyl(),
  mouth = new THREE.Group(),
  rimMat = new THREE.MeshStandardMaterial({ color: '#58d06c', roughness: 0.3, envMapIntensity: 0.6 });
const rim = new THREE.Mesh(new THREE.TorusGeometry(1.06, 0.13, 14, 56).rotateX(Math.PI / 2), rimMat);
rim.castShadow = true;
const pitGeo = new THREE.CylinderGeometry(1, 0.9, 3.4, 40, 6, true);
{
  const p = pitGeo.attributes.position,
    c = new Float32Array(p.count * 3),
    a = new THREE.Color('#ff7d97'),
    b = new THREE.Color('#5a1338');
  for (let i = 0; i < p.count; i++)
    a.clone()
      .lerp(b, Math.min(1, (1.7 - p.getY(i)) / 1.7))
      .toArray(c, i * 3);
  pitGeo.setAttribute('color', new THREE.BufferAttribute(c, 3));
}
const pit = new THREE.Mesh(pitGeo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide }));
pit.position.y = -1.7;
const floor = new THREE.Mesh(
  new THREE.CircleGeometry(1, 32).rotateX(-Math.PI / 2),
  new THREE.MeshBasicMaterial({ color: '#4a0f30' }),
);
floor.position.y = -3.3;
const tongue = new THREE.Mesh(
  new THREE.SphereGeometry(0.62, 20, 12).scale(1, 0.25, 1.1),
  new THREE.MeshBasicMaterial({ color: '#e8557a' }),
);
tongue.position.set(0, -1.5, 0.35);
const head = new THREE.Group(),
  eyes = new THREE.Mesh(frog(), mat),
  look = new THREE.Mesh(pupils(), mat);
eyes.castShadow = true;
head.add(eyes, look);
head.position.set(0, 0.05, -1.12);
mouth.add(rim, pit, floor, tongue, head);
scene.add(mouth);
const arrow = new THREE.Mesh(
  merge([
    part(new THREE.ConeGeometry(0.34, 0.7, 4), '#ffcf3f', {
      rotate: [Math.PI / 2, 0, 0],
      scale: [1, 0.4, 1],
    }),
  ]),
  new THREE.MeshBasicMaterial({ vertexColors: true }),
);
arrow.material.depthTest = false;
arrow.renderOrder = 9;
scene.add(arrow);

// ---------------------------------------------------------------- things to eat
const view = { x: 9, z: 9, far: 14 };
let batches = [],
  shown = -1;
const GOLD = new THREE.Color('#ffc21a'),
  WHITE = new THREE.Color('#ffffff'),
  goldMat = vinyl({
    vertexColors: false,
    color: '#ffc928',
    emissive: '#ff9d00',
    emissiveIntensity: 0.35,
    roughness: 0.2,
    envMapIntensity: 1.1,
  });
function setWorld() {
  const w = WORLDS[game.world % 3];
  shown = game.world;
  batches.forEach((b) => {
    scene.remove(b.plain, b.gold);
    b.plain.dispose();
    b.gold.dispose();
  });
  batches = [...w.list, clockModel].map((f, tier) => {
    const n = (COUNTS[tier] || 3) + 0,
      mk = (m) => {
        const x = new THREE.InstancedMesh(model(f), m, n);
        x.castShadow = x.receiveShadow = true;
        x.frustumCulled = false;
        scene.add(x);
        return x;
      };
    return { plain: mk(mat), gold: mk(goldMat) };
  });
  landMat.map?.dispose();
  landMat.map = paint(w);
  landMat.needsUpdate = true;
  sideMat.color.set(w.side);
  lipMat.color.set(w.land).multiplyScalar(0.72);
  document.body.style.setProperty('--sky1', w.sky[0]);
  document.body.style.setProperty('--sky2', w.sky[1]);
}
function drawItems() {
  const n = batches.map(() => [0, 0]);
  for (const o of game.items) {
    if (
      o.state === 2 ||
      Math.abs(o.x - eye.x) > view.x + o.s ||
      o.z - eye.z > view.z + o.s ||
      eye.z - o.z > view.far + o.s
    )
      continue;
    const b = batches[o.tier],
      g = o.gold && o.tier < 7 ? 1 : 0,
      dx = game.x - o.x,
      dz = game.z - o.z,
      q = Math.hypot(dx, dz) || 1,
      grow = Math.min(1, born * 2.4 - (o.id % 20) * 0.03),
      pop = grow <= 0 ? 0 : grow < 1 ? 1 + 0.25 * Math.sin(grow * 3.14) - (1 - grow) : 1;
    T.position.set(
      o.x,
      o.y +
        (o.tier === CLOCK && !o.state
          ? 0.15 + Math.sin(clock * 4 + o.id) * 0.1
          : o.walking && !o.state
            ? Math.abs(Math.sin(o.t * 7 * o.walking)) * 0.07
            : 0),
      o.z,
    );
    T.quaternion.setFromAxisAngle(axis.set(dz / q, 0, -dx / q), o.tilt);
    T.quaternion.multiply(
      turn.setFromAxisAngle(
        up,
        o.walking ? Math.PI / 2 - o.dir : o.tier === CLOCK ? Math.sin(clock * 2) * 0.5 : o.a,
      ),
    );
    T.scale.setScalar(Math.max(0.0001, o.s * pop * (o.state ? Math.max(0.5, 1 + o.y * 0.12) : 1)));
    T.updateMatrix();
    (g ? b.gold : b.plain).setMatrixAt(n[o.tier][g]++, T.matrix);
  }
  batches.forEach((b, t) => {
    b.plain.count = n[t][0];
    b.gold.count = n[t][1];
    b.plain.instanceMatrix.needsUpdate = b.gold.instanceMatrix.needsUpdate = true;
  });
}
const axis = new THREE.Vector3(),
  up = new THREE.Vector3(0, 1, 0),
  turn = new THREE.Quaternion();
let born = 0;

// ---------------------------------------------------------------- crumbs
const BITS = 160,
  bits = new THREE.InstancedMesh(
    new THREE.SphereGeometry(1, 8, 6),
    new THREE.MeshStandardMaterial({ roughness: 0.4 }),
    BITS,
  ),
  live = [];
bits.frustumCulled = false;
bits.setColorAt(0, WHITE);
scene.add(bits);
const PARTY = ['#ff5c8a', '#ffcf3f', '#58d06c', '#3fb4ff', '#8f7bff', '#ffffff'];
function burst(x, z, n, colors, power, size = 1) {
  for (let i = 0; i < n; i++) {
    if (live.length >= BITS) live.shift();
    const a = rnd(0, 6.283),
      v = rnd(0.4, 1) * power;
    live.push({
      x,
      y: 0.2,
      z,
      vx: Math.cos(a) * v,
      vy: rnd(0.8, 1.6) * power,
      vz: Math.sin(a) * v,
      s: rnd(0.05, 0.12) * size,
      t: rnd(0.4, 0.8),
      c: new THREE.Color(colors[i % colors.length]),
    });
  }
}
function drawBits(dt) {
  for (let i = live.length - 1; i >= 0; i--) {
    const b = live[i];
    b.t -= dt;
    if (b.t <= 0) {
      live.splice(i, 1);
      continue;
    }
    b.vy -= 16 * dt;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.z += b.vz * dt;
    if (b.y < 0.05 && b.vy < 0) {
      b.y = 0.05;
      b.vy *= -0.4;
    }
  }
  live.forEach((b, i) => {
    T.position.set(b.x, b.y, b.z);
    T.quaternion.identity();
    T.scale.setScalar(b.s * Math.min(1, b.t * 5));
    T.updateMatrix();
    bits.setMatrixAt(i, T.matrix);
    bits.setColorAt(i, b.c);
  });
  bits.count = live.length;
  bits.instanceMatrix.needsUpdate = true;
  bits.instanceColor.needsUpdate = true;
}

// ---------------------------------------------------------------- screens and words
function show() {
  document.body.dataset.screen = paused ? 'paused' : mode;
  $('best').hidden = !save.best;
  $('best').textContent = `Best ${save.best}`;
  $('streak').hidden = streak() < 2;
  $('streak').textContent = `Day ${streak()} streak: +${bonus()} seconds`;
  $('sound').setAttribute('aria-pressed', String(save.sound));
  $('rescue').hidden = game.rescued || !rewarded;
  $('where').textContent = `Island ${game.world + 1}: ${WORLDS[game.world % 3].name}`;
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
function pop(text, x, z, kind) {
  const p = v3.set(x, 0.8, z).project(camera),
    el = document.createElement('div');
  el.className = `pop ${kind}`;
  el.textContent = text;
  el.style.left = '0px';
  el.style.top = `${((1 - p.y) / 2) * (innerHeight - inset)}px`;
  if ($('pops').childElementCount > 5) $('pops').firstChild.remove();
  el.addEventListener('animationend', () => el.remove());
  $('pops').append(el);
  const half = el.offsetWidth * 0.6 + 8;
  el.style.left = `${Math.min(innerWidth - half, Math.max(half, ((p.x + 1) / 2) * innerWidth))}px`;
}
function start() {
  save.streak = streak();
  save.day = dayName();
  store();
  game.reset(bonus());
  $('p-title').textContent = 'Paused';
  mode = 'play';
  paused = false;
  passed = false;
  slow = 0;
  born = 0;
  aim.on = false;
  setWorld();
  show();
  banner('Get big!', 'grown', `then swallow the ${WORLDS[0].boss}`);
  send('start');
}
/** Play again. The app may show an ad first, then calls GulpTown.start(). */
const again = () => (window.Mav ? send('again') : start());
function over() {
  mode = 'over';
  aim.on = false;
  $('stick').style.opacity = 0;
  sound.play.over();
  const record = game.score > save.best,
    short = save.best - game.score;
  if (record) {
    save.best = game.score;
    store();
  }
  $('o-title').textContent = record ? 'New best!' : "Time's up!";
  $('o-score').textContent = game.score;
  $('o-best').textContent =
    !record && short > 0 && short < save.best * 0.2
      ? `So close! Only ${short} from your best.`
      : `Best ${save.best}`;
  $('o-worlds').textContent = game.world + 1;
  $('o-eaten').textContent = game.eaten;
  show();
  send('over', { score: game.score });
}
const GIFT = {
  magnet: ['Magnet mouth!', 'food slides to you'],
  time: ['+5 seconds!', ''],
  gold: ['Gold rush!', 'triple points'],
  rush: ['Instant Frenzy!', 'huge mouth, double points'],
};
const CHEER = {
  10: 'Yummy!',
  20: 'Super gulp!',
  30: 'Mega gulp!',
  40: 'Unstoppable!',
  60: 'Legendary!',
  80: 'Bottomless!',
};
let noT = 0;
function onEvent(e) {
  const w = WORLDS[game.world % 3];
  if (e.type === 'eat') {
    sound.play.eat(e.tier, e.chain);
    chomp = 1;
    if (e.gold) sound.play.gold();
    if (e.tier > 3) {
      shake = Math.min(0.3, e.tier * 0.035);
      buzz(e.tier > 5);
    }
    burst(
      e.x,
      e.z,
      3 + Math.ceil(e.tier * 0.8),
      e.gold ? ['#ffd02e', '#fff3b0'] : PARTY,
      2.4 + e.tier * 0.5,
      0.9 + e.tier * 0.2,
    );
    if (e.tier > 1 || e.gold || e.chain % 5 === 0)
      pop(`+${e.points}`, game.x, game.z - game.radius, e.tier > 4 || e.gold ? 'star wow' : 'star');
    if (CHEER[e.chain]) banner(CHEER[e.chain], 'gifted', `${e.chain} in a row, points x${game.multiplier}`);
    if (!passed && save.best > 200 && game.score > save.best) {
      passed = true;
      banner('New best!', 'rushing');
      sound.play.gift();
    }
    const s = $('score');
    s.classList.remove('bump');
    void s.offsetWidth;
    s.classList.add('bump');
  }
  if (e.type === 'clock') {
    sound.play.clock();
    pop('+5 seconds', e.x, e.z, 'big');
    more();
  }
  if (e.type === 'grow') {
    sound.play.grow();
    zoom = 1;
    burst(game.x, game.z, 22, ['#58d06c', '#ffffff', '#ffcf3f'], 5, 1.6);
    banner(
      e.last ? `Eat the ${w.boss}!` : 'Bigger!',
      'grown',
      e.last ? 'you can fit it now' : `now you can eat: ${bite(e.level)}`,
    );
  }
  if (e.type === 'rush') {
    sound.play.rush();
    banner('Frenzy!', 'rushing', 'huge mouth, double points');
    show();
  }
  if (e.type === 'gift') {
    sound.play.gift();
    if (e.kind !== 'rush') banner(GIFT[e.kind][0], 'gifted', GIFT[e.kind][1]);
    if (e.kind === 'time') more();
  }
  if (e.type === 'boss') {
    sound.play.boss();
    slow = 0.7;
    shake = 0.6;
    burst(game.x, game.z, 90, PARTY, 9, 2.6);
    banner('GULP!', 'rushing', `${w.name} is all yours: +${e.bonus} seconds`);
    setTimeout(() => ($('flash').style.opacity = 1), 1900);
  }
  if (e.type === 'world') {
    born = 0;
    setWorld();
    show();
    $('flash').style.opacity = 0;
    banner(`Island ${e.world + 1}`, 'grown', WORLDS[e.world % 3].name);
    snap = true;
  }
  if (e.type === 'tooBig' && clock > noT) {
    noT = clock + 1.6;
    sound.play.no();
    pop('Too big!', e.x, e.z, 'star');
  }
  if (e.type === 'tick') sound.play.tick(e.left);
  if (e.type === 'over') over();
}
const more = () => {
  const c = $('clock');
  c.classList.remove('more');
  void c.offsetWidth;
  c.classList.add('more');
};
const bite = (level) => {
  const t = [2, 3, 4, 5, 6, 7][level - 1];
  return `${WORLDS[game.world % 3].names[t]}s`.replace('boxs', 'boxes');
};

// ---------------------------------------------------------------- controls
const aim = { on: false, x: 0, y: 0, mx: 0, mz: 0 },
  keys = new Set();
addEventListener('pointerdown', (e) => {
  if (mode !== 'play' || paused || !e.isPrimary || e.target.closest('button')) return;
  Object.assign(aim, { on: true, x: e.clientX, y: e.clientY, mx: 0, mz: 0 });
  $('stick').style.cssText = `left:${aim.x}px;top:${aim.y}px;opacity:1`;
  $('stick').querySelector('i').style.transform = '';
});
addEventListener('pointermove', (e) => {
  if (!aim.on || !e.isPrimary) return;
  let dx = e.clientX - aim.x,
    dy = e.clientY - aim.y;
  const d = Math.hypot(dx, dy),
    R = 46;
  if (d > R * 1.5) {
    const k = 1 - (R * 1.5) / d;
    aim.x += dx * k;
    aim.y += dy * k;
    dx = e.clientX - aim.x;
    dy = e.clientY - aim.y;
    $('stick').style.left = `${aim.x}px`;
    $('stick').style.top = `${aim.y}px`;
  }
  const q = Math.hypot(dx, dy) || 1,
    m = q < 6 ? 0 : Math.min(1, q / R);
  aim.mx = (dx / q) * m;
  aim.mz = (dy / q) * m;
  $('stick').querySelector('i').style.transform = `translate(${aim.mx * R}px,${aim.mz * R}px)`;
});
const lift = (e) => {
  if (!e.isPrimary) return;
  aim.on = false;
  aim.mx = aim.mz = 0;
  $('stick').style.opacity = 0;
};
addEventListener('pointerup', lift);
addEventListener('pointercancel', lift);
addEventListener('keydown', (e) => {
  if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault();
  if (e.repeat) return;
  sound.unlock();
  keys.add(e.code);
  if (e.code === 'KeyM') toggle();
  if (e.code === 'Escape') paused ? resume() : pause();
  if ((e.code === 'Space' || e.code === 'Enter') && !(document.activeElement instanceof HTMLButtonElement)) {
    if (paused) resume();
    else if (mode === 'over') again();
    else if (mode === 'start') start();
  }
});
addEventListener('keyup', (e) => keys.delete(e.code));
addEventListener('blur', () => keys.clear());
function stick() {
  const k = (a, b) => (keys.has(a) || keys.has(b) ? 1 : 0),
    x = k('ArrowRight', 'KeyD') - k('ArrowLeft', 'KeyA'),
    z = k('ArrowDown', 'KeyS') - k('ArrowUp', 'KeyW');
  if (x || z) {
    const q = Math.hypot(x, z);
    return [x / q, z / q];
  }
  return aim.on ? [aim.mx, aim.mz] : [0, 0];
}
function toggle() {
  save.sound = !save.sound;
  sound.mute(!save.sound);
  store();
  show();
}
function pause() {
  if (mode === 'play' && !paused) {
    paused = true;
    aim.on = false;
    $('stick').style.opacity = 0;
    show();
    send('paused');
  }
  sound.sleep(true);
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
btn('again', again);
btn('settings', () => send('settings'));
btn('resume', resume);
btn('sound', toggle);
btn('rescue', () => send('reward', { kind: 'time' }));
document.addEventListener('visibilitychange', () =>
  document.hidden ? pause() : !paused && sound.sleep(false),
);

// ---------------------------------------------------------------- every frame
const debug = { auto: null };
let last = 0,
  acc = 0,
  ratio = Math.min(2, devicePixelRatio || 1),
  lag = 0,
  camR = 0.5,
  snap = true;
const eye = new THREE.Vector3();
function resize() {
  const h = innerHeight - inset;
  canvas.style.height = `${h}px`;
  renderer.setPixelRatio(ratio);
  renderer.setSize(innerWidth, h, false);
  camera.aspect = innerWidth / h;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
resize();
let blink = 2;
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
      resize();
    }
  }
  clock += dt;
  born += dt;
  slow = Math.max(0, slow - dt);
  shake *= Math.exp(-dt * 7);
  chomp *= Math.exp(-dt * 11);
  zoom *= Math.exp(-dt * 3);
  if (mode === 'play') {
    acc += dt * (slow > 0 ? 0.35 : 1);
    const [mx, mz] = debug.auto ? debug.auto(game) : stick();
    while (acc >= 1 / 60) {
      game.update(1 / 60, mx, mz);
      acc -= 1 / 60;
    }
    for (const e of game.events.splice(0)) onEvent(e);
    const left = Math.ceil(game.time);
    $('time').textContent = left;
    $('clock').classList.toggle('low', left <= 10);
    $('score').textContent = game.score;
    $('size').style.setProperty('--fill', game.progress);
    $('size-n').textContent =
      game.level >= RADII.length - 1 ? `Eat the ${WORLDS[game.world % 3].boss}!` : `Size ${game.level + 1}`;
    $('meter').style.setProperty('--fill', game.rush > 0 ? game.rush / RUSH_TIME : game.meter);
    $('gift').style.setProperty('--fill', game.giftProgress);
    document.body.classList.toggle('rush', game.rush > 0);
    sound.setRush(game.rush > 0, left <= 10);
  } else document.body.classList.remove('rush');
  const r = game.radius,
    sq = 1 + chomp * 0.1,
    title = mode === 'start';
  hole.value.set(game.x, game.z, r * sq);
  mouth.position.set(game.x, 0, game.z);
  mouth.scale.set(r * sq, r * (1 + chomp * 0.35), r * sq);
  rimMat.color.set(
    game.rush > 0
      ? new THREE.Color().setHSL((clock * 0.9) % 1, 0.8, 0.62)
      : game.magnet > 0
        ? '#ff7fb2'
        : '#58d06c',
  );
  mouth.visible = pit.visible = true;
  blink -= dt;
  if (blink < -0.12) blink = rnd(1.5, 4);
  const speed = Math.hypot(game.vx, game.vz);
  look.scale.y = blink < 0 ? 0.12 : 1;
  look.position.y = blink < 0 ? 0.27 : 0;
  look.position.x = title ? Math.sin(clock) * 0.05 : (game.vx / (speed + 2)) * 0.09;
  look.position.z = 0;
  if (blink >= 0) look.position.y = title ? 0 : (-game.vz / (speed + 2)) * 0.07;
  head.position.y = 0.05 + Math.sin(clock * 5) * 0.02 + chomp * 0.12;
  drawItems();
  drawBits(dt);
  const goal = mode === 'play' && !game.leaving ? game.target() : null,
    far = goal ? Math.hypot(goal.x - game.x, goal.z - game.z) : 0;
  arrow.visible = !!goal && (goal.tier === 7 || far > r + 3.2);
  if (arrow.visible) {
    const a = Math.atan2(goal.x - game.x, goal.z - game.z),
      d = r * 1.3 + 0.55 + Math.sin(clock * 8) * 0.1;
    arrow.position.set(game.x + Math.sin(a) * d, 0.5, game.z + Math.cos(a) * d);
    arrow.rotation.y = a;
    arrow.scale.setScalar(0.7 + r * 0.45);
  }
  camR += (game.r - camR) * (snap ? 1 : 1 - Math.exp(-dt * 2.2));
  const wide = Math.max(1, 0.62 / camera.aspect),
    D = (title ? 12 : 8.6 + camR * 8.2 - zoom * 0.5) * wide;
  v3.set(game.x + (title ? Math.sin(clock * 0.4) * 1.2 : 0), 0, game.z + (title ? 0.2 : 0));
  eye.lerp(v3, snap ? 1 : 1 - Math.exp(-dt * 7));
  snap = false;
  camera.position.set(eye.x + rnd(-shake, shake), D * 0.89, eye.z + D * 0.5 + rnd(-shake, shake));
  camera.lookAt(eye.x, 0, eye.z - D * 0.045);
  view.x = D * Math.max(0.42, 0.52 * camera.aspect) + 1;
  view.z = D * 0.42 + 1;
  view.far = D * 0.85 + 2;
  const S = 6 + camR * 6.6,
    c = sun.shadow.camera;
  if (Math.abs(c.right - S) > 0.3) {
    Object.assign(c, { left: -S, right: S, top: S, bottom: -S });
    c.updateProjectionMatrix();
  }
  sun.target.position.set(eye.x, 0, eye.z - 1);
  sun.position.set(eye.x - 9, 22, eye.z + 7);
  renderer.render(scene, camera);
}

/** Pictures of single things on a clear background, for the store art. */
function portraits(size) {
  const s = new THREE.Scene(),
    c = new THREE.PerspectiveCamera(20, 1, 1, 40),
    light = new THREE.DirectionalLight('#fff0dc', 1.5);
  s.environment = scene.environment;
  light.position.set(-3, 7, 7);
  s.add(light, new THREE.HemisphereLight('#fff', '#ffd9c0', 0.8));
  renderer.setPixelRatio(1);
  renderer.setSize(size, size, false);
  renderer.setClearColor(0, 0);
  const snapshot = (o, tall, tip) => {
    s.add(o);
    const d = tall * 3.6;
    c.position.set(0, tall * 0.5 + d * tip, d);
    c.lookAt(0, tall * 0.5, 0);
    renderer.render(s, c);
    s.remove(o);
    const p = document.createElement('canvas');
    p.width = p.height = size;
    p.getContext('2d').drawImage(canvas, 0, 0);
    return p.toDataURL();
  };
  const things = WORLDS.map((w) =>
    w.list.map((f) => {
      const g = model(f);
      g.computeBoundingBox();
      return snapshot(new THREE.Mesh(g, mat), Math.max(2, g.boundingBox.max.y) * 1.08, 0.3);
    }),
  );
  // The hero sits on a tiny island of its own.
  const hero = new THREE.Group(),
    body = mouth.clone();
  body.position.set(0, 0, 0);
  body.scale.setScalar(1);
  body.children[1].scale.y = 0.4;
  body.children[1].position.y = -0.68;
  body.children[2].position.y = -1.3;
  body.children[3].position.y = -0.85;
  const grass = merge([
    part(new THREE.RingGeometry(1, 1.62, 48).rotateX(-Math.PI / 2), '#9be070'),
    part(new THREE.TorusGeometry(1.62, 0.16, 10, 48).rotateX(Math.PI / 2), '#86d05c', { at: [0, -0.12, 0] }),
    part(new THREE.CylinderGeometry(1.68, 1.25, 1.3, 40, 1, true), '#c98a5c', { at: [0, -0.8, 0] }),
  ]);
  hero.add(body, new THREE.Mesh(grass, mat));
  hero.position.y = 1.3;
  return { things, hero: snapshot(hero, 3.3, 0.75) };
}

// ---------------------------------------------------------------- called by the app
window.GulpTown = {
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
  /** The player watched a whole rewarded video. The clock waits for a tap, because the ad may still be open. */
  reward() {
    if (!game.rescue()) return;
    mode = 'play';
    paused = true;
    $('p-title').textContent = '+20 seconds!';
    show();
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
      time: game.time,
      world: game.world,
      eaten: game.eaten,
      triangles: renderer.info.render.triangles,
    };
  },
};
if (new URLSearchParams(location.search).has('debug'))
  window.GulpTown.debug = Object.assign(debug, {
    game,
    setWorld,
    portraits,
    grown: () => {
      born = 9;
      show();
      snap = true;
    },
  });
setWorld();
sound.mute(!save.sound);
show();
requestAnimationFrame(frame);
send('ready');
