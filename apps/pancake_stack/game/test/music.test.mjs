import assert from 'node:assert/strict';
import test from 'node:test';
import { playStep, STEP, STEPS } from '../src/music.js';

test('music-box loop plays notes on every bar without throwing', () => {
  let notes = 0;
  const fakeCtx = {
    createOscillator() {
      return {
        type: 'sine',
        frequency: { value: 0 },
        connect() { return { connect() {} }; },
        start() { notes++; },
        stop() {},
      };
    },
    createGain() {
      return {
        gain: {
          setValueAtTime() {},
          exponentialRampToValueAtTime() {},
        },
        connect() {},
      };
    },
  };
  for (let s = 0; s < STEPS; s++) {
    playStep(fakeCtx, {}, s, s * STEP, true);
  }
  assert.ok(notes > 100, `expected > 100 scheduled notes, got ${notes}`);
});
