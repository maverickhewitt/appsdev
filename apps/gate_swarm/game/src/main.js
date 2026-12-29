import * as THREE from 'three';
import { $, PARTY, buzz, chase, clamp, createApp, fade, lerp, money, rnd, send, snapshot, vinyl, words } from './kit.js';
import { CROWD, Clash, LONG, UPGRADES, WIDE, bot, coinsFor, priceOf, shotsPerSecond } from './core.js';
import * as M from './models.js';
import { play } from './sound.js';

const app = createApp({
  name: 'GateSwarm',
  key: 'gate_swarm',
  defaults: { stage: 1, coins: 0, tries: 0, rate: 0, power: 0, champion: 0, squads: [0], squad: 0, cannons: [0], cannon: 0 },
  sky: '#9fe0ff',
  fov: 46,
  far: 130,
  shadow: 19,
  tint: '#dff0ff',
});
const { scene, camera, mesh, mat } = app,
  debug = { bot: false },
  MAX_RATE = 25;
app.sun.offset.set(-9, 22, 9);

// ---------------------------------------------------------------- the arena
let game = new Clash(app.save.stage),
  won = 0,
  paid = false,
  ending = 0,
  kick = 0,
  hurt = 0,
  thump = 0,
  heroes = 0,
  bam = 0,
  world = -1;
const boost = { mega: false, turbo: false },
  lane = mesh(M.lane(M.ARENAS[0])),
  tower = mesh(M.castle(M.ARENAS[0].tower)),
  cannon = mesh(M.CANNONS[0].make()),
  gates = new THREE.Group(),
  clouds = new THREE.InstancedMesh(M.cloud(), new THREE.MeshStandardMaterial({ roughness: 1, emissive: '#ffffff', emissiveIntensity: 0.25 }), 46);
lane.castShadow = false;
tower.position.z = -LONG - 0.9;
scene.add(gates, clouds);
const T = new THREE.Object3D();
for (let i = 0; i < 46; i++) {
  const side = i % 2 ? 1 : -1;
  T.position.set(side * rnd(4, 24), rnd(-13, -6), rnd(8, -70));
  T.scale.setScalar(rnd(1.2, 3));
  T.updateMatrix();
  clouds.setMatrixAt(i, T.matrix);
}
const people = (geometry, max, material = vinyl({ roughness: 0.28, envMapIntensity: 0.6 })) => {
  const m = new THREE.InstancedMesh(geometry, material, max);
  m.castShadow = m.receiveShadow = true;
  m.frustumCulled = false;
  m.count = 0;
  scene.add(m);
  return m;
};
const squad = people(M.SQUADS[0].make(), CROWD + 40),
  champs = people(M.fine(M.champion), 12, vinyl({ roughness: 0.2, metalness: 0.35, envMapIntensity: 1 })),
  rivals = people(M.rival(), 160),
  brutes = people(M.fine(M.brute), 12);

// ---------------------------------------------------------------- gates
const label = (g) => ({ x: '×', '+': '+', '-': '−', '/': '÷' })[g.op] + (g.op === '-' ? g.left : g.n),
  isGood = (g) => g.op === 'x' || g.op === '+';
