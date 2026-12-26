import assert from 'node:assert/strict';
import test from 'node:test';
import { BASE_SIZE, Bot, Game, GROW_STREAK, seeded } from '../src/core.js';

test('perfect drops build combo and widen shrunk pancakes on streak', () => {
  const g = new Game(seeded(42));
  g.start();
  // First do a slightly off-center slice so width shrinks
  g.active.x = 0.6;
  assert.equal(g.drop(), 'slice');
  const shrunkW = g.top.w;
  assert.ok(shrunkW < BASE_SIZE);
  assert.equal(g.combo, 0);

  // Now nail GROW_STREAK perfect drops in a row
  for (let i = 0; i < GROW_STREAK; i++) {
    g.active[g.active.axis] = g.top[g.active.axis];
    assert.equal(g.drop(), 'perfect');
  }
  assert.equal(g.combo, GROW_STREAK);
  assert.ok(g.top.w > shrunkW, 'streak should widen pancake');
});

test('missing completely ends the run and revive restores play', () => {
  const g = new Game(seeded(7));
  g.start();
  for (let i = 0; i < 4; i++) {
    g.active[g.active.axis] = g.top[g.active.axis];
    g.drop();
  }
  g.active[g.active.axis] = g.top[g.active.axis] + BASE_SIZE + 1;
  assert.equal(g.drop(), 'miss');
  assert.equal(g.phase, 'over');
  assert.equal(g.canRevive, true);

  assert.equal(g.revive(), true);
  assert.equal(g.phase, 'sliding');
  assert.equal(g.canRevive, false);
});

test('bot reliably stacks 35+ pancakes in a full simulated run', () => {
  const g = new Game(seeded(99));
  const bot = new Bot(g, 0.08);
  g.start();
  for (let step = 0; step < 3000 && g.level < 35; step++) {
    g.update(1 / 60);
    bot.update();
  }
  assert.ok(g.level >= 35, `expected 35+ stacked, got ${g.level}`);
  assert.ok(g.score > 100);
  assert.ok(g.stars >= 5);
});
