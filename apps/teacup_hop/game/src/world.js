// Everything on screen in 3D. Reads the Game each frame and never changes it.
import * as THREE from 'three';
import { FULL_HOLD, hopDistance, hopHeight } from './core.js';
import {
  CUP_COLORS, buildMochi, cupGeometry, farGeometry, islandGeometries, starGeometry, swirlGeometry, vinyl,
} from './models.js';

const CLOUD_Y = -6.5;
const CUP_POOL = 11;
const PARTICLES = 90;
const DOTS = 9;
/** Cups between one time of day and the next. */
const STAGE = 14;

const TIMES = [
  { // morning
    top: '#2f9fe0', low: '#86dcea', cloud: '#acd6ea', shade: '#5fb4d6', sun: '#fff0d6', light: 1.45, sky: 0.62, far: '#6fc8de', night: 0,
  },
  { // lilac afternoon
    top: '#4f86ee', low: '#c9b2f4', cloud: '#c6b6e8', shade: '#9a7fd8', sun: '#ffeccb', light: 1.45, sky: 0.62, far: '#b096e6', night: 0,
  },
  { // sunset
    top: '#6d4fc4', low: '#ff9a82', cloud: '#e6a2a8', shade: '#b8568c', sun: '#ffc79a', light: 1.45, sky: 0.6, far: '#e07f8e', night: 0.15,
  },
  { // night
    top: '#161c55', low: '#4a52ac', cloud: '#7e88d6', shade: '#3a4296', sun: '#d5dcff', light: 1.3, sky: 0.7, far: '#3b4290', night: 1,
  },
].map((t) => {
  const o = { ...t };
  for (const k of ['top', 'low', 'cloud', 'shade', 'sun', 'far']) o[k] = new THREE.Color(t[k]);
  return o;
});

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const ease = (current, target, speed, dt) => current + (target - current) * (1 - Math.exp(-speed * dt));
const rnd = (a, b) => a + Math.random() * (b - a);

export class World {
  constructor(canvas) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.maxRatio = Math.min(window.devicePixelRatio || 1, 2);
    this.ratio = this.maxRatio;
    this.slow = 0;

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.Fog('#c9f4ee', 17, 44);
    this.camera = new THREE.PerspectiveCamera(52, 0.5, 0.1, 120);
    this.camAt = new THREE.Vector3(0, 1, 4);
    this.camTo = new THREE.Vector3(0, 0.6, 0);
    this.swoop = 0; // 0 = start screen camera, 1 = game camera
    this.clock = 0;