const signs = new Map();
const sign = (text) => signs.get(text) || signs.set(text, words(text, { size: 104, w: 256, h: 150, ink: '#1f2a5c' })).get(text);
function addGate(g) {
  const o = new THREE.Group(),
    good = isGood(g),
    glass = new THREE.Mesh(
      new THREE.PlaneGeometry(g.w - 0.1, 1.6),
      new THREE.MeshStandardMaterial({ color: good ? '#38b6ff' : '#ff4d62', transparent: true, opacity: 0.52, roughness: 0.1, side: THREE.DoubleSide, depthWrite: false, emissive: good ? '#1580ff' : '#ff1f3f', emissiveIntensity: 0.35 }),
    ),
    text = new THREE.Mesh(new THREE.PlaneGeometry(2.05, 1.2), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false }));
  glass.position.y = 1.13;
  text.position.set(0, 1.15, 0.12);
  text.scale.setScalar(Math.min(1.15, g.w / 2.1));
  const posts = mesh(M.frame(g.w, good), mat, o);
  o.add(glass, text);
  o.position.z = -g.z;
  o.user = { g, glass, text, posts, pulse: 0, shown: '' };
  gates.add(o);
}
function drawGates(dt) {
  for (const o of gates.children) {
    if (!o.user) continue;
    const { g, glass, text } = o.user,
      now = label(g),
      rest = g.op === '+' && g.wait > 0;
    o.position.x = game.gateX(g);
    if (now !== o.user.shown) {
      o.user.shown = now;
      text.material.map = sign(now);
      text.material.needsUpdate = true;
    }
    o.user.pulse = Math.max(0, o.user.pulse - dt * 5);
    o.scale.set(1 + o.user.pulse * 0.07, 1 + o.user.pulse * 0.16, 1);
    // A used + gate is pale until it is full again.
    glass.material.opacity = rest ? 0.14 : 0.52 + o.user.pulse * 0.25;
    text.material.opacity = rest ? 0.4 : 1;
    if (g.op === '-' && g.left <= 0) o.visible = false;
  }
}
const spinners = [];

// ---------------------------------------------------------------- stages
function dress() {
  squad.geometry = M.SQUADS[app.save.squad].make();
  cannon.geometry = M.CANNONS[app.save.cannon].make();
}
const arenaOf = (stage) => Math.floor((stage - 1) / 5) % M.ARENAS.length;
function load(options = {}) {
  const { stage, rate, power, champion, tries } = app.save;
  game = new Clash(stage, { rate, power, champion, tries, ...options });
  debug.game = game;
  ending = kick = hurt = heroes = 0;
  for (const o of [...gates.children]) {
    gates.remove(o);
    o.traverse((m) => m.geometry?.dispose());
  }
  game.gates.forEach(addGate);
  spinners.length = 0;
  for (const b of game.bumpers) {
    const m = mesh(M.paddle(b.size), mat, gates);
    m.position.set(b.x, 0, -b.z);
    spinners.push([m, b]);
  }
  const at = arenaOf(stage),
    arena = M.ARENAS[at];
  if (at !== world) {
    world = at;
    lane.geometry = M.lane(arena);
    tower.geometry = M.castle(arena.tower);
    scene.background?.dispose?.();
    scene.background = fade(...arena.sky);
    scene.fog = new THREE.Fog(arena.sky[1], 42, 110);
    document.body.style.background = arena.sky[1];
  }
  tower.position.y = 0;
  tower.rotation.z = 0;
  tower.scale.setScalar(1);
  tower.visible = true;
  dress();
}
app.loaded = load;
app.start = () => {
  load(boost);
  boost.mega = boost.turbo = false;
  paid = false;
  app.mode = 'play';
  if (game.spec.boss) app.banner('Big tower!', 'hard', 'extra coins');
  else if (game.stage % 5 === 1 && game.stage > 1) app.banner(M.ARENAS[world].name, 'gold', 'new arena!');
};

