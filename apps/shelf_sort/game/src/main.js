import * as THREE from 'three';
import { $, PARTY, buzz, chase, clamp, createApp, ease, fade, lerp, merge, money, rnd, send, snapshot, vinyl } from './kit.js';
import { AISLES, Game, TYPES, aisleOf, bot, coinsFor } from './core.js';
import * as M from './models.js';
import { play } from './sound.js';

const COST = { magnet: 90, shuffle: 50, freeze: 50, time: 100 };
const app = createApp({
  name: 'ShelfSort',
  key: 'shelf_sort',
  defaults: { level: 1, coins: 80, magnet: 2, shuffle: 2, freeze: 2 },
  sky: '#bfebd8',
  fov: 26,
  shadow: 9,
  tint: '#fff0dc',
});
const { scene, camera, mesh, mat } = app,
  debug = { bot: false };
app.sun.offset.set(-4, 8, 12);

// ---------------------------------------------------------------- the store
const game = new Game(app.save.level),
  { CELL } = M,
  store = new THREE.Group(),
  /** Goods in the second row are in the shade of the shelf. */
  dim = vinyl({ color: '#8f86a8', roughness: 0.6, envMapIntensity: 0.25 }),
  SIZE = 1.14,
  goods = TYPES.map((t) => merge(M.GOODS[t]()));
let views = new Map(),
  earned = 0,
  doubled = false,
  ending = 0,
  idle = 0,
  tick = 0;
scene.add(store);
const pos = (shelf) => {
  const { cols, rows } = game.spec;
  return [((shelf % cols) - (cols - 1) / 2) * (CELL.w + 0.04), (rows - 1 - Math.floor(shelf / cols)) * CELL.h];
};
const spot = (shelf, slot, row) => {
  const [x, y] = pos(shelf);
  return [x + (slot - 1) * CELL.slot, y + (row ? 0.1 : 0), row ? CELL.back + 0.12 : 0.04];
};
/** Gives every thing a place to go to. */
function arrange() {
  const seen = new Set();
  game.shelves.forEach((rows, i) =>
    rows.forEach((row, r) =>
      row.forEach((item, slot) => {
        if (!item) return;
        const v = views.get(item);
        seen.add(item);
        v.goal = spot(i, slot, Math.min(r, 1));
        v.row = r;
        v.m.visible = r < 2;
      }),
    ),
  );
  return seen;
}
function load() {
  game.load(app.save.level);
  for (const v of views.values()) scene.remove(v.m);
  views = new Map();
  leaving.length = 0;
  held = null;
  store.children.forEach((m) => m.userData.own && m.geometry.dispose());
  store.clear();
  const aisle = aisleOf(game.level),
    look = M.LOOKS[aisle],
    { cols, rows } = game.spec,
    one = M.shelf(look),
    w = cols * (CELL.w + 0.04) + 0.1;
  scene.background?.dispose?.();
  scene.background = fade(...look.sky);
  document.body.style.background = look.sky[1];
  app.sun.color.set(aisle === 3 ? '#ffe0c4' : '#fff0dc');
  app.sun.intensity = aisle === 3 ? 1.6 : 1.35;
  game.shelves.forEach((_, i) => mesh(one, mat, store).position.set(...pos(i), 0));
  const top = mesh(M.roof(w + 0.3, look), mat, store);
  top.position.set(0, rows * CELL.h - 0.02, 0);
  top.userData.own = true;
  const ground = mesh(new THREE.BoxGeometry(60, 0.4, 14), new THREE.MeshStandardMaterial({ color: look.floor, roughness: 0.9, envMapIntensity: 0.2 }), store);
  ground.position.set(0, -0.62, 2);
  const foot = mesh(M.plinth(w, look), mat, store);
  foot.position.set(0, -0.28, -0.3);
  foot.userData.own = true;
  if (aisle === 3) for (const k of [-1.5, -0.5, 0.5, 1.5]) mesh(M.lantern(), mat, store).position.set((k * w) / 3.4, rows * CELL.h + 1.5 - Math.abs(k) * 0.12, 0.2);
  else for (const k of [-1, 1]) mesh(M.plant(), mat, store).position.set(k * (w / 2 + 0.75), -0.42, 0.7);
  for (const item of game.items) {
    const m = mesh(goods[item.type], mat, scene);
    views.set(item, { item, m, goal: [0, 0, 0], row: 0, pop: 0, delay: 0 });
  }
  arrange();
  for (const v of views.values()) {
    m3(v.m, v.goal);
    v.pop = rnd(0, 0.4);
  }
  app.fit();
}
const m3 = (m, [x, y, z]) => m.position.set(x, y, z);

