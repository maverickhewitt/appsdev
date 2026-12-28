import * as THREE from 'three';
import { DIRS, Game, SPOTS, bot, cellsOf } from './core.js';
import * as M from './models.js';
import * as sound from './sound.js';
const $ = (id) => document.getElementById(id),
  rnd = (a, b) => a + Math.random() * (b - a),
  ease = (t) => t * t * (3 - 2 * t);
// ---------------------------------------------------------------- host app
// Inside the Android app, Flutter adds a "Mav" channel and handles ads, saving
// and settings. In a plain browser the game does without it.
const send = (type, data = {}) => window.Mav && window.Mav.postMessage(JSON.stringify({ type, ...data }));
const COST = { sort: 60, dock: 90 };
let save = { level: 1, coins: 60, sort: 2, dock: 1, sound: true };
try {
  save = { ...save, ...JSON.parse(localStorage.getItem('otter_ferry') || '{}') };
} catch {
  /* first run or private mode */
}
function store() {
  try {
    localStorage.setItem('otter_ferry', JSON.stringify(save));
  } catch {
    /* private mode */
  }
  send('save', { save: JSON.stringify(save) });
}
const buzz = (strong) => (window.Mav ? send('haptic', { strong }) : navigator.vibrate?.(strong ? 25 : 10));
let rewarded = false,
  inset = 0,
  mode = 'start',
  paused = false,
  clock = 0,
  won = 0,
  doubled = false,
  streak = 0,
  idle = 0;
const game = new Game(save.level);

// ---------------------------------------------------------------- stage
const canvas = $('scene');
// Android can take the graphics memory back while the app is hidden.
canvas.addEventListener('webglcontextrestored', () => location.reload());
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
} catch (error) {
  send('failed');
  throw error;
}
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
const scene = new THREE.Scene(),
  camera = new THREE.PerspectiveCamera(26, 1, 1, 160);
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
          'varying vec3 p; void main(){ vec3 c = mix(vec3(.62,.68,.72), vec3(.92,.95,1.), smoothstep(-.3,.5,p.y)); c += vec3(5.) * smoothstep(.93,.97,dot(p, normalize(vec3(-.5,.75,.5)))); gl_FragColor = vec4(c,1.); }',
      }),
    ),
  );
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(room, 0.02).texture;
}
scene.background = new THREE.Color('#7fdcf5');
const sun = new THREE.DirectionalLight('#fff0dc', 1.25);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
sun.shadow.radius = 3;
sun.shadow.normalBias = 0.04;
Object.assign(sun.shadow.camera, { near: 1, far: 60, left: -9, right: 9, top: 11, bottom: -11 });
scene.add(sun, sun.target, new THREE.HemisphereLight('#ffffff', '#cfe9ff', 0.5));

// ---------------------------------------------------------------- water, pier and land
const sea = {
  time: { value: 0 },
  a: { value: new THREE.Color() },
  b: { value: new THREE.Color() },
  basin: { value: new THREE.Color() },
  box: { value: new THREE.Vector4() },
};
const water = new THREE.Mesh(
  new THREE.PlaneGeometry(120, 90).rotateX(-Math.PI / 2),
  new THREE.ShaderMaterial({
    uniforms: sea,
    vertexShader: `varying vec3 w;
      void main() { w = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0); }`,
    fragmentShader: `varying vec3 w; uniform float time; uniform vec3 a, b, basin; uniform vec4 box;
      vec2 h(vec2 p) { p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3))); return fract(sin(p) * 43758.5); }
      float cells(vec2 p) { // distance to the edge between two cells: a web of light
        vec2 i = floor(p), f = fract(p); float d1 = 9., d2 = 9.;
        for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
          vec2 g = vec2(x, y), o = h(i + g); o = .5 + .38 * sin(time * .9 + 6.283 * o);
          float d = length(g + o - f); if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d; }
        return d2 - d1; }
      void main() {
        vec2 q = abs(w.xz - box.xy) - box.zw + .45; // rounded rectangle around the boats
        float d = length(max(q, 0.)) + min(max(q.x, q.y), 0.) - .45;
        vec3 c = mix(a, b, smoothstep(5., 26., length(w.xz - vec2(0., 2.))));
        c = mix(basin, c, smoothstep(-.03, .03, d));
        float web = smoothstep(.09, .0, cells(w.xz * .62));
        c = mix(c, vec3(1.), web * (d < 0. ? .10 : .20));
        c = mix(c, vec3(1.), .55 * smoothstep(.06, .03, abs(d - .03)));
        gl_FragColor = vec4(c, 1.);
        #include <colorspace_fragment>
      }`,
  }),
);
water.position.y = -0.02;
scene.add(water);
// Shadows on the water, because the water itself is a plain shader.
const shade = new THREE.Mesh(water.geometry, new THREE.ShadowMaterial({ color: '#0a2a5a', opacity: 0.22 }));
shade.receiveShadow = true;
shade.position.y = 0;
scene.add(shade);
const mat = M.vinyl();
const mesh = (geometry, m = mat, parent = scene) => {
  const x = new THREE.Mesh(geometry, m);
  x.castShadow = x.receiveShadow = true;
  parent.add(x);
  return x;
};
const PIER = -5.98;
mesh(M.plank(15, 2.5)).position.set(0, 0.12, PIER);
const postGeo = M.post(),
  spots = [];
