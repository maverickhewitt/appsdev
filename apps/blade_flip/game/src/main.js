import * as THREE from 'three';
import { $, PARTY, buzz, chase, clamp, createApp, fade, lerp, money, rnd, send, snapshot } from './kit.js';
import { KINDS, Run, TIP, coinsFor, plan, themeOf } from './core.js';
import * as M from './models.js';
import { play } from './sound.js';

const app = createApp({
  name: 'BladeFlip',
  key: 'blade_flip',
  defaults: { stage: 1, coins: 0, blades: [0], blade: 0 },
  sky: '#ffd3df',
  fov: 32,
  shadow: 9,
  tint: '#ffe9f2',
});
const { scene, camera, mesh, mat } = app,
  debug = { bot: false };
app.sun.offset.set(-5, 13, 7);

// ---------------------------------------------------------------- the course
let run = new Run(app.save.stage),
  trial = -1,
  earned = 0,
  doubled = false,
  ending = 0,
  freeze = 0,
  zoom = 0,
  far = 14;
const course = new THREE.Group(),
  hero = new THREE.Group(),
  pillar = M.pillar(),
  pieces = [];
let views = [];
const body = mesh(M.blade(0), mat, hero);
scene.add(course, hero, pillar);
const haze = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, transparent: true, opacity: 0.55 }),
  clouds = Array.from({ length: 7 }, () => {
    const m = mesh(M.cloud(), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.85 }), scene);
    m.castShadow = m.receiveShadow = false;
    return m;
  }),
  blocks = Array.from({ length: 10 }, () => {
    const m = mesh(new THREE.BufferGeometry(), haze, scene);
    m.castShadow = m.receiveShadow = false;
    return m;
  });
const wearing = () => (trial >= 0 ? trial : app.save.blade);