// ---------------------------------------------------------------- matched goods hop together and burst
const leaving = [];
function match(e) {
  const list = e.items.map((i) => views.get(i)),
    mid = e.shelf >= 0 ? spot(e.shelf, 1, 0) : [0, (game.spec.rows * CELL.h) / 2 - 0.5, 2.4];
  leaving.push({ list, mid, t: 0, far: e.shelf < 0, points: e.points, combo: e.combo, from: list.map((v) => v.m.position.clone()), done: false });
  list.forEach((v) => {
    v.gone = true;
    v.m.visible = true;
    v.m.material = mat;
  });
}
function drawLeaving(dt) {
  for (let i = leaving.length - 1; i >= 0; i--) {
    const l = leaving[i];
    l.t += dt / (l.far ? 0.6 : 0.36);
    const k = Math.min(1, l.t),
      hop = Math.sin(k * Math.PI) * 0.45;
    l.list.forEach((v, n) => {
      const f = ease(k);
      v.m.position.set(lerp(l.from[n].x, l.mid[0] + (n - 1) * 0.34, f), lerp(l.from[n].y, l.mid[1] + 0.1, f) + hop, lerp(l.from[n].z, l.mid[2] + 0.75, f));
      v.m.rotation.set(0, k * 6.283, 0);
      v.m.scale.setScalar(SIZE + Math.sin(k * Math.PI) * 0.2);
    });
    if (l.t < 1) continue;
    leaving.splice(i, 1);
    l.list.forEach((v) => {
      scene.remove(v.m);
      views.delete(v.item);
    });
    const [x, y, z] = l.mid;
    app.bits.burst(x, y + 0.5, z + 0.8, 16, PARTY, 3, { size: 1.1, life: 0.8 });
    stars.burst(x, y + 0.5, z + 0.9, 9, ['#ffe14d', '#fff6c4'], 3.4, { size: 1, life: 0.9, gravity: 7 });
    play.match(l.combo);
    buzz(l.combo > 2);
    app.pop(`+${l.points}`, x, y + 0.9, z + 1);
    if (l.combo > 1) {
      app.shake = Math.max(app.shake, 0.2 * l.combo);
      app.pop(['', '', 'Double!', 'Triple!', 'Super!', 'Fever!'][l.combo], x, y + 1.7, z + 1, 'big');
    }
  }
}
const stars = M.starBits(scene);

function event(e) {
  if (e.type === 'match') match(e);
  if (e.type === 'move') {
    idle = 0;
    play.put();
    buzz(false);
  }
  if (e.type === 'reveal') play.slide();
  if (e.type === 'help') app.banner('Shopkeeper helps!', 'gold', 'three things less');
  if (e.type === 'timeout') {
    play.late();
    drop();
    app.go('timeout');
    send('over');
  }
  if (e.type === 'won') {
    earned = coinsFor(game);
    doubled = false;
    app.save.coins += earned;
    app.save.level = game.level + 1;
    app.store();
    app.mode = 'party';
    ending = 1.3;
    send('over');
  }
}
const drain = () => {
  for (const e of game.events.splice(0)) event(e);
  arrange();
};

