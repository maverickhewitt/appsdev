import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CHUTE, COUNTER, Floor, OFFERS, PLAN, Shop, bot, costOf } from '../src/core.js';

const run = (s, seconds, drive) => {
  const mind = {};
  for (let i = 0; i < seconds * 30 && !s.done; i++) {
    if (drive) [s.player.dx, s.player.dz] = drive(s, mind);
    s.update(1 / 30);
    s.events.length = 0;
  }
  return s;
};
const all = PLAN.map((p) => p.id);
const stand = (s, x, z) => Object.assign(s.player, { x, z, dx: 0, dz: 0 });

test('boxes go from the oven to the counter to the guest, and money comes back', () => {
  const s = new Shop();
  stand(s, -3.3, -5);
  run(s, 6);
  assert.equal(s.player.n, 4, 'as many as fit');
  stand(s, COUNTER.x, COUNTER.z - 0.9);
  run(s, 2);
  assert.equal(s.player.n, 0);
  run(s, 6);
  assert.ok(s.served > 0);
  const pile = s.piles[0];
  assert.ok(pile.n > 0);
  const owed = pile.n;
  stand(s, pile.x, pile.z);
  run(s, 1);
  assert.ok(s.cash >= owed);
});

test('a dirty table stays empty until it is cleaned into the chute', () => {
  const s = new Shop({ bought: ['table1'] });
  s.counter.n = 24;
  stand(s, 0.6, -4);
  run(s, 45);
  const t = s.tables[0];
  assert.ok(t.trash > 0);
  assert.ok(t.seats.every((g) => !g || g.state === 'eat' || g.state === 'sit'));
  run(s, 12);
  assert.deepEqual(t.seats, [null, null], 'nobody sits down at a dirty table');
  while (t.trash) {
    stand(s, t.x - 1, t.z);
    run(s, 1);
    assert.equal(s.player.holds, 'trash');
    stand(s, CHUTE.x, CHUTE.z + 1);
    run(s, 1);
    assert.equal(s.player.n, 0);
  }
});

test('pads take money bit by bit and remember what was paid', () => {
  const s = new Shop({ cash: 25 }),
    first = PLAN[0];
  stand(s, first.x, first.z);
  run(s, 2);
  assert.equal(s.cash, 0);
  const again = new Shop(JSON.parse(JSON.stringify(s.save())));
  assert.equal(again.left(first), costOf(first, 0) - 25);
  again.cash = 100;
  stand(again, first.x, first.z);
  run(again, 2);
  assert.ok(again.has('table1'));
  assert.equal(again.cash, 85);
  assert.ok(again.floor.open(again.player.x, again.player.z), 'nobody is stuck inside the new table');
});

test('offers never lie on top of each other or inside something', () => {
  for (let n = 0; n < PLAN.length; n++) {
    const s = new Shop({ bought: all.slice(0, n) }),
      offers = s.offers();
    assert.ok(offers.length > 0 && offers.length <= OFFERS);
    for (const a of offers) {
      assert.ok(s.floor.open(a.x, a.z), a.id);
      for (const b of offers) assert.ok(a === b || Math.hypot(a.x - b.x, a.z - b.z) > 1.8, `${a.id} ${b.id}`);
    }
  }
});

test('ways around furniture exist and never cross it', () => {
  const s = new Shop({ bought: all.slice(0, -1) });
  const f = s.floor;
  assert.ok(f instanceof Floor);
  const spots = [s.counter, s.drive, { x: CHUTE.x, z: CHUTE.z + 1 }, { x: -3.3, z: -5 }, { x: 0, z: 8 }, { x: 2.9, z: 2.7 }, { x: -4.6, z: 5 }];
  for (const a of spots)
    for (const b of spots) {
      let at = a;
      for (const p of f.path(a, b)) {
        assert.ok(f.clear(at, p), JSON.stringify([a, b, at, p]));
        at = p;
      }
      assert.deepEqual([at.x, at.z], [b.x, b.z]);
    }
});

test('staff keep the shop going without the player', () => {
  const s = new Shop({ bought: all.slice(0, -1) });
  stand(s, 0.6, 7);
  let cleaned = 0;
  for (let i = 0; i < 180 * 30; i++) {
    s.update(1 / 30);
    cleaned += s.events.splice(0).filter((e) => e.type === 'clean').length;
  }
  assert.ok(s.served > 45, `${s.served} served`);
  assert.ok(cleaned > 12, `${cleaned} tables cleaned`);
  assert.ok(s.staff.length === 3);
  const free = new Shop();
  free.hire('runner', 20);
  run(free, 40);
  assert.equal(free.staff.length, 0, 'the free helper goes home');
  assert.ok(free.served > 0);
});

test('a save with nonsense in it still opens', () => {
  const s = new Shop({ shop: 2, bought: ['oven2', 'spaceship'], paid: { table1: 1e9, x: 3 }, cash: 5 });
  assert.deepEqual([...s.bought], ['oven2']);
  assert.equal(s.left(PLAN[0]), 1);
});

test('every shop can be finished in a sensible time', () => {
  for (const shop of [0, 1, 2, 5]) {
    const s = new Shop({ shop });
    const log = [];
    const mind = {};
    for (let i = 0; i < 3600 * 30 && !s.done; i++) {
      [s.player.dx, s.player.dz] = bot(s, mind);
      s.update(1 / 30);
      for (const e of s.events) if (e.type === 'bought') log.push(`${e.item.id} ${(s.time / 60).toFixed(1)}`);
      s.events.length = 0;
    }
    if (process.env.SHOW) console.log(shop, log.join(', '));
    assert.ok(s.done, `shop ${shop}: ${log.join(', ')}`);
    assert.ok(s.time > 240 && s.time < 1500, `shop ${shop} took ${s.time | 0} s`);
  }
});
