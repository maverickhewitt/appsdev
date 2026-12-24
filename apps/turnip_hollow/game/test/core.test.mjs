import assert from 'node:assert/strict';
import test from 'node:test';
import { CROPS, GOALS, ITEMS, MAP, PEOPLE, PLACES, TREES, Valley, at, goalAt } from '../src/core.js';
import { season, seeded } from './farmer.mjs';

test('a relaxed farmer has a good first year', () => {
  const { g, log, seen } = season(28, { lazy: 1.2, plots: 24 });
  const show = [1, 2, 3, 5, 7, 10, 14, 21, 28].map((d) => `d${d} ${log[d - 1].coins}c L${log[d - 1].level} ${Math.round(log[d - 1].real)}s`);
  console.log(show.join(' | '), JSON.stringify(seen), 'built', g.s.built.join(','), 'goal', g.s.goal, 'hearts', JSON.stringify(g.s.hearts), 'tools', JSON.stringify(g.s.tools), 'found', g.s.found.length);
  assert.ok(g.s.goal >= 13, 'the guide is nearly done');
  assert.ok(g.s.built.length >= 3 && g.s.built.length < 6, 'rebuilding goes on past the first year');
  assert.ok(log.every((l) => l.real < 215), 'a day is never long');
  assert.ok(log[6].coins > 150 && g.s.level >= 8);
});
test('a keen farmer still has things to do in the first year', () => {
  const { g, log } = season(28, { lazy: 0.3, plots: 60, seed: 5 });
  console.log('keen', [7, 14, 21, 28].map((d) => `d${d} ${log[d - 1].coins}c L${log[d - 1].level}`).join(' | '), 'built', g.s.built.join(','), 'goal', g.s.goal);
  assert.ok(g.s.built.length >= 4);
});

const fresh = (save) => new Valley(save, seeded(3));
const pass = (g, s) => {
  for (let t = 0; t < s; t += 1 / 30) g.update(1 / 30);
};
test('every place, tree and neighbour can be reached', () => {
  const g = fresh({ built: ['bridge'] });
  for (const p of Object.values(PLACES)) assert.ok(g.route(...p.door, false));
  for (const i of TREES) assert.ok(g.route(i % 32, Math.floor(i / 32)), `tree ${i % 32} ${Math.floor(i / 32)}`);
  assert.ok(g.route(6, 27, false), 'the orchard');
  assert.equal(fresh().route(6, 27, false), null, 'not without the bridge');
  for (let h = 6; h < 24; h += 0.25) {
    g.time = h * 60;
    pass(g, 0.4);
    g.people.forEach((p) => assert.ok(!g.solid(Math.floor(p.x), Math.floor(p.y))));
  }
  assert.ok(MAP.every((r) => r.length === 32));
});
test('till, plant, water, sleep, harvest', () => {
  const g = fresh();
  const i = at(7, 10);
  for (const verb of ['Till', 'Plant', 'Water']) {
    assert.equal(g.target(7, 10).verb, verb);
    g.go(7, 10);
    pass(g, 2);
  }
  assert.equal(g.target(7, 10), null);
  g.sleep();
  assert.equal(g.s.plots[i].g, 1);
  g.sleep(); // not watered today
  if (!g.s.plots[i].w) assert.equal(g.s.plots[i].g, 1);
  g.s.plots[i].w = true;
  g.sleep();
  assert.equal(g.target(7, 10).verb, 'Harvest');
  g.go(7, 10);
  pass(g, 2);
  assert.equal(g.bag('turnip') + g.bag('turnip*'), 1);
  assert.equal(g.s.plots[i].c, null);
  assert.ok(g.sellAll() >= 20);
});
test('better tools reach further, sprinklers save work', () => {
  const g = fresh({ started: true, tools: { hoe: 2, can: 1, pick: 0 }, bag: { sprinkler: 1 } });
  Object.assign(g, { x: 8.5, y: 12.5 });
  g.act(g.target(8, 13));
  assert.equal(Object.keys(g.s.plots).length, 9);
  g.busy = 0;
  assert.ok(g.placeSprinkler());
  g.sleep();
  assert.ok(Object.values(g.s.plots).filter((p) => p.w).length >= 4);
});
test('fishing rewards good taps and forgives two slips', () => {
  const g = fresh({ energy: 50 });
  g.cast({ x: 22, y: 26 });
  while (g.fishing.phase === 'wait') g.update(1 / 30);
  for (let n = 0; n < 2; n++) {
    g.fishing.at = g.fishing.zone + 0.5;
    g.reel();
  }
  while (g.fishing) {
    g.fishing.at = g.fishing.zone;
    g.reel();
  }
  assert.equal(g.s.count.fish, 1);
});
test('neighbours, requests and building', () => {
  const g = fresh({ coins: 500, bag: { wood: 35, stone: 15, daffodil: 1 } });
  g.talk('odette');
  assert.ok(g.gift('odette', 'daffodil') >= 9);
  assert.equal(g.gift('odette', 'wood'), 0, 'one gift a day');
  g.love('odette', 10);
  assert.equal(g.heart('odette'), 1);
  g.s.quest = { who: 'mira', id: 'wood', n: 5, coins: 40, until: 9 };
  assert.ok(g.help());
  assert.ok(!g.help());
  assert.ok(g.build('coop'));
  assert.ok(!g.build('coop'));
  assert.equal(g.s.eggs, 2);
  assert.equal(g.bag('wood'), 0);
});
test('a save brings everything back, and staying up late is forgiven', () => {
  const g = fresh();
  g.s.coins = 777;
  const h = new Valley(JSON.parse(JSON.stringify(g.s)));
  assert.equal(h.s.coins, 777);
  assert.deepEqual(h.s.things, g.s.things);
  h.time = 1439;
  pass(h, 1);
  assert.equal(h.s.day, 2);
  assert.ok(h.s.energy >= 75);
});
test('the lists fit together', () => {
  for (const p of Object.values(PEOPLE)) for (const id of p.loves) assert.ok(ITEMS[id], id);
  for (const c of Object.values(CROPS)) assert.ok(c.sell * (c.again ? 2 : 1) > c.seed);
  assert.ok(goalAt(GOALS.length + 9).n > goalAt(GOALS.length + 5).n);
});