// ---------------------------------------------------------------- screens
/** How the player pays for a helper: one in stock, coins, or an ad. */
const pay = (kind) => (app.save[kind] > 0 ? 'stock' : app.save.coins >= COST[kind] ? 'coins' : app.rewarded ? 'ad' : 'none');
const tag = (kind) => ({ stock: `x${app.save[kind]}`, coins: `${COST[kind]} coins`, ad: 'Watch ad', none: `${COST[kind]} coins` })[pay(kind)];
app.show = () => {
  $('coin-n').textContent = money(app.save.coins);
  $('where').textContent = `Level ${app.save.level}: ${AISLES[aisleOf(app.save.level)].name}`;
  $('level-n').textContent = `Level ${game.level}`;
  $('level').classList.toggle('hard', game.spec.hard);
  for (const kind of ['magnet', 'shuffle', 'freeze']) {
    $(`${kind}-n`).textContent = tag(kind);
    $(kind).disabled = pay(kind) === 'none';
  }
  $('more').hidden = pay('time') === 'none';
  $('more').textContent = app.rewarded ? 'Watch ad: +45 seconds' : `+45 seconds: ${COST.time} coins`;
  $('t-text').textContent = `Only ${game.left} things left to sort.`;
  $('w-title').textContent = ['All tidy!', 'Neat and sweet!', 'Sorted!', 'Spotless shelves!'][game.level % 4];
  $('w-text').textContent = `Level ${game.level} done. Best combo x${game.best}.`;
  $('w-coins').textContent = `+${earned}`;
  $('double').hidden = !app.rewarded || doubled;
};
const NEW = { 3: ['More shelves!', 'look behind the front row'], 11: ['Sweet Bakery', 'a new aisle!'], 21: ['Toy Corner', 'a new aisle!'], 31: ['Night Market', 'a new aisle!'] };
app.loaded = load;
app.start = () => {
  load();
  idle = 0;
  app.mode = 'play';
  if (NEW[game.level]) app.banner(NEW[game.level][0], 'gold', NEW[game.level][1]);
  else if (game.spec.hard) app.banner('Hard level!', 'hard', 'more coins');
};
function use(kind) {
  const ok = kind === 'magnet' ? game.magnet() : kind === 'shuffle' ? game.shuffle() : game.freeze();
  if (!ok) return false;
  play[kind]();
  if (kind === 'freeze') app.banner('Frozen!', '', '15 seconds more');
  drain();
  return true;
}
function helper(kind) {
  const how = pay(kind);
  if (how === 'none' || app.mode !== 'play') return;
  drop();
  if (how === 'ad') return send('reward', { kind });
  if (!use(kind)) return;
  how === 'stock' ? app.save[kind]-- : (app.save.coins -= COST[kind]);
  app.store();
  app.refresh();
}
for (const kind of ['magnet', 'shuffle', 'freeze']) app.btn(kind, () => helper(kind));
app.btn('more', () => {
  if (app.rewarded) return send('reward', { kind: 'time' });
  if (app.save.coins < COST.time || !game.extend()) return;
  app.save.coins -= COST.time;
  app.store();
  app.go('play');
  send('start');
});
app.btn('double', () => send('reward', { kind: 'coins' }));
app.btn('next', app.again);
app.btn('again', app.again);
app.btn('restart', app.begin);
app.reward = (kind) => {
  if (kind === 'coins') {
    if (doubled || !earned || (app.mode !== 'won' && app.mode !== 'party')) return;
    doubled = true;
    app.save.coins += earned;
    earned *= 2;
    app.store();
    play.coin();
  } else if (kind === 'time') {
    if (game.extend()) {
      app.mode = 'play';
      app.hold('+45 seconds!');
    }
  } else if (['magnet', 'shuffle', 'freeze'].includes(kind)) {
    // If the helper cannot be used now, the player keeps it for later.
    if (app.mode !== 'play' || !use(kind)) app.save[kind]++;
    app.store();
    if (app.mode === 'play') app.hold({ magnet: 'Magnet!', shuffle: 'All mixed up!', freeze: 'Time is frozen!' }[kind]);
  }
};

// ---------------------------------------------------------------- dragging
let held = null;
const ray = new THREE.Raycaster(),
  plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), -0.6),
  hit = new THREE.Vector3(),
  ndc = new THREE.Vector2();
