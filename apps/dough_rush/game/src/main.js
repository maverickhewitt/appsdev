import * as THREE from 'three';
import { $, PARTY, buzz, chase, clamp, createApp, fade, lerp, money, rnd, send, snapshot, up, vinyl } from './kit.js';
import { CHUTE, COUNTER, LANE, OFFERS, OVENS, PLAN, Shop, TABLES, THEMES, WINDOW, bot, costOf } from './core.js';
import * as M from './models.js';
import { play } from './sound.js';

const app = createApp({
  name: 'DoughRush',
  key: 'dough_rush',
  defaults: { shop: 0, cash: 0, floor: 0, bought: [], paid: {}, served: 0 },
  sky: '#8fd4ff',
  fov: 34,
  far: 120,
  shadow: 11,
  tint: '#ffe9d0',
});
const { scene, camera, mesh, mat } = app,
  debug = { bot: false };
app.sun.offset.set(-6, 16, 7);
const themeOf = (shop) => shop % THEMES.length;

// ---------------------------------------------------------------- the shop
let game = new Shop(app.save),
  world = -1,
  saveIn = 5,
  won = 0,
  party = 0;
const ground = mesh(new THREE.BufferGeometry()),
  ovens = OVENS.map(() => mesh(new THREE.BufferGeometry())),
  fires = OVENS.map(() => {
    const m = mesh(M.fire(), new THREE.MeshBasicMaterial({ vertexColors: true }));
    m.castShadow = false;
    return m;
  }),
  bar = mesh(new THREE.BufferGeometry()),
  hatch = mesh(new THREE.BufferGeometry()),
  tables = TABLES.map(() => mesh(new THREE.BufferGeometry())),
  bin = mesh(M.chute());
OVENS.forEach((o, i) => {
  ovens[i].position.set(o.x, 0, o.z);
  fires[i].position.set(o.x, 0, o.z);
});
bar.position.set(COUNTER.x, 0, COUNTER.z);
hatch.position.set(WINDOW.x + 0.3, 0, WINDOW.z);
bin.position.set(CHUTE.x, 0, CHUTE.z);
TABLES.forEach((t, i) => tables[i].position.set(t.x, 0, t.z));

const many = (geometry, max) => {
  const m = new THREE.InstancedMesh(geometry, mat, max);
  m.castShadow = m.receiveShadow = true;
  m.frustumCulled = false;
  m.count = 0;
  scene.add(m);
  return m;
};
const boxes = many(M.pizzaBox(), 260),
  waste = many(M.trashBox(), 90),
  bills = many(M.bills(), 240),
  plates = many(M.pizza(), 10),
  T = new THREE.Object3D(),
  counts = new Map();
const put = (m, x, y, z, ry = 0, tip = 0, s = 1) => {
  const n = counts.get(m) || 0;
  if (n >= m.instanceMatrix.count) return;
  T.position.set(x, y, z);
  T.rotation.set(tip, ry, tip * 0.6);
  T.scale.setScalar(s);
  T.updateMatrix();
  m.setMatrixAt(n, T.matrix);
  counts.set(m, n + 1);
};

// People and cars are kept and used again.
const pool = (make) => {
  const free = new Map(),
    used = new Map();
  return (list, kindOf, place) => {
    for (const [who, m] of used)
      if (!list.includes(who)) {
        used.delete(who);
        m.visible = false;
        if (!free.has(m.kind)) free.set(m.kind, []);
        free.get(m.kind).push(m);
      }
    for (const who of list) {
      let m = used.get(who);
      if (!m) {
        const kind = kindOf(who);
        m = free.get(kind)?.pop() || Object.assign(mesh(make(kind)), { kind });
        m.visible = true;
        used.set(who, m);
      }
      place(who, m);
    }
  };
};
const guests = pool((k) => M.guest(k)),
  cars = pool((k) => M.car(k)),
  bodies = {};
for (const k of ['chef', 'runner', 'cleaner']) bodies[k] = [M.crew(k, false), M.crew(k, true)];
const staff = pool((k) => bodies[k][0]),
  chef = mesh(bodies.chef[0]);

