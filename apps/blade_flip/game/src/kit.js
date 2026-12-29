// What every screen of the game stands on: the link to the Android app, saving,
// the 3D stage, particles, words that pop up, pausing and the frame loop.
// The same file is used by the other 2026 3D games.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import * as synth from './synth.js';

export const $ = (id) => document.getElementById(id),
  rnd = (a, b) => a + Math.random() * (b - a),
  pick = (list) => list[Math.floor(Math.random() * list.length)],
  clamp = (v, a, b) => Math.max(a, Math.min(b, v)),
  lerp = (a, b, k) => a + (b - a) * k,
  ease = (t) => t * t * (3 - 2 * t),
  /** How far to move towards a goal in dt, the same at any frame rate. */
  chase = (dt, speed) => 1 - Math.exp(-dt * speed),
  up = new THREE.Vector3(0, 1, 0),
  money = (n) => (n >= 1e6 ? `${(n / 1e6).toFixed(1)}M` : n >= 1e4 ? `${(n / 1e3).toFixed(1)}K` : String(Math.floor(n)));

// ---------------------------------------------------------------- shapes
export function part(geometry, color, { at, scale, rotate } = {}) {
  const g = geometry.index ? geometry.toNonIndexed() : geometry;
  if (scale) g.scale(...(Array.isArray(scale) ? scale : [scale, scale, scale]));
  if (rotate) g.rotateX(rotate[0]).rotateY(rotate[1]).rotateZ(rotate[2]);
  if (at) g.translate(...at);
  const c = new THREE.Color(color),
    n = g.attributes.position.count,
    colors = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.toArray(colors, i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  g.deleteAttribute('uv');
  return g;
}
export const merge = (p) => mergeGeometries(p.flat(Infinity));
export const vinyl = (extra = {}) =>
  new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.36, envMapIntensity: 0.5, ...extra });
export const ball = (r, w = 14, h = 10) => new THREE.SphereGeometry(r, w, h),
  cyl = (a, b, h, n = 16) => new THREE.CylinderGeometry(a, b, h, n),
  cone = (r, h, n = 14) => new THREE.ConeGeometry(r, h, n),
  box = (x, y, z, r = 0.06) => new RoundedBoxGeometry(x, y, z, 2, Math.min(r, x / 2.01, y / 2.01, z / 2.01)),
  ring = (R, r, n = 20, arc = 6.2832) => new THREE.TorusGeometry(R, r, 7, n, arc),
  /** A flat outline with rounded edges, `depth` thick, facing +z. */
  slab = (shape, depth, bevel = 0.03) =>
    new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: 10 }),
  outline = (points) => {
    const s = new THREE.Shape();
    points.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)));
    return s;
  };
export const B = (r, c, at, scale, rotate) => part(r < 0.07 ? ball(r, 8, 6) : ball(r), c, { at, scale, rotate }),
  pair = (f) => [-1, 1].map(f),
  DARK = '#35202f';
export const eyes = (y, z, gap = 0.1, r = 0.036) =>
  pair((k) => [
    part(ball(r, 8, 6), DARK, { scale: [0.9, 1.25, 0.6], at: [k * gap, y, z] }),
    part(ball(r * 0.4, 5, 4), '#ffffff', { at: [k * gap - r * 0.3, y + r * 0.5, z + r * 0.5] }),
  ]);

// ---------------------------------------------------------------- host app
// Inside the Android app, Flutter adds a "Mav" channel and handles ads, saving
// and settings. In a plain browser the game does without it.
export const send = (type, data = {}) => window.Mav && window.Mav.postMessage(JSON.stringify({ type, ...data }));
export const buzz = (strong) => (window.Mav ? send('haptic', { strong }) : navigator.vibrate?.(strong ? 25 : 10));