let budget = 0;
const burst = (x, y, z, n, colors, power, more) => {
  if (budget <= 0) return;
  budget -= n;
  app.bits.burst(x, y, -z, n, colors, power, more);
};
const mine = () => M.SQUADS[app.save.squad].color;
function event(e) {
  if (e.type === 'shot') {
    kick = 1;
    play.shot();
  }
  if (e.type === 'gate') {
    const o = gates.children.find((c) => c.user?.g === e.gate);
    if (o) o.user.pulse = 1;
    isGood(e.gate) ? play.gate() : play.bad();
    if (!isGood(e.gate)) burst(e.x, 0.5, e.gate.z, 2, [mine()], 2);
  }
  if (e.type === 'clash') {
    play.clash();
    burst(e.x, 0.4, e.z, e.big ? 5 : 2, [M.RIVAL, mine()], 2.6);
    if (e.big) app.shake = Math.max(app.shake, 0.25);
  }
  if (e.type === 'fell') burst(e.x, 0.2, e.z, 2, [mine()], 2);
  if (e.type === 'bump') play.bump();
  if (e.type === 'broken') {
    app.pop('Broken!', game.gateX(e.gate), 1.6, -e.gate.z);
    app.chips.burst(game.gateX(e.gate), 1, -e.gate.z, 14, ['#ff4d62', '#ffffff'], 4);
  }
  if (e.type === 'hit') {
    thump = 1;
    play.hit();
    burst(e.x, 0.9, LONG - 0.2, e.big ? 12 : 2, [mine(), '#ffffff'], e.big ? 5 : 3);
    if (e.big) {
      app.shake = 1.5;
      buzz(true);
      if (app.clock - bam > 0.8) app.pop('Bam!', e.x, 3, -LONG, 'big');
      bam = app.clock;
    }
  }
  if (e.type === 'charged') {
    play.charged();
    buzz(false);
  }
  if (e.type === 'champion') {
    play.champion();
    buzz(true);
    app.shake = 0.8;
    if (heroes++ < 1) app.banner('Champion!', 'gold');
    else app.pop('Champion!', e.x, 2.6, -3, 'big');
    app.chips.burst(e.x, 1, -1, 16, ['#ffc21f', '#ffffff'], 4);
  }
  if (e.type === 'hurt') {
    hurt = 1;
    play.hurt();
    buzz(true);
    app.shake = Math.max(app.shake, 0.8);
    burst(e.x, 0.5, 0.5, 5, [M.RIVAL], 3.4);
  }
  if (e.type === 'won') {
    won = coinsFor(game);
    app.save.coins += won;
    app.save.stage++;
    app.save.tries = 0;
    finish('party', 1.7);
    play.won();
    app.shake = 2.6;
    app.banner('Tower down!', 'gold');
    for (const x of [-2.4, 0, 2.4]) app.chips.burst(x, 4, -LONG, 26, PARTY, 7.5, { size: 2.4, life: 2 });
  }
  if (e.type === 'lost') {
    won = coinsFor(game);
    app.save.coins += won;
    app.save.tries++;
    finish('lost', 1.1);
    play.lost();
    app.shake = 2;
  }
}
function finish(mode, wait) {
  app.store();
  buzz(true);
  app.mode = mode;
  app.refresh();
  ending = wait;
  send('over');
}

// ---------------------------------------------------------------- screens
const offerOf = () => (app.save.stage % 2 ? 'turbo' : 'mega');
app.show = () => {
  const s = app.save;
  $('coin-n').textContent = money(s.coins);
  $('where').textContent = `Stage ${s.stage}: ${M.ARENAS[arenaOf(s.stage)].name}`;
  $('level-n').textContent = `Stage ${game.stage}`;
  const ready = boost.mega ? 'Champion ready!' : boost.turbo ? 'Turbo cannon ready!' : '';
  $('offer').hidden = !ready && !app.rewarded;
  $('offer').disabled = !!ready;
  $('offer').textContent = ready || (offerOf() === 'turbo' ? 'Watch ad: turbo cannon' : 'Watch ad: start with Champion');
  $('triple').hidden = !app.rewarded || paid;
  $('mega').hidden = !app.rewarded && !boost.mega;
  $('mega').disabled = boost.mega;
  $('mega').textContent = boost.mega ? 'Champion ready!' : 'Watch ad: start with Champion';
  $('w-title').textContent = `Stage ${game.stage} won!`;
  $('w-text').textContent = `Biggest crowd: ${game.most}`;
  $('w-coins').textContent = `+${won}`;
  $('o-text').textContent = `The tower had ${money(Math.ceil(game.tower))} left. You get ${won} coins.`;
  if (['won', 'over', 'shop'].includes(app.mode)) upgrades();
  if (app.mode === 'shop') styles();
};
const coin = (n) => `<i class="coin"></i> ${money(n)}`;
function upgrades() {
  for (const box of document.querySelectorAll('.ups'))
    box.replaceChildren(
      ...Object.keys(UPGRADES).map((kind) => {
        const el = document.createElement('button'),
          level = app.save[kind],
          price = priceOf(kind, level),
          full = kind === 'rate' && level >= MAX_RATE;
        el.className = 'item';
        el.dataset.kind = kind;
        el.innerHTML = `<span>${UPGRADES[kind].name}</span><small>Level ${level + 1}</small><span>${full ? 'Max' : coin(price)}</span>`;
        el.disabled = full || app.save.coins < price;
        el.onclick = () => {
          app.save.coins -= price;
          app.save[kind]++;
          app.store();
          play.buy();
          app.refresh();
        };
        return el;
      }),
    );
}
let faces = null,
  from = 'start';