// ---------------------------------------------------------------- pads and bubbles
/** A picture that is painted again when its words change. */
const painted = (w, h, paint) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const map = new THREE.CanvasTexture(c),
    g = c.getContext('2d');
  map.colorSpace = THREE.SRGBColorSpace;
  let shown = '';
  return {
    map,
    set(...a) {
      const key = a.join();
      if (key === shown) return;
      shown = key;
      g.clearRect(0, 0, w, h);
      paint(g, ...a);
      map.needsUpdate = true;
    },
  };
};
const write = (g, text, x, y, size, color, most) => {
  let s = size;
  do g.font = `700 ${s}px Fredoka, sans-serif`;
  while (g.measureText(text).width > most && (s -= 3) > 12);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineJoin = 'round';
  g.lineWidth = s * 0.22;
  g.strokeStyle = '#4a2338';
  g.strokeText(text, x, y);
  g.fillStyle = color;
  g.fillText(text, x, y);
};
const pads = Array.from({ length: OFFERS }, () => {
  const art = painted(256, 256, (g, name, left, k, ready) => {
      g.fillStyle = ready ? '#ffffffd8' : '#ffffff80';
      g.beginPath();
      g.roundRect(14, 14, 228, 228, 52);
      g.fill();
      g.save();
      g.clip();
      g.fillStyle = '#5fd68a';
      g.fillRect(14, 242 - 228 * k, 228, 228 * k);
      g.restore();
      g.setLineDash([30, 17]);
      g.lineWidth = 13;
      g.strokeStyle = ready ? '#2fae62' : '#8a6a78';
      g.stroke();
      g.setLineDash([]);
      write(g, name, 128, 92, 46, '#ffffff', 204);
      write(g, left, 142, 162, 60, ready ? '#c9ffb0' : '#ffe9c9', 150);
      // A small bank note in front of the price.
      const x = 142 - g.measureText(left).width / 2 - 44;
      g.fillStyle = '#4fc46a';
      g.strokeStyle = '#4a2338';
      g.lineWidth = 6;
      g.beginPath();
      g.roundRect(x, 148, 38, 27, 6);
      g.fill();
      g.stroke();
      g.fillStyle = '#e9ffe2';
      g.beginPath();
      g.arc(x + 19, 161, 6, 0, 7);
      g.fill();
    }),
    m = new THREE.Mesh(new THREE.PlaneGeometry(1.75, 1.75).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: art.map, transparent: true, depthWrite: false }));
  m.position.y = 0.025;
  scene.add(m);
  return { m, art };
});
const bubble = () => {
  const art = painted(160, 128, (g, n) => {
      g.fillStyle = '#ffffff';
      g.strokeStyle = '#4a2338';
      g.lineWidth = 8;
      g.beginPath();
      g.roundRect(8, 8, 144, 88, 34);
      g.fill();
      g.stroke();
      g.beginPath();
      g.moveTo(64, 94);
      g.lineTo(80, 120);
      g.lineTo(98, 94);
      g.fill();
      g.stroke();
      g.fillRect(66, 84, 30, 12);
      g.fillStyle = '#e8b878';
      g.lineWidth = 6;
      g.beginPath();
      g.roundRect(26, 30, 50, 46, 8);
      g.fill();
      g.stroke();
      g.fillStyle = '#f0445f';
      g.beginPath();
      g.arc(51, 53, 13, 0, 7);
      g.fill();
      write(g, String(n), 112, 54, 58, '#ffd23c', 60);
    }),
    m = new THREE.Sprite(new THREE.SpriteMaterial({ map: art.map, depthTest: false }));
  m.scale.set(1.25, 1, 1);
  m.renderOrder = 5;
  scene.add(m);
  return { m, art };
};
const wants = [bubble(), bubble()];
const guide = mesh(M.arrow(), vinyl({ emissive: '#ffb000', emissiveIntensity: 0.35 }));

