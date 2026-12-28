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