function styles() {
  faces ??= {
    squad: snapshot(app, M.SQUADS.map((s) => ({ object: new THREE.Mesh(M.fine(s.make), mat), y: 0.5, tall: 1.1, tip: 0.2, turn: 0.4 })), 128),
    cannon: snapshot(app, M.CANNONS.map((s) => ({ object: new THREE.Mesh(s.make(), mat), y: 0.7, tall: 2.6, tip: 0.35, turn: 2.3 })), 128),
  };
  for (const [kind, list] of [
    ['squad', M.SQUADS],
    ['cannon', M.CANNONS],
  ]) {
    const own = app.save[`${kind}s`];
    $(`${kind}s`).replaceChildren(
      ...list.map((o, i) => {
        const el = document.createElement('button'),
          has = own.includes(i),
          img = new Image();
        img.src = faces[kind][i];
        img.alt = o.name;
        el.className = `item ${app.save[kind] === i ? 'used' : has ? '' : 'locked'}`;
        el.innerHTML = `<span>${has ? o.name : coin(o.price)}</span>`;
        el.prepend(img);
        el.disabled = !has && app.save.coins < o.price;
        el.onclick = () => {
          if (!has) {
            app.save.coins -= o.price;
            own.push(i);
          }
          app.save[kind] = i;
          app.store();
          play.buy();
          dress();
          app.refresh();
        };
        return el;
      }),
    );
  }
}
app.btn('to-shop', () => {
  from = app.mode;
  app.go('shop');
});
app.btn('shop-done', () => app.go(from));
app.btn('next', app.again);
app.btn('again', app.again);
app.btn('restart', app.begin);
app.btn('triple', () => send('reward', { kind: 'triple' }));
app.btn('mega', () => send('reward', { kind: 'mega' }));
app.btn('offer', () => send('reward', { kind: offerOf() }));
app.reward = (kind) => {
  if (kind === 'triple' && app.mode === 'won' && !paid) {
    paid = true;
    app.save.coins += won * 2;
    won *= 3;
    app.store();
    play.buy();
  }
  if (kind in boost) boost[kind] = true;
};

// ---------------------------------------------------------------- controls
let finger = null;
const press = (down) => {
  const was = game.hold;
  game.hold = down;
  if (was && !down) game.launch();
};
addEventListener('pointerdown', (e) => {
  if (app.mode !== 'play' || app.paused || finger || e.target.closest('button')) return;
  finger = { id: e.pointerId, x: e.clientX, aim: game.aim };
  press(true);
});
addEventListener('pointermove', (e) => {
  if (finger?.id !== e.pointerId) return;
  // The cannon keeps its place under the finger, wherever the finger went down.
  game.aim = clamp(finger.aim + ((e.clientX - finger.x) / Math.min(innerWidth, 520)) * 7.4, -WIDE + 0.3, WIDE - 0.3);
  if (Math.abs(game.aim) >= WIDE - 0.31) finger = { id: e.pointerId, x: e.clientX, aim: game.aim };
});
for (const name of ['pointerup', 'pointercancel'])
  addEventListener(name, (e) => {
    if (finger?.id !== e.pointerId) return;
    finger = null;
    if (!app.paused) press(false);
  });