// ---------------------------------------------------------------- load and save
const store = () => {
  if (!game.done) Object.assign(app.save, game.save());
  saveIn = 5;
  app.store();
};
function furnish() {
  ovens[1].visible = fires[1].visible = game.has('oven2');
  hatch.visible = game.has('drive');
  tables.forEach((t, i) => (t.visible = game.has(`table${i + 1}`)));
}
function load() {
  game = new Shop(app.save);
  debug.game = game;
  const at = themeOf(game.shop);
  if (at !== world) {
    world = at;
    const t = M.PLACES[at];
    ground.geometry.dispose();
    ground.geometry = M.place(at);
    ovens.forEach((o) => (o.geometry = M.oven(t)));
    bar.geometry = M.counter(t);
    hatch.geometry = M.hatch(t);
    tables.forEach((o) => (o.geometry = M.table(t)));
    scene.background?.dispose?.();
    scene.background = fade(...t.sky);
    app.sun.color.set(t.sun);
    document.body.style.background = t.ground;
  }
  furnish();
  party = 0;
  sway.clear();
  flights.length = 0;
}
app.loaded = load;
app.start = () => {
  if (game.done) load();
  app.mode = 'play';
  if (!game.bought.size && game.shop) app.banner(THEMES[world], 'gold', 'a brand new shop!');
};
// The game is also saved when the app goes to the background.
document.addEventListener('visibilitychange', () => document.hidden && app.mode === 'play' && store());

// ---------------------------------------------------------------- things that fly
const flights = [];
function fly(mesh, from, to, time = 0.2) {
  if (flights.length < 60) flights.push({ mesh, from, to, t: 0, time });
}
const top = (who) => () => {
  const s = sway.get(who);
  return [who.x + Math.sin(who.a) * 0.42, 0.6 + who.n * 0.12, who.z + Math.cos(who.a) * 0.42, s];
};
function drawFlights(dt) {
  for (let i = flights.length - 1; i >= 0; i--) {
    const f = flights[i],
      k = (f.t += dt) / f.time;
    if (k >= 1) {
      flights.splice(i, 1);
      continue;
    }
    if (k < 0) continue;
    const [x, y, z] = f.to();
    put(f.mesh, lerp(f.from[0], x, k), lerp(f.from[1], y, k) + Math.sin(k * Math.PI) * 0.9, lerp(f.from[2], z, k), k * 5);
  }
}
/** Stacks lean back when somebody runs, and swing when they stop. */
const sway = new Map();
function stack(who, dt) {
  let s = sway.get(who);
  if (!s) sway.set(who, (s = { x: who.x, z: who.z, lx: 0, lz: 0, vx: 0, vz: 0 }));
  if (dt > 0) {
    const sx = (who.x - s.x) / dt,
      sz = (who.z - s.z) / dt;
    s.x = who.x;
    s.z = who.z;
    s.vx += (-sx * 0.05 - s.lx) * 130 * dt - s.vx * 7 * dt;
    s.vz += (-sz * 0.05 - s.lz) * 130 * dt - s.vz * 7 * dt;
    s.lx = clamp(s.lx + s.vx * dt, -0.5, 0.5);
    s.lz = clamp(s.lz + s.vz * dt, -0.5, 0.5);
  }
  const hx = who.x + Math.sin(who.a) * 0.42,
    hz = who.z + Math.cos(who.a) * 0.42,
    m = who.holds === 'trash' ? waste : boxes;
  for (let i = 0; i < who.n; i++) {
    const h = i * 0.12,
      k = h * h * 0.55 + h * 0.35;
    put(m, hx + s.lx * k, 0.68 + h, hz + s.lz * k, who.a + (i % 3) * 0.05 - 0.05, 0);
  }
}

