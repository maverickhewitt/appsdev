// The garage at night: walls, wet floor, lamps, shelves, the street outside and the rain.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { canvas, texture, noise } from './textures.js';
import { dice } from './wash.js';
const PI = Math.PI,
  cube = (w, h, d) => new THREE.BoxGeometry(w, h, d),
  cyl = (a, b, h, n = 16, o = false) => new THREE.CylinderGeometry(a, b, h, n, 1, o);
function part(g, color, at = [0, 0, 0], rot) {
  g = g.index ? g.toNonIndexed() : g;
  if (rot) g.rotateX(rot[0]).rotateY(rot[1]).rotateZ(rot[2]);
  g.translate(...at);
  const c = new THREE.Color(color),
    a = new Float32Array(g.attributes.position.count * 3);
  for (let i = 0; i < a.length; i += 3) c.toArray(a, i);
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  g.deleteAttribute('uv');
  return g;
}
export const ROOM = { x: 4.6, y: 4.1, back: -6.2, door: 6.0 };

const wallPic = canvas(1024, 512, (c, w, h) => {
  // Bricks above, tiles below, water stains.
  c.fillStyle = '#5b5a57';
  c.fillRect(0, 0, w, h);
  const r = dice(8),
    base = h * 0.58;
  for (let y = 0; y < base; y += 21)
    for (let x = -30; x < w; x += 57) {
      const v = 42 + r() * 24;
      c.fillStyle = `rgb(${v + 26},${v + 12},${v + 5})`;
      c.fillRect(x + ((y / 21) % 2 ? 28 : 0) + 1.5, y + 1.5, 54, 18);
    }
  for (let y = base; y < h; y += 27)
    for (let x = 0; x < w; x += 27.7) {
      const v = 150 + r() * 26;
      c.fillStyle = r() < 0.02 ? '#3c4a4a' : `rgb(${v * 0.62},${v * 0.8},${v * 0.79})`;
      c.fillRect(x + 1, y + 1, 26, 25);
    }
  c.fillStyle = '#b06a1c';
  c.fillRect(0, base - 16, w, 16);
  const g = c.getImageData(0, 0, w, h);
  for (let i = 0; i < g.data.length; i += 4) {
    const x = (i / 4) % w,
      y = (i / 4 / w) | 0,
      n = 0.5 + noise(x / 90, y / 90) * 0.42 + noise(x / 6, y / 44) * 0.24 - (y / h) ** 6 * 0.4;
    for (let k = 0; k < 3; k++) g.data[i + k] *= n;
  }
  c.putImageData(g, 0, 0);
});
const floorPic = canvas(512, 512, (c, w, h) => {
  const g = c.createImageData(w, h);
  for (let i = 0; i < w * h; i++) {
    const x = i % w,
      y = (i / w) | 0,
      n = noise(x / 64, y / 64, 8) * 0.5 + noise(x / 16, y / 16, 32) * 0.3 + noise(x / 2, y / 2) * 0.2,
      v = 44 + n * 46;
    g.data.set([v, v * 0.98, v * 0.94, 255], i * 4);
  }
  c.putImageData(g, 0, 0);
  c.strokeStyle = '#141414';
  c.lineWidth = 3;
  c.strokeRect(0, 0, w, h);
});
const wetPic = canvas(256, 256, (c, w, h) => {
  const g = c.createImageData(w, h);
  for (let i = 0; i < w * h; i++) {
    const x = i % w,
      y = (i / w) | 0,
      n = noise(x / 32, y / 32, 8) * 0.65 + noise(x / 11, y / 11 + 4) * 0.35,
      v = Math.min(255, Math.max(26, (n - 0.32) * 700));
    g.data.set([v, v, v, 255], i * 4);
  }
  c.putImageData(g, 0, 0);
});
function sign(text, color, w = 512, h = 128, size = 84) {
  return texture(
    canvas(w, h, (c) => {
      c.font = `700 ${size}px Fredoka, sans-serif`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.lineJoin = 'round';
      for (const [b, l, s] of [[34, 10, color], [14, 8, color], [0, 5, '#fff6e6']]) {
        c.shadowColor = color;
        c.shadowBlur = b;
        c.strokeStyle = s;
        c.lineWidth = l;
        c.strokeText(text, w / 2, h / 2);
      }
    }),
    { color: true },
  );
}

