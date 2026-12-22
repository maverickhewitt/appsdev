import assert from 'node:assert/strict';
import test from 'node:test';
import { STEPS, playStep } from '../src/music.js';

test('every step of the loop has valid notes, and bass only during a run', () => {
  const count = (full) => {
    let notes = 0;
    const param = { setValueAtTime() {}, exponentialRampToValueAtTime() {} };
    const ctx = {
      createGain: () => ({ gain: param, connect() {} }),
      createOscillator: () => {
        notes++;
        return {
          frequency: { set value(v) { assert.ok(v > 60 && v < 4000, `pitch ${v}`); } },
          connect: (g) => g, start() {}, stop() {},
        };
      },
    };
    for (let s = 0; s < STEPS; s++) playStep(ctx, {}, s, s, full);
    return notes;
  };
  assert.equal(STEPS, 128);
  assert.ok(count(true) > count(false));
});