// ---------------------------------------------------------------- what happened
function event(e) {
  const mine = e.who === game.player;
  if (e.type === 'take') {
    fly(e.who.holds === 'trash' ? waste : boxes, [e.x, e.y, e.z], top(e.who));
    if (mine) {
      play.take(e.who.n);
      buzz(false);
    }
  }
  if (e.type === 'give') {
    const s = game[e.to];
    fly(boxes, top(e.who)(), () => [spotOf(e.to)[0], 1 + s.n * 0.05, spotOf(e.to)[1]]);
    if (mine) play.give(e.who.n);
  }
  if (e.type === 'toss') {
    fly(waste, top(e.who)(), () => [CHUTE.x, 0.7, CHUTE.z + 0.3], 0.26);
    if (mine) play.toss();
  }
  if (e.type === 'serve') fly(boxes, [...(e.car ? [WINDOW.x, 1.1, WINDOW.z] : [COUNTER.x, 1.1, COUNTER.z])], () => [e.x, 0.9, e.z], 0.22);
  if (e.type === 'paid') {
    play.paid();
    if (e.streak > 1 && e.streak !== streak) app.pop(`Tip streak ×${e.streak}`, e.x, 2, e.z);
    if (!e.car) streak = e.streak;
    if (!e.car) app.bits.burst(e.x, 1.6, e.z, 4, ['#ff6f9a', '#ffffff'], 1.8, { gravity: 3 });
  }
  if (e.type === 'cash') {
    const p = game.player;
    for (let i = 0; i < 2; i++) fly(bills, [e.x + rnd(-0.3, 0.3), 0.2, e.z + rnd(-0.3, 0.3)], () => [p.x, 1, p.z], rnd(0.18, 0.32));
    play.cash();
    earned += e.n;
    if (e.last) {
      app.pop(`+${money(earned)}`, e.x, 1.6, e.z, 'cash');
      earned = 0;
      buzz(false);
    }
  }
  if (e.type === 'pay') {
    play.pay();
    const p = game.player;
    fly(bills, [p.x, 1, p.z], () => [e.x + rnd(-0.3, 0.3), 0.1, e.z + rnd(-0.3, 0.3)], 0.22);
  }
  if (e.type === 'clean') {
    play.clean();
    app.bits.burst(e.x, 1, e.z, 8, ['#ffffff', '#bff5e2'], 2);
  }
  if (e.type === 'bought') {
    furnish();
    play.bought();
    buzz(true);
    app.shake = 0.8;
    const { item } = e;
    app.chips.burst(item.x, 0.6, item.z, 26, PARTY, 4.2, { size: 1.2 });
    grow = { t: 0, item: item.id };
    app.pop(`${item.name}!`, item.x, 2, item.z, 'big');
    if (item.id === 'grand') finish();
    else store();
  }
  if (e.type === 'baked' && Math.random() < 0.5) {
    const o = OVENS[e.oven];
    app.bits.burst(o.x, 2.8, o.z - 0.3, 3, ['#ffffff', '#f0e8e0'], 0.8, { size: 2.6, gravity: -1.5, life: 1.4 });
  }
}
let earned = 0,
  streak = 0,
  grow = null;
/** The last pad: the next shop opens. It is saved at once. */
function finish() {
  won = 100 + game.shop * 60;
  Object.assign(app.save, { shop: game.shop + 1, cash: Math.floor(game.cash) + won, floor: 0, bought: [], paid: {}, served: app.save.served + game.served });
  app.store();
  play.won();
  party = 1.9;
  app.mode = 'party';
  app.refresh();
  for (const x of [-3, 0, 3]) app.chips.burst(x, 2, game.player.z - 2, 34, PARTY, 6, { size: 1.6, life: 1.7 });
  stick.end();
  send('over');
}
const spotOf = (id) => (id === 'drive' ? [WINDOW.x + 0.25, WINDOW.z] : [COUNTER.x, COUNTER.z]);

