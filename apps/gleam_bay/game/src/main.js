// Gleam Bay: a car wash seen through your own eyes.
// Inside the Android app, Flutter adds a "Mav" channel and handles ads, saving
// and haptics. In a plain browser the game runs without them.
import * as THREE from 'three';
import { bay } from './bay.js';
import { car, FINDS, RANKS } from './cars.js';
import { MATS, U, SKIN } from './paint.js';
import { Wash, CELL, dice } from './wash.js';
import * as T from './tools.js';
import * as S from './sound.js';

const $ = (s) => document.querySelector(s),
  V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z),
  clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)),
  lerp = (a, b, t) => a + (b - a) * t,
  soft = (v) => ((v = clamp(v)), v * v * (3 - 2 * v)),
  rnd = (a = 1, b = 0) => b + Math.random() * (a - b),
  query = new URLSearchParams(location.search),
  still = query.has('still'),
  /** Tells the app something. Does nothing in a plain browser. */
  send = (type, data = {}) => window.Mav && window.Mav.postMessage(JSON.stringify({ type, ...data }));

// ---------------------------------------------------------------- what is kept
const KEY = 'gleam-bay-1',
  save = { coins: 0, n: 0, up: {}, album: {}, sound: true };
const local = !window.Mav && !query.has('debug');
try {
  if (local) Object.assign(save, JSON.parse(localStorage.getItem(KEY) || '{}'));
} catch {}
const keep = () => {
  send('save', { save: JSON.stringify(save) });
  try {
    if (local) localStorage.setItem(KEY, JSON.stringify(save));
  } catch {}
};
const UPS = [
  ['jet', 'Wide nozzle', 'The jet cleans a wider strip', 6],
  ['power', 'Strong pump', 'Mud comes off faster', 6],
  ['foam', 'Big foam gun', 'More foam, in more colours', 5],
  ['buff', 'Large pad', 'Polish more at once', 6],
  ['rush', 'Hot water', 'Gold Rush comes sooner and lasts longer', 5],
  ['tips', 'Coffee corner', 'Happy customers pay more', 8],
];
const lv = (k) => save.up[k] || 0,
  price = (k) => Math.round((50 * 1.55 ** lv(k)) / 5) * 5;

const ICON = {
  jet: '<path d="M3 17h7l2-5h3M15 12l6-7M16 13l6-1M15 14l5 5" />',
  foam: '<circle cx="8" cy="14" r="5" fill="#fff" /><circle cx="16" cy="12" r="4.4" fill="#fff" /><circle cx="12" cy="7" r="3" fill="#fff" />',
  rinse: '<path d="M12 3q7 8 7 12a7 7 0 0 1-14 0q0-4 7-12z" fill="#bfe3ea" />',
  dent: '<path d="M4 18q8-9 16 0M12 13V4M8 4h8" />',
  buff: '<path d="M12 2l2.6 7.4L22 12l-7.4 2.6L12 22l-2.6-7.4L2 12l7.4-2.6z" fill="#fff3c4" />',
  power: '<path d="M13 2L5 14h6l-1 8 8-12h-6z" fill="#ffd65a" />',
  rush: '<path d="M12 2q8 8 5 15a5.5 5.5 0 0 1-10 0q-2-5 2-8q0 4 2 4q3-4 1-11z" fill="#ff9a3a" />',
  tips: '<path d="M4 8h12v6a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5zM16 9h2a2.5 2.5 0 0 1 0 6h-2M8 2v3M12 2v3" />',
};
const svg = (k) => `<svg viewBox="0 0 24 24">${ICON[k]}</svg>`;

// ---------------------------------------------------------------- picture
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas: $('#scene'), antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: query.has('debug') });
} catch (e) {
  send('failed');
  throw e;
}
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.shadowMap.autoUpdate = false;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
const scene = new THREE.Scene(),
  camera = new THREE.PerspectiveCamera(62, 1, 0.04, 60),
  eyes = new THREE.Group(),
  room = bay(renderer);
scene.background = new THREE.Color('#07080b');
scene.add(room.group, camera);
scene.environment = room.map;
scene.environmentIntensity = 0.85;
camera.add(eyes);
let ratio = Math.min(devicePixelRatio || 1, 1.75);
function size() {
  renderer.setPixelRatio(still ? 1 : ratio);
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
}
addEventListener('resize', () => {
  size();
  if (still) draw();
});
size();

// Soft and sharp dots: spray, foam, sparks.
const DOTS = 900;
const dots = (() => {
  const g = new THREE.BufferGeometry(),
    at = (n, k) => {
      const a = new THREE.BufferAttribute(new Float32Array(DOTS * k), k);
      a.setUsage(THREE.DynamicDrawUsage);
      g.setAttribute(n, a);
      return a;
    },
    pos = at('position', 3),
    col = at('tint', 4),
    siz = at('size', 2);
  const m = new THREE.Points(
    g,
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { h: { value: 700 } },
      vertexShader: `attribute vec4 tint; attribute vec2 size; uniform float h; varying vec4 c; varying float s;
        void main() { c = tint; s = size.y; vec4 p = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * p; gl_PointSize = min(260.0, size.x * h / max(0.2, -p.z)); }`,
      fragmentShader: `varying vec4 c; varying float s; void main() { float d = length(gl_PointCoord - 0.5) * 2.0; float a = 1.0 - smoothstep(s, 1.0, d); if (a * c.a < 0.004) discard; gl_FragColor = vec4(c.rgb * (1.0 + s * 0.25 * (0.5 - gl_PointCoord.y)), a * c.a);
        #include <colorspace_fragment>
        }`,
    }),
  );
  m.frustumCulled = false;
  m.renderOrder = 5;
  scene.add(m);
  const list = Array.from({ length: DOTS }, () => ({ t: 9, life: 0 }));
  let at0 = 0;
  const c = new THREE.Color();
  return {
    m,
    add(p, v, o) {
      const d = list[(at0 = (at0 + 1) % DOTS)];
      c.set(o.color);
      Object.assign(d, { x: p.x, y: p.y, z: p.z, vx: v.x, vy: v.y, vz: v.z, t: 0, life: 0.5, size: 0.05, grow: 0, fall: 9, drag: 0, alpha: 1, hard: 0, r: c.r, g: c.g, b: c.b }, o);
    },
    step(dt) {
      for (const d of list) {
        if (d.t >= d.life) continue;
        d.t += dt;
        d.vy -= d.fall * dt;
        const k = 1 - Math.min(1, d.drag * dt);
        d.vx *= k;
        d.vy *= k;
        d.vz *= k;
        d.x += d.vx * dt;
        d.y += d.vy * dt;
        d.z += d.vz * dt;
        if (d.y < 0.02 && d.fall > 0) {
          d.y = 0.02;
          d.vx *= 0.3;
          d.vz *= 0.3;
          d.vy = 0;
        }
      }
    },
    draw() {
      list.forEach((d, i) => {
        const on = d.t < d.life,
          k = d.t / d.life;
        pos.setXYZ(i, d.x || 0, on ? d.y : -50, d.z || 0);
        siz.setXY(i, on ? d.size * (1 + d.grow * k) : 0, d.hard);
        col.setXYZW(i, d.r || 0, d.g || 0, d.b || 0, on ? d.alpha * Math.min(1, (1 - k) * 2) : 0);
      });
      pos.needsUpdate = col.needsUpdate = siz.needsUpdate = true;
    },
    clear: () => list.forEach((d) => (d.t = 9)),
  };
})();

// Clumps of mud.
const clods = (() => {
  const N = 70,
    m = T.chunks(N),
    l = Array.from({ length: N }, () => ({ t: 9, p: V(0, -9, 0), v: V(), r: new THREE.Euler(), s: 0 })),
    o = new THREE.Object3D();
  let k = 0;
  scene.add(m);
  return {
    add(p, v, s) {
      const c = l[(k = (k + 1) % N)];
      c.t = 0;
      c.p.copy(p);
      c.v.copy(v);
      c.s = s;
      c.r.set(rnd(6), rnd(6), 0);
    },
    step(dt) {
      for (const c of l) {
        if (c.t > 2.4) continue;
        c.t += dt;
        c.v.y -= 9.8 * dt;
        c.p.addScaledVector(c.v, dt);
        c.r.x += dt * 9;
        if (c.p.y < c.s * 0.6) {
          c.p.y = c.s * 0.6;
          c.v.set(c.v.x * 0.3, 0, c.v.z * 0.3);
        }
      }
    },
    draw() {
      l.forEach((c, i) => {
        o.position.copy(c.p);
        o.rotation.copy(c.r);
        o.scale.setScalar(c.t > 2.4 ? 0 : c.s * (1 - soft((c.t - 1.6) / 0.8)));
        o.updateMatrix();
        m.setMatrixAt(i, o.matrix);
      });
      m.instanceMatrix.needsUpdate = true;
    },
  };
})();

