// Pure game physics & rules for Pancake Stack (no DOM / Three.js) so `node --test`
// can simulate full games deterministically.

export const LAYER_H = 0.44;
export const BASE_SIZE = 2.8;
export const PERFECT_TOL = 0.16;
export const GROW_STREAK = 5;
export const GROW_STEP = 0.26;
export const SWING_RANGE = 3.6;

export function seeded(seed) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export class Game {
  constructor(rng = Math.random) {
    this.rng = rng;
    this.events = [];
    this.reset();
  }

  reset() {
    this.events.length = 0;
    this.score = 0;
    this.combo = 0;
    this.stars = 0;
    this.revived = false;
    this.phase = 'idle'; // idle, sliding, over
    this.time = 0;
    this.stack = [
      { x: 0, z: 0, w: BASE_SIZE, d: BASE_SIZE, y: 0, flavor: 0 },
    ];
    this.active = null;
    this.falling = [];
    this.bonusStar = null;
  }

  get canRevive() {
    return !this.revived && this.score >= 3;
  }

  get top() {
    return this.stack[this.stack.length - 1];
  }

  get level() {
    return this.stack.length - 1;
  }

  start() {
    this.reset();
    this.phase = 'sliding';
    this._spawnNext();
  }

  _spawnNext() {
    const prev = this.top;
    const lvl = this.level + 1;
    const axis = lvl % 2 === 1 ? 'x' : 'z';
    const dir = this.rng() < 0.5 ? 1 : -1;
    const speed = Math.min(2.15 + lvl * 0.055, 4.4);
    const startOffset = -dir * SWING_RANGE;
    this.active = {
      axis,
      dir,
      speed,
      x: axis === 'x' ? prev.x + startOffset : prev.x,
      z: axis === 'z' ? prev.z + startOffset : prev.z,
      w: prev.w,
      d: prev.d,
      y: lvl * LAYER_H,
      flavor: lvl % 5,
    };
    this.bonusStar = lvl > 1 && lvl % 3 === 0
      ? { x: prev.x, z: prev.z, y: lvl * LAYER_H + 0.55, taken: false }
      : null;
  }

  /** Advance sliding pancake and falling slices by dt seconds. */
  update(dt) {
    this.time += dt;
    if (this.phase === 'sliding' && this.active) {
      const a = this.active;
      const prev = this.top;
      a[a.axis] += a.dir * a.speed * dt;
      const rel = a[a.axis] - prev[a.axis];
      if (rel > SWING_RANGE) {
        a[a.axis] = prev[a.axis] + SWING_RANGE;
        a.dir = -1;
      } else if (rel < -SWING_RANGE) {
        a[a.axis] = prev[a.axis] - SWING_RANGE;
        a.dir = 1;
      }
    }

    for (let i = this.falling.length - 1; i >= 0; i--) {
      const f = this.falling[i];
      f.vy -= 18 * dt;
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      f.z += f.vz * dt;
      f.rx += f.vrx * dt;
      f.rz += f.vrz * dt;
      f.age += dt;
      if (f.age > 2.2) this.falling.splice(i, 1);
    }
  }

  /** Player taps to drop the sliding pancake onto the stack. */
  drop() {
    if (this.phase !== 'sliding' || !this.active) return null;
    const a = this.active;
    const prev = this.top;
    const axis = a.axis;
    const dim = axis === 'x' ? 'w' : 'd';
    const delta = a[axis] - prev[axis];
    const absDelta = Math.abs(delta);
    const size = prev[dim];

    // Complete miss -> toppled!
    if (absDelta >= size) {
      this.falling.push({
        x: a.x,
        y: a.y,
        z: a.z,
        w: a.w,
        d: a.d,
        flavor: a.flavor,
        vx: (axis === 'x' ? Math.sign(delta) : 0) * 1.4,
        vy: 0.4,
        vz: (axis === 'z' ? Math.sign(delta) : 0) * 1.4,
        rx: 0,
        rz: 0,
        vrx: axis === 'z' ? Math.sign(delta) * 2.8 : 0.4,
        vrz: axis === 'x' ? -Math.sign(delta) * 2.8 : 0.4,
        age: 0,
      });
      this.active = null;
      this.phase = 'over';
      this.events.push({ type: 'miss', x: a.x, y: a.y, z: a.z });
      return 'miss';
    }

    let placed;
    let perfect = false;
    let grew = false;
    let slice = null;

    if (absDelta <= PERFECT_TOL) {
      // Sweet spot: snap cleanly to center, build combo, widen on streak!
      perfect = true;
      this.combo += 1;
      let newW = prev.w;
      let newD = prev.d;
      if (this.combo > 0 && this.combo % GROW_STREAK === 0) {
        const grownW = Math.min(BASE_SIZE, prev.w + GROW_STEP);
        const grownD = Math.min(BASE_SIZE, prev.d + GROW_STEP);
        if (grownW > prev.w + 0.01 || grownD > prev.d + 0.01) {
          newW = grownW;
          newD = grownD;
          grew = true;
        }
      }
      placed = { x: prev.x, z: prev.z, w: newW, d: newD, y: a.y, flavor: a.flavor };
    } else {
      // Slice off overhanging trim.
      this.combo = 0;
      const overlap = size - absDelta;
      const newCenter = prev[axis] + delta / 2;
      placed = {
        x: axis === 'x' ? newCenter : prev.x,
        z: axis === 'z' ? newCenter : prev.z,
        w: axis === 'x' ? overlap : prev.w,
        d: axis === 'z' ? overlap : prev.d,
        y: a.y,
        flavor: a.flavor,
      };
      const sign = Math.sign(delta);
      const cutCenter = newCenter + sign * (overlap / 2 + absDelta / 2);
      slice = {
        x: axis === 'x' ? cutCenter : prev.x,
        y: a.y,
        z: axis === 'z' ? cutCenter : prev.z,
        w: axis === 'x' ? absDelta : prev.w,
        d: axis === 'z' ? absDelta : prev.d,
        flavor: a.flavor,
        vx: (axis === 'x' ? sign : 0) * 1.6,
        vy: 0.6,
        vz: (axis === 'z' ? sign : 0) * 1.6,
        rx: 0,
        rz: 0,
        vrx: axis === 'z' ? sign * 3.4 : 0.3,
        vrz: axis === 'x' ? -sign * 3.4 : 0.3,
        age: 0,
      };
      this.falling.push(slice);
    }

    this.stack.push(placed);
    const points = perfect ? 1 + Math.min(this.combo, 5) : 1;
    this.score += points;

    let gotStar = false;
    if (this.bonusStar && !this.bonusStar.taken && absDelta < 0.55) {
      this.bonusStar.taken = true;
      this.stars += 1;
      this.score += 2;
      gotStar = true;
    }

    this.events.push({
      type: 'land',
      perfect,
      grew,
      gotStar,
      combo: this.combo,
      points: points + (gotStar ? 2 : 0),
      placed,
      slice,
    });

    this._spawnNext();
    return perfect ? 'perfect' : 'slice';
  }

  /** Rewarded second chance: widens top pancake slightly and resumes sliding. */
  revive() {
    if (!this.canRevive) return false;
    this.revived = true;
    const prev = this.top;
    prev.w = Math.min(BASE_SIZE, Math.max(prev.w + 0.55, BASE_SIZE * 0.65));
    prev.d = Math.min(BASE_SIZE, Math.max(prev.d + 0.55, BASE_SIZE * 0.65));
    this.phase = 'sliding';
    this._spawnNext();
    this.events.push({ type: 'revive', top: prev });
    return true;
  }

  drainEvents() {
    return this.events.splice(0);
  }
}

/** Simple bot used in automated tests to prove a run can stack dozens of pancakes. */
export class Bot {
  constructor(game, accuracy = 0.06) {
    this.game = game;
    this.accuracy = accuracy;
  }

  update() {
    const g = this.game;
    if (g.phase !== 'sliding' || !g.active) return;
    const dist = Math.abs(g.active[g.active.axis] - g.top[g.active.axis]);
    if (dist <= this.accuracy) g.drop();
  }
}
