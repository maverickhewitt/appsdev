// Surfaces, all calculated at the start: no picture files. Grey pictures are
// tinted by the colour of the material, so one grain serves every wood.
import * as THREE from 'three';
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
  if (draw) draw(c.getContext('2d'), w, h);
  return c;
}
function pixels(size, f) {
  return canvas(size, size, (x) => {
    const d = x.createImageData(size, size);
    for (let j = 0; j < size; j++)
      for (let i = 0; i < size; i++) {
        const v = f(i / size, j / size) * 255,
          o = (j * size + i) * 4;
        d.data[o] = d.data[o + 1] = d.data[o + 2] = v;
        d.data[o + 3] = 255;
      }
    x.putImageData(d, 0, 0);
  });
}
export const texture = (c, { color = false, repeat } = {}) => {
  const t = new THREE.CanvasTexture(c);
  if (color) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (repeat) t.repeat.set(...repeat);
  t.anisotropy = 4;
  return t;
};
/** Wood: growth rings that wander, with fine fibres along the grain (up and down). */
export const grain = pixels(384, (u, v) => {
  const bend = noise(u * 3, v * 2, 6) * 1.5 + noise(u * 6, v * 5, 12) * 0.35,
    ring = (u * 7 + bend) % 1,
    line = ring < 0.8 ? ring / 0.8 : (1 - ring) / 0.2,
    fibre = noise(u * 128, v * 8, 128) * 0.6 + noise(u * 64, v * 3, 64) * 0.4,
    pore = noise(u * 192, v * 16, 192) > 0.86 ? 0.13 : 0;
  return 0.98 - line ** 2.2 * 0.27 - fibre * 0.16 - pore * (0.4 + line);
});
export const leather = pixels(192, (u, v) => {
  const a = noise(u * 24, v * 24, 24),
    b = noise(u * 64, v * 64, 64);
  return 0.55 + Math.abs(a - 0.5) * 0.5 + b * 0.25;
});
export const rough = pixels(192, (u, v) => 0.5 + noise(u * 16, v * 16, 16) * 0.28 + noise(u * 96, v * 96, 96) * 0.22);
export const plaid = (a, b, c) =>
  canvas(128, 128, (x) => {
    x.fillStyle = a;
    x.fillRect(0, 0, 128, 128);
    x.globalAlpha = 0.62;
    x.fillStyle = b;
    x.fillRect(0, 20, 128, 44);
    x.fillRect(20, 0, 44, 128);
    x.fillStyle = c;
    x.globalAlpha = 0.5;
    x.fillRect(0, 96, 128, 5);
    x.fillRect(96, 0, 5, 128);
    x.globalAlpha = 0.09;
    x.fillStyle = '#000';
    for (let i = 0; i < 128; i += 4) x.fillRect(0, i, 128, 2);
  });
export const brick = canvas(512, 512, (x) => {
  x.fillStyle = '#2b2421';
  x.fillRect(0, 0, 512, 512);
  for (let j = 0; j < 16; j++)
    for (let i = -1; i < 8; i++) {
      const k = noise(i * 7.3 + 9, j * 3.1, 256),
        q = noise(i * 3.7 + 40, j * 9.1, 256);
      x.fillStyle = `rgb(${92 + k * 46}, ${56 + k * 24 + q * 8}, ${44 + k * 14 + q * 10})`;
      x.fillRect(i * 64 + (j % 2) * 32 + 2, j * 32 + 2, 60, 28);
      x.fillStyle = 'rgba(0,0,0,.16)';
      x.fillRect(i * 64 + (j % 2) * 32 + 2, j * 32 + 25, 60, 5);
      x.fillStyle = 'rgba(255,220,190,.07)';
      x.fillRect(i * 64 + (j % 2) * 32 + 2, j * 32 + 2, 60, 4);
    }
  const d = x.getImageData(0, 0, 512, 512);
  for (let i = 0; i < d.data.length; i += 4) {
    const p = i / 4,
      m = 0.78 + noise((p % 512) / 3, Math.floor(p / 512) / 3, 170) * 0.4;
    for (let k = 0; k < 3; k++) d.data[i + k] *= m;
  }
  x.putImageData(d, 0, 0);
});
