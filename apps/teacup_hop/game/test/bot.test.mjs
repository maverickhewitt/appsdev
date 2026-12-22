import assert from 'node:assert/strict';
import test from 'node:test';
import {
  Bot, Game, LEVEL_OFF, MAX_HOP, MIN_HOP, cupPatience, cupRadius, holdFor, seeded,
} from '../src/core.js';

const STEP = 1 / 60;

function play(seed, options, maxCups) {
  const game = new Game(seeded(seed));
  const bot = new Bot(game, options);
  while (game.phase !== 'over' && game.index < maxCups) {
    bot.step(STEP);
    game.update(STEP);
    game.events.length = 0;
  }
  return game;
}

test('the automatic player passes 300 cups on 300 different runs', () => {
  for (let seed = 1; seed <= 300; seed++) {
    const g = play(seed, {}, 300);
    assert.ok(g.index >= 300, `seed ${seed} stopped at cup ${g.index} (${g.reason})`);
  }
});

test('every gap is within reach, wherever a sliding cup is or stopped', () => {
  for (let seed = 1; seed <= 300; seed++) {
    const g = new Game(seeded(seed));
    g.ensure(400);
    for (let i = 1; i <= 400; i++) {
      const a = g.cups[i - 1];
      const b = g.cups[i];
      assert.ok(!(a.amp && b.amp), 'two sliding cups in a row');
      for (const s of [-1, 0, 1]) {
        for (const u of [-1, 0, 1]) {
          const gap = Math.hypot(
            b.x + b.dx * b.amp * u - a.x - a.dx * a.amp * s,
            b.z + b.dz * b.amp * u - a.z - a.dz * a.amp * s,
          );
          assert.ok(gap >= MIN_HOP && gap <= MAX_HOP, `seed ${seed} cup ${i}: gap ${gap}`);
        }
      }
    }
  }
});

test('there is always time to charge the biggest hop before a cup sinks', () => {
  for (let i = 0; i < 400; i++) assert.ok(cupPatience(i) > holdFor(MAX_HOP) + 1);
});

test('difficulty rises, then levels off', () => {
  assert.ok(cupPatience(10) < cupPatience(1) && cupRadius(10) < cupRadius(1));
  assert.equal(cupPatience(LEVEL_OFF), cupPatience(LEVEL_OFF + 500));
  assert.equal(cupRadius(LEVEL_OFF), cupRadius(LEVEL_OFF + 500));
});

test('a clumsy player gets a short run, not an instant loss or an endless one', () => {
  const runs = [];
  for (let seed = 1; seed <= 300; seed++) {
    const r = seeded(seed * 7919);
    const normal = () => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());
    runs.push(play(seed, { error: () => normal() * 0.09, reaction: () => 0.3 + r() * 0.3 }, 1000).index);
  }
  runs.sort((a, b) => a - b);
  const median = runs[150];
  console.log(`clumsy player: median ${median} cups, 10% ${runs[30]}, 90% ${runs[270]}`);
  assert.ok(median >= 10 && median <= 80, `median ${median}`);
});

test('the first three cups need only a quick tap', () => {
  const g = new Game(seeded(5));
  for (let n = 1; n <= 3; n++) {
    g.press();
    for (let t = 0; t < 5; t++) g.update(STEP);
    g.release();
    while (g.phase === 'flying') g.update(STEP);
    assert.equal(g.index, n);
  }
});

test('waiting too long sinks the cup, and a run can be revived once', () => {
  const g = new Game(seeded(9));
  for (let t = 0; t < 600; t++) g.update(STEP);
  assert.equal(g.phase, 'ready', 'the first cup waits for the player');
  g.press();
  g.update(STEP);
  g.release();
  while (g.phase !== 'over') g.update(STEP);
  assert.equal(g.reason, 'sank');
  const score = g.score;
  assert.ok(g.revive());
  assert.equal(g.phase, 'ready');
  assert.equal(g.score, score);
  g.press();
  g.release(0.85);
  while (g.phase !== 'over') g.update(STEP);
  assert.equal(g.revive(), false);
});

test('perfect landings build a combo and a sloppy one ends it', () => {
  const g = play(3, {}, 6);
  assert.ok(g.combo >= 3 && g.score > 6);
  const d = g.toNext().distance;
  while (g.phase === 'flying') g.update(STEP);
  const next = g.toNext(g.time).distance;
  g.press();
  g.release(holdFor(Math.min(MAX_HOP, next + 0.6)));
  while (g.phase === 'flying') g.update(STEP);
  assert.equal(g.combo, 0, `landed ${d}`);
});