// ---------------------------------------------------------------- screens
const REWARDS = { cash: '2× cash', turbo: 'Turbo shoes', helper: 'Free helper' };
let turn = 0;
app.show = () => {
  const { shop, bought } = app.save,
    share = Math.round((bought.length / PLAN.length) * 100),
    live = app.mode === 'play';
  $('where').textContent = `${THEMES[themeOf(shop)]}${shop >= THEMES.length ? ` ${Math.floor(shop / THEMES.length) + 1}` : ''}, ${share}% built`;
  $('level-n').textContent = THEMES[themeOf(game.shop)];
  $('coin-n').textContent = money(live ? game.cash : app.save.cash);
  $('ads').hidden = !app.rewarded;
  $('p-text').textContent = `${Math.round(game.progress() * 100)}% of ${THEMES[themeOf(game.shop)]} is built.`;
  $('w-text').textContent = `${THEMES[themeOf(app.save.shop)]} opens its doors!`;
  $('w-cash').textContent = `+${won}`;
};
const running = (kind) => (kind === 'helper' ? game.staff.some((s) => s.time < 1e6) : game.boost[kind] > 0);
function offer() {
  // One offer at a time, a different one every twenty seconds, none while one is running.
  const list = Object.keys(REWARDS),
    kind = list[Math.floor(turn / 20) % list.length],
    on = app.rewarded && game.bought.size > 1 && !list.some(running);
  $('offer').hidden = !on;
  $('offer').dataset.kind = kind;
  const text = `Watch ad\n${REWARDS[kind]}`;
  if ($('offer').textContent !== text) $('offer').textContent = text;
}
let line = '';
function boosts() {
  const helper = game.staff.find((s) => s.time < 1e6 && s.time > 0),
    now = [
      ['2× cash', game.boost.cash],
      ['Turbo', game.boost.turbo],
      ['Helper', helper?.time || 0],
    ]
      .filter(([, t]) => t > 0)
      .map(([n, t]) => `<span>${n} ${Math.ceil(t)}</span>`)
      .join('');
  if (now !== line) $('boosts').innerHTML = line = now;
}
app.btn('next', app.again);
app.btn('halt', () => {
  store();
  app.pause();
});
app.btn('p-settings', () => send('settings'));
app.btn('offer', () => send('reward', { kind: $('offer').dataset.kind }));
for (const kind of Object.keys(REWARDS)) app.btn(`r-${kind}`, () => send('reward', { kind }));
app.reward = (kind) => {
  if (!(kind in REWARDS)) return;
  if (kind === 'helper') game.hire('runner', 90);
  else game.boost[kind] = Math.max(game.boost[kind], 0) + 60;
  turn += 20;
  if (app.mode === 'play') app.hold(`${REWARDS[kind]}!`);
};

// ---------------------------------------------------------------- the thumb stick
const stick = {
  id: null,
  x: 0,
  y: 0,
  end() {
    stick.id = null;
    game.player.dx = game.player.dz = 0;
    $('stick').classList.remove('on');
  },
};
const REACH = 46;
addEventListener('pointerdown', (e) => {
  if (app.mode !== 'play' || app.paused || stick.id !== null || e.target.closest('button')) return;
  Object.assign(stick, { id: e.pointerId, x: e.clientX, y: e.clientY });
  $('stick').style.left = `${e.clientX}px`;
  $('stick').style.top = `${e.clientY}px`;
  $('stick').firstElementChild.style.transform = '';
  $('stick').classList.add('on');
});
addEventListener('pointermove', (e) => {
  if (stick.id !== e.pointerId) return;
  let dx = e.clientX - stick.x,
    dy = e.clientY - stick.y;
  const l = Math.hypot(dx, dy);
  if (l > REACH) {
    // The ring follows a thumb that goes further.
    stick.x += (dx / l) * (l - REACH);
    stick.y += (dy / l) * (l - REACH);
    dx *= REACH / l;
    dy *= REACH / l;
    $('stick').style.left = `${stick.x}px`;
    $('stick').style.top = `${stick.y}px`;
  }
  $('stick').firstElementChild.style.transform = `translate(${dx}px, ${dy}px)`;
  const k = Math.hypot(dx, dy) < 6 ? 0 : 1 / REACH;
  game.player.dx = dx * k * 1.25;
  game.player.dz = dy * k * 1.25;
});
for (const name of ['pointerup', 'pointercancel']) addEventListener(name, (e) => stick.id === e.pointerId && stick.end());
addEventListener('blur', () => stick.end());
const keys = {};
const steer = (e, down) => {
  keys[e.code] = down;
  if (app.mode !== 'play') return;
  const on = (...c) => (c.some((k) => keys[k]) ? 1 : 0);
  if (!/^(Arrow|Key[WASD])/.test(e.code)) return;
  game.player.dx = on('ArrowRight', 'KeyD') - on('ArrowLeft', 'KeyA');
  game.player.dz = on('ArrowDown', 'KeyS') - on('ArrowUp', 'KeyW');
};
addEventListener('keydown', (e) => steer(e, true));
addEventListener('keyup', (e) => steer(e, false));