// The jet of water between the tip and the car.
const beam = (() => {
  const g = new THREE.CylinderGeometry(1, 0.1, 1, 18, 1, true).translate(0, 0.5, 0).rotateX(Math.PI / 2),
    m = new THREE.Mesh(
      g,
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        uniforms: { t: U.uTime, c: { value: new THREE.Color('#dff2f7') }, a: { value: 0.5 }, n: U.uNoise },
        vertexShader: `varying vec2 u; void main() { u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: `uniform float t, a; uniform vec3 c; uniform sampler2D n; varying vec2 u;
          void main() { float s = texture2D(n, vec2(u.x * 3.0, u.y * 0.5 - t * 5.0)).g * 0.6 + texture2D(n, vec2(u.x * 7.0, u.y * 0.9 - t * 9.0)).r * 0.6;
          float k = smoothstep(0.35, 0.85, s) * mix(0.95, 0.32, u.y) + (1.0 - u.y) * 0.25; gl_FragColor = vec4(c, k * a);
          #include <colorspace_fragment>
          }`,
      }),
    );
  m.renderOrder = 4;
  m.frustumCulled = false;
  m.visible = false;
  scene.add(m);
  return m;
})();

// ---------------------------------------------------------------- hands
const TOOLS = { jet: T.jet(), foam: T.foamer(), buff: T.polisher(), dent: T.puller() };
TOOLS.rinse = TOOLS.jet;
for (const k of ['jet', 'foam', 'buff', 'dent']) {
  TOOLS[k].visible = false;
  eyes.add(TOOLS[k]);
}
const handLight = new THREE.PointLight('#ffe9cc', 0.7, 2.2, 1.6);
handLight.position.set(0.1, 0.35, 0.1);
eyes.add(handLight);

// ---------------------------------------------------------------- the state of the game
const g = {
  screen: 'start',
  t: 0,
  now: null, // the car
  wash: null,
  steps: [],
  step: 0,
  a: 0.75,
  eye: 1.55,
  walk: 0,
  rise: 0,
  goal: null,
  rush: 0,
  hot: 0,
  panels: 0,
  scan: 0,
  swap: 1,
  tool: null,
  wait: 0,
  kick: 0,
};
const stage = () => g.steps[g.step],
  aim = { x: 0, y: -0.1, on: false, px: 0, py: 0, hit: null, speed: 0 },
  show = (s) => {
    g.screen = document.body.dataset.screen = s;
    $('#coins').textContent = save.coins;
  };
const banner = (text, small = '', gold = false) => {
  const b = $('#banner');
  b.className = 'outlined';
  void b.offsetWidth;
  b.textContent = text;
  b.style.fontSize = `${Math.min(62, (innerWidth * 1.62) / Math.max(8, text.length))}px`;
  if (small) b.append(Object.assign(document.createElement('small'), { textContent: small }));
  b.className = `outlined go${gold ? ' gold' : ''}`;
};
const tip = (t) => {
  $('#tip').textContent = t;
  $('#tip').style.opacity = t ? 1 : 0;
};
const tmp = V(),
  tmp2 = V();
function pop(text, p) {
  tmp.copy(p).project(camera);
  if (tmp.z > 1) return;
  const e = document.createElement('div');
  e.className = 'pop outlined';
  e.textContent = text;
  e.style.left = `${clamp(tmp.x * 0.5 + 0.5, 0.2, 0.8) * innerWidth}px`;
  // Not on top of another one that is still there.
  let y = clamp(0.5 - tmp.y * 0.5, 0.25, 0.8) * innerHeight;
  for (const o of [...$('#pops').children].map((q) => parseFloat(q.style.top)).sort((a, b) => b - a)) if (Math.abs(o - y) < 30) y = o - 30;
  e.style.top = `${y}px`;
  $('#pops').append(e);
  setTimeout(() => e.remove(), 1000);
}

// ---------------------------------------------------------------- customers
const PEOPLE = [
  ['Old Bill', 'Found it in a barn. The hens want it back.'],
  ['Farmer Joan', 'It was a short cut. It was not a road.'],
  ['Dina', 'My brother borrowed it. For one day!'],
  ['Mr. Pell', 'I think there is a car in there.'],
  ['Coach Ray', 'The whole team sat on the roof.'],
  ['Suri', 'It rained frogs. I am not joking.'],
  ['Grandma Lu', 'I won it at bingo. What colour is it?'],
  ['Teo', 'I parked under a tree. In spring. In 2009.'],
  ['Captain Moss', 'She went under for a minute or two.'],
  ['Nell', 'First date tonight. Please hurry!'],
  ['Uncle Ozzy', 'The river looked shallow.'],
  ['Ivy', 'I only wash it on my birthday. Leap year baby.'],
  ['Marco', 'The goats sleep in it. Used to.'],
  ['Mrs. Finch', 'My neighbours called it a hill.'],
  ['Big Tom', 'I drove behind a cement truck. All the way.'],
  ['Pia', 'I bought it without looking. Was that wrong?'],
];
function choose() {
  const fixed = ['red', 'orange', 'taxi', 'bubble', 'racer', 'ice'][save.n];
  if (fixed) return FINDS.find((f) => f.id === fixed);
  const w = FINDS.map((f) => [5, 4, 2.4, 0.9][f.rank] * (save.album[f.id] ? 0.35 : 1.6));
  let k = Math.random() * w.reduce((a, b) => a + b);
  return FINDS[w.findIndex((v) => (k -= v) < 0)] || FINDS[0];
}
const src3 = { t: null };
function newCar(find) {
  if (g.now) {
    scene.remove(g.now.group, g.now.twin);
    for (const o of [g.now.group]) o.traverse((m) => m.geometry && m.geometry.dispose());
    g.now.tex.color.dispose();
    g.now.tex.props.dispose();
    U.uMask.value.dispose();
  }
  for (const s of g.stuck || []) scene.remove(s.m);
  const c = (g.now = car(find, MATS)),
    w = (g.wash = new Wash(c.points, c.box, c.panels)),
    r = dice(save.n * 77 + 5);
  w.soil(save.n * 13 + 3, 1);
  const make = () => {
    const t = new THREE.Data3DTexture(w.data, ...w.n);
    t.minFilter = t.magFilter = THREE.LinearFilter;
    return t;
  };
  U.uMask.value = make();
  U.uMask.value.needsUpdate = true;
  src3.t = make();
  w.changed();
  U.uMin.value.set(...w.min);
  U.uSize.value.set(...w.n.map((v) => v * CELL));
  U.uArch.value.set(...c.arch);
  U.uWheelY.value = c.type.wheel[0];
  U.uMud.value.set(['#4a3220', '#54381f', '#3b332a', '#5a3a26', '#46402c'][save.n % 5]);
  SKIN.uSkin.value = c.tex.color;
  SKIN.uProps.value = c.tex.props;
  SKIN.uMetal.value = find.metal ? 0.95 : 0.35;
  MATS.lamp.emissiveIntensity = 0;
  c.twin = c.group.clone();
  c.twin.scale.y = -1;
  c.twin.traverse((m) => (m.castShadow = false));
  scene.add(c.group, c.twin);
  // Dents on flat places of the sides.
  const t = c.type,
    dents = [],
    many = save.n === 0 ? 0 : 1 + Math.floor(r() * 2.4);
  for (let i = 0; i < 80 && dents.length < many; i++) {
    const e = r() < 0.5 ? -1 : 1,
      z = lerp(t.doors[0][0] + 0.15, t.doors[t.doors.length - 1][1] - 0.15, r()),
      y = t.y0 + 0.32 + r() * 0.16,
      p = c.sideAt(y, z);
    if (dents.some((d) => d.p.distanceTo(V(e * p.x, y, z)) < 0.6)) continue;
    dents.push({ p: V(e * p.x, y, z), n: V(e, 0, 0), depth: 0.075, open: true });
  }
  g.dents = dents;
  U.uDent.value.forEach((u, i) => (dents[i] ? u.set(dents[i].p.x, dents[i].p.y, dents[i].p.z, dents[i].depth) : u.set(0, -9, 0, 0)));
  // Things on top and in the grille.
  g.stuck = [];
  const list = w.points.filter((p) => p[4] > 0.45 || (p[4] > -0.1 && r() < 0.12 && p[1] > 0.5));
  const kinds = [0, 1, 2, 3, 4, 5, 6, 7].sort(() => r() - 0.5);
  for (let i = 0; i < 6; i++) {
    const q = list[Math.floor(r() * list.length)],
      kind = i === 5 && r() < 0.3 ? 8 : kinds[i],
      m = T.thing(kind);
    m.quaternion.setFromUnitVectors(V(0, 1, 0), V(q[3], q[4], q[5]));
    m.rotateY(r() * 6.3);
    const s = { m, kind, p: V(q[0] + q[3] * 0.02, q[1] + q[4] * 0.02, q[2] + q[5] * 0.02), hp: 0.14, v: null };
    scene.add(m);
    g.stuck.push(s);
  }
  g.steps = ['jet', 'foam', 'rinse', ...(dents.length ? ['dent'] : []), 'buff'];
  g.step = -1;
  g.panels = 0;
  g.time = 0;
  g.earned = 0;
  g.used = false;
  g.big = clamp(Math.sqrt(w.points.length / 16600), 0.9, 1.3); // big cars, big tools
  g.pops = 0;
  g.who = PEOPLE[save.n % PEOPLE.length];
  $('#who').textContent = `Car ${save.n + 1}`;
  $('#steps').innerHTML = g.steps.map((s) => `<div class="step">${svg(s)}</div>`).join('');
}
/** The car rolls in, the owner says something. */
function arrive(find) {
  if (find || g.used || !g.now) newCar(find || choose());
  g.used = true;
  if (g.sent !== 'start') send((g.sent = 'start'));
  g.mode = 'in';
  g.t = 0;
  g.a = 0.62;
  g.eye = 1.6;
  setTool(null);
  show('show');
  $('#say').hidden = false;
  $('#say b').textContent = g.who[0];
  $('#say span').textContent = g.who[1];
  S.motor(1);
}
const TIPS = {
  jet: 'Hold and move to blast the mud off',
  foam: 'Cover the whole car in foam',
  rinse: 'Wash the foam and the grey film away',
  dent: 'Press on a dent and hold',
  buff: 'Rub until it shines',
};
const WORDS = { jet: ['Blast it!', 'Mud off'], foam: ['Foam it!', 'Everywhere'], rinse: ['Rinse it!', 'All the foam'], dent: ['Dents!', 'Let go in the green'], buff: ['Polish it!', 'Bring back the shine'] };
function setTool(k) {
  g.tool = k;
  g.swap = 0;
  for (const n of ['jet', 'foam', 'buff', 'dent']) TOOLS[n].visible = false;
  if (k) {
    TOOLS[k].visible = true;
    S.play.swap();
  }
}
function nextStep() {
  g.step++;
  const s = stage();
  if (g.step === 1) g.stuck.filter((q) => !q.v).forEach(loosen);
  if (!s) return finish();
  g.wash.start(s === 'dent' ? 'jet' : s);
  U.uStage.value = { jet: 0, foam: 1, rinse: 2, dent: 9, buff: 3 }[s];
  document.querySelectorAll('.step').forEach((e, i) => (e.className = `step${i < g.step ? ' ok' : i === g.step ? ' on' : ''}`));
  banner(...WORDS[s]);
  tip(TIPS[s]);
  g.tipT = 0;
  if (g.step) S.play.stage();
  setTool(s);
  g.wait = 0.5;
  g.pull = null;
  if (s === 'dent') toDent();
}
function toDent() {
  const d = g.dents.find((q) => q.open);
  if (d) g.goal = Math.atan2(d.p.x / (g.now.type.W + 1.95), d.p.z / (g.now.type.L / 2 + 1.9));
  if (d) g.goal = Math.sign(d.p.x) * (Math.PI / 2 - Math.asin(clamp(d.p.z / (0.55 * (g.now.type.L / 2 + 1.9)), -0.95, 0.95)));
}
function finish() {
  setTool(null);
  g.mode = 'out';
  g.t = 0;
  aim.on = false;
  U.uStage.value = 9;
  endRush();
  show('show');
  $('#say').hidden = true;
  const f = g.now.find,
    fresh = !save.album[f.id];
  g.fresh = fresh;
  banner(f.name, fresh ? `New find! ${RANKS[f.rank]}` : RANKS[f.rank], f.rank > 1);
  S.play.win();
  if (f.rank) setTimeout(S.play.rare, 750);
  MATS.lamp.emissiveIntensity = 1.6;
}
function photo(id) {
  sync();
  // The same place before and after.
  const c = $(id),
    x = c.getContext('2d'),
    keepAspect = camera.aspect,
    hid = [eyes.visible, dots.m.visible, beam.visible];
  eyes.visible = dots.m.visible = beam.visible = false;
  camera.position.set(2.95, 1.5, 3.9);
  camera.fov = 48;
  camera.aspect = innerWidth / innerHeight;
  if (camera.aspect < 1.5) camera.fov = (2 * Math.atan((Math.tan((24 * Math.PI) / 180) * 1.5) / camera.aspect) * 180) / Math.PI;
  camera.updateProjectionMatrix();
  camera.lookAt(0, g.now.type.L > 4.6 || g.now.box[1] > 1.8 ? 0.8 : 0.6, 0.1);
  camera.updateMatrixWorld();
  renderer.render(scene, camera);
  const w = renderer.domElement.width,
    h = renderer.domElement.height,
    W = Math.min(w, h * 1.5),
    H = W / 1.5;
  x.drawImage(renderer.domElement, (w - W) / 2, (h - H) / 2, W, H, 0, 0, c.width, c.height);
  [eyes.visible, dots.m.visible, beam.visible] = hid;
  camera.fov = 62;
  camera.aspect = keepAspect;
  camera.updateProjectionMatrix();
}
function pay() {
  const f = g.now.find,
    par = 95 + g.now.type.L * 12,
    base = Math.round([45, 75, 130, 260][f.rank] * (1 + Math.min(save.n, 60) * 0.02)),
    quick = Math.round(base * 0.6 * clamp((par * 1.7 - g.time) / par)),
    tips = Math.round(base * 0.12 * lv('tips')),
    rows = [['Wash and polish', base], ['Things found', g.earned], ['Fast work', quick], ['Dents', g.pops], ['Coffee tips', tips], ['New find', g.fresh ? base : 0]].filter((r) => r[1] > 0),
    sum = rows.reduce((s, r) => s + r[1], 0);
  photo('#after');
  const small = document.createElement('canvas');
  small.width = 156;
  small.height = 130;
  small.getContext('2d').drawImage($('#after'), 48, 0, 384, 320, 0, 0, 156, 130);
  save.album[f.id] = small.toDataURL('image/jpeg', 0.72);
  save.coins += sum;
  save.n++;
  keep();
  $('#rank').className = `rank r${f.rank}`;
  $('#rank').textContent = g.fresh ? `New find: ${RANKS[f.rank]}` : RANKS[f.rank];
  $('#found').textContent = f.name;
  $('#bill').innerHTML = [...rows, ['Total', sum]].map((r) => `<tr><td>${r[0]}</td><td><i class="coin"></i>${r[1]}</td></tr>`).join('');
  $('#to-shop').hidden = !UPS.some(([k, , , max]) => lv(k) < max);
  g.sum = sum;
  g.doubled = g.gifted = false;
  g.sent = 'over';
  send('over');
  offers();
  g.mode = 'paid';
  g.t = 0;
  S.play.coins();
  show('paid');
}
/** Rewarded videos: only offered while one is ready, once per car. */
let rewarded = false;
const cheap = () => UPS.filter(([k, , , max]) => lv(k) < max).sort((a, b) => lv(a[0]) - lv(b[0]))[0];
function offers() {
  $('#double').hidden = !rewarded || g.doubled || !g.sum;
  $('#gift').hidden = !rewarded || g.gifted || !g.sum || !cheap();
}
function shop() {
  show('shop');
  offers();
  $('#ups').innerHTML = UPS.map(([k, name, what, max]) => {
    const l = lv(k);
    return `<button class="up${l >= max || price(k) > save.coins ? ' poor' : ''}" data-up="${k}"><span class="step">${svg(k)}</span><span><b>${name}</b><small>${what}</small></span><span class="cost">${l >= max ? 'Max' : price(k)}</span></button>`;
  }).join('');
  $('#have').innerHTML = `You have <i class="coin"></i>${save.coins}`;
}
function album() {
  const n = Object.keys(save.album).length;
  $('#many').textContent = `${n} of ${FINDS.length} found`;
  $('#grid').innerHTML = FINDS.map((f) => (save.album[f.id] ? `<div><img alt="" src="${save.album[f.id]}"><span class="outlined">${f.name}</span></div>` : '<div class="no"></div>')).join('');
  show('album');
}

// ---------------------------------------------------------------- gold rush
const need = () => 0.42 / (1 + lv('rush') * 0.13);
function heat(k) {
  if (g.hot > 0) return;
  g.rush += k / need();
  if (g.rush >= 1) {
    g.hot = 6 + lv('rush') * 0.6;
    g.hotMax = g.hot;
    document.body.classList.add('hot');
    banner('Gold Rush!', 'Twice as wide', true);
    S.play.rush();
    S.heat(true);
    buzz(true);
  }
}
function endRush() {
  g.hot = 0;
  g.rush = 0;
  document.body.classList.remove('hot');
  S.heat(false);
}
const buzz = (strong) => {
  if (window.Mav) return send('haptic', { strong: !!strong });
  try {
    navigator.vibrate?.(strong ? 40 : 12);
  } catch {}
};

// ---------------------------------------------------------------- work
const RADIUS = { jet: () => 0.32 + lv('jet') * 0.03, rinse: () => 0.4 + lv('jet') * 0.03, foam: () => 0.44 + lv('foam') * 0.035, buff: () => 0.33 + lv('buff') * 0.03 };
const ray = (x, y) => {
  tmp.set(x, y, 0.5).unproject(camera).sub(camera.position).normalize();
  return tmp;
};
function touch(x, y) {
  const d = ray(x, y),
    o = camera.position;
  return g.wash.ray([o.x, o.y, o.z], [d.x, d.y, d.z]);
}
function work(dt) {
  const s = stage();
  g.busy = false;
  if (!aim.on || g.wait > 0 || s === 'dent') {
    aim.hit = null;
    if (s !== 'dent') {
      const h = touch(aim.x, aim.y);
      aim.at = h ? V(...h.p) : V().copy(camera.position).addScaledVector(ray(aim.x, aim.y), 2.4);
      aim.n = h ? V(...h.n) : V().copy(camera.position).sub(aim.at).normalize();
    }
    aim.px = aim.x;
    aim.py = aim.y;
    return;
  }
  g.time += dt;
  const hot = g.hot > 0,
    r = RADIUS[s]() * g.big * (hot ? 1.75 : 1),
    power = (1 + (s === 'jet' ? lv('power') * 0.22 : s === 'buff' ? lv('buff') * 0.12 : lv('foam') * 0.1)) * (hot ? 2.2 : 1),
    n = clamp(Math.ceil((Math.hypot((aim.x - aim.px) * camera.aspect, aim.y - aim.py) * 1.4) / (r * 0.55)), 1, 7);
  let sum = 0,
    last = null;
  for (let i = 1; i <= n; i++) {
    const h = touch(lerp(aim.px, aim.x, i / n), lerp(aim.py, aim.y, i / n));
    if (!h) continue;
    last = h;
    sum += g.wash.work(s, h.p, r, power, Math.max(dt / n, 0.0055));
    if (s === 'jet') hitThings(h.p, r, dt / n);
  }
  aim.speed = lerp(aim.speed, Math.hypot(aim.x - aim.px, aim.y - aim.py) / Math.max(dt, 0.001), 0.2);
  aim.px = aim.x;
  aim.py = aim.y;
  aim.hit = last;
  g.busy = true;
  if (last) {
    aim.at = V(...last.p);
    aim.n = (aim.n || V()).lerp(tmp2.set(...last.n), 0.35).normalize();
  } else {
    const d = ray(aim.x, aim.y).clone(),
      far = d.y < -0.02 ? Math.min(6, -camera.position.y / d.y) : 6;
    aim.at = V().copy(camera.position).addScaledVector(d, far);
  }
  heat(sum / (g.wash.points.length * 3.2));
  if (sum > 1) g.kick = 1;
  spray(dt, s, sum, r, hot);
  if (last && (s === 'jet' || s === 'rinse') && Math.random() < dt * 9) runs.push({ p: V(...last.p).addScaledVector(V(...last.n), 0.01), t: 0, s });
}
/** Dirty water runs down and leaves streaks. */
const runs = [];
function streaks(dt) {
  for (const q of runs) {
    q.t += dt;
    q.p.y -= dt * (0.5 + 0.4 * Math.sin(q.t * 9 + q.p.z * 40));
    const i = g.wash.cell(q.p.x, q.p.y, q.p.z);
    if (i >= 0 && stage() === q.s) g.wash.work(q.s, [q.p.x, q.p.y, q.p.z], 0.05, 0.55, dt);
    if (q.t > 0.9 || q.p.y < 0.2) q.t = 9;
  }
  for (let i = runs.length - 1; i >= 0; i--) if (runs[i].t > 8) runs.splice(i, 1);
}
function hitThings(p, r, dt) {
  for (const s of g.stuck) {
    if (s.v || s.p.distanceTo(tmp.set(...p)) > r + 0.08) continue;
    s.hp -= dt;
    if (s.hp > 0) continue;
    loosen(s);
  }
}
function loosen(s) {
  const away = tmp2.copy(camera.position).sub(s.p).normalize(),
    side = Math.sign(s.p.x) || 1,
    [name, worth] = T.THINGS[s.kind];
  s.v = V(away.x * 1.1 + side * rnd(1.4, 0.5), 3.4, away.z * 1.1 + rnd(0.8, -0.8));
  g.earned += worth;
  pop(`${name} +${worth}`, s.p);
  s.kind === 8 ? S.play.rare() : S.play.thing();
  buzz();
}
const FOAMS = ['#fbf6f4', '#f7c9da', '#bfe3f0', '#f6e6a8'];
function spray(dt, s, sum, r, hot) {
  if (s === 'buff') {
    if (aim.hit && Math.random() < dt * 40) {
      const a = rnd(6.28);
      dots.add(tmp.copy(aim.at).addScaledVector(aim.n, 0.05).add(V(0, Math.sin(a) * r * 0.8, Math.cos(a) * r * 0.8)), aim.n.clone().multiplyScalar(0.4), { color: hot ? '#ffd65a' : '#fff6e0', size: 0.045, life: 0.35, fall: 0, hard: 0.3, alpha: 0.9 });
    }
    return;
  }
  const n = aim.hit ? aim.n : V(0, 1, 0),
    many = (k) => Math.floor(k * dt * 60 + Math.random());
  const back = V().copy(camera.position).sub(aim.at).normalize();
  if (s === 'foam') {
    for (let i = many(2.2); i > 0; i--) {
      const f = Math.random();
      tmp.lerpVectors(muzzle, aim.at, f);
      dots.add(tmp, V(rnd(0.4, -0.4), rnd(0.4, -0.3), rnd(0.4, -0.4)), { color: hot ? '#ffe28a' : FOAMS[lv('foam') ? Math.floor(rnd(4)) : 0], size: 0.05 + f * 0.13, life: 0.25, fall: 2, hard: 0.35, alpha: 0.85, grow: 0.6 });
    }
    if (aim.hit) for (let i = many(0.8); i > 0; i--) dots.add(aim.at, n.clone().multiplyScalar(rnd(1.2, 0.3)).add(V(rnd(0.9, -0.9), rnd(0.9, -0.2), rnd(0.9, -0.9))), { color: '#fbf6f4', size: 0.05, life: 0.7, hard: 0.6 });
    return;
  }
  // Water bounces off, with the colour of what it hits.
  const dirtyNow = sum > 1.5;
  for (let i = many(3); i > 0; i--) {
    const v = n.clone().multiplyScalar(rnd(2.6, 0.6)).add(V(rnd(1.8, -1.8), rnd(1.9, -0.8), rnd(1.8, -1.8)));
    dots.add(tmp.copy(aim.at).addScaledVector(n, 0.03), v, { color: hot ? '#ffdf8a' : dirtyNow && s === 'jet' && Math.random() < 0.55 ? '#6b4a2e' : '#d9ecf2', size: rnd(0.03, 0.012), life: rnd(0.7, 0.3), hard: 0.55, alpha: 0.85 });
  }
  if (Math.random() < dt * 26) dots.add(tmp.copy(aim.at).addScaledVector(n, 0.08), n.clone().multiplyScalar(0.7).add(V(rnd(0.5, -0.5), rnd(0.5), rnd(0.5, -0.5))), { color: hot ? '#ffe2a0' : '#c3d3d8', size: 0.42, life: 0.65, grow: 1.1, fall: -0.2, drag: 2, alpha: 0.13 });
  if (s === 'jet' && dirtyNow && Math.random() < dt * 22) clods.add(tmp.copy(aim.at).addScaledVector(n, 0.05), back.multiplyScalar(rnd(1.4, 0.2)).add(V(rnd(1.4, -1.4), rnd(2.4, 0.2), rnd(1.4, -1.4))), rnd(0.026, 0.009));
  if (s === 'rinse' && dirtyNow) for (let i = many(1.3); i > 0; i--) dots.add(aim.at, n.clone().multiplyScalar(rnd(1.4, 0.3)).add(V(rnd(1.2, -1.2), rnd(1.2, -0.5), rnd(1.2, -1.2))), { color: '#fbf6f4', size: rnd(0.08, 0.03), life: 0.6, hard: 0.5, alpha: 0.9 });
}
function count() {
  const s = stage();
  if (s === 'dent') return;
  for (const p of g.wash.count()) {
    const c = p.cells[(p.cells.length / 2) | 0],
      q = g.wash.points[g.wash.at[c]];
    S.play.panel(g.panels++ % 12);
    buzz();
    pop(`${p.name} ${{ jet: 'clean', foam: 'covered', rinse: 'rinsed', buff: 'shines' }[s]}!`, V(q[0], q[1], q[2]));
    for (let i = 0; i < 26; i++) {
      const e = g.wash.points[g.wash.at[p.cells[Math.floor(rnd(p.cells.length))]]];
      dots.add(V(e[0] + e[3] * 0.04, e[1] + e[4] * 0.04, e[2] + e[5] * 0.04), V(e[3] * 0.5, 0.35, e[5] * 0.5), { color: i % 3 ? '#fff3c4' : '#ffd65a', size: rnd(0.07, 0.03), life: rnd(0.9, 0.4), fall: 0, hard: 0.2 });
    }
  }
  if (g.wash.finished && !g.wash.closing.length) nextStep();
}

// ---------------------------------------------------------------- dents
function dents(dt) {
  for (const d of g.dents) {
    if (d.open || !d.spring) continue;
    d.t += dt;
    d.depth = -0.03 * Math.exp(-d.t * 7) * Math.cos(d.t * 40);
    if (d.t > 1) d.spring = false;
  }
  const s = stage() === 'dent';
  if (!s) return ring();
  if (aim.on && !g.pull && g.wait <= 0) {
    const h = touch(aim.x, aim.y),
      d = h && g.dents.find((q) => q.open && q.p.distanceTo(tmp.set(...h.p)) < 0.34);
    if (d) {
      g.pull = { d, k: 0, zone: rnd(0.72, 0.5) };
      S.play.suck();
      buzz();
    }
  }
  const p = g.pull;
  if (p) {
    p.k += dt / 1.05;
    p.d.depth = 0.075 - 0.02 * p.k;
    if (Math.floor(p.k * 12) !== p.tick) {
      p.tick = Math.floor(p.k * 12);
      S.play.creak(p.k);
    }
    if (!aim.on || p.k > 1) {
      const good = p.k >= p.zone && p.k <= p.zone + 0.2;
      if (good) {
        const mid = Math.abs(p.k - p.zone - 0.1) < 0.045;
        p.d.open = false;
        p.d.spring = true;
        p.d.t = 0;
        g.pops += mid ? 20 : 12;
        S.play.pop();
        buzz(true);
        g.shake = 1;
        banner('POP!', mid ? 'Perfect' : 'Good pull', mid);
        for (let i = 0; i < 30; i++) dots.add(p.d.p, V(p.d.n.x * rnd(2.4), rnd(2, -1.4), rnd(1.8, -1.8)), { color: i % 2 ? '#fff3c4' : '#ffd65a', size: rnd(0.06, 0.02), life: 0.7, hard: 0.4 });
        if (g.dents.some((d) => d.open)) g.lost = 0.7;
        else g.ends = 1;
      } else {
        p.d.depth = 0.075;
        S.play.slip();
        pop(p.k > 1 ? 'It slipped!' : 'Longer!', p.d.p);
      }
      g.pull = null;
      g.wait = 0.35;
      aim.on = false;
    }
  }
  // Nothing to pull in sight: walk to the next dent.
  const open = !g.pull && g.goal === null && g.dents.find((q) => q.open);
  if (open) {
    tmp.copy(open.p).project(camera);
    const seen = open.n.dot(tmp2.copy(camera.position).sub(open.p)) > 0 && tmp.z < 1 && Math.abs(tmp.x) < 0.75 && Math.abs(tmp.y) < 0.75;
    g.lost = seen || Math.abs(g.walk) > 0.3 ? 0 : (g.lost || 0) + dt;
    if (g.lost > 1.2) toDent();
  }
  if (g.ends > 0) {
    g.ends -= dt;
    if (g.ends <= 0) nextStep();
  }
  ring();
}
function ring() {
  const p = g.pull,
    e = $('#ring'),
    d = p?.d || (stage() === 'dent' && g.screen === 'play' && g.wait <= 0 && !g.ends && g.dents.find((q) => q.open));
  e.className = d ? 'on' : '';
  U.uDent.value.forEach((u, i) => g.dents?.[i] && (u.w = g.dents[i].depth));
  if (!d) return;
  tmp.copy(d.p).project(camera);
  e.style.left = `${(tmp.x * 0.5 + 0.5) * innerWidth}px`;
  e.style.top = `${(0.5 - tmp.y * 0.5) * innerHeight}px`;
  if (tmp.z > 1) e.className = '';
  const L = 2 * Math.PI * 46;
  $('#zone').style.strokeDasharray = p ? `0 ${p.zone * L} ${0.2 * L} ${L}` : `0 ${L}`;
  $('#turn').style.strokeDasharray = `${(p ? Math.min(1, p.k) : (g.t * 0.7) % 1) * L} ${L}`;
  $('#turn').style.opacity = p ? 1 : 0.6;
}

// ---------------------------------------------------------------- moving about
const keys = {},
  pads = { pl: 0, pr: 0, pu: 0, pd: 0 };
function move(dt) {
  const c = g.now,
    A = c.type.W + 1.95,
    B = c.type.L / 2 + 1.9,
    edge = aim.on && !g.pull && stage() !== 'dent' && g.wait <= 0;
  let w = (pads.pr || keys.ArrowRight ? 1 : 0) - (pads.pl || keys.ArrowLeft ? 1 : 0),
    h = (pads.pu || keys.ArrowUp ? 1 : 0) - (pads.pd || keys.ArrowDown ? 1 : 0);
  if (edge) {
    // The finger near the edge of the picture: walk on.
    const x = Math.abs(aim.x);
    if (x > 0.62) w += (Math.sign(aim.x) * (x - 0.62)) / 0.38;
    if (aim.y > 0.5) h += (aim.y - 0.5) / 0.4;
    if (aim.y < -0.45) h -= (-0.45 - aim.y) / 0.4;
  }
  if (w || h) g.goal = null;
  if (g.goal != null) {
    let d = ((g.goal - g.a + Math.PI) % (2 * Math.PI)) - Math.PI;
    if (d < -Math.PI) d += 2 * Math.PI;
    w = clamp(d * 3, -1.4, 1.4);
    h = clamp((1.35 - g.eye) * 3, -1, 1);
    if (Math.abs(d) < 0.02 && Math.abs(1.35 - g.eye) < 0.05) g.goal = null;
  }
  g.walk = lerp(g.walk, clamp(w, -1.5, 1.5), 1 - Math.exp(-dt * 7));
  g.rise = lerp(g.rise, clamp(h, -1, 1), 1 - Math.exp(-dt * 7));
  const v = Math.hypot(Math.cos(g.a) * A, Math.sin(g.a) * B);
  g.a += (g.walk * 2.3 * dt) / v;
  g.eye = clamp(g.eye + g.rise * 1.15 * dt, 0.8, c.box[1] + 1.0);
  g.stepT = (g.stepT || 0) + Math.abs(g.walk) * dt * 6;
  place(dt);
}
const look = V(0, 0.7, 0);
function place(dt) {
  const c = g.now,
    A = c.type.W + 1.95,
    B = c.type.L / 2 + 1.9,
    top = c.box[1],
    k = clamp((g.eye - 0.8) / (top + 0.2));
  camera.position.set(Math.sin(g.a) * A, g.eye + Math.sin(g.stepT || 0) * 0.018, Math.cos(g.a) * B);
  look.set(Math.sin(g.a) * A * 0.12, lerp(0.42, top * 0.82, k), Math.cos(g.a) * B * 0.55);
  if (g.shake > 0) {
    g.shake -= dt * 3;
    look.y += Math.sin(g.t * 70) * 0.02 * g.shake;
  }
  camera.lookAt(look);
  camera.updateMatrixWorld();
}

// ---------------------------------------------------------------- the tool in the hand
const muzzle = V();
function hold(dt) {
  const k = g.tool;
  g.swap = Math.min(1, g.swap + dt * 3.2);
  g.kick = Math.max(0, g.kick - dt * 6);
  beam.visible = false;
  if (!k) return;
  const o = TOOLS[k],
    up = 1 - (1 - g.swap) ** 3,
    at = aim.at || look,
    wide = clamp(camera.aspect / 0.5, 0.8, 1.7);
  if (k === 'buff' || k === 'dent') {
    // On the paint: held on the line between eye and car, smaller as it is nearer.
    let p = at,
      n = aim.n || V(1, 0, 0),
      f = 0.46;
    if (k === 'dent') {
      const d = g.pull?.d || g.dents.find((q) => q.open);
      if (!d) {
        o.visible = false;
        return;
      }
      p = d.p;
      n = d.n;
      if (!g.pull) f = 0.36;
    }
    o.visible = true;
    const eye = V().copy(p).applyMatrix4(camera.matrixWorldInverse),
      rest = V(0.13 * wide, -0.3, -0.75),
      on = k === 'dent' ? !!g.pull : aim.on && !!aim.hit,
      nn = n.clone().transformDirection(camera.matrixWorldInverse).normalize();
    g.press = lerp(g.press ?? 0, on ? 1 : 0, 1 - Math.exp(-dt * 14));
    const goal = rest.clone().lerp(eye.multiplyScalar(f), k === 'dent' && !g.pull ? 0.7 : 0.25 + 0.75 * g.press);
    goal.y -= (1 - up) * 0.7;
    if (k === 'buff' && on) goal.add(V(Math.sin(g.t * 61) * 0.0022, Math.cos(g.t * 67) * 0.0022, 0));
    if (g.pull) goal.addScaledVector(nn, 0.02 + g.pull.k * 0.05 + Math.sin(g.t * 80) * 0.002 * g.pull.k);
    o.position.lerp(goal, dt ? 1 - Math.exp(-dt * 30) : 1);
    // The arm stays to the lower right, the pad follows the paint.
    const face = nn.lerp(V(0.25, -0.35, 1).normalize(), 0.45).normalize();
    o.quaternion.slerp(new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), face), dt ? 1 - Math.exp(-dt * 16) : 1);
    o.scale.setScalar((k === 'buff' ? (RADIUS.buff() * g.big * (g.hot > 0 ? 1.3 : 0.86)) / 0.17 : 1.15) * f);
    if (o.userData.pad) o.userData.pad.rotation.z += dt * (on ? 34 : 9);
    return;
  }
  const local = V().copy(at).applyMatrix4(camera.matrixWorldInverse),
    base = V(0.092 * wide, -0.15 - (1 - up) * 0.6, -0.5 + g.kick * 0.012 + (g.busy ? Math.sin(g.t * 73) * 0.0025 : 0));
  o.scale.setScalar(0.72);
  o.position.lerp(base, dt ? 1 - Math.exp(-dt * 25) : 1);
  const m = new THREE.Matrix4().lookAt(o.position, local, V(0, 1, 0)),
    q = new THREE.Quaternion().setFromRotationMatrix(m);
  o.quaternion.slerp(q, dt ? 1 - Math.exp(-dt * 18) : 1);
  o.updateMatrixWorld(true);
  muzzle.copy(o.userData.tip).applyMatrix4(o.matrixWorld);
  if (g.busy && g.wait <= 0) {
    beam.visible = true;
    beam.position.copy(muzzle);
    beam.lookAt(at);
    const r = (RADIUS[stage()]?.() ?? 0.2) * g.big,
      l = muzzle.distanceTo(at);
    beam.scale.set(r * (g.hot > 0 ? 1.1 : 0.65), r * (g.hot > 0 ? 1.1 : 0.65), l);
    beam.material.uniforms.c.value.set(g.hot > 0 ? '#ffd873' : k === 'foam' ? '#fdf3f2' : '#dff2f7');
    beam.material.uniforms.a.value = k === 'foam' ? 0.8 : 0.6;
  }
}

// ---------------------------------------------------------------- time
function tick(dt) {
  if (g.screen === 'paused') return;
  g.t += dt;
  U.uTime.value += dt;
  room.step(U.uTime.value);
  if (!g.now) return;
  const c = g.now;
  if (g.screen === 'play') {
    g.wait = Math.max(0, g.wait - dt);
    move(dt);
    work(dt);
    streaks(dt);
    g.wash.step(dt);
    count();
    if (g.screen === 'play') dents(dt);
    if (g.hot > 0 && (g.hot -= dt) <= 0) endRush();
    g.tipT += dt;
    if (g.tipT > 6 && g.step > 0) tip('');
    if (g.tipT > 4 && g.step === 0) tip(g.tipT < 11 ? 'Go to the edge of the picture to walk around' : '');
    U.uFoam.value.set(0.96, 0.94, 0.93, clamp(lv('foam') * 0.22 + (g.hot > 0 ? 0.3 : 0), 0, 0.75));
    S.tool(g.busy ? stage() : null, !!aim.hit, clamp(aim.speed));
  } else S.tool(null);
  g.scan = Math.max(0, g.scan - dt * 0.55);
  U.uScan.value = clamp(g.scan * 1.6);
  if (g.mode === 'in') {
    const k = 1 - (1 - clamp(g.t / 1.9)) ** 3;
    c.group.position.z = (1 - k) * 11;
    S.motor(1 - k);
    camera.position.set(2.4, 1.6, 3.6 + (1 - k) * 0.6);
    look.set(0, 0.7, lerp(3.5, 0.4, k));
    camera.lookAt(look);
    if (g.t > 1.9 && !g.shot) {
      g.shot = true;
      S.motor(0);
      if (g.now.twin) sync();
      photo('#before');
      S.play.horn();
    }
    if (g.t > (save.n ? 3.4 : 4.2)) start();
  } else if (g.mode === 'out') {
    g.wash.step(dt);
    const k = g.t / 5.2,
      a = 0.75 + k * 2.6,
      d = 1.27 + 0.1 * Math.sin(k * 5);
    camera.position.set(Math.sin(a) * (c.type.W + 2.15) * d, 1.15 + 0.7 * Math.sin(k * 3), Math.cos(a) * (c.type.L / 2 + 2.0) * d);
    if (g.t > 4.6) camera.position.set(2.95, 1.5, 3.9);
    look.set(0, c.box[1] * 0.42, 0);
    camera.lookAt(look);
    U.uGlint.value = -4.5 + ((g.t * 4.2) % 9.5);
    if (Math.random() < dt * 24) {
      const p = g.wash.points[Math.floor(rnd(g.wash.points.length))];
      if (p[1] > 0.4) dots.add(V(p[0] + p[3] * 0.05, p[1] + p[4] * 0.05, p[2] + p[5] * 0.05), V(0, 0.15, 0), { color: c.find.rank > 1 ? '#ffd65a' : '#fff8e6', size: rnd(0.13, 0.05), life: 0.6, fall: 0, hard: 0.1 });
    }
    if (g.t > 4.8) pay();
  } else if (g.mode === 'paid') {
    camera.position.set(2.95, 1.5, 3.9);
    camera.lookAt(look);
    U.uGlint.value = -4.5 + ((g.t * 3) % 14);
    if (!g.slide) $('#photo').style.setProperty('--cut', `${50 + 42 * Math.cos(g.t * 1.3)}%`);
  } else if (g.mode === 'idle') {
    const a = 0.7 + Math.sin(g.t * 0.13) * 0.35;
    camera.position.set(Math.sin(a) * 4.0, 1.45, Math.cos(a) * 5.2);
    camera.lookAt(0, 0.95, 0);
    look.set(0, 0.95, 0);
  } else if (g.mode === 'leave') {
    const k = clamp(g.t / 1.5) ** 2;
    c.group.position.z = k * 13;
    S.motor(clamp(g.t));
    if (g.t > 1.5) arrive(g.want);
  }
  camera.updateMatrixWorld();
  for (const s of g.stuck) {
    if (s.v) {
      s.v.y -= 9.5 * dt;
      s.p.addScaledVector(s.v, dt);
      s.m.rotation.x += dt * 7;
      s.m.rotation.z += dt * 5;
      if (s.p.y < 0.05) {
        if (s.v.y < -1) S.play.thud();
        s.p.y = 0.05;
        s.v.set(s.v.x * 0.5, s.v.y < -1 ? -s.v.y * 0.3 : 0, s.v.z * 0.5);
        if (!s.v.y) s.m.rotation.x = s.m.rotation.z = 0;
      }
    }
    s.m.position.copy(s.p);
    if (!s.v) s.m.position.z += c.group.position.z;
  }
  dots.step(dt);
  clods.step(dt);
  hold(dt);
  hud();
}
function start() {
  g.mode = 'work';
  g.shot = false;
  g.a = 0.72;
  g.eye = 1.55;
  $('#say').hidden = true;
  show('play');
  nextStep();
}
let shown = '';
function hud() {
  if (g.screen !== 'play') return;
  const s = stage(),
    d = s === 'dent' ? g.dents.filter((q) => !q.open).length / g.dents.length : g.wash.done,
    key = `${Math.round(d * 100)}|${Math.round(g.rush * 50)}|${Math.round(g.hot * 10)}`;
  if (key === shown) return;
  shown = key;
  $('#bar i').style.transform = `scaleX(${d})`;
  $('#bar span').textContent = `${Math.round(d * 100)}%`;
  $('#rush i').style.transform = `scaleY(${g.hot > 0 ? g.hot / g.hotMax : g.rush})`;
}
const box3 = new THREE.Box3(),
  at3 = V();
function sync() {
  const c = g.now;
  if (!c) return;
  c.twin.position.z = c.group.position.z;
  U.uCar.value.z = c.group.position.z;
  const f = g.wash.changed();
  if (f) {
    const [a, b] = g.wash.n;
    box3.min.set(0, 0, f[0]);
    box3.max.set(a, b, f[1]);
    at3.set(0, 0, f[0]);
    renderer.copyTextureToTexture(src3.t, U.uMask.value, box3, at3);
  }
}
let frame = 0;
function draw() {
  sync();
  dots.m.material.uniforms.h.value = (renderer.domElement.height * 0.5) / Math.tan((camera.fov * Math.PI) / 360);
  dots.draw();
  clods.draw();
  // The car hardly moves: new shadows only now and then.
  renderer.shadowMap.needsUpdate = still || frame++ % 4 === 0;
  renderer.render(scene, camera);
}
let last = 0,
  slow = 0,
  quick = 0;
function loop(t) {
  requestAnimationFrame(loop);
  const real = Math.min(0.25, (t - last) / 1000 || 0.016);
  last = t;
  tick(Math.min(real, 0.05));
  draw();
  // Phones that cannot keep up get a smaller picture, then no reflection.
  if (g.screen === 'play') {
    slow = real > 0.027 ? slow + 1 : Math.max(0, slow - 0.5);
    if (slow > 45) {
      slow = 0;
      if (ratio > 0.8) {
        ratio = Math.max(0.75, ratio * 0.8);
        size();
      } else if (!quick) {
        quick = 1;
        g.noTwin = true;
      }
    }
    if (g.now) g.now.twin.visible = !g.noTwin;
  }
}

// ---------------------------------------------------------------- fingers and buttons
const lift = (e) => (e.pointerType === 'touch' ? 54 : 0);
let finger = null;
const point = (e) => {
  aim.x = (e.clientX / innerWidth) * 2 - 1;
  aim.y = 1 - ((e.clientY - lift(e)) / innerHeight) * 2;
};
const cv = $('#scene');
cv.addEventListener('pointerdown', (e) => {
  S.unlock();
  if (g.screen !== 'play' || finger !== null) return;
  finger = e.pointerId;
  try {
    cv.setPointerCapture(e.pointerId);
  } catch {}
  point(e);
  aim.px = aim.x;
  aim.py = aim.y;
  aim.on = true;
});
cv.addEventListener('pointermove', (e) => {
  if (e.pointerId === finger || (finger === null && e.pointerType === 'mouse')) point(e);
});
const upAll = (e) => {
  if (e.pointerId === finger) {
    finger = null;
    aim.on = false;
  }
};
for (const n of ['pointerup', 'pointercancel']) addEventListener(n, upAll);
for (const k of Object.keys(pads)) {
  const b = $(`#${k}`);
  b.addEventListener('pointerdown', (e) => {
    pads[k] = 1;
    try {
      b.setPointerCapture(e.pointerId);
    } catch {}
  });
  for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(n, () => (pads[k] = 0));
}
addEventListener('contextmenu', (e) => e.preventDefault());
addEventListener('keydown', (e) => {
  keys[e.key] = true;
  if (e.key === 'Escape') g.screen === 'play' ? pause() : g.screen === 'paused' && resume();
  if (e.key === 'e' || e.key === 'E') g.scan = 1.6;
});
addEventListener('keyup', (e) => (keys[e.key] = false));
const pause = () => {
    aim.on = false;
    finger = null;
    S.tool(null);
    show('paused');
    S.sleep(true);
    send((g.sent = 'paused')); // Back may close the app now
  },
  resume = () => {
    S.sleep(false);
    send((g.sent = 'start'));
    show('play');
  },
  on = (id, f) =>
    $(id).addEventListener('click', () => {
      S.unlock();
      S.play.tap();
      f();
    });
on('#go', () => arrive());
on('#pause', pause);
on('#resume', resume);
on('#scan', () => (g.scan = 1.6));
const leave = () => {
  if (g.mode !== 'paid') return;
  g.sent = 'start';
  send('start');
  g.mode = 'leave';
  g.t = 0;
  U.uGlint.value = -9;
  $('#say').hidden = true;
  show('show');
};
// The app may show an ad first, then calls start().
const again = () => (window.Mav ? send('again') : leave());
on('#next', again);
on('#shop-next', again);
on('#double', () => send('reward', { kind: 'double' }));
on('#gift', () => send('reward', { kind: 'gift' }));
on('#settings', () => send('settings'));
on('#p-settings', () => send('settings'));
on('#to-shop', shop);
on('#to-album', album);
on('#album-ok', () => show('start'));
on('#sound', () => {
  save.sound = !save.sound;
  sound();
  keep();
});
const sound = () => {
  $('#sound').setAttribute('aria-pressed', save.sound);
  S.mute(!save.sound);
};
$('#ups').addEventListener('click', (e) => {
  const k = e.target.closest('[data-up]')?.dataset.up;
  if (!k) return;
  S.unlock();
  const max = UPS.find((u) => u[0] === k)[3];
  if (lv(k) >= max || save.coins < price(k)) return S.play.no();
  save.coins -= price(k);
  save.up[k] = lv(k) + 1;
  keep();
  S.play.buy();
  shop();
});
$('#photo').addEventListener('pointerdown', (e) => {
  g.slide = true;
  $('#photo').setPointerCapture?.(e.pointerId);
  slide(e);
});
$('#photo').addEventListener('pointermove', (e) => g.slide && e.buttons && slide(e));
const slide = (e) => {
  const b = $('#photo').getBoundingClientRect();
  $('#photo').style.setProperty('--cut', `${clamp((e.clientX - b.left) / b.width) * 100}%`);
};
document.addEventListener('visibilitychange', () => {
  if (document.hidden && g.screen === 'play') pause();
  else S.sleep(document.hidden || g.screen === 'paused');
});

sound();
// The start picture: the next customer waits, still dirty.
newCar(choose());
g.mode = 'idle';
show('start');
if (still) tick(0.016);
else requestAnimationFrame(loop);
document.fonts?.load('700 20px Fredoka').then(() => still && draw());

window.GleamBay = {
  /** Saved values from the phone, sent once after "ready". */
  configure(json) {
    try {
      const s = JSON.parse(json || '{}');
      if ((s.n || 0) >= save.n) Object.assign(save, s);
      else if ('sound' in s) save.sound = s.sound;
    } catch {
      /* nothing saved yet */
    }
    document.body.classList.add('in-app');
    sound();
    if (g.mode === 'idle') {
      if (save.n) newCar(choose());
      show('start');
    }
  },
  cars: FINDS.map((f) => f.id),
  start: () => (g.mode === 'paid' ? leave() : g.mode === 'idle' && arrive()),
  pause: () => (g.screen === 'play' ? pause() : S.sleep(true)),
  resume: () => g.screen === 'paused' && resume(),
  setRewarded(ready) {
    rewarded = ready;
    offers();
  },
  /** The player watched a whole rewarded video. */
  reward(kind) {
    if (g.mode !== 'paid') return;
    if (kind === 'double' && !g.doubled) {
      g.doubled = true;
      save.coins += g.sum;
      S.play.coins();
    } else if (kind === 'gift' && !g.gifted && cheap()) {
      const [k, name] = cheap();
      g.gifted = true;
      save.up[k] = lv(k) + 1;
      banner('Free tool!', name, true);
      S.play.buy();
    } else return;
    keep();
    if (g.screen === 'shop') shop();
    else {
      $('#coins').textContent = save.coins;
      if (g.doubled) $('#bill tr:last-child td + td').innerHTML = `<i class="coin"></i>${g.sum * 2}`;
      offers();
    }
  },
  /** Height of the banner ad. The buttons stay clear of it. */
  setInset(pixels) {
    document.documentElement.style.setProperty('--inset', `${pixels}px`);
  },
  mute: (quiet) => S.sleep(quiet || g.screen === 'paused'),
  get state() {
    return { screen: g.screen, mode: g.mode, step: g.steps[g.step], done: +g.wash.done.toFixed(2), time: Math.round(g.time), coins: save.coins, n: save.n, car: g.now.find.id, tris: renderer.info.render.triangles };
  },
};
send('ready');

if (query.has('debug')) {
  const debug = {
    g,
    save,
    aim,
    camera,
    tick,
    draw,
    skip: (s, d = 1 / 30) => {
      for (let t = 0; t < s; t += d) tick(d);
    },
    go(id, step = 0) {
      arrive(FINDS.find((f) => f.id === id));
      debug.skip(5);
      while (g.step < step && g.screen === 'play') debug.done();
    },
    /** Finishes the stage at once. */
    done() {
      if (stage() === 'dent') {
        g.dents.forEach((d) => {
          d.open = false;
          d.depth = 0;
        });
        nextStep();
      } else {
        const s = g.step;
        g.wash.panels.forEach((p) => {
          if (!p.shut) {
            p.shut = true;
            p.done = 1;
            g.wash.closing.push([p, 0]);
          }
        });
        while (g.step === s && g.screen === 'play') tick(1 / 30);
      }
      for (let i = 0; i < 20; i++) tick(1 / 30);
    },
    /** Mud only where f(x, y, z) says so, clean and polished elsewhere. For the store pictures. */
    half(f) {
      const { data, min, n } = g.wash;
      for (let i = 0; i < data.length / 4; i++) {
        const [x, y, z] = [i % n[0], Math.floor(i / n[0]) % n[1], Math.floor(i / n[0] / n[1])].map((v, k) => min[k] + (v + 0.5) * CELL);
        data.set(f(x, y, z) ? [255, 0, 235, 0] : [0, 0, 0, 255], i * 4);
      }
      g.wash.touch(0, g.wash.n[2]);
      sync();
    },
    /** A picture from anywhere, without gloves and tools. */
    film(p, l, fov = 60) {
      setTool(null);
      for (const n in TOOLS) TOOLS[n].visible = false;
      sync();
      camera.position.set(...p);
      camera.fov = fov;
      camera.updateProjectionMatrix();
      camera.lookAt(...l);
      camera.updateMatrixWorld();
      renderer.render(scene, camera);
    },
    look(a, eye) {
      g.a = a;
      g.eye = eye;
      g.goal = null;
    },
    hold(x, y, s = 0.4) {
      Object.assign(aim, { x, y, px: x, py: y, on: true });
      debug.skip(s);
    },
    /** A player who sweeps over the picture and walks around. Returns seconds per stage. */
    bot(limit = 200, speed = 1.5) {
      const out = [];
      let t = 0,
        from = 0,
        now = g.step,
        k = 0,
        shift = 0;
      while (t < limit && g.screen === 'play') {
        const s = stage();
        if (s === 'dent') {
          const d = g.pull,
            o = g.dents.find((q) => q.open);
          if (d) aim.on = d.k < d.zone + 0.1;
          else if (o && g.goal === null && g.wait <= 0) {
            const p = o.p.clone().project(camera);
            Object.assign(aim, { x: p.x, y: p.y, on: true });
          }
        } else {
          // Goes for the nearest cell that is not ready, a little ahead of the last place.
          if (k-- <= 0) {
            let best = null,
              bd = 1e9;
            for (let i = 0; i < 260; i++) {
              const q = g.wash.points[Math.floor(Math.random() * g.wash.points.length)],
                c = g.wash.cell(q[0], q[1], q[2]);
              if (g.wash.ready(s, c) || (g.wash.panelOf[c] >= 0 && g.wash.panels[g.wash.panelOf[c]].shut)) continue;
              const d = Math.hypot(q[0] - (aim.at?.x || 0), q[1] - (aim.at?.y || 0), q[2] - (aim.at?.z || 0));
              if (d < bd) [best, bd] = [q, d];
            }
            shift = best;
            k = 5;
          }
          if (shift) {
            const p = V(shift[0], shift[1], shift[2]),
              see = V(shift[3], shift[4], shift[5]).dot(camera.position.clone().sub(p).normalize()),
              q = p.clone().project(camera);
            if (see < 0.15 || Math.abs(q.x) > 0.95 || Math.abs(q.y) > 0.9 || q.z > 1) {
              const want = Math.atan2(shift[0] / g.now.type.W + shift[3], (shift[2] / g.now.type.L) * 2 + shift[5]);
              if (shift[4] > 0.7) (g.eye = Math.min(g.now.box[1] + 1, g.eye + 0.05)), (g.goal = null);
              g.goal = want;
              aim.on = false;
            } else {
              const dx = q.x - aim.x,
                dy = q.y - aim.y,
                l = Math.hypot(dx, dy) || 1,
                m = Math.min(l, speed / 30);
              aim.x += (dx / l) * m;
              aim.y += (dy / l) * m;
              aim.on = true;
              g.goal = null;
            }
          }
        }
        tick(1 / 30);
        t += 1 / 30;
        if (g.step !== now) {
          out.push(`${g.steps[now]} ${(t - from).toFixed(0)}`);
          now = g.step;
          from = t;
        }
      }
      return `${out.join(', ')} | ${t.toFixed(0)} s, ${g.screen}, left: ${g.wash.panels.filter((p) => !p.shut).map((p) => `${p.name} ${p.done.toFixed(2)}`)}`;
    },
  };
  window.GleamBay.debug = debug;
}
