// Surfaces, all calculated at the start: no picture files.
import * as THREE from 'three';
import * as W from './core.js';
const N = 256,
  table = new Float32Array(N * N);
{
  let r = 77;
  for (let i = 0; i < table.length; i++) table[i] = (r = (r * 16807) % 2147483647) / 2147483647;
}
/** Soft noise that repeats every `wrap` steps. */
export function noise(x, y, wrap = 256) {
  const xi = Math.floor(x),
    yi = Math.floor(y),
    fx = x - xi,
    fy = y - yi,
    u = fx * fx * (3 - 2 * fx),
    v = fy * fy * (3 - 2 * fy),
    at = (a, b) => table[(((b % wrap) + wrap) % wrap) * N + (((a % wrap) + wrap) % wrap)];
  return (at(xi, yi) * (1 - u) + at(xi + 1, yi) * u) * (1 - v) + (at(xi, yi + 1) * (1 - u) + at(xi + 1, yi + 1) * u) * v;
}
export function canvas(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  if (draw) draw(c.getContext('2d', { willReadFrequently: true }), w, h);
  return c;
}
export const texture = (c, { color = false, repeat } = {}) => {
  const t = new THREE.CanvasTexture(c);
  if (color) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (repeat) t.repeat.set(...repeat);
  t.anisotropy = 4;
  return t;
};
/** Multiplies a picture with noise: stains and grain. */
function age(x, size, big = 0.3, fine = 0.2, streaks = 0) {
  const d = x.getImageData(0, 0, size, size);
  for (let i = 0; i < d.data.length; i += 4) {
    const px = (i / 4) % size,
      py = Math.floor(i / 4 / size),
      m = 1 - big / 2 - fine / 2 + noise((px / size) * 5, (py / size) * 5, 5) * big + noise((px / size) * 85, (py / size) * 85, 85) * fine - noise((px / size) * 26, (py / size) * 2, 26) ** 3 * streaks;
    for (let k = 0; k < 3; k++) d.data[i + k] *= m;
  }
  x.putImageData(d, 0, 0);
}
const S = 256;
/** One surface per kind of block. A picture covers two metres; windows and boxes cover one block. */
const DRAW = {
  [W.BRICK]: (x) => {
    x.fillStyle = '#6d655c';
    x.fillRect(0, 0, S, S);
    for (let j = 0; j < 12; j++)
      for (let i = -1; i < 5; i++) {
        const k = 175 + noise(i * 5.3 + 11, j * 4.7 + 2) * 80,
          h = S / 12;
        x.fillStyle = `rgb(${k}, ${k * 0.97}, ${k * 0.95})`;
        x.fillRect(i * 64 + (j % 2) * 32 + 1.5, j * h + 1.5, 61, h - 3);
        x.fillStyle = 'rgba(0,0,0,.22)';
        x.fillRect(i * 64 + (j % 2) * 32 + 1.5, j * h + h - 5, 61, 3);
      }
    age(x, S, 0.32, 0.25, 0.35);
  },
  [W.CONCRETE]: (x) => {
    x.fillStyle = '#d8d6d2';
    x.fillRect(0, 0, S, S);
    x.fillStyle = 'rgba(0,0,0,.3)';
    x.fillRect(0, 0, S, 3);
    x.fillRect(0, 0, 3, S);
    for (const a of [32, 224]) for (const b of [32, 224]) x.beginPath(), x.arc(a, b, 4, 0, 7), x.fill();
    age(x, S, 0.3, 0.2, 0.25);
  },
  [W.GLASS]: (x) => {
    x.fillStyle = '#b9b2a6';
    x.fillRect(0, 0, S, S);
    const g = x.createLinearGradient(0, 0, S, S);
    g.addColorStop(0, '#3a4a58');
    g.addColorStop(0.5, '#1b242d');
    g.addColorStop(1, '#2c3a46');
    x.fillStyle = g;
    x.fillRect(26, 22, 204, 206);
    x.fillStyle = '#8f897e';
    x.fillRect(122, 22, 12, 206);
    x.fillRect(26, 92, 204, 9);
    x.fillStyle = 'rgba(0,0,0,.35)';
    x.fillRect(26, 22, 204, 10);
    x.fillStyle = '#d2cbbd';
    x.fillRect(12, 228, 232, 14);
    age(x, S, 0.2, 0.1, 0.2);
  },
  [W.PLASTER]: (x) => {
    x.fillStyle = '#e6e2da';
    x.fillRect(0, 0, S, S);
    x.fillStyle = '#b5ab9c';
    for (let n = 0; n < 3; n++) {
      x.beginPath();
      const u = noise(n * 3.3, 5) * S,
        v = noise(n * 7.1, 9) * S;
      for (let a = 0; a < 7; a += 0.5) x.lineTo(u + Math.cos(a) * (6 + noise(a * 3, n) * 22), v + Math.sin(a) * (4 + noise(a * 2, n + 9) * 14));
      x.fill();
    }
    x.fillStyle = 'rgba(0,0,0,.16)';
    x.fillRect(0, 0, S, 2.5);
    age(x, S, 0.36, 0.2, 0.22);
  },
  [W.STEEL]: (x) => {
    x.fillStyle = '#c9ccd0';
    x.fillRect(0, 0, S, S);
    x.fillStyle = 'rgba(0,0,0,.3)';
    for (let i = 0; i < 4; i++) x.fillRect(0, i * 64, S, 4), x.fillRect(i * 128 + 60, 0, 8, S);
    x.fillStyle = '#8e9298';
    for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) x.beginPath(), x.arc(i * 32 + 16, j * 32 + 16, 3.4, 0, 7), x.fill();
    age(x, S, 0.6, 0.2, 0.7);
  },
  [W.WOOD]: (x) => {
    for (let i = 0; i < 8; i++) {
      const k = 190 + noise(i * 3.1, 4) * 60;
      x.fillStyle = `rgb(${k}, ${k * 0.86}, ${k * 0.7})`;
      x.fillRect(i * 32, 0, 32, S);
      x.fillStyle = 'rgba(0,0,0,.5)';
      x.fillRect(i * 32, 0, 2.5, S);
    }
    x.fillStyle = 'rgba(0,0,0,.13)';
    for (let i = 0; i < 90; i++) x.fillRect(noise(i, 1) * S, noise(i, 5) * S, 1.6, 50);
    age(x, S, 0.35, 0.2, 0.3);
  },
  [W.TILE]: (x) => {
    x.fillStyle = '#5a5552';
    x.fillRect(0, 0, S, S);
    for (let j = 0; j < 9; j++)
      for (let i = -1; i < 9; i++) {
        const k = 165 + noise(i * 2.7 + 5, j * 3.3) * 80;
        x.fillStyle = `rgb(${k}, ${k * 0.96}, ${k * 0.93})`;
        x.beginPath();
        x.roundRect(i * 32 + (j % 2) * 16 + 1, j * 32 - 12, 30, 40, 9);
        x.fill();
      }
    age(x, S, 0.35, 0.2);
  },
  [W.SAFE]: (x) => {
    x.fillStyle = '#4a4f55';
    x.fillRect(0, 0, S, S);
    x.strokeStyle = '#d2a03a';
    x.lineWidth = 12;
    x.strokeRect(18, 18, 220, 220);
    x.beginPath();
    x.arc(128, 128, 46, 0, 7);
    x.stroke();
    for (let a = 0; a < 6; a += Math.PI / 2) x.beginPath(), x.moveTo(128, 128), x.lineTo(128 + Math.cos(a) * 70, 128 + Math.sin(a) * 70), x.stroke();
    age(x, S, 0.2, 0.15);
  },
  [W.STONE]: (x) => {
    x.fillStyle = '#4f4a44';
    x.fillRect(0, 0, S, S);
    for (let j = 0; j < 4; j++)
      for (let i = -1; i < 3; i++) {
        const k = 160 + noise(i * 5.3 + 3, j * 4.7 + 8) * 85;
        x.fillStyle = `rgb(${k}, ${k * 0.97}, ${k * 0.92})`;
        x.beginPath();
        x.roundRect(i * 128 + (j % 2) * 64 + 2, j * 64 + 2, 124, 60, 8);
        x.fill();
      }
    age(x, S, 0.4, 0.3, 0.25);
  },
};
DRAW[W.SLAB] = DRAW[W.CONCRETE];
DRAW[W.BARREL] = (x) => {
  x.fillStyle = '#b3261a';
  x.fillRect(0, 0, S, S);
  age(x, S, 0.3, 0.2, 0.4);
};
/** All surfaces in one texture with layers, so that every block can share one material. */
export function layers() {
  const n = 12,
    data = new Uint8Array(S * S * 4 * n);
  for (let k = 1; k < n; k++) data.set(canvas(S, S, DRAW[k]).getContext('2d').getImageData(0, 0, S, S).data, k * S * S * 4);
  const t = new THREE.DataArrayTexture(data, S, S, n);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}