// ---------------------------------------------------------------- every frame
/** What a new player should do next: a place and a few words. */
function lesson() {
  if (game.shop || game.bought.size > 1) return null;
  const p = game.player,
    pad = game.offers()[0],
    pile = game.piles.find((m) => m.n > 0);
  if (pad && game.cash >= game.left(pad)) return [pad.x, pad.z, 'Stand here to buy it'];
  if (p.n && (p.n >= 4 || game.ovens[0].n === 0)) return [COUNTER.x, COUNTER.z - 0.95, 'Bring them to the counter'];
  if (pile && pile.n > 20) return [pile.x, pile.z, 'Pick up the cash!'];
  if (game.counter.n < 6 || p.n) return [OVENS[0].x, OVENS[0].z + 1.3, 'Drag to walk, grab pizza'];
  return pile ? [pile.x, pile.z, 'Pick up the cash!'] : null;
}
const walkPose = (who, m, dt) => {
  m.stride = (m.stride || 0) + dt * (who.moving ? 13 : 2.5);
  const s = Math.sin(m.stride);
  m.position.set(who.x, who.moving ? Math.abs(s) * 0.1 : 0, who.z);
  m.turn = m.turn ?? who.a;
  let d = who.a - m.turn;
  d = Math.atan2(Math.sin(d), Math.cos(d));
  m.turn += d * chase(dt, 14);
  m.rotation.set(0, m.turn, who.moving ? s * 0.07 : 0);
  m.scale.set(1, who.moving ? 1 : 1 + s * 0.012, 1);
};
let far = 17,
  eye = new THREE.Vector3(0, 0, -2),
  mind = {};