for (let i = 0; i <= SPOTS; i++) mesh(postGeo).position.set((i - SPOTS / 2) * 1.36, 0, -4.72);
const plankGeo = M.plank(2.9, 0.3).rotateY(Math.PI / 2);
for (let i = 0; i <= SPOTS; i++) mesh(plankGeo).position.set((i - SPOTS / 2) * 1.36, 0.02, -3.25);
{
  // A rope and a float close each dock that is not open yet.
  const rope = M.merge([
    ...[-0.4, -0.2, 0, 0.2, 0.4].map((x, i) =>
      M.part(new THREE.SphereGeometry(0.115, 10, 7), i % 2 ? '#ffffff' : '#ff5b4a', { at: [x, 0.08, 0] }),
    ),
    M.part(new THREE.BoxGeometry(0.42, 0.13, 0.05), '#ffffff', { rotate: [-Math.PI / 2, 0, 0], at: [0, 0.05, -1.35] }),
    M.part(new THREE.BoxGeometry(0.13, 0.42, 0.05), '#ffffff', { rotate: [-Math.PI / 2, 0, 0], at: [0, 0.051, -1.35] }),
  ]);
  for (let i = 0; i < SPOTS; i++) {
    const m = mesh(rope);
    m.position.set(game.dockAt(i)[0], 0, -1.9);
    spots.push(m);
  }
}
const landMat = new THREE.MeshStandardMaterial({ roughness: 0.95, envMapIntensity: 0.15 }),
  grassMat = new THREE.MeshStandardMaterial({ roughness: 0.95, envMapIntensity: 0.15 }),
  mound = new THREE.CylinderGeometry(1, 1.12, 0.5, 40);
const shore = mesh(new THREE.BoxGeometry(60, 0.5, 9), landMat);
shore.position.set(0, 0.02, PIER - 5.6);
const lawn = mesh(new THREE.BoxGeometry(60, 0.5, 8), grassMat);
lawn.position.set(0, 0.12, PIER - 6.4);
const place = (g, x, z, s = 1, turn = 0, y = 0.36) => {
  const m = mesh(g);
  m.position.set(x, y, z);
  m.scale.setScalar(s);
  m.rotation.y = turn;
  return m;
};
{
  const palm = M.palm(),
    rock = M.rock(),
    huts = [M.hut('#fff1dc', '#ff7a59'), M.hut('#ffd3e0', '#8f7bff'), M.hut('#d6f3ff', '#ffb52e')];
  huts.forEach((h, i) => place(h, [-3.1, 0.2, 3.2][i], PIER - 3.6, 1.25));
  [-5.2, -1.4, 1.8, 5].forEach((x, i) => place(palm, x, PIER - 3.1 - (i % 2) * 0.8, 1.05, i * 1.3));
  place(M.lighthouse(), 5.6, PIER - 3.6, 1.1);
  for (const [x, z, r] of [
    [-7.4, 9.2, 2],
    [7.6, 7.4, 2.1],
    [-7.6, 0.6, 1.7],
    [7.7, -0.6, 1.5],
    [-2.6, 13.4, 2],
    [4, 14.2, 2.2],
  ]) {
    const s = mesh(mound, landMat);
    s.position.set(x, -0.08, z);
    s.scale.set(r, 1, r * 0.8);
    const t = mesh(mound, grassMat);
    t.position.set(x, 0.02, z);
    t.scale.set(r * 0.72, 1, r * 0.55);
    place(palm, x, z, 1, x, 0.25);
    place(rock, x + r * 0.7, z + r * 0.5, 1, z, 0.1);
  }
}
const buoyGeo = M.buoy(),
  buoys = new THREE.InstancedMesh(buoyGeo, mat, 60);
buoys.castShadow = true;
buoys.frustumCulled = false;
scene.add(buoys);

// ---------------------------------------------------------------- the hero, for the title and the store
const hero = new THREE.Group(),
  master = new THREE.Group(),
  arm = mesh(M.otterArm(), mat, master);
mesh(M.otter(), mat, master);
arm.position.set(0.36, 0.72, 0.04);
{
  const b = mesh(M.boat(3, 0), mat, hero);
  b.scale.setScalar(1.75);
  b.rotation.y = 2.62;
  const pal = (k, x, z, s = 1.45) => {
    const m = mesh(M.animal(k), mat, hero);
    m.position.set(x, 0.62, z);
    m.scale.setScalar(s);
    m.userData.hop = k;
  };
  pal(1, -0.86, -0.72);
  pal(4, 0.05, -1.0);
  pal(2, 0.62, -0.95);
  master.position.set(-0.12, 0.62, 0.1);
  hero.add(master);
}
hero.position.set(60, 0, 0);
scene.add(hero);
const crew = new THREE.Group(); // the same otter on the pier, during play
{
  const o = master.clone();
  o.position.set(0, 0, 0);
  crew.add(o);
  crew.position.set(3.85, 0.22, PIER - 0.45);
  crew.scale.setScalar(0.85);
  crew.rotation.y = -0.25;
  scene.add(crew);
}

