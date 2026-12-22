// Three.js scene, pastel morning-to-night sky cycle, squash-and-stretch Pat
// animation, particle bursts, and smooth tower-climbing camera.
import * as THREE from 'three';
import { LAYER_H } from './core.js';
import {
  buildButterBuddy,
  buildCloud,
  buildIsland,
  buildPancake,
  buildPlate,
  buildStar,
  FLAVORS,
  vinyl,
} from './models.js';

const SKIES = [
  { // honey morning
    top: '#ff9671', low: '#ffe5b4', fog: '#ffe2be', sun: '#fff6d6', light: 1.55, hemi: 0.85, night: 0,
  },
  { // berry afternoon
    top: '#7a7bf0', low: '#ffb7d5', fog: '#f8c4dc', sun: '#fff0d8', light: 1.48, hemi: 0.78, night: 0,
  },
  { // maple sunset
    top: '#6e459e', low: '#ff8a6b', fog: '#f59c82', sun: '#ffd0a6', light: 1.42, hemi: 0.7, night: 0.2,
  },
  { // starry midnight diner
    top: '#181c54', low: '#4f4da8', fog: '#3d3e8f', sun: '#d4dcff', light: 1.28, hemi: 0.72, night: 1,
  },
].map((t) => {
  const o = { ...t };
  for (const k of ['top', 'low', 'fog', 'sun']) o[k] = new THREE.Color(t[k]);
  return o;
});

const ease = (cur, target, speed, dt) => cur + (target - cur) * (1 - Math.exp(-speed * dt));
const rnd = (a, b) => a + Math.random() * (b - a);

export class World {
  constructor(canvas) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.maxRatio = Math.min(window.devicePixelRatio || 1, 2);

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.Fog('#ffe2be', 22, 60);
    this.camera = new THREE.PerspectiveCamera(44, 0.5, 0.1, 140);
    this.camPos = new THREE.Vector3(6.8, 5.2, 7.6);
    this.camLook = new THREE.Vector3(0, 1.0, 0);
    this.swoop = 0;
    this.clock = 0;
    this.day = 0;

    this.buildSky();
    this.buildLights();
    this.buildScenery();
    this.buildParticles();

    this.plate = buildPlate();
    this.scene.add(this.plate);

    this.towerGroup = new THREE.Group();
    this.scene.add(this.towerGroup);
    this.stackMeshes = [];
    this.activeMesh = null;
    this.activeKey = '';
    this.fallingMap = new Map();

    this.starMesh = buildStar();
    this.starMesh.visible = false;
    this.scene.add(this.starMesh);

    this.halo = new THREE.Mesh(
      new THREE.RingGeometry(1.1, 1.55, 32),
      new THREE.MeshBasicMaterial({ color: '#fff3a8', transparent: true, opacity: 0, side: THREE.DoubleSide }),
    );
    this.halo.rotation.x = -Math.PI / 2;
    this.scene.add(this.halo);
    this.haloAge = 9;

    this.pat = buildButterBuddy();
    this.scene.add(this.pat.root);
    this.patPos = new THREE.Vector3(0, LAYER_H * 0.5, 0);
    this.squash = 0;
    this.squashV = 0;
    this.patSpin = 0;
    this.patHop = 0;
    this.blinkAt = 2.2;
    this.yaw = 0;