    this.buildSky();
    this.buildLight();
    this.buildScenery();
    this.buildCups();
    this.mochi = buildMochi();
    this.scene.add(this.mochi.root);
    this.squash = 0; // spring: + is flat, - is tall
    this.squashV = 0;
    this.yaw = 0;
    this.buildParticles();
    this.buildDots();
    this.reset();
  }

  // -------------------------------------------------------------- building

  buildSky() {
    this.sky = { top: { value: new THREE.Color() }, low: { value: new THREE.Color() } };
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(100, 24, 16),
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
        uniforms: this.sky,
        vertexShader: 'varying float h; void main(){ h = normalize(position).y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: `uniform vec3 top; uniform vec3 low; varying float h;
          void main(){ gl_FragColor = vec4(mix(low, top, smoothstep(-0.12, 0.42, h)), 1.0);
          #include <colorspace_fragment>
          }`,
      }),
    );
    dome.renderOrder = -10;
    const at = [];
    for (let i = 0; i < 130; i++) {
      const a = rnd(-1.3, 1.3);
      const y = rnd(-0.02, 0.75);
      at.push(Math.sin(a) * 92, y * 92, -Math.cos(a) * 92);
    }
    const dots = new THREE.BufferGeometry();
    dots.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
    this.nightStars = new THREE.Points(dots, new THREE.PointsMaterial({
      color: '#fff6d8', size: 2.6, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false,
    }));
    this.backdrop = new THREE.Group();
    this.backdrop.add(dome, this.nightStars);

    this.farMaterial = new THREE.MeshBasicMaterial({ fog: false });
    const shapes = [farGeometry(true), farGeometry(false)];
    for (let i = 0; i < 7; i++) {
      const m = new THREE.Mesh(shapes[i % 2], this.farMaterial);
      m.position.set((i - 3) * 9 + rnd(-2, 2), rnd(-17, -14), -62 - (i % 3) * 5);
      m.scale.setScalar(rnd(1.1, 1.7));
      this.backdrop.add(m);
    }
    this.scene.add(this.backdrop);

    // A tiny painted room gives the vinyl its soft reflections.
    const room = new THREE.Scene();
    room.add(new THREE.Mesh(
      new THREE.SphereGeometry(10, 16, 12),
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        vertexShader: 'varying vec3 p; void main(){ p = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: `varying vec3 p; void main(){
          vec3 c = mix(vec3(0.75, 0.62, 0.7), vec3(0.72, 0.9, 1.0), smoothstep(-0.3, 0.5, p.y));
          c += vec3(5.0) * smoothstep(0.93, 0.97, dot(p, normalize(vec3(-0.5, 0.75, 0.45))));
          gl_FragColor = vec4(c, 1.0); }`,
      }),
    ));
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(room, 0.02).texture;
    pmrem.dispose();
  }

  buildLight() {
    this.sun = new THREE.DirectionalLight('#fff', 2.5);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(1024, 1024);
    this.sun.shadow.radius = 4;
    this.sun.shadow.bias = -0.0006;
    this.sun.shadow.normalBias = 0.03;
    const c = this.sun.shadow.camera;
    c.left = -7; c.right = 7; c.top = 9; c.bottom = -7; c.near = 1; c.far = 30;
    this.hemi = new THREE.HemisphereLight('#eaf8ff', '#ffc9d6', 1.3);
    this.scene.add(this.sun, this.sun.target, this.hemi);
  }

  buildScenery() {
    // Clouds: one instanced mesh, recycled as the player moves on.
    this.cloudMaterial = new THREE.MeshLambertMaterial({ color: '#fff', emissive: '#a9dff0', emissiveIntensity: 0.45 });
    this.cloudCount = 90;
    this.clouds = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 26, 9, 0, Math.PI * 2, 0, Math.PI * 0.82), this.cloudMaterial, this.cloudCount);
    this.clouds.frustumCulled = false;
    this.cloudAt = [];
    for (let i = 0; i < this.cloudCount; i++) {
      this.cloudAt.push({
        x: rnd(-22, 22), z: rnd(-46, 10), y: CLOUD_Y + rnd(-1.2, 0.3), s: rnd(1.3, 3), p: rnd(0, 6),
      });
    }
    this.scene.add(this.clouds);

    const kinds = islandGeometries();
    const material = vinyl({ roughness: 0.55 });
    this.islands = [];
    for (let i = 0; i < 10; i++) {
      const mesh = new THREE.Mesh(kinds[i % kinds.length], material);
      const side = i % 2 ? 1 : -1;
      mesh.position.set(side * rnd(6.5, 12), rnd(-4, -1.6), 2 - i * 5);
      mesh.rotation.y = rnd(-0.6, 0.6);
      mesh.scale.setScalar(rnd(0.85, 1.25));
      mesh.userData = { y: mesh.position.y, p: rnd(0, 6), side };
      this.islands.push(mesh);
      this.scene.add(mesh);
    }
  }

  buildCups() {
    const kinds = CUP_COLORS.map((c) => ({ body: cupGeometry(c), tea: new THREE.MeshStandardMaterial({ color: c.tea, roughness: 0.16, envMapIntensity: 0.7 }) }));
    const body = vinyl();
    const tea = new THREE.CircleGeometry(0.96, 32).rotateX(-Math.PI / 2);
    const swirl = swirlGeometry();
    const swirlMaterial = vinyl({ roughness: 0.6 });
    const star = starGeometry();
    const starMaterial = vinyl({ roughness: 0.25, emissive: '#ff9d00', emissiveIntensity: 0.28 });
    const ripple = new THREE.RingGeometry(0.86, 1, 36).rotateX(-Math.PI / 2);
    this.cupViews = [];
    for (let i = 0; i < CUP_POOL; i++) {
      const root = new THREE.Group();
      const v = {
        root,
        kinds,
        body: new THREE.Mesh(kinds[0].body, body),
        tea: new THREE.Mesh(tea, kinds[0].tea),
        star: new THREE.Mesh(star, starMaterial),
        ripple: new THREE.Mesh(ripple, new THREE.MeshBasicMaterial({ color: '#fff6e3', transparent: true, opacity: 0, depthWrite: false })),
        cup: -1, dip: 0, dipV: 0, tilt: 0, grow: 0, rippleT: 1,
      };
      v.body.castShadow = true;
      v.body.receiveShadow = true;
      v.tea.receiveShadow = true;
      v.star.castShadow = true;
      v.ripple.position.y = 0.02;
      const s = new THREE.Mesh(swirl, swirlMaterial);
      s.receiveShadow = true;
      root.add(v.body, v.tea, s, v.ripple, v.star);
      this.scene.add(root);
      this.cupViews.push(v);
    }
  }

  buildParticles() {
    this.bits = new THREE.InstancedMesh(
      new THREE.SphereGeometry(1, 8, 6),
      new THREE.MeshStandardMaterial({ roughness: 0.3 }),
      PARTICLES,
    );
    this.bits.frustumCulled = false;
    this.bit = Array.from({ length: PARTICLES }, () => ({ life: 0, max: 1, s: 0, g: 9, p: new THREE.Vector3(), v: new THREE.Vector3() }));
    this.nextBit = 0;
    const c = new THREE.Color('#fff');
    for (let i = 0; i < PARTICLES; i++) this.bits.setColorAt(i, c);
    this.scene.add(this.bits);
  }

  buildDots() {
    this.dots = new THREE.InstancedMesh(
      new THREE.SphereGeometry(1, 10, 8),
      new THREE.MeshBasicMaterial({ color: '#ff3f6c', fog: false }),
      DOTS,
    );
    this.dots.frustumCulled = false;
    this.scene.add(this.dots);
  }

  // -------------------------------------------------------------- events

  reset() {
    for (const v of this.cupViews) v.cup = -1;
    this.squash = 0;
    this.squashV = 0;
    this.day = 0;
    this.spin = 0;
    this.spinning = false;
    this.focus = new THREE.Vector3(0, 0, -1.4);
    for (const b of this.bit) b.life = 0;
    this.shiftScenery(0, true);
  }

  shiftScenery(z, all) {
    for (const c of this.cloudAt) {
      if (all) c.z = z + rnd(-46, 10);
      while (c.z > z + 10) c.z -= 56;
    }
    this.islands.forEach((m, i) => {
      if (all) m.position.z = z + 2 - i * 5;
      if (m.position.z > z + 9) {
        m.position.z -= 50;
        m.position.x = this.focus.x + m.userData.side * rnd(6.5, 12);
      } else if (all) m.position.x = m.userData.side * rnd(6.5, 12);
    });
  }

  burst(at, count, colors, { speed = 3, up = 3, size = 0.09, gravity = 9, life = 0.7 } = {}) {
    const c = new THREE.Color();
    for (let i = 0; i < count; i++) {
      const n = this.nextBit;
      this.nextBit = (n + 1) % PARTICLES;
      const b = this.bit[n];
      const a = rnd(0, Math.PI * 2);
      const v = rnd(0.5, 1) * speed;
      b.p.set(at.x + Math.cos(a) * 0.35, at.y + 0.12, at.z + Math.sin(a) * 0.35);
      b.v.set(Math.cos(a) * v, rnd(0.5, 1) * up, Math.sin(a) * v);
      b.max = b.life = rnd(0.7, 1.1) * life;
      b.s = rnd(0.6, 1.3) * size;
      b.g = gravity;
      this.bits.setColorAt(n, c.set(colors[i % colors.length]));
    }
    this.bits.instanceColor.needsUpdate = true;
  }

  onEvent(e, game) {
    const view = this.cupViews.find((v) => v.cup === game.index);
    const tea = CUP_COLORS[game.index % CUP_COLORS.length].tea;
    if (e.type === 'hop') {
      this.squashV = -9;
      this.spinning = e.distance > 3.6;
      this.spin = 0;
      if (view) view.dipV -= 3;
      this.burst(game.pos, 5, [tea, '#fff6e3'], { speed: 1.4, up: 2.4, size: 0.07 });
    } else if (e.type === 'land') {
      this.squash = 0.3;
      this.squashV = 6;
      this.spinning = false;
      if (view) {
        view.dipV = -4.5;
        view.rippleT = 0;
      }
      this.burst(game.pos, 10, [tea, '#fff6e3'], { speed: 2.4, up: 3.6 });
      if (e.perfect) this.burst(game.pos, 10, ['#ffd02e', '#ff7d8c', '#ffffff'], { speed: 3.4, up: 5, size: 0.1, life: 0.9 });
      if (e.star) this.burst({ x: game.pos.x, y: 1.2, z: game.pos.z }, 12, ['#ffd02e', '#fff3b0'], { speed: 2.6, up: 3, size: 0.1, gravity: 5, life: 0.9 });
    } else if (e.type === 'fall') {
      this.spinning = false;
      this.puffed = false;
    } else if (e.type === 'revive') {
      this.squash = 0.25;
      this.burst(game.pos, 18, ['#ffd02e', '#ff9cc0', '#ffffff'], { speed: 3, up: 5, life: 1 });
    }
  }

  // -------------------------------------------------------------- frame

  resize(width, height) {
    this.renderer.setPixelRatio(this.ratio);
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    // Keep the same width in view on narrow phones, and more height on wide screens.
    this.camera.fov = THREE.MathUtils.clamp(52 * (0.56 / this.camera.aspect) ** 0.55, 40, 66);
    this.camera.updateProjectionMatrix();
    this.size = { width, height };
  }

  /** Drops the resolution a step if the phone cannot keep up. */
  watchSpeed(dt) {
    this.slow = ease(this.slow || dt, dt, 1.2, dt);
    if (this.slow > 0.021 && this.ratio > 1 && this.clock > 2) {
      this.ratio = Math.max(1, this.ratio - 0.25);
      this.slow = 0;
      this.resize(this.size.width, this.size.height);
    }
  }

  /** Screen position of a spot in the world, in CSS pixels. */
  project(x, y, z) {
    const v = new THREE.Vector3(x, y, z).project(this.camera);
    return { x: (v.x * 0.5 + 0.5) * this.size.width, y: (-v.y * 0.5 + 0.5) * this.size.height };
  }

  /** @param mode 'start', 'play' or 'over' */
  frame(dt, game, mode) {
    this.clock += dt;
    this.frameCups(dt, game);
    this.frameMochi(dt, game, mode);
    this.frameDots(game);
    this.frameBits(dt);
    this.frameCamera(dt, game, mode);
    this.frameDay(dt, game);
    this.renderer.render(this.scene, this.camera);
  }

  frameCups(dt, game) {
    game.ensure(game.index + 8);
    const first = Math.max(0, game.index - 2);
    for (let n = first; n < first + CUP_POOL - 1 && n <= game.index + 7; n++) {
      const v = this.cupViews[n % CUP_POOL];
      if (v.cup !== n) {
        const kind = v.kinds[n % v.kinds.length];
        v.cup = n;
        v.body.geometry = kind.body;
        v.tea.material = kind.tea;
        v.dip = v.dipV = 0;
        v.rippleT = 1;
        v.grow = 0;
        v.angle = ((n * 2.4) % 6.28) + 0.6;
      }
    }
    for (const v of this.cupViews) {
      const cup = game.cups[v.cup];
      v.root.visible = !!cup && v.cup >= game.index - 2;
      if (!v.root.visible) continue;
      const at = game.cupAt(cup);
      const here = v.cup === game.index;
      const gone = v.cup < game.index;
      v.grow = ease(v.grow, gone ? 0.0 : 1, gone ? 2.2 : 7, dt);
      // spring: the cup dips when Mochi lands and bounces back
      v.dipV += (-v.dip * 130 - v.dipV * 9) * dt;
      v.dip += v.dipV * dt;
      const sink = here && !game.waiting && game.phase !== 'flying' ? game.sink : 0;
      const shake = sink > 0.55 ? Math.sin(this.clock * 42) * 0.05 * (sink - 0.55) * 2 : 0;
      const lost = here && (game.phase === 'falling' || game.phase === 'over') && game.reason === 'sank';
      v.lost = lost ? (v.lost || 0) + dt : 0;
      v.root.position.set(
        at.x + shake,
        v.dip * 0.55 - 0.55 * sink * sink + Math.sin(this.clock * 1.6 + v.cup) * 0.035 * (here ? 0 : 1)
          - (gone ? (1 - v.grow) * 3 : 0) - Math.min(9, v.lost * v.lost * 9),
        at.z,
      );
      v.root.rotation.z = v.dipV * 0.012 + shake * 1.5;
      v.body.rotation.y = v.angle;
      const s = Math.max(0.001, v.grow);
      v.root.scale.set(cup.r * s, s, cup.r * s);
      v.star.visible = cup.star;
      if (cup.star) {
        v.star.position.y = 1.0 + Math.sin(this.clock * 3 + v.cup) * 0.09;
        v.star.rotation.y = this.clock * 2.2;
        v.star.scale.set(1.25 / cup.r, 1.25, 1.25 / cup.r);
      }
      v.rippleT = Math.min(1, v.rippleT + dt * 1.8);
      v.ripple.visible = v.rippleT < 1;
      const r = 0.45 + v.rippleT * 0.5;
      v.ripple.scale.set(r, 1, r);
      v.ripple.material.opacity = 0.8 * (1 - v.rippleT);
    }
  }

  frameMochi(dt, game, mode) {
    const { root, squash, eye } = this.mochi;
    const here = this.cupViews[game.index % CUP_POOL];
    const seated = game.phase === 'ready' || game.phase === 'charging';
    root.position.set(game.pos.x, game.pos.y + (seated ? here.dip * 0.55 : 0) - 0.05, game.pos.z);

    const charge = game.phase === 'charging' ? clamp01(game.hold / FULL_HOLD) : 0;
    const flying = game.phase === 'flying';
    const breathe = seated ? Math.sin(this.clock * 3.2) * 0.025 : 0;
    const stretch = flying ? -0.16 * Math.cos((game.hop.t / game.hop.time) * Math.PI * 2) - 0.05 : 0;
    const goal = charge ? 0.12 + 0.3 * charge : stretch;
    this.squashV += ((goal - this.squash) * 210 - this.squashV * 15) * dt;
    this.squash = THREE.MathUtils.clamp(this.squash + this.squashV * dt, -0.36, 0.5);
    const flat = this.squash + breathe;
    const tremble = charge >= 1 ? Math.sin(this.clock * 55) * 0.02 : 0;
    squash.scale.set(1 + flat * 0.62 + tremble, 1 - flat, 1 + flat * 0.62 - tremble);

    // Face the player on the start screen and when falling, else the next cup.
    let want = 0;
    if (mode === 'start') want = Math.sin(this.clock * 0.9) * 0.22;
    else if (game.phase === 'falling' || game.phase === 'over') want = 0;
    else {
      const d = game.hop ? { x: game.hop.dx, z: game.hop.dz } : game.toNext();
      want = Math.atan2(d.x, d.z);
      // Turn three quarters away, so a cheek still shows.
      want += want > 0 ? -1.3 : 1.3;
    }
    const turn = Math.atan2(Math.sin(want - this.yaw), Math.cos(want - this.yaw));
    this.yaw += turn * (1 - Math.exp(-11 * dt));
    if (this.spinning && flying) this.spin = (game.hop.t / game.hop.time) * Math.PI * 2;
    else this.spin = 0;
    const tumble = game.phase === 'falling' ? game.fallTime * 3 : 0;
    root.rotation.set(-tumble * 0.35, this.yaw, tumble * 0.25);
    squash.rotation.y = this.spin;

    const t = this.clock % 3.4;
    const blink = t < 0.13 && seated ? 0.12 : 1;
    const wide = game.phase === 'falling' ? 1.25 : 1;
    eye.scale.y = blink * wide;

    if (game.phase === 'falling' && !this.puffed && game.pos.y < CLOUD_Y + 1.6) {
      this.puffed = true;
      this.burst(game.pos, 22, ['#ffffff', '#f3fbff'], { speed: 4, up: 5, size: 0.34, gravity: 5, life: 1 });
      if (this.onPuff) this.onPuff();
    }
    root.visible = game.phase !== 'over';
  }

  /** Shows where the hop will go. Shrinks away once the player has the idea. */
  frameDots(game) {
    const show = game.phase === 'charging' ? clamp01((20 - game.index) / 8) : 0;
    this.dots.visible = show > 0;
    if (!show) return;
    const d = hopDistance(game.hold);
    const dir = game.toNext();
    const m = new THREE.Matrix4();
    for (let i = 0; i < DOTS; i++) {
      const k = (i + 1) / DOTS;
      const last = i === DOTS - 1;
      const s = (last ? 0.24 : 0.09) * show;
      m.makeScale(s, last ? s * 0.4 : s, s).setPosition(
        game.pos.x + dir.x * d * k,
        game.pos.y * (1 - k) + 4 * hopHeight(d) * k * (1 - k) + 0.1,
        game.pos.z + dir.z * d * k,
      );
      this.dots.setMatrixAt(i, m);
    }
    this.dots.instanceMatrix.needsUpdate = true;
  }

  frameBits(dt) {
    const m = new THREE.Matrix4();
    for (let i = 0; i < PARTICLES; i++) {
      const b = this.bit[i];
      if (b.life > 0) {
        b.life -= dt;
        b.v.y -= b.g * dt;
        b.p.addScaledVector(b.v, dt);
      }
      const s = b.life > 0 ? b.s * Math.min(1, (b.life / b.max) * 1.8) : 0;
      m.makeScale(s, s, s).setPosition(b.p);
      this.bits.setMatrixAt(i, m);
    }
    this.bits.instanceMatrix.needsUpdate = true;
  }

  frameCamera(dt, game, mode) {
    const cup = game.cups[game.index];
    const next = game.cups[game.index + 1];
    const wantX = (cup.x + next.x) / 2;
    const wantZ = (cup.z + next.z) / 2;
    this.focus.x = ease(this.focus.x, wantX, 4.2, dt);
    this.focus.z = ease(this.focus.z, wantZ, 4.2, dt);
    this.swoop = ease(this.swoop, mode === 'start' ? 0 : 1, 3.6, dt);
    const k = this.swoop * this.swoop * (3 - 2 * this.swoop);
    const f = this.focus;
    this.camera.position.set(
      THREE.MathUtils.lerp(0.7, f.x * 0.9 + 0.5, k),
      THREE.MathUtils.lerp(2.1, 7.4, k),
      THREE.MathUtils.lerp(5.8, f.z + 9.6, k),
    );
    this.camTo.set(
      THREE.MathUtils.lerp(0, f.x, k),
      THREE.MathUtils.lerp(0.95, 0, k),
      THREE.MathUtils.lerp(0, f.z - 0.6, k),
    );
    this.camera.lookAt(this.camTo);
    this.backdrop.position.set(this.camera.position.x, 0, this.camera.position.z);
    this.sun.position.set(f.x - 3.5, 13, f.z + 4.5);
    this.sun.target.position.set(f.x, 0, f.z);

    this.shiftScenery(f.z);
    const m = new THREE.Matrix4();
    this.cloudAt.forEach((c, i) => {
      const s = c.s * (1 + Math.sin(this.clock * 0.5 + c.p) * 0.04);
      m.makeScale(s * 1.35, s * 0.72, s).setPosition(c.x + f.x, c.y, c.z);
      this.clouds.setMatrixAt(i, m);
    });
    this.clouds.instanceMatrix.needsUpdate = true;
    for (const i of this.islands) i.position.y = i.userData.y + Math.sin(this.clock * 0.7 + i.userData.p) * 0.18;
  }

  frameDay(dt, game) {
    this.day = ease(this.day, game.index / STAGE, 1.5, dt);
    const at = Math.floor(this.day);
    const raw = this.day - at;
    const k = raw * raw * (3 - 2 * raw);
    const a = TIMES[at % TIMES.length];
    const b = TIMES[(at + 1) % TIMES.length];
    const mix = (key) => THREE.MathUtils.lerp(a[key], b[key], k);
    this.sky.top.value.lerpColors(a.top, b.top, k);
    this.sky.low.value.lerpColors(a.low, b.low, k);
    this.scene.fog.color.copy(this.sky.low.value);
    this.cloudMaterial.color.lerpColors(a.cloud, b.cloud, k);
    this.cloudMaterial.emissive.lerpColors(a.shade, b.shade, k);
    this.farMaterial.color.lerpColors(a.far, b.far, k);
    this.sun.color.lerpColors(a.sun, b.sun, k);
    this.sun.intensity = mix('light');
    this.hemi.intensity = mix('sky');
    this.nightStars.material.opacity = mix('night');
  }
}
