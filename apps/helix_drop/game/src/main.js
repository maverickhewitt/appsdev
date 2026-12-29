import * as THREE from 'three';
import { $, PARTY, chase, clamp, createApp, createBits, fade, lerp, money, rnd, buzz, send, snapshot, up, vinyl } from './kit.js';
import { SEGS, STEP, Tower, bot, gemsFor } from './core.js';
import * as M from './models.js';
import { play } from './sound.js';

const app = createApp({
  name: 'HelixDrop',
  key: 'helix_drop',
  defaults: { stage: 1, gems: 0, best: 0, balls: [0], ball: 0 },
  sky: '#7b5cf0',
  fov: 34,
  shadow: 5,
  tint: '#e9dcff',
});
const { scene, camera, mesh, mat } = app,
  debug = { bot: false };
app.sun.offset.set(-3, 12, 7);

// ---------------------------------------------------------------- the tower
let game = new Tower(app.save.stage),
  score = 0,
  charged = false,
  won = 0,
  look = 0,
  flash = 0,
  ending = 0;
const SHOWN = 34,
  tower = new THREE.Group(),
  pole = mesh(new THREE.CylinderGeometry(0.74, 0.74, 1, 32), new THREE.MeshStandardMaterial({ roughness: 0.5, envMapIntensity: 0.5 }), scene),
  floor = mesh(M.base(), mat, tower),
  ringMat = new THREE.MeshStandardMaterial({ roughness: 0.32, envMapIntensity: 0.55 }),
  shapes = [0, 1, 2, 3].map(M.wedge),
  rings = new THREE.InstancedMesh(shapes[0], ringMat, SHOWN * SEGS),
  shards = new THREE.InstancedMesh(shapes[0], ringMat, 180),
  flying = [];
for (const x of [rings, shards]) {
  x.castShadow = x.receiveShadow = true;
  x.frustumCulled = false;
  x.setColorAt(0, new THREE.Color());
}
scene.add(tower, rings, shards);
const colors = [];
const coal = new THREE.Color(M.COAL),
  c1 = new THREE.Color(),
  c2 = new THREE.Color();
/** Rings change color slowly on the way down. */
function colorOf(i) {
  const list = M.towerOf(game.stage).rings,
    k = (i / 15) % list.length,
    a = Math.floor(k);
  return (colors[i] ??= c1.set(list[a]).lerp(c2.set(list[(a + 1) % list.length]), k - a).clone());
}
const T = new THREE.Object3D(),
  TAU = Math.PI * 2;
function drawRings() {
  let n = 0;
  for (let r = 0; r < SHOWN; r++) {
    const i = game.at + r,
      o = game.rings[i];
    if (!o) break;
    // The top ring gives a little when the ball lands on it.
    const dip = r === 0 ? flash * 0.1 : 0;
    for (let s = 0; s < SEGS; s++) {
      T.position.set(0, game.top(i) - dip, 0);
      T.rotation.set(0, game.angle + o.twist + (s * TAU) / SEGS, 0);
      T.scale.setScalar(1);
      T.updateMatrix();
      rings.setMatrixAt(n, T.matrix);
      const dark = (o.dark >> s) & 1;
      c1.copy(dark ? coal : colorOf(i));
      if (!dark && i % 2) c1.multiplyScalar(0.8);
      rings.setColorAt(n++, c1);
    }
  }
  rings.count = n;
  rings.instanceMatrix.needsUpdate = rings.instanceColor.needsUpdate = true;
}
function shatter(i) {
  const o = game.rings[i];
  for (let s = 0; s < SEGS; s++) {
    const a = game.angle + o.twist + ((s + 0.5) * TAU) / SEGS,
      v = rnd(4, 7);
    if (flying.length >= 180) flying.shift();
    flying.push({
      x: 0,
      y: game.top(i),
      z: 0,
      // Pieces fly off to the sides, so they never hide the ball.
      vx: (Math.cos(a) < 0 ? -1 : 1) * (v + 2 * Math.abs(Math.sin(a))),
      vy: rnd(2, 5),
      vz: -Math.abs(Math.sin(a)) * v - 1,
      a: a - Math.PI / SEGS,
      spin: rnd(-7, 7),
      tip: 0,
      t: 0.75,
      c: (o.dark >> s) & 1 ? coal : colorOf(i),
    });
  }
}
const axis = new THREE.Vector3(),
  q = new THREE.Quaternion(),
  mid = new THREE.Vector3(),
  off = new THREE.Matrix4();
