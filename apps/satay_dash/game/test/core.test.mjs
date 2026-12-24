import assert from 'node:assert/strict';
import test from 'node:test';
import { FOODS, Game, HOLD, UPGRADES, bot, makeNight, price, seeded } from '../src/core.js';

const step = 1 / 30;
/** Plays a night with one action every `pace` seconds, on average. */
function play(night, up, pace, seed = 1) {
  const g = new Game(night, up),
    rand = seeded(seed * 7 + night);
  let think = 1;
  for (let t = 0; t < 600 && !g.over; t += step) {
    if ((think -= step) <= 0) {
      const a = bot(g);
      if (a) g[a[0]](a[1]);
      think = pace * (0.6 + rand() * 0.8);
    }
    g.update(step);
    assert.ok(g.desk.length === g.seats);
    g.events.length = 0;
  }
  assert.ok(g.over, `night ${night} ends`);
  return g;
}
/** A whole career: buys the cheapest upgrade it can after every night. */
function career(pace, nights, buy = true) {
  let wallet = 0,
    tries = 0,
    stars = 0,
    time = 0,
    lastFail = 0;
  const up = {},
    row = [];
  for (let n = 1; n <= nights; n++) {
    let g;
    for (let t = 0; t < 25; t++) {
      g = play(n, up, pace, t + 1);
      tries++;
      wallet += g.coins;
      for (; buy; ) {
        const next = Object.keys(UPGRADES)
          .filter((k) => price(up, k) !== null)
          .sort((a, b) => price(up, a) - price(up, b))[0];
        if (!next || price(up, next) > wallet) break;
        wallet -= price(up, next);
        up[next] = (up[next] || 0) + 1;
      }
      if (g.over === 'won') break;
      lastFail = n;
    }
    assert.equal(g.over, 'won', `pace ${pace} is stuck on night ${n}`);
    stars += g.stars;
    time += g.time;
    row.push(g.stars);
  }
  console.log(`pace ${pace}: ${tries} tries for ${nights} nights, last fail ${lastFail}, stars ${row.join('')}, ${Math.round(time / nights)} s a night`);
  return { tries, stars: stars / nights, up };
}

test('a quick cook gets through forty nights', () => assert.ok(career(0.6, 40).tries <= 60));
test('an average player keeps going, with some second tries', () => {
  const c = career(1, 30);
  assert.ok(c.tries >= 30 && c.tries <= 75);
});
test('a beginner passes the first nights', () => assert.ok(career(1.5, 8).tries <= 12));

test('nights are the same every time, and only ask for food on the menu', () => {
  assert.deepEqual(makeNight(17), makeNight(17));
  for (let n = 1; n <= 80; n++) {
    const m = makeNight(n);
    for (const g of m.guests) for (const f of g.want) assert.ok(FOODS[f].day <= n);
    assert.ok(m.goal > 0 && m.guests.length > m.size);
    if (m.fresh !== undefined) assert.ok(m.guests[0].want.includes(m.fresh));
  }
});

test('food cooks, waits, then burns; the warm tray saves it', () => {
  const g = new Game(1);
  g.size = 0;
  g.came = -1; // nobody comes, and the night does not end
  g.guests = [];
  g.wait = 1e9;
  const run = (s) => {
    for (let t = 0; t < s; t += step) g.update(step);
  };
  g.put(0);
  g.put(0);
  assert.equal(g.take(0), false);
  run(FOODS[0].time + 0.2);
  assert.equal(g.state(0), 'done');
  assert.ok(g.take(0));
  assert.deepEqual(g.tray, [0]);
  assert.equal(g.take(1), false, 'the tray is full');
  run(HOLD);
  assert.equal(g.state(1), 'burnt');
  assert.ok(g.take(1));
  assert.deepEqual(g.grill, [null, null, null]);
  run(30);
  assert.deepEqual(g.tray, [0], 'food on the tray never burns');
});

test('the least patient customer is served first, and a second chance works once', () => {
  const g = new Game(1);
  for (let t = 0; t < 12; t += step) g.update(step);
  const here = g.desk.filter((c) => c?.here);
  assert.ok(here.length > 1);
  here[1].left = 1;
  assert.equal(g.who(0), here[1]);
  for (let t = 0; t < 400 && !g.over; t += step) g.update(step);
  assert.equal(g.over, 'short');
  assert.ok(g.rescue());
  assert.equal(g.over, null);
  for (let t = 0; t < 400 && !g.over; t += step) g.update(step);
  assert.equal(g.over, 'short');
  assert.equal(g.rescue(), false);
});