export function bay(renderer) {
  const group = new THREE.Group(),
    env = new THREE.Scene(),
    { x: X, y: Y, back: B, door: D } = ROOM,
    wall = texture(wallPic, { color: true }),
    std = (o) => new THREE.MeshStandardMaterial(o),
    plain = std({ vertexColors: true, roughness: 0.7 }),
    shiny = std({ vertexColors: true, roughness: 0.32, metalness: 0.6 }),
    put = (g, m, p, r) => {
      const o = new THREE.Mesh(g, m);
      o.position.set(...p);
      if (r) o.rotation.set(...r);
      o.receiveShadow = true;
      group.add(o);
      return o;
    };
  wall.repeat.set(1.7, 1);
  const wm = std({ map: wall, roughness: 0.62 });
  put(new THREE.PlaneGeometry(D - B, Y), wm, [-X, Y / 2, (D + B) / 2], [0, PI / 2, 0]);
  put(new THREE.PlaneGeometry(D - B, Y), wm, [X, Y / 2, (D + B) / 2], [0, -PI / 2, 0]);
  put(new THREE.PlaneGeometry(2 * X, Y), wm, [0, Y / 2, B]);
  put(new THREE.PlaneGeometry(2 * X, D - B), std({ color: '#1b1a19', roughness: 1 }), [0, Y, (D + B) / 2], [PI / 2, 0, 0]);
  // Floor: see-through, so that the car below it looks like a reflection.
  const fm = texture(floorPic, { color: true, repeat: [4, 5] }),
    wet = texture(wetPic, { repeat: [2, 2.6] }),
    floor = put(new THREE.PlaneGeometry(2 * X, D - B + 14), std({ map: fm, roughnessMap: wet, roughness: 0.85, metalness: 0.1, transparent: true, opacity: 0.8, envMapIntensity: 0.55 }), [0, 0, (D + B) / 2 + 7], [-PI / 2, 0, 0]);
  floor.material.onBeforeCompile = (s) => {
    // Puddles let more of the reflection through.
    s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', 'diffuseColor.a = mix(0.52, 0.93, smoothstep(0.1, 0.7, roughnessFactor));\n#include <opaque_fragment>');
  };
  floor.renderOrder = 1;
  put(new THREE.PlaneGeometry(60, 60), new THREE.MeshBasicMaterial({ color: '#050607' }), [0, -2.4, 0], [-PI / 2, 0, 0]);
  // A drain across the floor.
  const solid = [part(cube(X * 1.4, 0.012, 0.2), '#0b0b0b', [0, 0.004, 0])],
    steel = [];
  for (let i = -20; i <= 20; i++) steel.push(part(cube(0.05, 0.02, 0.2), '#55585a', [i * 0.155, 0.008, 0]));
  // Pillars, beams, pipes, shelves with bottles, tyres, a tool chest.
  for (const e of [-1, 1])
    for (const z of [-4.2, -0.4, 3.4]) {
      solid.push(part(cube(0.28, Y, 0.32), '#3b3d40', [e * (X - 0.12), Y / 2, z]), part(cube(0.3, 0.5, 0.34), '#a8761a', [e * (X - 0.12), 0.9, z]), part(cube(0.31, 0.12, 0.35), '#121212', [e * (X - 0.12), 0.9, z]));
      solid.push(part(cube(X * 2, 0.24, 0.16), '#222326', [0, Y - 0.14, z]));
    }
  steel.push(part(cyl(0.05, 0.05, D - B, 12), '#8d5a34', [-X + 0.35, 3.3, (D + B) / 2], [PI / 2, 0, 0]), part(cyl(0.035, 0.035, D - B, 12), '#7b7f82', [-X + 0.35, 3.05, (D + B) / 2], [PI / 2, 0, 0]));
  const r = dice(4),
    cols = ['#b23a2a', '#d8a32c', '#2e7f8a', '#e4ddcb', '#4e8a45', '#8a4d9a', '#d06a24'];
  const shelf = (x, z, face) => {
    for (const y of [0.5, 1.1, 1.7, 2.3]) {
      steel.push(part(cube(0.42, 0.04, 2.2), '#5a5d60', [x, y, z]));
      for (let k = -0.95; k < 1; k += 0.15 + r() * 0.12) {
        const c = cols[(r() * cols.length) | 0],
          h = 0.16 + r() * 0.22,
          w = 0.045 + r() * 0.04;
        if (r() < 0.28) solid.push(part(cube(0.2, h, 0.15), c, [x + face * 0.05, y + 0.02 + h / 2, z + k]));
        else solid.push(part(cyl(w, w, h, 12), c, [x + face * 0.06, y + 0.02 + h / 2, z + k]), part(cyl(w * 0.4, w * 0.5, 0.06, 10), '#15161a', [x + face * 0.06, y + h + 0.05, z + k]));
      }
    }
    for (const k of [-1.08, 1.08]) for (const d of [-0.19, 0.19]) steel.push(part(cube(0.04, 2.5, 0.04), '#5a5d60', [x + d, 1.25, z + k]));
  };
  shelf(-X + 0.35, 1.5, 1);
  shelf(X - 0.35, -2.4, -1);
  for (const [x, z, n] of [[X - 0.55, 1.2, 4], [X - 0.6, 2.0, 3], [-X + 0.6, -5.4, 4]])
    for (let i = 0; i < n; i++) solid.push(part(new THREE.TorusGeometry(0.27, 0.11, 10, 26), '#111112', [x + (i % 2) * 0.03, 0.12 + i * 0.21, z], [PI / 2, 0, 0]));
  solid.push(part(cube(0.6, 0.95, 1.1), '#8f1d14', [-X + 0.5, 0.55, -2.4]), part(cube(0.66, 0.05, 1.16), '#1a1a1c', [-X + 0.5, 1.05, -2.4]));
  for (let i = 0; i < 5; i++) steel.push(part(cube(0.02, 0.02, 0.8), '#b9bcbf', [-X + 0.82, 0.22 + i * 0.17, -2.4]));
  // Hose reel and oil drums at the back wall.
  steel.push(part(new THREE.TorusGeometry(0.34, 0.07, 10, 30), '#b98a1c', [2.9, 1.6, B + 0.2]), part(new THREE.TorusGeometry(0.22, 0.06, 10, 30), '#a87a16', [2.9, 1.6, B + 0.22]));
  for (const x of [-3.2, -2.5]) solid.push(part(cyl(0.3, 0.3, 0.9, 22), x < -3 ? '#234a5c' : '#7a3a18', [x, 0.45, B + 0.5]));
  group.add(new THREE.Mesh(mergeGeometries(solid), plain), new THREE.Mesh(mergeGeometries(steel), shiny));
  // Lamps: tubes in long rows. They also make the lines in polished paint.
  const tube = new THREE.MeshBasicMaterial({ color: '#fff1d6' }),
    tubes = [];
  for (const x of [-1.9, 0, 1.9]) for (const z of [-3.6, -0.6, 2.4]) tubes.push(part(cube(0.1, 0.05, 2.3), '#ffffff', [x, Y - 0.36, z]));
  group.add(new THREE.Mesh(mergeGeometries(tubes), tube));
  // Neon on the back wall.
  const neon = (t, w, h, p, rot) => {
    const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    o.position.set(...p);
    if (rot) o.rotation.set(...rot);
    group.add(o);
    return o;
  };
  const n1 = neon(sign('GLEAM BAY', '#ff7a2c'), 4.4, 1.1, [0, 2.95, B + 0.06]),
    n2 = neon(sign('OPEN ALL NIGHT', '#35c8d8', 512, 96, 52), 2.4, 0.45, [X - 0.06, 2.75, 0.9], [0, -PI / 2, 0]);
  neon(sign('WASH + SHINE', '#35c8d8', 512, 96, 58), 2.6, 0.5, [-X + 0.06, 2.75, -2.2], [0, PI / 2, 0]);
  // The street through the open door.
  const street = canvas(512, 256, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#070b16');
    g.addColorStop(0.7, '#1b2130');
    g.addColorStop(1, '#0a0b0e');
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
    const q = dice(12);
    for (let x = 0; x < w; x += 34 + q() * 26) {
      const t = 40 + q() * 90;
      c.fillStyle = '#0a0c12';
      c.fillRect(x, t, 52, h);
      for (let y = t + 8; y < 196; y += 13)
        for (let k = 4; k < 48; k += 9)
          if (q() < 0.32) {
            c.fillStyle = q() < 0.8 ? '#d79a4a' : '#6fb6c4';
            c.fillRect(x + k, y, 5, 7);
          }
    }
    for (let i = 0; i < 9; i++) {
      const x = q() * w,
        l = c.createRadialGradient(x, 200, 0, x, 200, 34);
      l.addColorStop(0, ['#ffb35a', '#ff5a36', '#58d2e0'][i % 3]);
      l.addColorStop(1, '#0000');
      c.globalAlpha = 0.7;
      c.fillStyle = l;
      c.fillRect(x - 40, 160, 80, 80);
      c.globalAlpha = 1;
    }
  });
  put(new THREE.PlaneGeometry(34, 13), new THREE.MeshBasicMaterial({ map: texture(street, { color: true }) }), [0, 4.2, D + 12], [0, PI, 0]);
  put(cube(X * 2, 0.75, 0.3), std({ color: '#2d3034', roughness: 0.6, metalness: 0.5 }), [0, Y - 0.3, D]);
  const rain = new THREE.LineSegments(
    new THREE.BufferGeometry(),
    new THREE.LineBasicMaterial({ color: '#8fa9b8', transparent: true, opacity: 0.32 }),
  );
  {
    const p = [];
    for (let i = 0; i < 420; i++) {
      const x = (r() - 0.5) * 16,
        y = r() * 6,
        z = D + 0.5 + r() * 7;
      p.push(x, y, z, x + 0.03, y - 0.34, z);
    }
    rain.geometry.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  }
  group.add(rain);
  // Light.
  const hemi = new THREE.HemisphereLight('#8a94a4', '#2c241c', 0.75),
    key = new THREE.SpotLight('#ffe2b8', 95, 14, 1.0, 0.65, 1.8),
    warm = new THREE.PointLight('#ff7a30', 16, 9, 1.8),
    cold = new THREE.PointLight('#48c8dc', 12, 9, 1.8);
  key.position.set(1.4, 5.2, 1.8);
  key.target.position.set(0, 0.4, 0);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.camera.near = 1.5;
  key.shadow.camera.far = 9;
  key.shadow.bias = -0.0006;
  key.shadow.normalBias = 0.025;
  warm.position.set(0, 2.7, B + 0.9);
  cold.position.set(X - 0.8, 2.4, 1.4);
  group.add(hemi, key, key.target, warm, cold);
  // What paint reflects: a simple copy of the room with much brighter lamps.
  {
    const box = (w, h, d, c, p, k = 1) => {
      const o = new THREE.Mesh(cube(w, h, d), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k) }));
      o.position.set(...p);
      env.add(o);
    };
    env.background = new THREE.Color('#06070a');
    const room = new THREE.Mesh(cube(X * 2, Y, D - B), new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide }));
    const pos = room.geometry.attributes.position,
      col = [];
    for (let i = 0; i < pos.count; i++) col.push(...(pos.getY(i) > 0 ? [0.055, 0.055, 0.06] : [0.05, 0.044, 0.038]));
    room.geometry.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    room.position.set(0, Y / 2 - 1, (D + B) / 2);
    env.add(room);
    for (const x of [-1.9, 0, 1.9]) for (const z of [-3.6, -0.6, 2.4]) box(0.16, 0.05, 2.35, '#ffe9c6', [x, Y - 1.36, z], 15);
    for (const e of [-1, 1]) {
      box(0.05, 0.05, 9, e > 0 ? '#38c0d4' : '#ffb060', [e * (X - 0.1), 0.55, -0.5], 2.4);
      box(0.05, 1.3, 0.12, '#fff0d8', [e * (X - 0.1), 0.6, 3.6], 5);
    }
    box(4.2, 0.55, 0.05, '#ff6a20', [0, 1.95, B + 0.1], 3.2);
    box(7.5, 2.0, 0.05, '#28405c', [0, 0.6, D - 0.1], 0.7);
  }
  const pm = new THREE.PMREMGenerator(renderer),
    map = pm.fromScene(env, 0.008, 0.1, 30).texture;
  return {
    group,
    map,
    lamps: { hemi, key, warm, cold, tube },
    step(t) {
      const p = rain.geometry.attributes.position;
      for (let i = 0; i < p.count; i += 2) {
        let y = p.getY(i) - 0.16;
        if (y < 0) y += 6;
        p.setY(i, y);
        p.setY(i + 1, y - 0.34);
      }
      p.needsUpdate = true;
      const f = Math.sin(t * 31) * Math.sin(t * 7.3) > 0.86 ? 0.45 : 1;
      n1.material.opacity = f;
      warm.intensity = 16 * f;
      n2.material.opacity = 0.9 + 0.1 * Math.sin(t * 50);
    },
  };
}