// ---------------------------------------------------------------- boats
const cache = new Map(),
  once = (key, make) => cache.get(key) || cache.set(key, make()).get(key),
  boatGeo = (b) => once(`b${b.len}${b.mystery ? -1 : b.color}`, () => M.boat(b.len, b.mystery ? -1 : b.color)),
  iceMat = new THREE.MeshPhysicalMaterial({
    color: '#bdeaff',
    roughness: 0.12,
    transparent: true,
    opacity: 0.62,
    envMapIntensity: 1.2,
    depthWrite: false,
  });
/** A number or a question mark that always faces the player. */
function label(text) {
  return once(`t${text}`, () => {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d');
    g.font = '700 96px Fredoka, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineJoin = 'round';
    g.lineWidth = 20;
    g.strokeStyle = '#1f2f56';
    g.strokeText(text, 64, 70);
    g.fillStyle = '#ffffff';
    g.fillText(text, 64, 70);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return new THREE.SpriteMaterial({ map: t, depthTest: false });
  });
}
let views = [];
function build() {
  views.forEach((v) => scene.remove(v.group));
  hops.length = 0;
  sea.box.value.set(0, (game.h - 1) / 2, game.w / 2 + 0.22, game.h / 2 + 0.22);
  views = game.boats.map((b) => {
    const group = new THREE.Group(),
      hull = mesh(boatGeo(b), mat, group),
      mark = new THREE.Sprite(label(b.mystery ? '?' : String(b.ice)));
    group.add(mark);
    mark.renderOrder = 5;
    mark.scale.setScalar(0.85);
    mark.position.set(0, 0.95, 0);
    const v = { b, group, hull, mark, ice: null, seated: 0, fly: -1, bump: 0, reach: 0, shake: 0, angle: -(b.dir * Math.PI) / 2, balloon: null };
    if (b.ice) {
      v.ice = new THREE.Mesh(once(`i${b.len}`, () => M.iceBlock(b.len)), iceMat);
      group.add(v.ice);
    }
    scene.add(group);
    return v;
  });
  line = game.queue.map((c, i) => ({ c, ...slot(i), hop: Math.random() * 6 }));
  const h = M.HARBOURS[Math.floor((game.level - 1) / 10) % 4];
  sea.a.value.set(h.sea[0]);
  sea.b.value.set(h.sea[1]);
  sea.basin.value.set(h.basin);
  landMat.color.set(h.land);
  grassMat.color.set(h.grass);
  scene.background.set(h.sky);
  sun.color.set(h.sun);
  sun.intensity = h.power;
  // Floats mark the edge of the harbour, with room for boats to pass between.
  let n = 0;
  const put = (x, z) => {
    T.position.set(x, 0, z);
    T.quaternion.identity();
    T.scale.setScalar(0.8);
    T.updateMatrix();
    buoys.setMatrixAt(n++, T.matrix);
  };
  for (let x = 0; x <= game.w; x++) [-0.72, game.h - 0.28].forEach((z) => put((x - game.w / 2) * (1 + 0.44 / game.w), z));
  for (let y = 1; y < game.h; y++) [-1, 1].forEach((k) => put(k * (game.w / 2 + 0.22), y - 0.5));
  buoys.count = n;
  buoys.instanceMatrix.needsUpdate = true;
  buoys.computeBoundingSphere();
  resize();
}
const T = new THREE.Object3D(),
  T2 = new THREE.Object3D(),
  up = new THREE.Vector3(0, 1, 0);