/** Keeps the values of `saved` that have the same kind as the defaults. */
export function adopt(defaults, saved) {
  const out = structuredClone(defaults);
  if (!saved || typeof saved !== 'object') return out;
  for (const k of Object.keys(defaults)) {
    const a = defaults[k],
      b = saved[k];
    if (typeof a !== typeof b || Array.isArray(a) !== Array.isArray(b) || b === null) continue;
    if (typeof b === 'number' && !Number.isFinite(b)) continue;
    out[k] = b;
  }
  return out;
}

/**
 * The page around a game. The game fills in the hooks: step(dt), resize(w, h),
 * show(), start(), reward(kind), loaded() and state().
 */
export function createApp({ name, key, defaults, sky, fov = 30, far = 160, shadow = 11, tint = '#cfe9ff' }) {
  const app = {
    name,
    save: { ...structuredClone(defaults), rev: 0 },
    mode: 'start',
    paused: false,
    rewarded: false,
    inset: 0,
    clock: 0,
    slow: 1,
    shake: 0,
    sound: true,
    music: true,
    step() {},
    resize() {},
    show() {},
    start() {},
    reward() {},
    loaded() {},
    state: () => ({}),
    /** Modes in which Back and Escape pause the game. */
    live: ['play'],
  };
  try {
    app.save = adopt(app.save, JSON.parse(localStorage.getItem(key) || '{}'));
    const audio = JSON.parse(localStorage.getItem(`${key}_audio`) || '{}');
    app.sound = audio.sound !== false;
    app.music = audio.music !== false;
  } catch {
    /* first run or private mode */
  }
  app.store = () => {
    app.save.rev++;
    const json = JSON.stringify(app.save);
    try {
      localStorage.setItem(key, json);
    } catch {
      /* private mode */
    }
    send('save', { save: json });
  };

  // -------------------------------------------------------------- stage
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
    camera = new THREE.PerspectiveCamera(fov, 1, 0.5, far),
    room = new THREE.Scene();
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
  scene.background = new THREE.Color(sky);
  const sun = new THREE.DirectionalLight('#fff0dc', 1.35);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.radius = 3;
  sun.shadow.normalBias = 0.04;
  Object.assign(sun.shadow.camera, { near: 1, far: 60, left: -shadow, right: shadow, top: shadow, bottom: -shadow });
  sun.offset = new THREE.Vector3(-6, 18, 8);
  const sunAt = (x, y, z) => {
    sun.target.position.set(x, y, z);
    sun.position.copy(sun.target.position).add(sun.offset);
  };
  sunAt(0, 0, 0);
  const hemi = new THREE.HemisphereLight('#ffffff', tint, 0.55);
  scene.add(sun, sun.target, hemi);
  const mat = vinyl(),
    mesh = (geometry, material = mat, parent = scene) => {
      const m = new THREE.Mesh(geometry, material);
      m.castShadow = m.receiveShadow = true;
      parent.add(m);
      return m;
    };
  Object.assign(app, { canvas, renderer, scene, camera, sun, sunAt, hemi, mat, mesh });

  // -------------------------------------------------------------- particles
  app.bits = createBits(scene, new THREE.SphereGeometry(1, 7, 5), 160);
  app.chips = createBits(scene, new RoundedBoxGeometry(1.6, 1.6, 1.6, 1, 0.3), 160);

  // -------------------------------------------------------------- words
  const v3 = new THREE.Vector3();
  app.toScreen = (x, y, z) => {
    const p = v3.set(x, y, z).project(camera);
    return [((p.x + 1) / 2) * innerWidth, ((1 - p.y) / 2) * (innerHeight - app.inset)];
  };
  app.pop = (text, x, y, z, kind = '') => {
    if (app.quiet) return;
    const [px, py] = app.toScreen(x, y, z),
      el = document.createElement('div');
    el.className = `pop ${kind}`;
    el.textContent = text;
    el.style.top = `${clamp(py, 90, innerHeight - app.inset - 60)}px`;
    if ($('pops').childElementCount > 5) $('pops').firstChild.remove();
    el.addEventListener('animationend', () => el.remove());
    $('pops').append(el);
    const half = el.offsetWidth * 0.6 + 8;
    el.style.left = `${clamp(px, half, innerWidth - half)}px`;
  };
  app.banner = (text, kind = '', sub = '') => {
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
  };

  // -------------------------------------------------------------- screens
  const parts = [...document.querySelectorAll('[data-on]')].map((el) => [el, el.dataset.on.split(' ')]);
  app.show = () => {};
  app.refresh = () => {
    const screen = app.paused ? 'paused' : app.mode;
    document.body.dataset.screen = screen;
    parts.forEach(([el, on]) => el.classList.toggle('on', on.includes(screen)));
    $('sound').setAttribute('aria-pressed', String(app.sound || app.music));
    app.show();
  };
  app.go = (mode) => {
    app.mode = mode;
    app.refresh();
  };
  /** The next try or level. The app may show an ad first, then calls start(). */
  app.again = () => (window.Mav ? send('again') : app.begin());
  app.begin = () => {
    app.paused = false;
    app.slow = 1;
    synth.sleep(false);
    $('p-title').textContent = 'Paused';
    app.start();
    app.refresh();
    send('start');
  };
  app.pause = (title = 'Paused') => {
    if (app.live.includes(app.mode) && !app.paused) {
      app.paused = true;
      $('p-title').textContent = title;
      app.refresh();
      send('paused');
    }
    synth.sleep(true);
  };
  /** Waits for a tap, because the ad that just paid for something may still be open. */
  app.hold = (title) => {
    app.paused = true;
    $('p-title').textContent = title;
    app.refresh();
    send('paused');
  };
  app.resume = () => {
    synth.sleep(false);
    if (!app.paused) return;
    app.paused = false;
    app.refresh();
    send('start');
  };
  const audio = () => {
    synth.level(app.sound, app.music);
    try {
      localStorage.setItem(`${key}_audio`, JSON.stringify({ sound: app.sound, music: app.music }));
    } catch {
      /* private mode */
    }
  };
  /** The button on the page turns everything on or off. The app's settings have both switches. */
  app.toggle = () => {
    app.sound = app.music = !(app.sound || app.music);
    audio();
    send('audio', { sound: app.sound, music: app.music });
    app.refresh();
  };
  app.btn = (id, f) =>
    $(id).addEventListener('click', () => {
      synth.unlock();
      synth.click();
      f();
      $(id).blur();
    });
  app.btn('play', app.begin);
  app.btn('settings', () => send('settings'));
  app.btn('resume', () => app.resume());
  app.btn('sound', app.toggle);
  addEventListener('pointerdown', synth.unlock);
  addEventListener('keydown', (e) => {
    if (e.repeat) return;
    if (e.code === 'KeyM') app.toggle();
    if (e.code === 'Escape') app.paused ? app.resume() : app.pause();
  });
  document.addEventListener('visibilitychange', () => (document.hidden ? app.pause() : !app.paused && synth.sleep(false)));

  // -------------------------------------------------------------- every frame
  let last = 0,
    ratio = Math.min(2, devicePixelRatio || 1),
    lag = 0;
  const base = new THREE.Vector3();
  app.draw = () => {
    base.copy(camera.position);
    if (app.shake > 0.001) camera.position.add(v3.set(rnd(-1, 1), rnd(-1, 1), 0).multiplyScalar(app.shake * 0.12));
    renderer.render(scene, camera);
    camera.position.copy(base);
  };
  app.fit = () => {
    const h = innerHeight - app.inset;
    canvas.style.height = `${h}px`;
    renderer.setPixelRatio(ratio);
    renderer.setSize(innerWidth, h, false);
    camera.aspect = innerWidth / h;
    camera.updateProjectionMatrix();
    app.resize(innerWidth, h);
    if (app.paused) app.draw();
  };
  addEventListener('resize', app.fit);
  const step = (real) => {
    app.clock += real;
    app.shake = Math.max(0, app.shake - real * 3);
    app.step(real * app.slow, real);
    app.bits.step(real * app.slow);
    app.chips.step(real * app.slow);
  };
  const frame = (now) => {
    requestAnimationFrame(frame);
    const real = Math.max(0, (now - last) / 1000);
    last = now;
    if (app.paused) return;
    // Slow phones get fewer pixels instead of fewer frames.
    if (real < 0.2) {
      lag += (real - lag) * 0.03;
      if (lag > 0.021 && ratio > 1 && app.clock > 3) {
        ratio = Math.max(1, ratio - 0.25);
        lag = 0;
        app.fit();
      }
    }
    step(Math.min(0.05, real));
    app.draw();
  };

  // -------------------------------------------------------------- called by the app
  app.run = (debug = {}) => {
    window[name] = {
      /** Saved values from the phone, sent once after "ready". The newest save wins. */
      configure(json) {
        try {
          const s = JSON.parse(json || '{}');
          if ((s.rev || 0) >= app.save.rev) app.save = adopt({ ...structuredClone(defaults), rev: 0 }, s);
        } catch {
          /* nothing saved yet */
        }
        document.body.classList.add('in-app');
        if (app.mode === 'start') app.loaded();
        app.refresh();
      },
      setAudio(sound, music) {
        app.sound = sound;
        app.music = music;
        audio();
        app.refresh();
      },
      start: () => app.begin(),
      pause: () => app.pause(),
      resume: () => app.resume(),
      setRewarded(ready) {
        app.rewarded = ready;
        app.refresh();
      },
      /** The player watched a whole rewarded video. */
      reward(kind) {
        app.reward(kind);
        app.refresh();
      },
      /** Height of the banner ad. The game and its buttons stay clear of it. */
      setInset(pixels) {
        app.inset = pixels;
        document.documentElement.style.setProperty('--inset', `${pixels}px`);
        app.fit();
      },
      mute: (quiet) => synth.sleep(quiet),
      get state() {
        return {
          mode: app.mode,
          paused: app.paused,
          save: app.save,
          triangles: renderer.info.render.triangles,
          calls: renderer.info.render.calls,
          ...app.state(),
        };
      },
    };
    if (new URLSearchParams(location.search).has('debug'))
      window[name].debug = Object.assign(debug, {
        app,
        draw: app.draw,
        toScreen: app.toScreen,
        snapshot: (list, size) => snapshot(app, list, size),
        /** Runs the game ahead without drawing it. */
        skip(seconds) {
          for (let t = 0; t < seconds; t += 1 / 30) step(1 / 30);
        },
      });
    synth.level(app.sound, app.music);
    app.loaded();
    app.fit();
    app.refresh();
    requestAnimationFrame(frame);
    send('ready');
  };
  return app;
}