const at = (e, z) => {
  plane.constant = -z;
  ray.setFromCamera(ndc.set((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / (innerHeight - app.inset)) * 2), camera);
  return ray.ray.intersectPlane(plane, hit);
};
addEventListener('pointerdown', (e) => {
  if (app.mode !== 'play' || app.paused || held || e.target.closest('button') || !at(e, 0.35)) return;
  let near = 0.85,
    best = null;
  game.shelves.forEach((s, i) =>
    s[0].forEach((item, slot) => {
      if (!item) return;
      const [x, y] = spot(i, slot, 0),
        d = Math.hypot(hit.x - x, (hit.y - y - 0.45) * 0.8);
      if (d < near) [near, best] = [d, item];
    }),
  );
  if (!best) return;
  const v = views.get(best);
  if (!v || v.gone) return;
  held = { v, id: e.pointerId, x: v.m.position.x, y: v.m.position.y, lift: e.pointerType === 'mouse' ? 0 : 0.5, sway: 0 };
  move(e);
  play.lift();
});
function move(e) {
  if (!held || e.pointerId !== held.id || !at(e, 1.5)) return;
  held.x = hit.x;
  held.y = hit.y - 0.45 + held.lift;
}
addEventListener('pointermove', move);
/** The free slot that a held thing would go to. */
function target() {
  if (!held) return null;
  let near = 1.35,
    best = null;
  // Seen from the front, a held thing is over the shelf that the line of sight hits.
  const eye = camera.position,
    k = (eye.z - 0.1) / (eye.z - 1.5),
    x = eye.x + (held.v.m.position.x - eye.x) * k,
    y = eye.y + (held.v.m.position.y - eye.y) * k;
  game.shelves.forEach((s, i) =>
    s[0].forEach((item, slot) => {
      if (item) return;
      const [sx, sy] = spot(i, slot, 0),
        d = Math.hypot((x - sx) * 0.75, y - sy);
      if (d < near) [near, best] = [d, { shelf: i, slot }];
    }),
  );
  return best;
}
function drop() {
  if (!held) return;
  const t = target(),
    { v } = held;
  held = null;
  if (t && game.move(v.item, t.shelf, t.slot)) drain();
  else play.no();
}
for (const name of ['pointerup', 'pointercancel']) addEventListener(name, (e) => held && e.pointerId === held.id && drop());
const ghost = new THREE.Mesh(new THREE.RingGeometry(0.28, 0.4, 28).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.9, depthTest: false }));
ghost.renderOrder = 4;
scene.add(ghost);

// ---------------------------------------------------------------- every frame
const eye = new THREE.Vector3(),
  aim = new THREE.Vector3();
