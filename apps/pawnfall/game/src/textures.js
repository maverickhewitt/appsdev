// Surfaces, all calculated at the start: no picture files.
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
export const leather = pixels(192, (u, v) => {
  const a = noise(u * 24, v * 24, 24),
    b = noise(u * 64, v * 64, 64);
  return 0.55 + Math.abs(a - 0.5) * 0.5 + b * 0.25;
});
export const rough = pixels(192, (u, v) => 0.5 + noise(u * 16, v * 16, 16) * 0.28 + noise(u * 96, v * 96, 96) * 0.22);
/** Old stone: blotches, pores and a few cracks. */
export const stone = pixels(256, (u, v) => {
  const big = noise(u * 5, v * 5, 5),
    mid = noise(u * 17, v * 17, 17),
    fine = noise(u * 90, v * 90, 90),
    crack = Math.abs(noise(u * 9 + 9, v * 9 + 3, 9) + noise(u * 31, v * 31, 31) * 0.45 - 0.72) + noise(u * 6, v * 6 + 2, 6) * 0.09;
  return (0.62 + big * 0.2 + mid * 0.12 + fine * 0.14) * (crack < 0.045 ? 0.62 + crack * 8 : 1);
});
/** Rows of rough blocks for the walls. */
export const blocks = canvas(512, 512, (x) => {
  x.fillStyle = '#16130f';
  x.fillRect(0, 0, 512, 512);
  for (let j = 0; j < 8; j++)
    for (let i = -1; i < 5; i++) {
      const k = 0.62 + noise(i * 5.3 + 11, j * 4.7 + 2) * 0.38,
        c = Math.round(178 * k);
      x.fillStyle = `rgb(${c}, ${c * 0.96}, ${c * 0.9})`;
      x.beginPath();
      x.roundRect(i * 128 + (j % 2) * 58 + 3, j * 64 + 3, 122, 58, 7);
      x.fill();
      x.fillStyle = 'rgba(0,0,0,.2)';
      x.fillRect(i * 128 + (j % 2) * 58 + 5, j * 64 + 50, 118, 9);
      x.fillStyle = 'rgba(255,240,220,.1)';
      x.fillRect(i * 128 + (j % 2) * 58 + 5, j * 64 + 4, 118, 5);
    }
  const d = x.getImageData(0, 0, 512, 512);
  for (let i = 0; i < d.data.length; i += 4) {
    const p = i / 4,
      m = 0.7 + noise((p % 512) / 4, Math.floor(p / 512) / 4, 128) * 0.45;
    for (let n = 0; n < 3; n++) d.data[i + n] *= m;
  }
  x.putImageData(d, 0, 0);
});