function drawShards(dt) {
  for (let i = flying.length - 1; i >= 0; i--) if ((flying[i].t -= dt) <= 0) flying.splice(i, 1);
  flying.forEach((f, i) => {
    f.vy -= 20 * dt;
    f.x += f.vx * dt;
    f.y += f.vy * dt;
    f.z += f.vz * dt;
    f.tip += f.spin * dt;
    // A wedge turns around its own middle, not around the pole.
    const m = f.a + Math.PI / SEGS;
    mid.set(Math.cos(m) * 1.4, -0.15, -Math.sin(m) * 1.4);
    axis.set(Math.sin(m), 0, Math.cos(m));
    T.quaternion.setFromAxisAngle(up, f.a).premultiply(q.setFromAxisAngle(axis, f.tip));
    T.position.set(f.x, f.y, f.z).add(mid);
    T.scale.setScalar(Math.min(1, f.t * 3));
    T.updateMatrix();
    mid.applyAxisAngle(up, -f.a).negate();
    shards.setMatrixAt(i, T.matrix.multiply(off.makeTranslation(mid.x, mid.y, mid.z)));
    shards.setColorAt(i, f.c);
  });
  shards.count = flying.length;
  shards.instanceMatrix.needsUpdate = shards.instanceColor.needsUpdate = true;
}

// ---------------------------------------------------------------- the ball
const hero = new THREE.Group(),
  body = mesh(M.ballGeo(0), vinyl({ emissive: '#ffffff', emissiveIntensity: 0.06 }), hero),
  flames = mesh(M.flame(), new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.85 }), hero),
  bubble = new THREE.Mesh(new THREE.SphereGeometry(0.46, 20, 14), new THREE.MeshBasicMaterial({ color: '#b8f6ff', transparent: true, opacity: 0.35, depthWrite: false })),
  Z = 1.42;
flames.castShadow = flames.receiveShadow = false;
hero.add(bubble);
scene.add(hero);
const trail = new THREE.InstancedMesh(new THREE.SphereGeometry(0.24, 10, 8), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.32, depthWrite: false }), 12),
  past = [];
trail.frustumCulled = false;
scene.add(trail);
// Paint that stays on a ring where the ball has bounced.
const blot = (() => {
    const s = new THREE.Shape();
    for (let i = 0; i <= 40; i++) {
      const a = (i / 40) * TAU,
        r = 0.27 + 0.07 * Math.sin(a * 5) + 0.05 * Math.sin(a * 3 + 1);
      i ? s.lineTo(Math.cos(a) * r, Math.sin(a) * r) : s.moveTo(r, 0);
    }
    return new THREE.ShapeGeometry(s).rotateX(-Math.PI / 2);
  })(),
  blots = Array.from({ length: 7 }, () => {
    const m = new THREE.Mesh(blot, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false }));
    m.visible = false;
    tower.add(m);
    return m;
  });
let blotAt = 0;
const sparks = createBits(scene, new THREE.SphereGeometry(1, 6, 4), 60);
function dress() {
  body.geometry = M.ballGeo(app.save.ball);
  trail.material.color.set(M.BALLS[app.save.ball].trail);
}

