import assert from 'node:assert/strict';
import { test } from 'node:test';
import { THINGS, half } from '../src/models.js';

/** Area of the flat faces on the cut that look towards the other half. */
function face(g, side) {
  const p = g.attributes.position,
    n = g.attributes.normal;
  let area = 0;
  for (let i = 0; i < p.count; i += 3) {
    if (Math.abs(n.getZ(i) + side) > 1e-6 || [0, 1, 2].some((k) => Math.abs(p.getZ(i + k)) > 0.005)) continue;
    const x = (k) => p.getX(i + k) - p.getX(i),
      y = (k) => p.getY(i + k) - p.getY(i);
    area += ((x(1) * y(2) - y(1) * x(2)) / 2) * -side;
  }
  return area;
}

test('both halves of everything have a whole cut face', () => {
  for (const kind of Object.keys(THINGS))
    for (const part of THINGS[kind]().flat(Infinity)) {
      if (!part.inside) continue;
      const [a, b] = [1, -1].map((side) => face(half([{ ...part, rind: undefined }], side), side));
      assert.ok(Math.abs(a - b) < 0.002, `${kind}: ${a} and ${b}`);
    }
  const melon = THINGS.melon()[0];
  assert.ok(Math.abs(face(half([{ ...melon, rind: undefined }], 1), 1) - Math.PI * 0.48 ** 2) < 0.02);
});