/** Where a boat is on its way to the dock, with rounded corners. */
function sail(b, v) {
  const { points: p, at, length } = b.path,
    k = Math.min(1, b.t / b.time),
    along = (d) => {
      d = Math.max(0, Math.min(length, d));
      let i = 1;
      while (i < p.length - 1 && at[i] < d) i++;
      const f = (d - at[i - 1]) / (at[i] - at[i - 1] || 1);
      return [p[i - 1][0] + (p[i][0] - p[i - 1][0]) * f, p[i - 1][1] + (p[i][1] - p[i - 1][1]) * f];
    },
    // Slow off the mark, slow into the dock.
    d = length * (0.35 * k + 0.65 * ease(k)),
    [x0, z0] = along(d - 0.55),
    [x1, z1] = along(d + 0.55);
  if (Math.hypot(x1 - x0, z1 - z0) > 0.2) {
    const goal = Math.atan2(-(x1 - x0), -(z1 - z0));
    v.angle += Math.atan2(Math.sin(goal - v.angle), Math.cos(goal - v.angle)) * 0.35;
  }
  const near = k > 0.97 || k < 0.03;
  return near ? along(d) : [(x0 + x1) / 2, (z0 + z1) / 2];
}
function drawBoats(dt) {
  for (const v of views) {
    const { b, group } = v;
    if (v.fly > 1.5) {
      group.visible = false;
      continue;
    }
    let [x, z] = b.state === 'grid' ? game.middle(b) : b.state === 'sail' ? sail(b, v) : game.dockAt(b.dock),
      y = Math.sin(clock * 2 + b.id) * 0.025;
    if (b.state === 'grid') {
      if (v.bump > 0) {
        v.bump = Math.max(0, v.bump - dt * 3.4);
        const s = Math.sin((1 - v.bump) * Math.PI) * v.reach;
        x += DIRS[b.dir][0] * s;
        z += DIRS[b.dir][1] * s;
      }
      v.shake = Math.max(0, v.shake - dt * 2.5);
      x += Math.sin(clock * 55) * 0.07 * v.shake;
    } else if (b.state === 'dock' || b.state === 'gone') v.angle += Math.atan2(Math.sin(-v.angle), Math.cos(-v.angle)) * Math.min(1, dt * 14);
    v.dip = (v.dip || 0) * Math.exp(-dt * 9);
    y -= v.dip * 0.1;
    if (b.state === 'gone' && !hops.some((h) => h.v === v)) {
      if (v.fly < 0) {
        v.fly = 0;
        v.balloon = mesh(M_balloon, mat, group);
        sound.play.leave();
        burst(x, 0.6, z, 16, [M.KINDS[b.color].color, '#ffffff', '#ffd23c'], 3);
      }
      v.fly += dt;
      const k = Math.min(1, v.fly * 4);
      v.balloon.scale.setScalar(Math.max(0.01, k * (1 + 0.25 * Math.sin(k * Math.PI))));
      const f = Math.max(0, v.fly - 0.2);
      y += f * f * 9;
      x += Math.sin(f * 4 + b.id) * 0.25 * f;
      z -= f * f * 2;
      group.rotation.z = Math.sin(clock * 6) * 0.08;
    }
    group.position.set(x, y, z);
    group.rotation.y = v.angle;
    v.mark.visible = b.state === 'grid' && (b.mystery || !!v.ice);
    v.hint = Math.max(0, (v.hint || 0) - dt);
    const s = 1 + Math.sin(Math.min(1, v.hint) * Math.PI) * 0.12;
    group.scale.setScalar(s);
    group.updateMatrixWorld();
  }
}
const M_balloon = M.balloon();

// ---------------------------------------------------------------- animals
const ROW = 13,
  slot = (i) => {
    const r = Math.floor(i / ROW),
      c = i % ROW;
    // The line starts in the middle of the pier's edge and winds back.
    return { x: -3.85 + (r % 2 ? ROW - 1 - c : c) * 0.58, z: PIER + 0.92 - r * 0.62 };
  },
  SHOWN = ROW * 3;
let line = [];
const hops = [],
  flock = M.KINDS.map((_, k) => {
    const x = new THREE.InstancedMesh(M.animal(k), mat, 120);
    x.castShadow = true;
    x.frustumCulled = false;
    scene.add(x);
    return x;
  });
// A ring marks whose turn it is.
const turn = new THREE.Mesh(new THREE.RingGeometry(0.2, 0.32, 28).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffffff' }));
{
  const s = slot(0);
  turn.position.set(s.x, 0.225, s.z);
  scene.add(turn);
}
function drawAnimals(dt) {
  turn.visible = line.length > 0;
  turn.scale.setScalar(1.05 + Math.sin(clock * 5) * 0.1);
  const n = flock.map(() => 0),
    put = (k, m) => n[k] < 120 && flock[k].setMatrixAt(n[k]++, m);
  const hurry = 1 - Math.exp(-dt * 11);
  line.forEach((a, i) => {
    const s = slot(Math.min(i, SHOWN));
    const dx = s.x - a.x,
      dz = s.z - a.z,
      walk = Math.min(1, Math.hypot(dx, dz) * 3);
    a.x += dx * hurry;
    a.z += dz * hurry;
    if (i >= SHOWN) return;
    T.position.set(a.x, 0.21 + Math.abs(Math.sin(clock * (walk > 0.1 ? 16 : 3) + a.hop)) * (walk > 0.1 ? 0.12 : 0.025), a.z);
    T.quaternion.setFromAxisAngle(up, walk > 0.1 ? Math.atan2(dx, dz) * 0.5 : 0);
    T.scale.setScalar(i ? 0.9 : 1.15);
    T.updateMatrix();
    put(a.c, T.matrix);
  });
  for (const v of views) {
    if (!v.group.visible) continue;
    for (let i = 0; i < v.seated; i++) {
      const [x, y, z] = M.seatAt(v.b.len, i);
      T2.position.set(x, y + 0.08, z);
      // Passengers look at the player whichever way the boat points.
      T2.quaternion.setFromAxisAngle(up, -v.angle);
      T2.scale.setScalar(0.8);
      T2.updateMatrix();
      T2.matrix.premultiply(v.group.matrixWorld);
      put(v.b.color, T2.matrix);
    }
  }
  for (let i = hops.length - 1; i >= 0; i--) {
    const h = hops[i];
    h.t += dt / 0.3;
    if (h.t >= 1) {
      h.v.seated++;
      h.v.dip = 1;
      hops.splice(i, 1);
      sound.play.board(h.seat);
      continue;
    }
    const [x, y, z] = M.seatAt(h.v.b.len, h.seat),
      p = h.v.group.position;
    T.position.set(
      h.x + (p.x + x - h.x) * h.t,
      0.25 + (y - 0.1) * h.t + Math.sin(h.t * Math.PI) * 1.1,
      h.z + (p.z + z - h.z) * h.t,
    );
    T.quaternion.setFromAxisAngle(up, h.t * 6.283);
    T.scale.setScalar(1);
    T.updateMatrix();
    put(h.c, T.matrix);
  }
  flock.forEach((f, k) => {
    f.count = n[k];
    f.instanceMatrix.needsUpdate = true;
  });
}

// ---------------------------------------------------------------- splashes and confetti
const BITS = 150,
  live = [],
  bits = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 7, 5), new THREE.MeshStandardMaterial({ roughness: 0.4 }), BITS);