// ---------------------------------------------------------------- stages
function load(options) {
  game = new Tower(app.save.stage, options);
  debug.game = game;
  colors.length = flying.length = past.length = 0;
  score = 0;
  look = 1.2;
  ending = 0;
  const t = M.towerOf(game.stage);
  rings.geometry = shards.geometry = shapes[game.stage % 4];
  scene.background?.dispose?.();
  scene.background = fade(...t.sky);
  document.body.style.background = t.sky[1];
  pole.material.color.set(t.pole);
  const h = game.rings.length * STEP + 8;
  pole.scale.y = h;
  pole.position.y = 3 - h / 2;
  floor.position.y = game.top(game.rings.length) - 0.02;
  blots.forEach((b) => (b.visible = false));
  dress();
}
app.loaded = load;
app.start = () => {
  load({ charged });
  charged = false;
  app.mode = 'play';
  const t = M.towerOf(game.stage);
  if (game.spec.tall) app.banner('Giant tower!', 'hard', 'twice the gems');
  else if (game.stage % 3 === 1 && game.stage > 1) app.banner(t.name, 'gold', 'new colors!');
};
function event(e) {
  if (e.type === 'bounce') {
    play.bounce();
    flash = 1;
    const b = blots[blotAt++ % blots.length];
    b.visible = true;
    b.life = 1.6;
    b.position.set(0, game.top(e.ring) + 0.004 + (blotAt % 7) * 0.0015, Z).applyAxisAngle(up, -game.angle);
    b.rotation.y = rnd(0, 6);
    b.material.color.set(M.BALLS[app.save.ball].trail);
    b.ring = e.ring;
    sparks.burst(0, game.top(e.ring) + 0.05, Z, 4, [M.BALLS[app.save.ball].trail], 1.6, { size: 0.7 });
  }
  if (e.type === 'smash') {
    shatter(e.ring);
    score += e.gain * Math.ceil(game.stage / 4);
    play.smash(e.streak);
    if (e.streak % 3 === 1) buzz(false);
    app.shake = Math.max(app.shake, game.fire > 0 ? 0.7 : 0.3);
    if (e.streak % 10 === 0) app.pop(['Nice!', 'Super!', 'Wow!', 'Unreal!'][Math.min(3, e.streak / 10 - 1)], 1.2, game.y + 0.4, Z, 'big');
    else if (e.streak % 4 === 0) app.pop(`+${e.gain * 4 * Math.ceil(game.stage / 4)}`, -1.2, game.y, Z);
  }
  if (e.type === 'fire') {
    play.fire();
    buzz(true);
    app.banner('Fireball!', 'gold');
    app.shake = 1.4;
  }
  if (e.type === 'cool') play.cool();
  if (e.type === 'crash') {
    play.crash();
    buzz(true);
    app.shake = 2.5;
    app.chips.burst(0, game.y + 0.2, Z, 30, [M.BALLS[app.save.ball].trail, '#ffffff', '#ffcf3f'], 4.5, { size: 1.3 });
    app.save.best = Math.max(app.save.best, score);
    app.store();
    app.mode = 'crash';
    ending = 0.9;
    send('over');
  }
  if (e.type === 'won') {
    won = gemsFor(game);
    app.save.gems += won;
    app.save.stage++;
    app.save.best = Math.max(app.save.best, score);
    app.store();
    play.won();
    buzz(true);
    app.shake = 2;
    app.mode = 'party';
    ending = 1.3;
    app.chips.burst(0, game.y + 0.4, Z, 60, PARTY, 6.5, { size: 1.6, life: 1.6 });
    send('over');
  }
}

// ---------------------------------------------------------------- screens
app.show = () => {
  $('coin-n').textContent = money(app.save.gems);
  $('where').textContent = `Tower ${app.save.stage}: ${M.towerOf(app.save.stage).name}`;
  $('level-n').textContent = `Tower ${game.stage}`;
  $('fireball').hidden = !app.rewarded || charged;
  $('revive').hidden = !app.rewarded;
  $('w-text').textContent = `${game.rings.length} rings, score ${money(score)}`;
  $('w-gems').textContent = `+${won}`;
  $('c-text').textContent = `${Math.floor((game.at / game.rings.length) * 100)}% done. Best score ${money(app.save.best)}.`;
  if (app.mode === 'shop') shop();
};
let faces = null,
  from = 'start';