// ---------------------------------------------------------------- particles
const T = new THREE.Object3D();
export function createBits(scene, geometry, max) {
  const live = [],
    im = new THREE.InstancedMesh(geometry, new THREE.MeshStandardMaterial({ roughness: 0.4 }), max);
  im.frustumCulled = false;
  im.setColorAt(0, new THREE.Color());
  im.count = 0;
  scene.add(im);
  return {
    live,
    clear: () => (live.length = 0),
    /** Throws n pieces out of a point. */
    burst(x, y, z, n, colors, power = 3, { size = 1, floor = -99, life = 0.9, push = [0, 0, 0], gravity = 13 } = {}) {
      for (let i = 0; i < n; i++) {
        if (live.length >= max) live.shift();
        const a = rnd(0, 6.283),
          v = rnd(0.3, 1) * power;
        live.push({
          x, y, z,
          vx: Math.cos(a) * v + push[0],
          vy: rnd(0.4, 1.5) * power + push[1],
          vz: Math.sin(a) * v + push[2],
          s: rnd(0.04, 0.1) * size,
          t: rnd(0.45, 1) * life,
          r: rnd(0, 6),
          floor, gravity,
          c: new THREE.Color(colors[i % colors.length]),
        });
      }
    },
    step(dt) {
      for (let i = live.length - 1; i >= 0; i--) {
        const b = live[i];
        b.t -= dt;
        b.vy -= b.gravity * dt;
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.z += b.vz * dt;
        if (b.y < b.floor) {
          b.y = b.floor;
          b.vy *= -0.4;
        }
        if (b.t <= 0) live.splice(i, 1);
      }
      live.forEach((b, i) => {
        T.position.set(b.x, b.y, b.z);
        T.rotation.set(b.r + b.t * 7, b.t * 5, b.r);
        T.scale.setScalar(Math.max(0.001, b.s * Math.min(1, b.t * 5)));
        T.updateMatrix();
        im.setMatrixAt(i, T.matrix);
        im.setColorAt(i, b.c);
      });
      im.count = live.length;
      im.instanceMatrix.needsUpdate = im.instanceColor.needsUpdate = true;
    },
  };
}
export const PARTY = ['#ff5c8a', '#ffcf3f', '#58d06c', '#3fb4ff', '#8f7bff', '#ffffff'];