/** Muddy ground with tyre tracks. */
export const ground = canvas(512, 512, (x) => {
  x.fillStyle = '#8d8478';
  x.fillRect(0, 0, 512, 512);
  x.globalAlpha = 0.25;
  x.fillStyle = '#3f382f';
  for (const [a, w] of [[90, 26], [150, 26], [380, 22], [430, 22]]) for (let y = 0; y < 512; y += 12) x.fillRect(a + Math.sin((y / 512) * 6.283) * 14, y, w, 7);
  x.globalAlpha = 1;
  const d = x.getImageData(0, 0, 512, 512);
  for (let i = 0; i < d.data.length; i += 4) {
    const px = ((i / 4) % 512) / 512,
      py = Math.floor(i / 2048) / 512,
      m = 0.42 + noise(px * 6, py * 6, 6) * 0.42 + noise(px * 30, py * 30, 30) * 0.24 + noise(px * 150, py * 150, 150) * 0.24;
    for (let k = 0; k < 3; k++) d.data[i + k] *= m;
  }
  x.putImageData(d, 0, 0);
});
/** Distant houses: dark walls, some windows are lit. */
export const city = [0, 1].map((lit) =>
  canvas(256, 512, (x) => {
    x.fillStyle = lit ? '#000' : '#9a968f';
    x.fillRect(0, 0, 256, 512);
    for (let j = 0; j < 20; j++)
      for (let i = 0; i < 8; i++) {
        const on = noise(i * 7.7 + 3, j * 5.1 + 9) > 0.74;
        x.fillStyle = on ? (noise(i, j) > 0.5 ? '#ffc877' : '#cfe0ff') : lit ? '#000' : '#4a4c50';
        x.fillRect(i * 32 + 8, j * 25.6 + 6, 16, 14);
      }
    if (!lit) age(x, 256, 0.3, 0.1, 0.3);
  }),
);
/** One soft puff of dust. */
export const puff = canvas(128, 128, (x) => {
  const d = x.createImageData(128, 128);
  for (let j = 0; j < 128; j++)
    for (let i = 0; i < 128; i++) {
      const r = Math.hypot(i - 64, j - 64) / 64,
        n = noise(i / 16, j / 16) * 0.6 + noise(i / 7, j / 7) * 0.4,
        o = (j * 128 + i) * 4;
      d.data[o] = d.data[o + 1] = d.data[o + 2] = 200 + n * 55 - (j / 128) * 60;
      d.data[o + 3] = Math.max(0, Math.min(1, (1 - r) * 1.7)) * (0.35 + n * 0.65) * 255;
    }
  x.putImageData(d, 0, 0);
});
export const glow = canvas(64, 64, (x) => {
  const g = x.createRadialGradient(32, 32, 1, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.25, 'rgba(255,255,255,.55)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, 64, 64);
});
export const stripes = canvas(128, 32, (x) => {
  x.fillStyle = '#d9a21f';
  x.fillRect(0, 0, 128, 32);
  x.fillStyle = '#1b1a18';
  for (let i = -1; i < 5; i++) x.beginPath(), x.moveTo(i * 32, 32), x.lineTo(i * 32 + 16, 32), x.lineTo(i * 32 + 48, 0), x.lineTo(i * 32 + 32, 0), x.fill();
});
/** Clouds. */
export const puffy = canvas(256, 256, (x) => {
  const d = x.createImageData(256, 256);
  for (let i = 0; i < 65536; i++) {
    const u = (i % 256) / 256,
      v = Math.floor(i / 256) / 256,
      n = noise(u * 5, v * 5, 5) * 0.5 + noise(u * 11, v * 11, 11) * 0.28 + noise(u * 25, v * 25, 25) * 0.15 + noise(u * 60, v * 60, 60) * 0.07;
    d.data.set([n * 255, n * 255, n * 255, 255], i * 4);
  }
  x.putImageData(d, 0, 0);
});
/** Boards around a building site. */
export const hoarding = canvas(512, 128, (x) => {
  for (let i = 0; i < 16; i++) {
    const k = 0.75 + noise(i * 3.7, 2) * 0.35;
    x.fillStyle = i % 8 < 4 ? `rgb(${70 * k}, ${88 * k}, ${98 * k})` : `rgb(${120 * k}, ${112 * k}, ${98 * k})`;
    x.fillRect(i * 32, 0, 31, 128);
  }
  x.drawImage(stripes, 0, 108, 512, 20);
  x.fillStyle = '#c9bfa8';
  x.fillRect(56, 26, 104, 62);
  x.fillStyle = '#a3281c';
  x.font = '700 22px sans-serif';
  x.fillText('DANGER', 62, 54);
  x.font = '700 15px sans-serif';
  x.fillText('BLASTING', 68, 76);
});
export const hotel = canvas(256, 72, (x) => {
  x.fillStyle = '#25100e';
  x.fillRect(0, 0, 256, 72);
  x.font = '700 58px Fredoka, sans-serif';
  x.textAlign = 'center';
  x.shadowColor = '#ff5a3a';
  x.shadowBlur = 12;
  x.fillStyle = '#ffb090';
  x.fillText('HOTEL', 128, 57);
});