function shop() {
  faces ??= snapshot(app, M.BALLS.map((_, i) => ({ object: new THREE.Mesh(M.ballGeo(i), mat), tall: 0.78, tip: 0.45 })), 128);
  $('skins').replaceChildren(
    ...M.BALLS.map((b, i) => {
      const el = document.createElement('button'),
        mine = app.save.balls.includes(i),
        img = new Image();
      img.src = faces[i];
      img.alt = b.name;
      el.className = `item ${app.save.ball === i ? 'used' : mine ? '' : 'locked'}`;
      el.append(img);
      const label = document.createElement('span');
      if (mine) label.textContent = b.name;
      else label.innerHTML = `<i class="coin"></i> ${b.price}`;
      el.append(label);
      el.disabled = !mine && app.save.gems < b.price;
      el.onclick = () => {
        if (!mine) {
          app.save.gems -= b.price;
          app.save.balls.push(i);
        }
        app.save.ball = i;
        app.store();
        play.gem();
        dress();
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
app.btn('revive', () => send('reward', { kind: 'revive' }));
app.btn('fireball', () => send('reward', { kind: 'fireball' }));
app.reward = (kind) => {
  if (kind === 'fireball') {
    charged = true;
    $('where').textContent = 'Fireball ready!';
  }
  if (kind === 'revive' && game.revive()) {
    app.mode = 'play';
    app.hold('Second chance!');
  }
};
const press = (down) => {
  if (app.mode === 'play' && !app.paused) game.hold = down;
};
addEventListener('pointerdown', (e) => !e.target.closest('button') && press(true));
for (const name of ['pointerup', 'pointercancel', 'blur']) addEventListener(name, () => (game.hold = false));
addEventListener('keydown', (e) => e.code === 'Space' && !e.repeat && press(true));
addEventListener('keyup', (e) => e.code === 'Space' && (game.hold = false));

// ---------------------------------------------------------------- every frame
let far = 11;
app.resize = (w, h) => {
  // The whole tower fits across, on tall and on wide screens.
  far = Math.max(10.5, 2.75 / Math.tan(Math.atan(Math.tan((camera.fov * Math.PI) / 360) * (w / h))));
};
app.step = (dt, real) => {
  if (app.mode === 'play') {
    if (debug.bot) game.hold = bot(game);
    game.update(dt);
    for (const e of game.events.splice(0)) event(e);
    $('score').textContent = money(score);
    $('progress').style.width = `${(game.at / game.rings.length) * 100}%`;
    const on = game.fire > 0;
    $('meter').className = `on ${on ? 'fire ' : ''}${on || game.meter > 0.04 ? 'show' : ''}`;
    $('meter').style.setProperty('--k', on ? game.fire / 3 : game.meter);
    const tip = game.stage < 3 && (game.at < 5 ? 'Hold to smash down!' : game.stage === 1 && game.at < 22 ? 'Let go before a dark wedge!' : '');
    if ($('tip').textContent !== (tip || '')) $('tip').textContent = tip || '';
  } else if (app.mode === 'start') {
    // The title shows a ball bouncing on a turning tower.
    game.hold = false;
    game.update(dt);
    for (const e of game.events.splice(0)) if (e.type === 'bounce') flash = 1;
  } else if (ending > 0 && (ending -= real) <= 0) app.go(app.mode === 'crash' ? 'crashed' : 'won');
  flash = Math.max(0, flash - dt * 7);
  tower.rotation.y = game.angle;
  drawRings();
  drawShards(dt);
  sparks.step(dt);
  for (const b of blots) {
    b.life -= dt;
    b.material.opacity = clamp(b.life, 0, 0.75);
    if (b.life <= 0 || b.ring < game.at) b.visible = false;
  }
  const on = game.fire > 0,
    gone = game.over === 'crashed',
    y = game.y + 0.27;
  hero.visible = !gone;
  hero.position.set(0, y, Z);
  const fast = clamp(-game.vy / 12, 0, 0.3),
    squash = flash * 0.32;
  body.scale.set(1 + squash - fast * 0.4, 1 - squash + fast, 1 + squash - fast * 0.4);
  body.rotation.x += dt * (game.hold ? 9 : 2);
  body.rotation.y += dt * 1.3;
  flames.visible = on;
  flames.scale.set(rnd(0.9, 1.15), rnd(0.9, 1.3), 1);
  bubble.visible = game.shield > 0 && !on;
  bubble.scale.setScalar(1 + Math.sin(app.clock * 9) * 0.06);
  if (on && Math.random() < 0.6) sparks.burst(rnd(-0.2, 0.2), y + 0.3, Z, 1, ['#ffd23c', '#ff7a1f'], 1.4, { size: 1.3, push: [0, 4, 0], gravity: 2 });
  past.unshift(y);
  past.length = Math.min(12, past.length);
  past.forEach((p, i) => {
    T.position.set(0, p, Z - 0.02 * i);
    T.rotation.set(0, 0, 0);
    T.scale.setScalar(Math.max(0.01, 1 - i / 12));
    T.updateMatrix();
    trail.setMatrixAt(i, T.matrix);
  });
  trail.count = gone ? 0 : past.length;
  trail.instanceMatrix.needsUpdate = true;
  look = lerp(look, Math.min(game.top(game.at), 0.4), chase(real, 9));
  const lift = app.mode === 'start' ? 0.2 : 0;
  camera.position.set(0, look + far * 0.42 + lift, far * 0.94);
  camera.lookAt(0, look - 1 + lift, 0);
  camera.updateMatrixWorld();
  app.sunAt(0, look, 0);
  if (app.mode === 'play') {
    const [mx, my] = app.toScreen(1.15, y + 0.9, Z);
    $('meter').style.left = `${mx}px`;
    $('meter').style.top = `${my}px`;
  }
};
app.state = () => ({ stage: game.stage, at: game.at, rings: game.rings.length, over: game.over, score, fire: game.fire });
Object.assign(debug, {
  game,
  go(stage) {
    app.save.stage = stage;
    app.begin();
  },
  /** Art for the store: a chunk of tower, the balls, the flaming ball. */
  art(size) {
    const chunk = (from, n, colors) => {
      const g = new THREE.Group();
      for (let r = 0; r < n; r++)
        for (let s = 0; s < SEGS; s++) {
          const dark = r % 4 === 3 && s % 6 < 2,
            m = new THREE.Mesh(shapes[1], new THREE.MeshStandardMaterial({ color: dark ? M.COAL : colors[(r + from) % colors.length], roughness: 0.32, envMapIntensity: 0.55 }));
          m.rotation.y = (s * TAU) / SEGS + r * 0.09;
          m.position.y = -r * STEP;
          g.add(m);
        }
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.74, 0.74, n * STEP + 0.9, 32), new THREE.MeshStandardMaterial({ color: '#fff' }));
      p.position.y = 0.45 - (n * STEP) / 2;
      g.add(p);
      return g;
    };
    const fire = new THREE.Group();
    fire.add(new THREE.Mesh(M.flame(), new THREE.MeshBasicMaterial({ vertexColors: true })), new THREE.Mesh(M.ballGeo(0), mat));
    fire.children[1].scale.setScalar(1.32);
    fire.children[1].position.z = 0.12;
    const [tall, short, hot, ...balls] = snapshot(
      app,
      [
        { object: chunk(0, 9, ['#ff4fa8', '#ff8a5c', '#ffd23c', '#4fe6b4', '#27c8ff']), y: -1.1, tall: 5.4, tip: 0.5 },
        { object: chunk(0, 4, ['#ff4fa8', '#ffd23c', '#4fe6b4', '#27c8ff']), y: -0.5, tall: 4.6, tip: 0.62 },
        { object: fire, y: 0.4, tall: 2, tip: 0.1 },
        ...M.BALLS.map((_, i) => ({ object: new THREE.Mesh(M.ballGeo(i), mat), tall: 0.9, tip: 0.4 })),
      ],
      size,
    );
    return { tall, short, hot, balls };
  },
});
app.run(debug);