addEventListener('blur', () => {
  finger = null;
  game.hold = false;
});
const keys = {};
addEventListener('keydown', (e) => {
  if (!e.repeat) keys[e.code] = true;
  if (e.code === 'Space' && !e.repeat && app.mode === 'play' && !app.paused) press(true);
});
addEventListener('keyup', (e) => {
  keys[e.code] = false;
  if (e.code === 'Space' && !app.paused) press(false);
});

// ---------------------------------------------------------------- every frame
const put = (list, big, m, toward, scale) => {
  let n = 0;
  const max = m.instanceMatrix.count;
  for (const u of list) {
    if (u.big !== big || n >= max) continue;
    const step = Math.sin(u.hop + game.time * (big ? 8 : 13)),
      grow = u.born === undefined ? 1 : Math.min(1, 0.35 + (game.time - u.born) * 5),
      size = scale * grow;
    T.position.set(u.x, Math.abs(step) * (big ? 0.2 : 0.17), -u.z);
    T.rotation.set(toward ? 0.12 : -0.12, toward ? 0 : Math.PI, step * 0.13);
    T.scale.set(size, size * (1 + 0.08 * Math.abs(step)), size);
    T.updateMatrix();
    m.setMatrixAt(n++, T.matrix);
  }
  m.count = n;
  m.instanceMatrix.needsUpdate = true;
};
let back = 14,
  shownTower = 0;