function load() {
  run = new Run(app.save.stage);
  debug.run = run;
  course.children.forEach((m) => m.userData.own && m.geometry.dispose());
  course.clear();
  pieces.length = 0;
  ending = freeze = zoom = 0;
  taps = [];
  const look = M.LOOKS[Math.floor((run.stage - 1) / 4) % 4];
  scene.background?.dispose?.();
  scene.background = fade(...look.sky);
  document.body.style.background = look.sky[1];
  for (const t of run.level.tables) {
    const m = mesh(M.table(t, look), mat, course);
    m.position.set(t.x0, t.y, 0);
    m.userData.own = true;
  }
  const spikes = M.mat();
  for (const s of run.level.mats) mesh(spikes, mat, course).position.set((s.x0 + s.x1) / 2, s.y, 0);
  views = run.level.items.map((o) => {
    const m = mesh(M.thing(o.kind), mat, course);
    m.position.set(o.x, o.y, 0);
    m.userData.hop = 0;
    return m;
  });
  pillar.position.set(run.level.goal, 0, 0);
  const far = look.far.map((c) => M.tower(c));
  blocks.forEach((b, i) => (b.geometry = far[i % 2]));
  body.geometry = M.blade(wearing());
}
app.loaded = load;
app.start = () => {
  load();
  app.mode = 'play';
  doubled = false;
  if (run.stage % 4 === 1 && run.stage > 1) app.banner(themeOf(run.stage).name, 'gold', 'new things to slice!');
  else if (run.stage === 4) app.banner('Watch out!', 'hard', 'steel throws you back');
  else if (run.stage === 6) app.banner('Red spikes!', 'hard', 'never land on them');
};
/** The two halves fall to the front and to the back. */
function split(o, y) {
  M.halves(o.kind).forEach((g, i) => {
    const m = mesh(g, mat, scene),
      side = i ? -1 : 1;
    m.position.set(o.x, y, side * 0.03);
    pieces.push({ m, side, h: o.h, floor: tableAt(o.x), vx: rnd(0.4, 1.4), vy: rnd(2, 3.4), vz: side * rnd(1.7, 2.6), spin: side * rnd(1.6, 3), t: 2.4 });
    if (pieces.length > 26) scene.remove(pieces.shift().m);
  });
}
const tableAt = (x) => run.level.tables.find((t) => x >= t.x0 && x <= t.x1)?.y ?? -9;
function event(e) {
  if (e.type === 'flip') play.flip();
  if (e.type === 'slice') {
    const o = e.item,
      y = views[o.id].position.y;
    views[o.id].visible = false;
    split(o, y);
    play.slice(M.FEEL[o.kind], e.combo);
    buzz(e.combo > 4);
    app.shake = Math.max(app.shake, 0.35);
    freeze = Math.max(freeze, e.combo % 4 === 0 ? 0.16 : 0.07);
    app.bits.burst(o.x, y + o.h / 2, 0, 12, M.JUICE[o.kind], 3.2, { size: 1.2 });
    app.pop(`+${e.coins}`, o.x + 0.4, y + o.h + 0.6, 0);
    if (e.combo % 5 === 0) app.pop(['Clean!', 'Sharp!', 'Perfect!', 'Legend!'][Math.min(3, e.combo / 5 - 1)], o.x, y + 2.2, 0, 'big');
  }
  if (e.type === 'stick') {
    play.stick();
    buzz(false);
    wobble = 1;
    const y = tableAt(run.x + TIP * Math.cos(run.angle));
    app.bits.burst(run.x + TIP * Math.cos(run.angle), Math.max(-3, y) + 0.05, 0, 7, ['#ffffff', '#ffe9c4'], 1.7);
  }
  if (e.type === 'clank') {
    play.clank();
    buzz(true);
    app.shake = Math.max(app.shake, 0.8);
    app.bits.burst(run.x + 0.5, run.y, 0, 9, M.JUICE.steel, 3, { size: 0.7 });
    if (e.item) views[e.item.id].userData.hop = 1;
  }
  if (e.type === 'fell' || e.type === 'crashed') {
    play.over();
    buzz(true);
    if (e.type === 'crashed') app.shake = 1.6;
    $('o-title').textContent = e.type === 'fell' ? 'Down it goes!' : 'Ouch, spikes!';
    app.mode = 'lost';
    ending = 0.7;
    send('over');
  }
  if (e.type === 'won') {
    earned = coinsFor(run);
    app.save.coins += earned;
    app.save.stage++;
    trial = -1;
    app.store();
    play.won();
    buzz(true);
    app.shake = 2;
    app.mode = 'party';
    ending = 1.9;
    app.pop(`x${run.times}`, run.level.goal - 0.6, run.hitY + 1, 0, 'big');
    app.chips.burst(run.level.goal - 0.3, run.hitY, 0, 70, PARTY, 5, { size: 1.6, life: 2, push: [-3, 2, 1] });
    send('over');
  }
}

// ---------------------------------------------------------------- a glow behind the tip
const TAIL = 14,
  past = [],
  ribbon = new THREE.BufferGeometry();