app.resize = (w, h) => {
  // Eight meters of floor fit across, on tall and on wide screens.
  far = clamp(4.1 / (Math.tan((camera.fov * Math.PI) / 360) * (w / h)), 14, 27);
};
app.step = (dt, real) => {
  const p = game.player;
  if (app.mode === 'play') {
    if (debug.bot) [p.dx, p.dz] = bot(game, mind);
    game.update(dt);
    for (const e of game.events.splice(0)) event(e);
    turn += dt;
    if ((saveIn -= dt) <= 0 && app.mode === 'play') store();
    if (app.mode === 'play') {
      $('coin-n').textContent = money(game.cash);
      $('progress').style.width = `${game.progress() * 100}%`;
      offer();
      boosts();
    }
  } else if (party > 0) {
    if ((party -= real) <= 0) app.go('won');
    if (Math.random() < 0.15) app.chips.burst(p.x + rnd(-3, 3), 3, p.z + rnd(-4, 1), 8, PARTY, 3, { size: 1.4 });
  }

  counts.clear();
  // The chef
  const carries = p.n > 0;
  chef.geometry = bodies.chef[carries ? 1 : 0];
  walkPose(p, chef, dt);
  if (party > 0) chef.position.y = Math.abs(Math.sin(app.clock * 9)) * 0.5;
  stack(p, dt);
  staff(
    game.staff,
    (s) => s.kind,
    (s, m) => {
      m.geometry = bodies[s.kind][s.n > 0 ? 1 : 0];
      walkPose(s, m, dt);
      stack(s, dt);
    },
  );
  for (const who of sway.keys()) if (who !== p && !game.staff.includes(who)) sway.delete(who);
  guests(
    game.guests,
    (g) => g.look % M.GUEST_KINDS,
    (g, m) => {
      walkPose(g, m, dt);
      if (g.state === 'eat') {
        m.position.y = 0.2 + Math.abs(Math.sin(app.clock * 5 + g.look)) * 0.03;
        const t = TABLES[g.table];
        put(plates, t.x + (g.seat ? 0.28 : -0.28), 0.82, t.z, g.look, 0, 0.95);
      } else if (g.got && g.state !== 'line') put(boxes, g.x + Math.sin(g.a) * 0.4, 0.7, g.z + Math.cos(g.a) * 0.4, g.a);
      for (let i = 0; i < (g.state === 'line' ? g.got : 0); i++) put(boxes, g.x, 0.75 + i * 0.12, g.z - 0.4);
    },
  );
  cars(
    game.cars,
    (c) => c.look % M.CARS.length,
    (c, m) => {
      m.position.set(LANE, Math.abs(Math.sin(app.clock * 17 + c.look)) * 0.02, c.z);
      m.rotation.x = clamp(c.v * 0.004, 0, 0.04);
    },
  );
  // Orders of the first guest and the first car
  const line0 = game.guests.find((g) => g.state === 'line'),
    car0 = game.cars.find((c) => !c.served);
  [
    [line0, line0?.x, 2.25, line0?.z],
    [car0, LANE, 2.6, car0?.z],
  ].forEach(([who, x, y, z], i) => {
    const show = !!who && (who.first || i === 0) && z < 9;
    wants[i].m.visible = show && app.mode === 'play';
    if (!show) return;
    wants[i].art.set(who.want - who.got);
    wants[i].m.position.set(x, y + Math.sin(app.clock * 4) * 0.05, z);
  });
  // Boxes in the ovens, on the counter and at the window
  game.ovens.forEach((o, i) => {
    if (i && !game.has('oven2')) return;
    for (let k = 0; k < o.n; k++) put(boxes, o.x + (k % 2 ? 0.31 : -0.31), 1.08 + Math.floor(k / 2) * 0.12, o.z + 0.72, (k % 5) * 0.03);
    fires[i].scale.set(1, 1 + Math.sin(app.clock * 11 + i) * 0.05, 1);
  });
  for (let k = 0; k < game.counter.n; k++) put(boxes, COUNTER.x - 1.15 + (k % 3) * 0.66, 0.98 + Math.floor(k / 3) * 0.12, COUNTER.z, (k % 4) * 0.03);
  if (game.has('drive')) for (let k = 0; k < game.drive.n; k++) put(boxes, WINDOW.x + 0.3, 1 + Math.floor(k / 2) * 0.12, WINDOW.z + (k % 2 ? 0.34 : -0.34), (k % 4) * 0.03);
  for (const t of game.tables) for (let k = 0; k < t.trash; k++) put(waste, t.x + Math.sin(k * 2.4) * 0.22, 0.85 + k * 0.09, t.z + Math.cos(k * 2.4) * 0.2, k * 1.7);
  for (const m of game.piles) {
    const n = Math.min(48, Math.ceil(m.n / Math.max(2, game.price / 2)));
    for (let k = 0; k < n; k++) put(bills, m.x + ((k % 6) % 2 ? 0.25 : -0.25), 0.06 + Math.floor(k / 6) * 0.1, m.z + (Math.floor((k % 6) / 2) - 1) * 0.31);
  }
  drawFlights(dt);
  for (const m of [boxes, waste, bills, plates]) {
    m.count = counts.get(m) || 0;
    m.instanceMatrix.needsUpdate = true;
  }

  // Pads
  const list = app.mode === 'play' ? game.offers() : [];
  pads.forEach(({ m, art }, i) => {
    const o = list[i];
    m.visible = !!o;
    if (!o) return;
    const left = game.left(o),
      on = game.on === o.id;
    m.position.x = o.x;
    m.position.z = o.z;
    m.scale.setScalar(on ? 1.1 : 1 + Math.max(0, Math.sin(app.clock * 4 + i)) * (game.cash >= left ? 0.07 : 0));
    art.set(o.name, money(left), Math.round((1 - left / costOf(o, game.shop)) * 40) / 40, game.cash >= left || on);
  });
  if (grow) {
    // Something new springs up from the floor.
    grow.t += dt * 2.6;
    const i = grow.item,
      m = i.startsWith('table') ? tables[i.slice(5) - 1] : i === 'oven2' ? ovens[1] : i === 'drive' ? hatch : null,
      k = Math.min(1, grow.t);
    m?.scale.setScalar(k < 1 ? Math.max(0.01, 1 + 2.2 * (k - 1) ** 3 + 1.2 * (k - 1) ** 2) : 1);
    if (k >= 1) grow = null;
  }
  const tip = app.mode === 'play' && !app.paused ? lesson() : null,
    text = tip ? tip[2] : '';
  guide.visible = !!tip;
  if (tip) {
    guide.position.set(tip[0], 2.1 + Math.abs(Math.sin(app.clock * 5)) * 0.35, tip[1]);
    guide.rotation.y = app.clock * 3;
  }
  if ($('tip').textContent !== text) $('tip').textContent = text;

  // The camera follows the chef, but stays over the shop.
  const title = app.mode === 'start',
    d = title ? far * 1.25 : far,
    // At the window it looks out at the cars.
    out = game.has('drive') && p.z < 0 ? Math.max(0, p.x - 2) * 1.3 : 0,
    tx = title ? Math.sin(app.clock * 0.3) * 0.7 : clamp(p.x * 0.9, -3, 3.8) + out,
    tz = title ? -1.6 : clamp(p.z, -5.2, 5.2);
  eye.x = lerp(eye.x, tx, chase(real, 6));
  eye.z = lerp(eye.z, tz, chase(real, 6));
  camera.position.set(eye.x, d * 0.77, eye.z + d * 0.62 + 0.4);
  camera.up.copy(up);
  camera.lookAt(eye.x, 0, eye.z + 0.2);
  camera.updateMatrixWorld();
  app.sunAt(eye.x, 0, eye.z - 1);
};
app.state = () => ({ shop: game.shop, cash: game.cash, carry: game.player.n, holds: game.player.holds, bought: game.bought.size, served: game.served, over: game.done, x: game.player.x, z: game.player.z, boost: game.boost, staff: game.staff.length, capacity: game.capacity() });
Object.assign(debug, {
  game,
  /** Opens a shop with the first n things bought. */
  go(shop, n = 0, cash = 0) {
    Object.assign(app.save, { shop, cash, floor: 0, bought: PLAN.slice(0, n).map((p) => p.id), paid: {} });
    mind = {};
    load();
    app.begin();
  },
  /** Art for the store: the chef with a tall stack, an oven, guests, a car, cash, pizza. */
  art(size) {
    const one = (g) => new THREE.Mesh(g, mat),
      cook = new THREE.Group(),
      t = M.PLACES[0];
    cook.add(one(bodies.chef[1]));
    for (let i = 0; i < 4; i++) {
      const b = one(M.pizzaBox());
      b.position.set(Math.sin(i * 0.7) * 0.03 + i * i * 0.004, 0.6 + i * 0.12, 0.5);
      b.rotation.y = (i % 3) * 0.08 - 0.08;
      b.scale.setScalar(1.05);
      cook.add(b);
    }
    const stove = new THREE.Group();
    stove.add(one(M.oven(t)), new THREE.Mesh(M.fire(), fires[0].material));
    const pay = new THREE.Group();
    for (let i = 0; i < 18; i++) {
      const b = one(M.bills());
      b.position.set((i % 2 ? 0.25 : -0.25), Math.floor(i / 6) * 0.1, (Math.floor((i % 6) / 2) - 1) * 0.31);
      pay.add(b);
    }
    const [chefPic, ovenPic, cashPic, pizzaPic, carPic, ...people] = snapshot(
      app,
      [
        { object: cook, y: 0.88, tall: 1.95, tip: 0.32, turn: -0.4 },
        { object: stove, y: 1.25, tall: 3.5, tip: 0.25, turn: 0.2 },
        { object: pay, y: 0.1, tall: 1.4, tip: 0.6, turn: 0.6 },
        { object: one(M.pizza()), y: 0, tall: 0.75, tip: 0.85 },
        { object: one(M.car(0)), y: 0.8, tall: 3.6, tip: 0.35, turn: 3.7 },
        ...[1, 0, 5].map((i) => ({ object: one(M.guest(i)), y: 0.75, tall: 1.8, tip: 0.12, turn: 0.3 })),
      ],
      size,
    );
    return { chef: chefPic, oven: ovenPic, cash: cashPic, pizza: pizzaPic, car: carPic, people };
  },
});
app.run(debug);