app.resize = (w, h) => {
  // The whole lane fits across at the cannon.
  back = clamp(3.75 / (Math.tan((camera.fov * Math.PI) / 360) * (w / h)), 11, 24);
};
app.step = (dt, real) => {
  budget = 26;
  if (app.mode === 'play') {
    if (debug.bot) {
      game.aim = bot(game);
      game.hold = true;
      if (game.charge >= 1) game.launch();
    } else if (keys.ArrowLeft || keys.ArrowRight) game.aim = clamp(game.aim + ((keys.ArrowRight ? 1 : 0) - (keys.ArrowLeft ? 1 : 0)) * dt * 7, -WIDE + 0.3, WIDE - 0.3);
    game.update(dt);
    for (const e of game.events.splice(0)) event(e);
  } else {
    // The title and the end keep moving, but nothing counts any more.
    if (app.mode !== 'party' && app.mode !== 'lost') game.time += dt;
    for (const [, b] of spinners) b.angle += b.spin * dt;
    for (const u of game.squad) if (app.mode === 'party') u.hop += dt * 13;
    if (ending > 0 && (ending -= real) <= 0) app.go(app.mode === 'party' ? 'won' : 'over');
  }
  kick = Math.max(0, kick - dt * 9);
  thump = Math.max(0, thump - dt * 7);
  hurt = Math.max(0, hurt - dt * 3);
  put(game.squad, false, squad, false, 1);
  put(game.squad, true, champs, false, 2.5 + Math.min(1, app.save.champion * 0.05));
  put(game.rivals, false, rivals, true, 1);
  put(game.rivals, true, brutes, true, 2.3);
  drawGates(dt);
  for (const [m, b] of spinners) m.rotation.y = b.angle;
  cannon.position.set(game.x, 0, 0.35 + kick * 0.16);
  cannon.rotation.y = clamp((game.x - game.aim) * 0.25, -0.35, 0.35);
  cannon.scale.set(1 + kick * 0.05, 1 + kick * 0.05, 1 - kick * 0.07);
  if (game.over === 'won') {
    tower.position.y = Math.max(-9, tower.position.y - dt * 6);
    tower.rotation.z = Math.sin(app.clock * 40) * 0.02;
    tower.visible = tower.position.y > -8.9;
    if (tower.visible) app.bits.burst(rnd(-3, 3), 0.3, -LONG, 2, ['#ffffff', '#ffe0d0'], 3, { size: 3 });
  } else tower.scale.set(1 + thump * 0.025, 1 - thump * 0.02, 1 + thump * 0.025);
  clouds.position.x = Math.sin(app.clock * 0.05) * 3;
  const title = app.mode === 'start';
  camera.position.set(lerp(camera.position.x, title ? 0 : game.x * 0.22, chase(real, 5)), back * 0.68, back * 0.78 - 1.4);
  camera.lookAt(camera.position.x * 0.6, 0, -back * 0.68);
  camera.updateMatrixWorld();
  app.sunAt(0, 0, -15);
  if (app.mode === 'play') {
    const place = (id, x, y, z) => {
      const [px, py] = app.toScreen(x, y, z);
      $(id).style.left = `${clamp(px, 40, innerWidth - 40)}px`;
      $(id).style.top = `${Math.max(90, py)}px`;
    };
    place('tower', 0, 2.8, -LONG + 0.4);
    place('crowd', game.x, 2, 0.3);
    shownTower = Math.ceil(game.tower);
    $('tower').textContent = money(shownTower);
    $('tower').classList.toggle('hit', thump > 0.4);
    $('crowd').textContent = game.squad.length > 9 ? `${game.squad.length}` : '';
    $('base-n').textContent = game.base;
    $('base').classList.toggle('hurt', hurt > 0.2);
    $('charged').style.width = `${game.charge * 100}%`;
    $('charge').classList.toggle('full', game.charge >= 1);
    $('charge-n').textContent = game.charge >= 1 ? 'Let go: Champion!' : 'Champion';
    const tip = game.stage < 3 && (game.time < 5 ? 'Hold and slide!' : game.stage === 1 && game.time < 10 ? 'Shoot through the blue gates' : '');
    if ($('tip').textContent !== (tip || '')) $('tip').textContent = tip || '';
  }
};
app.state = () => ({ stage: game.stage, crowd: game.squad.length, rivals: game.rivals.length, tower: game.tower, base: game.base, over: game.over, charge: game.charge, rate: game.rate, x: game.x, normal: shotsPerSecond(app.save.rate) });
Object.assign(debug, {
  game,
  go(stage) {
    app.save.stage = stage;
    app.begin();
  },
  /** Art for the store: the runners, a crowd, the champion, a cannon, a gate. */
  art(size) {
    const crowd = new THREE.Group();
    for (let r = 0; r < 4; r++)
      for (let i = 0; i <= r + 1; i++) {
        const m = new THREE.Mesh(M.fine(M.SQUADS[0].make), squad.material);
        m.position.set((i - (r + 1) / 2) * 0.5, (r + i) % 2 ? 0.12 : 0, -r * 0.45);
        m.rotation.z = ((i * 7 + r * 3) % 5) * 0.05 - 0.1;
        crowd.add(m);
      }
    const gate = new THREE.Group(),
      g = { op: 'x', n: 3, w: 2.6 };
    gate.add(new THREE.Mesh(M.frame(g.w, true), mat), new THREE.Mesh(new THREE.PlaneGeometry(2.5, 1.6), new THREE.MeshBasicMaterial({ color: '#4fc0ff' })), new THREE.Mesh(new THREE.PlaneGeometry(2.3, 1.35), new THREE.MeshBasicMaterial({ map: sign('×3'), transparent: true })));
    gate.children[1].position.y = 1.13;
    gate.children[2].position.set(0, 1.15, 0.1);
    const [many, champ, gun, door, ...all] = snapshot(
      app,
      [
        { object: crowd, y: 0.35, tall: 2.9, tip: 0.35 },
        { object: new THREE.Mesh(M.fine(M.champion), champs.material), y: 0.45, tall: 1.2, tip: 0.12, turn: 0.25 },
        { object: new THREE.Mesh(M.CANNONS[0].make(), mat), y: 0.7, tall: 2.6, tip: 0.3, turn: 2.5 },
        { object: gate, y: 1.1, tall: 3.1, tip: 0.05, turn: -0.2 },
        ...M.SQUADS.map((s) => ({ object: new THREE.Mesh(M.fine(s.make), squad.material), y: 0.5, tall: 1.2, tip: 0.15, turn: 0.3 })),
        { object: new THREE.Mesh(M.fine(M.rival), rivals.material), y: 0.45, tall: 1.1, tip: 0.15, turn: -0.4 },
      ],
      size,
    );
    return { many, champ, gun, door, all };
  },
});
app.run(debug);