ribbon.setAttribute('position', new THREE.BufferAttribute(new Float32Array(TAIL * 6), 3));
ribbon.setAttribute('color', new THREE.BufferAttribute(new Float32Array(TAIL * 8), 4));
ribbon.setIndex(Array.from({ length: TAIL - 1 }, (_, i) => [0, 1, 2, 2, 1, 3].map((k) => i * 2 + k)).flat());
const swoosh = new THREE.Mesh(ribbon, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
swoosh.frustumCulled = false;
scene.add(swoosh);
function drawSwoosh() {
  const c = Math.cos(run.angle),
    s = Math.sin(run.angle);
  past.unshift([run.x + c * TIP, run.y + s * TIP, run.x + c * 0.45, run.y + s * 0.45]);
  past.length = Math.min(TAIL, past.length);
  const p = ribbon.attributes.position,
    k = ribbon.attributes.color;
  for (let i = 0; i < TAIL; i++) {
    const q = past[Math.min(i, past.length - 1)],
      a = run.stuck || app.mode === 'party' ? 0 : 0.6 * (1 - i / (TAIL - 1));
    p.setXYZ(i * 2, q[0], q[1], 0);
    p.setXYZ(i * 2 + 1, q[2], q[3], 0);
    k.setXYZW(i * 2, 1, 1, 1, a);
    k.setXYZW(i * 2 + 1, 1, 1, 1, a * 0.2);
  }
  p.needsUpdate = k.needsUpdate = true;
}

// ---------------------------------------------------------------- screens
/** The best blade the player does not have yet, to try for one stage. */
const best = () => M.BLADES.reduce((b, _, i) => (app.save.blades.includes(i) ? b : i), -1);
app.show = () => {
  $('coin-n').textContent = money(app.save.coins + (app.mode === 'play' ? run.coins : 0));
  $('where').textContent = `Stage ${app.save.stage}: ${themeOf(app.save.stage).name}`;
  $('level-n').textContent = `Stage ${run.stage}`;
  $('premium').hidden = !app.rewarded || trial >= 0 || best() < 0;
  if (best() >= 0) $('premium').textContent = `Watch ad: try ${M.BLADES[best()].name}`;
  $('w-title').textContent = run.times >= 10 ? 'Top of the pillar!' : run.times >= 5 ? 'Super slice!' : 'Nicely cut!';
  $('w-text').textContent = `${run.slices} slices, x${run.times} on the pillar`;
  $('w-coins').textContent = `+${money(earned)}`;
  $('double').hidden = !app.rewarded || doubled;
  $('revive').hidden = !app.rewarded;
  $('o-text').textContent = `${run.slices} slices, ${Math.round(clamp(run.x / run.level.goal, 0, 1) * 100)}% of the way.`;
  if (app.mode === 'shop') shop();
};
let faces = null,
  from = 'start';
function shop() {
  faces ??= snapshot(
    app,
    M.BLADES.map((_, i) => {
      const g = new THREE.Group(),
        m = new THREE.Mesh(M.blade(i), mat);
      m.rotation.z = 0.75;
      m.position.set(-0.17, -0.17, 0);
      g.add(m);
      return { object: g, tall: 1.75, tip: 0.1, turn: 0.25 };
    }),
    128,
  );
  $('blades').replaceChildren(
    ...M.BLADES.map((b, i) => {
      const el = document.createElement('button'),
        mine = app.save.blades.includes(i),
        img = new Image(),
        label = document.createElement('span');
      img.src = faces[i];
      img.alt = b.name;
      el.className = `item ${app.save.blade === i ? 'used' : mine ? '' : 'locked'}`;
      if (mine) label.textContent = b.name;
      else label.innerHTML = `<i class="coin"></i> ${b.price}`;
      el.append(img, label);
      el.disabled = !mine && app.save.coins < b.price;
      el.onclick = () => {
        if (!mine) {
          app.save.coins -= b.price;
          app.save.blades.push(i);
        }
        app.save.blade = i;
        trial = -1;
        body.geometry = M.blade(i);
        app.store();
        play.coin();
        app.refresh();
      };
      return el;
    }),
  );
}
const openShop = () => {
  from = app.mode;
  app.go('shop');
};
app.btn('to-shop', openShop);
app.btn('w-shop', openShop);
app.btn('shop-done', () => app.go(from));
app.btn('next', app.again);
app.btn('again', app.again);
app.btn('restart', app.begin);
app.btn('premium', () => send('reward', { kind: 'premium' }));
app.btn('double', () => send('reward', { kind: 'double' }));
app.btn('revive', () => send('reward', { kind: 'revive' }));
app.reward = (kind) => {
  if (kind === 'premium' && best() >= 0) {
    trial = best();
    body.geometry = M.blade(trial);
  }
  if (kind === 'double' && !doubled && earned && (app.mode === 'won' || app.mode === 'party')) {
    doubled = true;
    app.save.coins += earned;
    earned *= 2;
    app.store();
    play.coin();
  }
  if (kind === 'revive' && run.revive()) {
    past.length = 0;
    app.mode = 'play';
    app.hold('Back on the table!');
  }
};
const tap = () => app.mode === 'play' && !app.paused && run.tap();
addEventListener('pointerdown', (e) => !e.target.closest('button') && tap());
addEventListener('keydown', (e) => e.code === 'Space' && !e.repeat && tap());

// ---------------------------------------------------------------- every frame
const eye = new THREE.Vector3(),
  aim = new THREE.Vector3(),
  to = new THREE.Vector3();
let wobble = 0,
  taps = [],
  since = 0,
  spin = 0;
app.resize = (w, h) => (far = 13.2 * Math.max(1, 0.56 / (w / h)));
function auto(dt) {
  if (run.stuck && !taps.length) {
    taps = plan(run, debug.aim || 0);
    since = 0;
  }
  if (taps.length && since >= taps[0] - 1e-6) {
    run.tap();
    taps.shift();
  }
  since += dt;
}
app.step = (dt, real) => {
  if (freeze > 0) {
    freeze -= real;
    dt *= 0.25;
  }
  // The last flip, into the pillar, is shown slowly and close up.
  const close = app.mode === 'play' && run.level.goal - run.x < 3.4 && !run.stuck;
  app.slow = lerp(app.slow, close ? 0.42 : 1, chase(real, 9));
  zoom = lerp(zoom, close || app.mode === 'party' ? 1 : 0, chase(real, 4));
  if (app.mode === 'play') {
    if (debug.bot) {
      auto(1 / 60);
      run.update(1 / 60);
    } else run.update(dt);
    for (const e of run.events.splice(0)) event(e);
    $('coin-n').textContent = money(app.save.coins + (app.mode === 'play' ? run.coins : 0));
    $('progress').style.width = `${clamp(run.x / run.level.goal, 0, 1) * 100}%`;
    const tip = run.stage === 1 ? (run.x < 1 ? 'Tap to flip!' : run.x < 9 ? 'Tap again in the air to fly on' : run.level.goal - run.x < 9 ? 'Hit the pillar as high as you can!' : '') : '';
    if ($('tip').textContent !== tip) $('tip').textContent = tip;
  } else if (ending > 0 && (ending -= real) <= 0) {
    app.go(app.mode === 'lost' ? 'over' : 'won');
  }
  views.forEach((m, i) => {
    if (!m.visible) return;
    const o = run.level.items[i];
    m.position.y += (o.y - run.drop[i] - m.position.y) * chase(dt, 14);
    const h = (m.userData.hop = Math.max(0, m.userData.hop - dt * 4));
    m.scale.set(1 + h * 0.15, 1 - h * 0.2, 1 + h * 0.15);
  });
  for (let i = pieces.length - 1; i >= 0; i--) {
    const q = pieces[i],
      m = q.m;
    q.t -= dt;
    q.vy -= 15 * dt;
    m.position.x += q.vx * dt;
    m.position.y += q.vy * dt;
    m.position.z += q.vz * dt;
    // The halves roll over until they lie on their backs, if there is a table under them.
    const lying = Math.abs(m.rotation.x) > 1.45;
    if (!lying) m.rotation.x += q.spin * dt;
    const onTable = Math.abs(m.position.z) < M.DEEP / 2 + 0.2,
      low = q.floor + (lying ? 0.05 : 0);
    if (onTable && m.position.y < low) {
      m.position.y = low;
      q.vy *= -0.3;
      q.vx *= 0.9;
      q.vz *= 0.93;
    }
    m.scale.setScalar(Math.min(1, q.t * 3));
    if (q.t <= 0) {
      scene.remove(m);
      pieces.splice(i, 1);
    }
  }
  wobble = Math.max(0, wobble - dt * 2.6);
  if (app.mode === 'start') {
    // The title: the blade turns in the air above the first table.
    spin += dt;
    hero.position.set(1.2, 1.95 + Math.sin(spin * 1.7) * 0.12, 0);
    hero.rotation.set(0, Math.sin(spin * 0.8) * 0.3, 0.55 + Math.sin(spin * 1.1) * 0.12);
    hero.scale.setScalar(1.7);
  } else if (app.mode !== 'shop' || from !== 'start') {
    hero.position.set(run.x, run.y, 0);
    hero.rotation.set(0, 0, run.angle + Math.sin(wobble * 26) * wobble * 0.13);
    hero.scale.setScalar(1);
    drawSwoosh();
  }
  swoosh.visible = app.mode !== 'start';
  const start = app.mode === 'start' || (app.mode === 'shop' && from === 'start'),
    x = start ? 1.2 : Math.min(run.x, run.level.goal - 0.2),
    y = start ? 1.2 : clamp(run.y * 0.62 + 0.35, -1.6, 6);
  const d = far * lerp(1, 0.8, zoom);
  aim.set(x + lerp(1.9, 0.3, zoom), y, 0);
  to.set(aim.x - d * 0.47, y + d * 0.34, d * 0.82);
  if (start) {
    aim.set(1.2, 1.4, 0);
    to.set(-1.2, 3.6, far * 0.88);
  }
  const k = snap ? 1 : chase(real, 8);
  eye.lerp(to, k);
  at.lerp(aim, k);
  snap = false;
  camera.position.copy(eye);
  camera.lookAt(at);
  camera.updateMatrixWorld();
  app.sunAt(x + 1, 0, 0);
  // Far things move slowly past, and come back in front.
  clouds.forEach((m, i) => {
    const w = 42,
      off = ((i * 6.3 - x * 0.25) % w) - 8;
    m.position.set(x + (off < -12 ? off + w : off), 4 + ((i * 2.7) % 5) - 6, -14 - (i % 3) * 4);
    m.scale.setScalar(1 + (i % 3) * 0.3);
  });
  blocks.forEach((m, i) => {
    const w = 50,
      off = ((i * 5 - x * 0.5) % w) - 6;
    m.position.set(x + (off < -12 ? off + w : off), -6.5 + ((i * 1.9) % 4), -17 - (i % 3) * 5);
  });
};
const at = new THREE.Vector3();
let snap = true;
app.state = () => ({ stage: run.stage, x: run.x, goal: run.level.goal, over: run.over, slices: run.slices, times: run.times, stuck: run.stuck, trial, coins: app.save.coins });
Object.assign(debug, {
  run,
  go(stage) {
    app.save.stage = stage;
    app.begin();
    snap = true;
  },
  snap: () => (snap = true),
  /** Art for the store: blades, whole things and cut things. */
  art(size) {
    const show = (i, turn) => {
      const g = new THREE.Group(),
        m = new THREE.Mesh(M.blade(i), mat);
      m.rotation.z = turn;
      m.position.set(-Math.cos(turn) * 0.22, -Math.sin(turn) * 0.22, 0);
      g.add(m);
      return { object: g, tall: 2, tip: 0.12, turn: 0.3 };
    };
    const open = (kind) => {
      const g = new THREE.Group();
      M.halves(kind).forEach((h, i) => {
        const m = new THREE.Mesh(h, mat),
          p = new THREE.Group();
        m.position.y = -KINDS[kind].h / 2;
        p.add(m);
        // Turned so that both cut faces can be seen.
        p.rotation.y = i ? 0.35 : Math.PI + 0.75;
        p.position.set(i ? -0.42 : 0.5, 0, i ? -0.1 : 0.15);
        p.rotation.z = i ? 0.2 : 0.25;
        g.add(p);
      });
      return { object: g, tall: 2.1, tip: 0.22 };
    };
    const [cleaver, gold, crystal, melon, orange, duck, cake, ice] = snapshot(
      app,
      [show(0, -0.75), show(11, 0.7), show(4, 0.9), open('melon'), open('orange'), open('duck'), open('cake'), { object: new THREE.Mesh(M.thing('ice'), mat), y: 0.36, tall: 1.2, turn: 0.5 }],
      size,
    );
    return { cleaver, gold, crystal, melon, orange, duck, cake, ice };
  },
});
app.run(debug);