    this.reset();
  }

  buildSky() {
    this.skyUniforms = { top: { value: new THREE.Color() }, low: { value: new THREE.Color() } };
    this.skyDome = new THREE.Mesh(
      new THREE.SphereGeometry(105, 24, 16),
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
        uniforms: this.skyUniforms,
        vertexShader: 'varying float h; void main(){ h = normalize(position).y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: `uniform vec3 top; uniform vec3 low; varying float h;
          void main(){ gl_FragColor = vec4(mix(low, top, smoothstep(-0.18, 0.45, h)), 1.0);
          #include <colorspace_fragment> }`,
      }),
    );
    this.skyDome.renderOrder = -10;
    this.scene.add(this.skyDome);

    // Night stars spanning the full sky dome behind the tower
    const pos = [];
    for (let i = 0; i < 240; i++) {
      const a = rnd(0, Math.PI * 2);
      const y = rnd(-24, 42);
      const r = rnd(36, 68);
      pos.push(Math.cos(a) * r, y, Math.sin(a) * r);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    this.starsMat = new THREE.PointsMaterial({ color: '#fff8d4', size: 1.25, transparent: true, opacity: 0, fog: false });
    this.nightStars = new THREE.Points(geo, this.starsMat);
    this.scene.add(this.nightStars);
  }

  buildLights() {
    this.hemi = new THREE.HemisphereLight('#ffffff', '#f5b79c', 0.85);
    this.scene.add(this.hemi);

    this.sun = new THREE.DirectionalLight('#fff6d6', 1.55);
    this.sun.position.set(7, 15, 9);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(1024, 1024);
    this.sun.shadow.camera.near = 2;
    this.sun.shadow.camera.far = 40;
    const d = 8;
    Object.assign(this.sun.shadow.camera, { left: -d, right: d, top: d, bottom: -d });
    this.sun.shadow.bias = -0.0005;
    this.scene.add(this.sun);
    this.scene.add(this.sun.target);
  }

  buildScenery() {
    this.clouds = [];
    for (let i = 0; i < 18; i++) {
      const c = buildCloud(rnd(0.95, 1.85));
      // Cluster most clouds in the backdrop behind the tower (-x / -z) with wrap-around
      const a = Math.PI + (i / 18 - 0.5) * Math.PI * 1.6 + rnd(-0.15, 0.15);
      const r = rnd(8.5, 18.5);
      c.position.set(Math.cos(a) * r, i * 2.1 - 3.5, Math.sin(a) * r);
      c.userData = { baseY: c.position.y, speed: rnd(0.4, 0.9), phase: rnd(0, 6.28) };
      this.scene.add(c);
      this.clouds.push(c);
    }

    this.islands = [];
    for (let i = 0; i < 8; i++) {
      const isl = buildIsland(i);
      const a = Math.PI * 0.78 + (i % 4) * 0.42 + (i >= 4 ? 0.18 : 0);
      const r = rnd(9.5, 14.5);
      isl.position.set(Math.cos(a) * r, i * 4.2 - 1.5, Math.sin(a) * r);
      isl.rotation.y = rnd(0, Math.PI * 2);
      isl.userData = { baseY: isl.position.y, phase: rnd(0, 6.28) };
      this.scene.add(isl);
      this.islands.push(isl);
    }
  }

  buildParticles() {
    this.particles = [];
    const geo = new THREE.SphereGeometry(0.11, 8, 6);
    const colors = ['#ffe169', '#ff7d8c', '#7ee8c4', '#ffffff', '#ffb84d'];
    for (let i = 0; i < 36; i++) {
      const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: colors[i % colors.length], roughness: 0.3 }));
      m.visible = false;
      this.scene.add(m);
      this.particles.push({ mesh: m, vx: 0, vy: 0, vz: 0, age: 9, life: 0.7 });
    }
  }

  burst(x, y, z, count = 16) {
    let spawned = 0;
    for (const p of this.particles) {
      if (p.age < p.life) continue;
      const a = rnd(0, Math.PI * 2);
      const sp = rnd(1.5, 4.4);
      p.mesh.position.set(x + rnd(-0.3, 0.3), y, z + rnd(-0.3, 0.3));
      p.vx = Math.cos(a) * sp;
      p.vy = rnd(2.2, 5.2);
      p.vz = Math.sin(a) * sp;
      p.age = 0;
      p.life = rnd(0.45, 0.8);
      p.mesh.visible = true;
      p.mesh.scale.setScalar(rnd(0.7, 1.35));
      spawned++;
      if (spawned >= count) break;
    }
  }

  pulseHalo(x, y, z, radius) {
    this.halo.position.set(x, y, z);
    this.halo.scale.setScalar(radius * 0.4);
    this.haloAge = 0;
  }

  triggerPatBounce(perfect) {
    this.squash = 0.38;
    this.squashV = -2.2;
    this.patHop = perfect ? 0.95 : 0.42;
    if (perfect) this.patSpin = Math.PI * 2;
  }

  reset() {
    for (const m of this.stackMeshes) {
      this.towerGroup.remove(m);
      m.geometry.dispose();
    }
    this.stackMeshes.length = 0;
    if (this.activeMesh) {
      this.scene.remove(this.activeMesh);
      this.activeMesh.geometry.dispose();
      this.activeMesh = null;
      this.activeKey = '';
    }
    for (const m of this.fallingMap.values()) {
      this.scene.remove(m);
      m.geometry.dispose();
    }
    this.fallingMap.clear();
    this.day = 0;
    this.patPos.set(0, LAYER_H * 0.5, 0);
    this.pat.root.position.copy(this.patPos);
    this.patSpin = 0;
    this.patHop = 0;
    this.haloAge = 9;
    this.halo.material.opacity = 0;
  }

  resize(width, height) {
    this.renderer.setPixelRatio(this.maxRatio);
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / Math.max(1, height);
    this.camera.updateProjectionMatrix();
  }

  /** Syncs 3D meshes with pure game state and renders one frame. */
  sync(game, dt, mode) {
    this.clock += dt;

    // 1. Ensure stacked pancake meshes exist (and update top if revived)
    while (this.stackMeshes.length > game.stack.length) {
      const m = this.stackMeshes.pop();
      this.towerGroup.remove(m);
      m.geometry.dispose();
    }
    for (let i = 0; i < game.stack.length; i++) {
      const s = game.stack[i];
      const key = `${s.w.toFixed(3)}_${s.d.toFixed(3)}_${s.flavor}`;
      let mesh = this.stackMeshes[i];
      if (!mesh || mesh.userData.key !== key) {
        if (mesh) {
          this.towerGroup.remove(mesh);
          mesh.geometry.dispose();
        }
        mesh = buildPancake(s.w, s.d, LAYER_H, s.flavor);
        mesh.userData.key = key;
        this.towerGroup.add(mesh);
        this.stackMeshes[i] = mesh;
      }
      mesh.position.set(s.x, s.y, s.z);
    }

    // 2. Active sliding pancake
    if (game.active) {
      const a = game.active;
      const key = `${a.w.toFixed(3)}_${a.d.toFixed(3)}_${a.flavor}`;
      if (!this.activeMesh || this.activeKey !== key) {
        if (this.activeMesh) {
          this.scene.remove(this.activeMesh);
          this.activeMesh.geometry.dispose();
        }
        this.activeMesh = buildPancake(a.w, a.d, LAYER_H, a.flavor);
        this.activeKey = key;
        this.scene.add(this.activeMesh);
      }
      this.activeMesh.visible = true;
      this.activeMesh.position.set(a.x, a.y, a.z);
    } else if (this.activeMesh) {
      this.activeMesh.visible = false;
    }

    // 3. Falling trimmed slices
    const liveSlices = new Set(game.falling);
    for (const [slice, mesh] of this.fallingMap) {
      if (!liveSlices.has(slice)) {
        this.scene.remove(mesh);
        mesh.geometry.dispose();
        this.fallingMap.delete(slice);
      }
    }
    for (const f of game.falling) {
      let mesh = this.fallingMap.get(f);
      if (!mesh) {
        mesh = buildPancake(f.w, f.d, LAYER_H, f.flavor);
        this.scene.add(mesh);
        this.fallingMap.set(f, mesh);
      }
      mesh.position.set(f.x, f.y, f.z);
      mesh.rotation.set(f.rx, 0, f.rz);
    }

    // 4. Bonus star
    if (game.bonusStar && !game.bonusStar.taken) {
      this.starMesh.visible = true;
      this.starMesh.position.set(
        game.bonusStar.x,
        game.bonusStar.y + Math.sin(this.clock * 4) * 0.14,
        game.bonusStar.z,
      );
      this.starMesh.rotation.y = this.clock * 2.2;
    } else {
      this.starMesh.visible = false;
    }

    // 5. Pat the Butter Buddy standing cheerfully on the top pancake
    const top = game.top;
    const targetY = top.y + LAYER_H * 0.5;
    this.patPos.x = ease(this.patPos.x, top.x, 12, dt);
    this.patPos.z = ease(this.patPos.z, top.z, 12, dt);
    this.patPos.y = ease(this.patPos.y, targetY, 14, dt);

    // Squash & stretch spring
    this.squashV += (-120 * this.squash - 12 * this.squashV) * dt;
    this.squash += this.squashV * dt;
    this.patHop = Math.max(0, this.patHop - dt * 2.8);
    const hopLift = Math.sin(this.patHop * Math.PI) * 0.65;
    if (this.patSpin > 0.01) this.patSpin = Math.max(0, this.patSpin - dt * 11);

    const idleBob = Math.sin(this.clock * 3.4) * 0.04;
    this.pat.root.position.set(this.patPos.x, this.patPos.y + hopLift, this.patPos.z);
    this.pat.root.rotation.y = (mode === 'start' ? 0.42 : 0.68) + this.yaw + this.patSpin;
    const sy = 1 - this.squash + idleBob;
    const sxz = 1 / Math.sqrt(Math.max(0.55, sy));
    this.pat.squash.scale.set(sxz, sy, sxz);

    // Occasional cute eye blink
    this.blinkAt -= dt;
    if (this.blinkAt <= 0) this.blinkAt = rnd(2.2, 4.8);
    this.pat.eye.scale.y = this.blinkAt < 0.11 ? 0.12 : 1;

    // 6. Expanding maple halo ring
    if (this.haloAge < 0.55) {
      this.haloAge += dt;
      const t = this.haloAge / 0.55;
      this.halo.scale.setScalar(1 + t * 2.1);
      this.halo.material.opacity = (1 - t) * 0.85;
    } else {
      this.halo.material.opacity = 0;
    }

    // 7. Particles
    for (const p of this.particles) {
      if (p.age >= p.life) continue;
      p.age += dt;
      p.vy -= 11 * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      const s = Math.max(0, 1 - p.age / p.life);
      p.mesh.scale.setScalar(s);
      if (p.age >= p.life) p.mesh.visible = false;
    }

    // 8. Recycle sky clouds & islands upward as the tower grows
    const baseH = top.y;
    for (const c of this.clouds) {
      let y = c.userData.baseY;
      while (y < baseH - 12) y += 38;
      c.userData.baseY = y;
      c.position.y = y + Math.sin(this.clock * c.userData.speed + c.userData.phase) * 0.35;
    }
    for (const isl of this.islands) {
      let y = isl.userData.baseY;
      while (y < baseH - 10) y += 36;
      isl.userData.baseY = y;
      isl.position.y = y + Math.sin(this.clock * 0.9 + isl.userData.phase) * 0.4;
    }

    // 9. Sky time-of-day transition
    const targetDay = game.level / 10;
    this.day = Math.max(0, ease(this.day, targetDay, 1.5, dt));
    const idx = Math.floor(this.day) % SKIES.length;
    const next = (idx + 1) % SKIES.length;
    const f = this.day - Math.floor(this.day);
    const a = SKIES[idx];
    const b = SKIES[next];
    this.skyUniforms.top.value.copy(a.top).lerp(b.top, f);
    this.skyUniforms.low.value.copy(a.low).lerp(b.low, f);
    this.scene.fog.color.copy(a.fog).lerp(b.fog, f);
    this.sun.color.copy(a.sun).lerp(b.sun, f);
    this.sun.intensity = a.light + (b.light - a.light) * f;
    this.hemi.intensity = a.hemi + (b.hemi - a.hemi) * f;
    this.starsMat.opacity = a.night + (b.night - a.night) * f;
    this.skyDome.position.set(0, baseH, 0);
    this.nightStars.position.set(0, baseH, 0);

    // Keep shadow frustum centered on the top of the tower
    this.sun.position.set(top.x + 7, baseH + 14, top.z + 9);
    this.sun.target.position.set(top.x, baseH, top.z);

    // 10. Camera framing (start close-up vs isometric tower climber)
    this.frameCamera(dt, game, mode);
    this.renderer.render(this.scene, this.camera);
  }

  frameCamera(dt, game, mode) {
    const top = game.top;
    const wantSwoop = mode === 'start' ? 0 : 1;
    this.swoop = ease(this.swoop, wantSwoop, 4.5, dt);

    const startPos = new THREE.Vector3(2.8, top.y + 2.35, 4.9);
    const startLook = new THREE.Vector3(0, top.y + 0.55, 0);

    const playPos = new THREE.Vector3(top.x + 6.9, top.y + 5.8, top.z + 7.4);
    const playLook = new THREE.Vector3(top.x, top.y + 0.65, top.z);

    const desiredPos = startPos.lerp(playPos, this.swoop);
    const desiredLook = startLook.lerp(playLook, this.swoop);

    this.camPos.lerp(desiredPos, 1 - Math.exp(-5.5 * dt));
    this.camLook.lerp(desiredLook, 1 - Math.exp(-6.5 * dt));
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);
  }

  /** Projects a 3D world point to 2D CSS screen coordinates for pop-up words. */
  project(x, y, z) {
    const v = new THREE.Vector3(x, y, z).project(this.camera);
    return {
      x: (v.x * 0.5 + 0.5) * window.innerWidth,
      y: (-v.y * 0.5 + 0.5) * window.innerHeight,
    };
  }
}

export { FLAVORS };
