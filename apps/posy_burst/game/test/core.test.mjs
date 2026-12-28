import assert from 'node:assert/strict';
import test from 'node:test';
import { Game, H, HELPERS, UPGRADES, W, awayCoins, bot, kindsAt, need, price } from '../src/core.js';

const seeded = (a) => () => {
  a = (a + 0x6d2b79f5) >>> 0;
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
/** Plays for some minutes, with a tap every `pace` seconds, noticing `see` cells. */
function play(minutes, pace, see, seed = 1, catches = 0.6) {
  const g = new Game({}, seeded(seed)),
    levels = [0],
    count = { rush: 0, helper: 0, gift: 0, buy: 0, burst: 0 };
  let think = 1,
    quiet = 0,
    longest = 0;
  for (let t = 0; t < minutes * 60; t += 1 / 30) {
    if ((think -= 1 / 30) <= 0) {
      const i = bot(g, see);
      if (i >= 0) g.pick(i);
      if (g.fly && g.rand() < catches * 0.2) g.catch();
      think = g.rush ? 0.1 : pace;
    }
    g.update(1 / 30);
    quiet += 1 / 30;
    for (const e of g.events.splice(0)) {
      if (e.type in count) count[e.type]++;
      if (['helper', 'rush', 'gift', 'level'].includes(e.type)) quiet = 0;
      longest = Math.max(longest, quiet);
      if (e.type === 'level') {
        levels.push(t);
        for (;;) {
          const key = Object.keys(UPGRADES)
            .filter((k) => price(g.up, k) !== null)
            .sort((a, b) => price(g.up, a) - price(g.up, b))[0];
          if (!g.buy(key)) break;
          count.buy++;
        }
      }
    }
  }
  const gaps = levels.slice(1).map((t, i) => Math.round(t - levels[i]));
  console.log(`pace ${pace}: level ${g.level} after ${minutes} min, seconds a level ${gaps.slice(0, 12).join(' ')} .. ${gaps.slice(-3).join(' ')}, ${JSON.stringify(count)}, longest wait for a treat ${Math.round(longest)} s, coins ${Math.round(g.coins)}, up ${JSON.stringify(g.up)}`);
  return { g, gaps, count, longest };
}

test('a casual player is rewarded all the time', () => {
  const { gaps, count, longest } = play(20, 1.1, 14);
  assert.ok(gaps[0] < 60, 'the first level is quick');
  assert.ok(gaps.every((s) => s < 200), 'no level drags on');
  assert.ok(count.rush >= 12 && count.rush <= 45, 'a rush every minute or so');
  assert.ok(count.buy >= gaps.length, 'about one upgrade a level');
  assert.ok(longest < 45);
});
test('a keen player does not run out of game in two hours', () => {
  const { gaps, count, g } = play(120, 0.6, 42);
  assert.ok(gaps.at(-1) > 25, 'levels do not become instant');
  assert.ok(count.buy > 60);
  assert.ok(Number.isFinite(g.coins) && g.coins >= 0);
});

test('a tap bursts the whole group and nothing else', () => {
  const g = new Game({}, seeded(3));
  g.cells.forEach((c) => Object.assign(c, { kind: c.x < 2 ? 0 : 1 + (c.i % 2), g: 1, gold: false, helper: null }));
  assert.equal(g.pick(0), H * 2);
  assert.equal(g.cells.filter((c) => c.doom).length, H * 2);
  for (let t = 0; t < 1; t += 1 / 60) g.update(1 / 60);
  assert.equal(g.xp, H * 2);
  assert.equal(g.cells[0].helper, 'sun', 'a huge group leaves the best helper');
  assert.ok(HELPERS.sun <= H * 2);
});

test('helpers set each other off, and are used up', () => {
  const g = new Game({}, seeded(4));
  Object.assign(g.cells[0], { helper: 'can', g: 1 });
  Object.assign(g.cells[W - 1], { helper: 'sun', g: 1 });
  g.pick(0);
  for (let t = 0; t < 2; t += 1 / 60) g.update(1 / 60);
  assert.equal(g.events.filter((e) => e.type === 'use').length, 2);
  assert.ok(g.cells.every((c) => !c.helper && !c.used));
  assert.ok(g.xp >= W + H - 2);
});

test('a full meter starts a rush, which ends', () => {
  const g = new Game({}, seeded(5));
  g.meter = 1;
  g.update(1 / 60);
  assert.ok(g.rush > 0);
  for (let t = 0; t < 1.2; t += 1 / 60) g.update(1 / 60);
  assert.ok(g.cells.filter((c) => g.ripe(c)).length > W * H * 0.9, 'everything blooms');
  for (let t = 0; t < 8; t += 1 / 60) g.update(1 / 60);
  assert.equal(g.rush, 0);
  assert.ok(g.meter < 0.1);
});

test('saves, prices and time away', () => {
  const g = new Game({ level: 9, xp: 5, coins: 1000, up: { hive: 2 } }, seeded(6));
  assert.ok(g.cells.every((c) => c.kind < kindsAt(9)));
  assert.ok(g.buy('soil'));
  assert.equal(g.coins, 1000 - UPGRADES.soil.base);
  assert.equal(awayCoins(300, 9, g.up), 0);
  assert.ok(awayCoins(3600, 9, g.up) > 0);
  assert.equal(awayCoins(1e9, 9, g.up), awayCoins(4 * 3600, 9, g.up));
  assert.equal(price({ soil: 12 }, 'soil'), null);
  assert.ok(need(1) < need(5) && need(50) === need(60));
});
