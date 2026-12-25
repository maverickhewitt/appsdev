// A player for the tests: tries a few sensible things and keeps the best one.
import { NX, NZ, NY, mx, at } from '../src/core.js';
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
/** Runs until nothing moves any more. */
export function settle(w, limit = 1600) {
  let n = 0;
  do {
    w.step();
    w.events.length = 0;
  } while (w.busy && ++n < limit);
  return n;
}
/** Blocks of the job in one level that can be seen from this side. */
export function face(w, y, d) {
  const l = [],
    [dx, dz] = DIRS[d];
  for (let k = 0; k < 48; k++)
    for (let s = 0; s < 48; s++) {
      const x = dx ? (dx > 0 ? NX - 1 - s : s) : k,
        z = dz ? (dz > 0 ? NZ - 1 - s : s) : k,
        i = at(x, y, z);
      if (w.type[i]) {
        if (!w.own[i]) l.push([x, y, z]);
        break;
      }
    }
  return l;
}
/** `m` sticks next to each other on one side. */
function volley(w, l, m, size = 3.1, power = 4.2) {
  for (let k = 0; k < m; k++) {
    const [x, y, z] = l[Math.floor(((k + 0.5) / m) * l.length)];
    w.fuse(mx(x), y + 0.5, mx(z), k * 0.12, size, power);
  }
}
export function options(w, kit) {
  const out = [];
  let low = 0;
  while (low < NY && ![0, 1, 2, 3].some((d) => face(w, low, d).length)) low++;
  for (let d = 0; d < 4; d++) {
    const v = DIRS[d];
    for (const y of [low + 1, low + 4]) {
      const l = face(w, y, d);
      if (!l.length) continue;
      const mid = l[l.length >> 1];
      for (const m of [1, 2, 3, 4]) if (m <= kit.tnt) out.push({ use: { tnt: m }, run: (x) => volley(x, l, m) });
      if (kit.rocket) out.push({ use: { rocket: 1 }, run: (x) => x.rocket([mx(mid[0]) + v[0] * 9, y + 0.5, mx(mid[2]) + v[1] * 9], [-v[0], 0, -v[1]]) });
    }
    if (kit.ball)
      for (const y of [low + 2, Math.round(w.top * 0.45)]) {
        const l = face(w, y, d);
        if (l.length) out.push({ use: { ball: 1 }, run: (x) => x.swing([mx(l[l.length >> 1][0]), y + 0.5, mx(l[l.length >> 1][2])], [-v[0], 0, -v[1]]) });
      }
  }
  return out;
}
/** Plays a whole job. Returns the way with the fewest tools it could find. */
export function play(w, kit, goal, tries = 3) {
  const used = { tnt: 0, ball: 0, rocket: 0 },
    left = { ...kit };
  let now = w;
  for (let n = 0; n < tries && now.done * 100 < goal; n++) {
    let best = null;
    for (const o of options(now, left)) {
      const x = now.copy();
      o.run(x);
      settle(x);
      const cost = Object.values(o.use)[0],
        won = x.done * 100 >= goal,
        score = x.done - now.done - x.hurt / Math.max(1, x.others) * 0.4 - cost * 0.02 + (won ? 1 - cost * 0.1 : 0);
      if (!best || score > best.score) best = { score, x, use: o.use };
    }
    if (!best) break;
    now = best.x;
    for (const k in best.use) (used[k] += best.use[k]), (left[k] -= best.use[k]);
  }
  return { done: now.done, hurt: now.hurt, used, tools: used.tnt + used.ball + used.rocket };
}