/** Words painted on a flat picture, for signs and gates. */
export function words(text, { color = '#ffffff', ink = '#2b2350', back, w = 256, h = 128, size = 84 } = {}) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  if (back) {
    g.fillStyle = back;
    g.fillRect(0, 0, w, h);
  }
  const lines = text.split('\n');
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineJoin = 'round';
  lines.forEach((line, i) => {
    let s = size;
    const y = h / 2 + (i - (lines.length - 1) / 2) * size * 1.02 + size * 0.05;
    do g.font = `700 ${s}px Fredoka, sans-serif`;
    while (g.measureText(line).width > w - s * 0.28 && (s -= 4) > 10);
    g.lineWidth = s * 0.24;
    g.strokeStyle = ink;
    if (ink) g.strokeText(line, w / 2, y);
    g.fillStyle = color;
    g.fillText(line, w / 2, y);
  });
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** A sky that fades from one color to another. */
export function fade(...colors) {
  const c = document.createElement('canvas');
  c.width = 4;
  c.height = 256;
  const g = c.getContext('2d'),
    f = g.createLinearGradient(0, 0, 0, 256);
  colors.forEach((k, i) => f.addColorStop(i / (colors.length - 1), k));
  g.fillStyle = f;
  g.fillRect(0, 0, 4, 256);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Pictures on a clear background, for the store art and the shop cards. */
export function snapshot(app, list, size) {
  const s = new THREE.Scene(),
    c = new THREE.PerspectiveCamera(20, 1, 0.1, 90),
    light = new THREE.DirectionalLight('#fff0dc', 1.7),
    { renderer } = app,
    target = new THREE.WebGLRenderTarget(size, size, { samples: 4, colorSpace: THREE.SRGBColorSpace }),
    clear = renderer.getClearAlpha();
  s.environment = app.scene.environment;
  light.position.set(-3, 7, 7);
  s.add(light, new THREE.HemisphereLight('#fff', '#cfe9ff', 0.8));
  renderer.setClearAlpha(0);
  const px = new Uint8Array(size * size * 4),
    out = list.map(({ object, y = 0, tall = 2, tip = 0.3, turn = 0 }) => {
      const old = object.parent;
      s.add(object);
      const d = tall * 3.1;
      c.position.set(Math.sin(turn) * d, y + d * tip, Math.cos(turn) * d);
      c.lookAt(0, y, 0);
      renderer.setRenderTarget(target);
      renderer.clear();
      renderer.render(s, c);
      renderer.readRenderTargetPixels(target, 0, 0, size, size, px);
      s.remove(object);
      if (old) old.add(object);
      const p = document.createElement('canvas');
      p.width = p.height = size;
      const g = p.getContext('2d'),
        image = g.createImageData(size, size);
      for (let row = 0; row < size; row++) image.data.set(px.subarray((size - 1 - row) * size * 4, (size - row) * size * 4), row * size * 4);
      g.putImageData(image, 0, 0);
      return p.toDataURL();
    });
  renderer.setRenderTarget(null);
  renderer.setClearAlpha(clear);
  target.dispose();
  return out;
}