app.resize = (w, h) => {
  // The shelves fill the space between the clock and the helpers.
  const { cols, rows } = game.spec,
    wide = cols * CELL.w + 0.55,
    tall = rows * CELL.h + 1.1,
    t = Math.tan((camera.fov * Math.PI) / 360),
    free = Math.max(0.4, (h - 118 - 92) / h),
    d = Math.max(wide / 2 / (t * (w / h)), tall / 2 / (t * free)) + 0.9,
    mid = (rows * CELL.h) / 2 - 0.1,
    shift = ((118 - 92) / 2 / h) * 2 * t * d;
  eye.set(0, mid + d * 0.13 + shift, d);
  aim.set(0, mid + shift, 0);
};
let think = 0;
app.step = (dt) => {
  if (app.mode === 'play') {
    idle += dt;
    if (debug.bot && (think -= dt) < 0) {
      think = 0.55;
      const m = bot(game);
      if (m) game.move(m.item, m.to, m.into);
    }
    game.update(dt);
    drain();
    const s = Math.ceil(game.time),
      low = s <= 10 && !game.frozen;
    $('time').textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
    $('clock').className = game.frozen ? 'ice' : low ? 'low' : '';
    if (low && s !== tick && app.mode === 'play') play.tick();
    tick = s;
    $('fever').classList.toggle('hot', game.combo > 0);
    $('fever-n').textContent = game.combo >= 5 ? 'Fever x5' : `Combo x${game.combo}`;
    $('fever-bar').style.width = `${(game.chain / 4) * 100}%`;
  } else if (ending > 0 && (ending -= dt) <= 0) {
    app.go('won');
    play.won();
    const h = (game.spec.rows * CELL.h) / 2;
    for (let i = 0; i < 5; i++) setTimeout(() => app.chips.burst(rnd(-2.5, 2.5), h + rnd(-1, 1), 2, 26, PARTY, 5, { size: 1.6, life: 1.4 }), i * 170);
  }
  const quick = chase(dt, 13);
  for (const v of views.values()) {
    if (v.gone) continue;
    const { m } = v;
    if (held?.v === v) {
      const k = chase(dt, 26),
        dx = held.x - m.position.x;
      m.position.x += dx * k;
      m.position.y += (held.y - m.position.y) * k;
      m.position.z += (1.5 - m.position.z) * k;
      held.sway = lerp(held.sway, clamp(-dx * 1.4, -0.5, 0.5), chase(dt, 12));
      m.rotation.set(0.12, 0, held.sway);
      m.scale.setScalar(lerp(m.scale.x, SIZE * 1.15, k));
      m.material = mat;
      continue;
    }
    const [x, y, z] = v.goal,
      was = m.position.z;
    m.position.x += (x - m.position.x) * quick;
    m.position.y += (y - m.position.y) * quick;
    m.position.z += (z - m.position.z) * quick;
    if (was < -0.3 && m.position.z >= -0.3) v.pop = 1;
    v.pop = Math.max(0, v.pop - dt * 3);
    const b = Math.sin(v.pop * Math.PI * 3) * v.pop * 0.18;
    m.scale.set(SIZE - b, SIZE + b, SIZE - b);
    m.rotation.set(0, 0, m.rotation.z * (1 - quick));
    const deep = v.row > 0 && m.position.z < -0.4;
    m.material = deep ? dim : mat;
    m.castShadow = !deep;
  }
  drawLeaving(dt);
  stars.step(dt);
  const t = target();
  ghost.visible = !!t;
  if (t) {
    const [x, y, z] = spot(t.shelf, t.slot, 0);
    ghost.position.set(x, y + 0.02, z);
    ghost.scale.setScalar(1 + Math.sin(app.clock * 9) * 0.07);
  }
  // Shows a good move in the first level, and later after a long rest.
  const hint = app.mode === 'play' && !held && idle > (game.level < 3 ? 1.2 : 16) ? bot(game) : null;
  $('hand').hidden = !hint;
  if (hint) {
    const from = views.get(hint.item)?.goal,
      to = spot(hint.to, hint.into, 0),
      k = ease(clamp(((app.clock * 0.6) % 1) * 1.5 - 0.2, 0, 1));
    if (from) {
      const [px, py] = app.toScreen(lerp(from[0], to[0], k), lerp(from[1], to[1], k) + 0.4, 0.5);
      $('hand').style.left = `${px}px`;
      $('hand').style.top = `${py}px`;
    }
  }
  const tip = app.mode === 'play' && game.level < 4 ? ['Drag things to an empty spot', 'Three of a kind on one shelf!', 'Match fast for a combo'][game.level - 1] : '';
  if ($('tip').textContent !== tip) $('tip').textContent = tip;
  camera.position.copy(eye);
  if (app.mode === 'start') camera.position.x = Math.sin(app.clock * 0.5) * 1.1;
  camera.lookAt(aim);
  camera.updateMatrixWorld();
  app.sunAt(0, aim.y, 0);
};
app.state = () => ({ level: game.level, left: game.left, over: game.over, time: game.time, combo: game.combo, coins: app.save.coins });
Object.assign(debug, {
  game,
  go(level) {
    app.save.level = level;
    app.begin();
  },
  /** Middle of a front slot on the screen. */
  at(shelf, slot) {
    const [x, y, z] = spot(shelf, slot, 0);
    return app.toScreen(x, y + 0.45, z + 0.3);
  },
  next: () => bot(game) && { ...game.find(bot(game).item), to: bot(game).to, into: bot(game).into },
  art(size) {
    const show = (t, turn = 0) => ({ object: new THREE.Mesh(goods[TYPES.indexOf(t)], mat), y: 0.45, tall: 1.35, tip: 0.2, turn }),
      full = new THREE.Group();
    const add = (g, x, y, z) => {
      const m = new THREE.Mesh(g, mat);
      m.position.set(x, y, z);
      full.add(m);
    };
    [0, 1].forEach((r) => add(M.shelf(M.LOOKS[0]), 0, r * CELL.h, 0));
    add(M.roof(CELL.w + 0.3, M.LOOKS[0]), 0, CELL.h * 2, 0);
    ['milk', 'donut', 'plush'].forEach((t, i) => add(goods[TYPES.indexOf(t)], (i - 1) * CELL.slot, CELL.h, 0));
    ['cupcake', 'cupcake', 'cupcake'].forEach((t, i) => add(goods[TYPES.indexOf(t)], (i - 1) * CELL.slot, 0, 0));
    const [shelf, ...items] = snapshot(app, [{ object: full, y: 1.75, tall: 4.9, tip: 0.14 }, ...['donut', 'cupcake', 'milk', 'plush', 'duck', 'boba', 'soda', 'orange', 'honey'].map((t, i) => show(t, (i % 3) * 0.35 - 0.35))], size);
    return { shelf, items };
  },
});
app.run(debug);