bits.frustumCulled = false;
bits.setColorAt(0, new THREE.Color());
scene.add(bits);
function burst(x, y, z, n, colors, power, size = 1) {
  for (let i = 0; i < n; i++) {
    if (live.length >= BITS) live.shift();
    const a = rnd(0, 6.283),
      v = rnd(0.3, 1) * power;
    live.push({ x, y, z, vx: Math.cos(a) * v, vy: rnd(0.8, 1.7) * power, vz: Math.sin(a) * v, s: rnd(0.04, 0.1) * size, t: rnd(0.4, 0.9), c: new THREE.Color(colors[i % colors.length]) });
  }
}
const SPLASH = ['#ffffff', '#d8f6ff'],
  PARTY = ['#ff5c8a', '#ffcf3f', '#58d06c', '#3fb4ff', '#8f7bff', '#ffffff'];
function drawBits(dt) {
  for (let i = live.length - 1; i >= 0; i--) {
    const b = live[i];
    b.t -= dt;
    b.vy -= 13 * dt;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.z += b.vz * dt;
    if (b.t <= 0 || b.y < -0.1) live.splice(i, 1);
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
  bits.instanceMatrix.needsUpdate = bits.instanceColor.needsUpdate = true;
}

// ---------------------------------------------------------------- screens and words
/** How the player pays for a helper: one in stock, coins, or an ad. */
const pay = (kind) => (save[kind] > 0 ? 'stock' : save.coins >= COST[kind] ? 'coins' : rewarded ? 'ad' : 'none');
const priceTag = (kind) => {
  const p = pay(kind);
  return p === 'stock' ? `x${save[kind]}` : p === 'ad' ? 'Watch ad' : `${COST[kind]} coins`;
};
const offer = (kind, name) => {
  const p = pay(kind);
  return p === 'stock' ? `${name} (${save[kind]} left)` : p === 'ad' ? `Watch ad: ${name.toLowerCase()}` : `${name}: ${COST[kind]} coins`;
};
function show() {
  document.body.dataset.screen = paused ? 'paused' : mode;
  $('coin-n').textContent = save.coins;
  $('sound').setAttribute('aria-pressed', String(save.sound));
  $('level-n').textContent = `Level ${game.level}`;
  $('level').classList.toggle('hard', game.hard);
  $('where').textContent = `Level ${save.level}: ${M.HARBOURS[Math.floor((save.level - 1) / 10) % 4].name}`;
  $('sort-n').textContent = priceTag('sort');
  $('dock-n').textContent = game.canAddDock() ? priceTag('dock') : 'All open';
  $('dock').disabled = !game.canAddDock() || pay('dock') === 'none';
  $('sort').disabled = pay('sort') === 'none';
  $('s-dock').hidden = !game.canAddDock() || pay('dock') === 'none';
  $('s-dock').textContent = offer('dock', 'Extra dock');
  $('s-sort').hidden = pay('sort') === 'none';
  $('s-sort').textContent = offer('sort', 'Sort line');
  $('double').hidden = doubled || !rewarded;
  $('w-coins').innerHTML = `<i class="coin"></i> +${won}`;
}
function banner(text, kind = '', sub = '') {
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
const toScreen = (x, y, z) => {
  const p = v3.set(x, y, z).project(camera);
  return [((p.x + 1) / 2) * innerWidth, ((1 - p.y) / 2) * (innerHeight - inset)];
};
function pop(text, x, z) {
  const [px, py] = toScreen(x, 0.8, z),
    el = document.createElement('div');
  el.className = 'pop';
  el.textContent = text;
  el.style.top = `${py}px`;
  if ($('pops').childElementCount > 4) $('pops').firstChild.remove();
  el.addEventListener('animationend', () => el.remove());
  $('pops').append(el);
  const half = el.offsetWidth * 0.6 + 8;
  el.style.left = `${Math.min(innerWidth - half, Math.max(half, px))}px`;
}
const NEW = {
  9: ['Frozen boats!', 'other boats leaving melt the ice'],
  14: ['Mystery boats!', 'clear the way to see who they are for'],
};
function start() {
  if (game.level !== save.level || mode !== 'start') game.load(save.level);
  mode = 'play';
  paused = false;
  streak = 0;
  idle = 0;
  tipped = 0;
  $('p-title').textContent = 'Paused';
  build();
  show();
  if (NEW[game.level]) banner(NEW[game.level][0], 'gold', NEW[game.level][1]);
  else if (game.hard) banner('Hard level!', 'hard', 'twice the coins');
  else if (game.level % 10 === 1 && game.level > 1) banner(M.HARBOURS[Math.floor((game.level - 1) / 10) % 4].name, 'gold', 'a new harbour!');
  send('start');
}
/** The next try or level. The app may show an ad first, then calls OtterFerry.start(). */
const again = () => (window.Mav ? send('again') : start());
let tipped = 0;
const viewOf = (b) => views[b.id];
function onEvent(e) {
  const v = e.boat && viewOf(e.boat);
  if (e.type === 'sail') {
    sound.play.sail();
    buzz(false);
    idle = 0;
    tipped++;
    streak = 0;
    const [x, z] = game.middle(e.boat);
    burst(x, 0.1, z, 12, SPLASH, 2.4);
  }
  if (e.type === 'dock') {
    sound.play.dock();
    v.dip = 1;
    const [x, z] = game.dockAt(e.boat.dock);
    burst(x, 0.1, z + 0.8, 8, SPLASH, 1.8);
  }
  if (e.type === 'board') {
    const a = line.shift() || { x: 0, z: PIER };
    hops.push({ c: e.color, x: a.x, z: a.z, v, seat: e.seat, t: 0 });
    streak++;
  }
  if (e.type === 'bump') {
    sound.play.bump();
    buzz(true);
    v.bump = 1;
    v.reach = e.free + 0.14;
    const other = viewOf(e.hit);
    setTimeout(() => (other.shake = 1), 130);
  }
  if (e.type === 'frozen') {
    sound.play.ice();
    v.shake = 1;
    const more = e.boat.ice - game.left,
      [x, z] = game.middle(e.boat);
    pop(`${more} more ${more === 1 ? 'boat' : 'boats'}`, x, z);
  }
  if (e.type === 'crack') {
    v.shake = 0.6;
    v.mark.material = label(String(e.boat.ice - game.left));
  }
  if (e.type === 'thaw') {
    sound.play.thaw();
    v.group.remove(v.ice);
    v.ice = null;
    const [x, z] = game.middle(e.boat);
    burst(x, 0.4, z, 18, ['#ffffff', '#bdeaff'], 3, 1.3);
    if (e.boat.mystery) v.mark.material = label('?');
  }
  if (e.type === 'reveal') {
    sound.play.reveal();
    v.hull.geometry = boatGeo(e.boat);
    v.hint = 1;
  }
  if (e.type === 'full') {
    sound.play.bump();
    v.shake = 1;
    const [x, z] = game.middle(e.boat);
    pop('Docks are full', x, z);
  }
  if (e.type === 'leave') {
    buzz(true);
    if (streak >= 8) pop(['Smooth!', 'Ahoy!', 'Splendid!'][e.boat.id % 3], game.dockAt(e.boat.dock)[0], -2);
  }
  if (e.type === 'extra') {
    sound.play.extra();
    burst(game.dockAt(e.dock)[0], 0.3, -1.9, 26, PARTY, 3.4);
  }
  if (e.type === 'sorted') {
    sound.play.extra();
    const pool = [...line];
    line = game.queue.map((c) => pool.splice(pool.findIndex((a) => a.c === c), 1)[0]);
  }
  if (e.type === 'stuck') {
    sound.play.stuck();
    mode = 'stuck';
    $('s-text').textContent = `Only ${game.queue.length} ${game.queue.length === 1 ? 'animal' : 'animals'} left on the pier.`;
    show();
    send('over');
  }
  if (e.type === 'won') {
    won = game.hard ? 40 : 20;
    doubled = false;
    save.coins += won;
    save.level = game.level + 1;
    store();
    mode = 'party';
    setTimeout(() => {
      mode = 'won';
      sound.play.won();
      $('w-title').textContent = ['All aboard!', 'Smooth sailing!', 'Ship shape!', 'Anchors aweigh!'][game.level % 4];
      $('w-text').textContent = `Level ${game.level} complete`;
      show();
      send('over');
      for (let i = 0; i < 5; i++) setTimeout(() => burst(rnd(-3, 3), 1, rnd(-2, 5), 28, PARTY, 5, 1.8), i * 180);
    }, 1100);
  }
}
/** Uses a helper. In the app, an ad pays when there is no stock and not enough coins. */
function helper(kind) {
  const how = pay(kind);
  if (how === 'none') return;
  if (how === 'ad') {
    send('reward', { kind });
    return;
  }
  if (!apply(kind)) return;
  how === 'stock' ? save[kind]-- : (save.coins -= COST[kind]);
  store();
  show();
}
function apply(kind) {
  const ok = kind === 'dock' ? game.addDock() : game.sort();
  if (!ok) {
    if (kind === 'sort') banner('Line is fine!', '', 'call the right boats first');
    return false;
  }
  if (mode === 'stuck') {
    mode = 'play';
    send('start');
  }
  return true;
}

// ---------------------------------------------------------------- controls
const ray = new THREE.Raycaster(),
  floor = new THREE.Plane(up, -0.3),
  spot = new THREE.Vector3();
function boatAt(px, py) {
  ray.setFromCamera(new THREE.Vector2((px / innerWidth) * 2 - 1, 1 - (py / (innerHeight - inset)) * 2), camera);
  if (!ray.ray.intersectPlane(floor, spot)) return null;
  let best = null,
    near = 0.72;
  for (const b of game.boats) {
    if (b.state !== 'grid') continue;
    for (const [x, y] of cellsOf(b)) {
      const d = Math.hypot(x - (game.w - 1) / 2 - spot.x, y - spot.z);
      if (d < near) [best, near] = [b, d];
    }
  }
  return best;
}
addEventListener('pointerdown', (e) => {
  if (mode !== 'play' || paused || e.target.closest('button')) return;
  sound.unlock();
  const b = boatAt(e.clientX, e.clientY);
  if (b) game.tap(b);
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
btn('next', again);
btn('again', again);
btn('restart', () => {
  sound.sleep(false);
  start();
});
btn('settings', () => send('settings'));
btn('resume', resume);
btn('sound', toggle);
btn('sort', () => helper('sort'));
btn('dock', () => helper('dock'));
btn('s-sort', () => helper('sort'));
btn('s-dock', () => helper('dock'));
btn('double', () => send('reward', { kind: 'coins' }));
document.addEventListener('visibilitychange', () => (document.hidden ? pause() : !paused && sound.sleep(false)));

// ---------------------------------------------------------------- every frame
const debug = { bot: 0 };
let last = 0,
  ratio = Math.min(2, devicePixelRatio || 1),
  lag = 0;
const TILT = 1.08,
  eye = new THREE.Vector3(),
  aim = new THREE.Vector3();
/** Fits the whole harbour between the level number and the buttons. */
function frameHarbour(h) {
  const top = 1 - (2 * 66) / h,
    low = -1 + (2 * 84) / h,
    half = Math.max(4.05, game.w / 2 + 1.15),
    back = PIER - 1.1,
    front = game.h + 0.25;
  const set = (d, z) => {
    camera.position.set(0, Math.sin(TILT) * d, z + Math.cos(TILT) * d);
    camera.lookAt(0, 0, z);
    camera.updateMatrixWorld();
  };
  const y = (z, height = 0) => v3.set(0, height, z).project(camera).y;
  let a = 10,
    b = 90,
    z = 1;
  for (let i = 0; i < 24; i++) {
    const d = (a + b) / 2;
    for (let j = 0; j < 5; j++) {
      set(d, z);
      const off = (y(back, 0.8) + y(front)) / 2 - (top + low) / 2;
      z -= (off * d * Math.tan((camera.fov * Math.PI) / 360)) / Math.sin(TILT);
    }
    set(d, z);
    const fits = y(back, 0.8) - y(front) < top - low && v3.set(half, 0, front - 0.6).project(camera).x < 1;
    fits ? (b = d) : (a = d);
  }
  eye.copy(camera.position);
  aim.set(0, 0, z);
}
function resize() {
  const h = innerHeight - inset;
  canvas.style.height = `${h}px`;
  renderer.setPixelRatio(ratio);
  renderer.setSize(innerWidth, h, false);
  camera.aspect = innerWidth / h;
  camera.updateProjectionMatrix();
  frameHarbour(h);
}
addEventListener('resize', resize);
let think = 0;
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
  step(dt);
  renderer.render(scene, camera);
}
function step(dt) {
  clock += dt;
  sea.time.value = clock;
  if (mode === 'play') {
    idle += dt;
    if (debug.bot && (think -= dt) < 0) {
      think = 0.35;
      const b = bot(game, debug.bot);
      if (b) game.tap(b);
    }
    game.update(dt);
    for (const e of game.events.splice(0)) onEvent(e);
    $('level-left').textContent = `${game.hard ? 'Hard! ' : ''}${game.queue.length} waiting`;
  }
  drawBoats(dt);
  drawAnimals(dt);
  drawBits(dt);
  spots.forEach((s, i) => (s.visible = !game.docks[i].open));
  // Shows a good boat in the first levels, and later when the player has been still for a while.
  const guide = mode === 'play' && (game.level < 3 ? tipped < 3 && idle > 0.6 : idle > 14) ? bot(game, 6, () => 0) : null;
  $('hand').hidden = !guide;
  $('tip').hidden = !(mode === 'play' && game.level < 4);
  if (guide) {
    const [x, z] = game.middle(guide),
      [px, py] = toScreen(x, 0.4, z);
    $('hand').style.left = `${px}px`;
    $('hand').style.top = `${py}px`;
  }
  if (!$('tip').hidden)
    $('tip').textContent = ['Tap a boat. It sails the way it points.', 'Match the animal at the front of the line!', 'Keep a dock free for the next boat.'][game.level - 1];
  arm.rotation.z = -0.75 + Math.sin(clock * 7) * 0.35 * (Math.sin(clock * 0.9) > -0.2 ? 1 : 0);
  crew.children[0].children[0].rotation.z = arm.rotation.z;
  crew.position.y = 0.22 + Math.abs(Math.sin(clock * 3)) * 0.04;
  if (mode === 'start') {
    hero.position.y = Math.sin(clock * 1.6) * 0.06;
    hero.rotation.z = Math.sin(clock * 1.2) * 0.03;
    hero.children.forEach((m) => m.userData.hop && (m.position.y = 0.62 + Math.abs(Math.sin(clock * 4 + m.userData.hop)) * 0.09));
    const d = 13.5 * Math.max(1, 0.62 / camera.aspect);
    camera.position.set(60 + Math.sin(clock * 0.3) * 0.8, 0.9 + d * 0.42, d);
    camera.lookAt(60, 1.15, 0);
    sun.target.position.set(60, 0, 0);
    sun.position.set(55, 14, 9);
  } else {
    camera.position.copy(eye);
    camera.lookAt(aim);
    sun.target.position.set(0, 0, 0.5);
    sun.position.set(-6, 20, 5);
  }
  water.position.x = shade.position.x = mode === 'start' ? 60 : 0;
}

/** Pictures on a clear background, for the store art. */
function portraits(size) {
  const s = new THREE.Scene(),
    c = new THREE.PerspectiveCamera(20, 1, 1, 60),
    light = new THREE.DirectionalLight('#fff0dc', 1.5);
  s.environment = scene.environment;
  light.position.set(-3, 7, 7);
  s.add(light, new THREE.HemisphereLight('#fff', '#cfe9ff', 0.8));
  renderer.setPixelRatio(1);
  renderer.setSize(size, size, false);
  renderer.setClearColor(0, 0);
  const snapshot = (o, y, tall, tip) => {
    s.add(o);
    const d = tall * 3.4;
    c.position.set(0, y + d * tip, d);
    c.lookAt(0, y, 0);
    renderer.render(s, c);
    s.remove(o);
    const p = document.createElement('canvas');
    p.width = p.height = size;
    p.getContext('2d').drawImage(canvas, 0, 0);
    return p.toDataURL();
  };
  const boatPic = (len, k, turn) => {
    const g = new THREE.Group(),
      m = new THREE.Mesh(M.boat(len, k), mat);
    m.rotation.y = turn;
    g.add(m);
    for (let i = 0; i < len * 2; i++) {
      const a = new THREE.Mesh(M.animal(k), mat),
        p = new THREE.Vector3(...M.seatAt(len, i)).applyAxisAngle(up, turn);
      a.position.copy(p);
      a.scale.setScalar(0.85);
      g.add(a);
    }
    return snapshot(g, 0.45, len * 0.95, 0.75);
  };
  hero.position.set(0, 0, 0);
  hero.rotation.set(0, 0, 0);
  const otterPic = master.clone();
  otterPic.position.set(0, 0, 0);
  return {
    hero: snapshot(hero, 0.95, 4.1, 0.32),
    otter: snapshot(otterPic, 0.82, 1.95, 0.12),
    animals: M.KINDS.map((_, k) => snapshot(new THREE.Mesh(M.animal(k), mat), 0.38, 0.95, 0.2)),
    boats: M.KINDS.map((_, k) => boatPic(k % 2 ? 2 : 3, k, 2.5)),
  };
}

// ---------------------------------------------------------------- called by the app
window.OtterFerry = {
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
      game.load(save.level);
      build();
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
  /** The player watched a whole rewarded video. A level then waits for a tap, because the ad may still be open. */
  reward(kind) {
    if (kind === 'coins') {
      if (doubled || mode !== 'won') return;
      doubled = true;
      save.coins += won;
      won *= 2;
      store();
      sound.play.coin();
    } else {
      // If the helper cannot be used now, the player keeps it for later.
      if (!apply(kind)) save[kind]++;
      store();
      if (mode === 'play') {
        paused = true;
        $('p-title').textContent = kind === 'dock' ? 'Extra dock!' : 'Line sorted!';
        send('paused');
      }
    }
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
      level: game.level,
      left: game.queue.length,
      coins: save.coins,
      save,
      over: game.over,
      triangles: renderer.info.render.triangles,
      calls: renderer.info.render.calls,
    };
  },
};
if (new URLSearchParams(location.search).has('debug'))
  window.OtterFerry.debug = Object.assign(debug, {
    game,
    portraits,
    toScreen,
    draw: () => renderer.render(scene, camera),
    /** Runs the game ahead without drawing it. */
    skip(seconds) {
      for (let t = 0; t < seconds; t += 1 / 30) step(1 / 30);
    },
    go(level) {
      save.level = level;
      start();
    },
  });
build();
sound.mute(!save.sound);
show();
requestAnimationFrame(frame);
send('ready');
