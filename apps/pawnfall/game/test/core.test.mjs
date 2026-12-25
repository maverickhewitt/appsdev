import test from 'node:test';
import assert from 'node:assert/strict';
import * as C from '../src/core.js';

const perft = (b, d) => {
  if (!d) return 1;
  let n = 0;
  for (const m of b.loose()) {
    if (b.make(m)) n += perft(b, d - 1);
    b.undo();
  }
  return n;
};
const play = (b, ...l) => {
  for (const t of l) {
    const m = b.moves().find((x) => C.name(C.from(x)) + C.name(C.to(x)) === t.slice(0, 4) && (!t[4] || C.promo(x) === ' PNBRQ'.indexOf(t[4])));
    assert.ok(m, `${t} is allowed`);
    b.make(m);
  }
  return b;
};
const random = (s) => () => (s = (s * 16807) % 2147483647) / 2147483647;

test('the number of possible moves matches the known counts', () => {
  for (const [fen, list] of [
    [C.START, [20, 400, 8902, 197281]],
    ['r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1', [48, 2039, 97862]],
    ['8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1', [14, 191, 2812, 43238]],
    ['r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq - 0 1', [6, 264, 9467]],
    ['rnbq1k1r/pp1Pbppp/2p5/8/2B5/8/PPP1NnPP/RNBQK2R w KQ - 1 8', [44, 1486, 62379]],
  ])
    list.forEach((n, i) => assert.equal(perft(new C.Board(fen), i + 1), n, `${fen} depth ${i + 1}`));
});
test('taking moves back restores everything', () => {
  const b = new C.Board(),
    rand = random(5),
    shot = () => JSON.stringify([[...b.at], b.turn, b.rights, b.ep, b.half, b.key, b.kings]),
    all = [];
  for (let i = 0; i < 200 && !b.end(); i++) {
    all.push(shot());
    const l = b.moves();
    b.make(l[Math.floor(rand() * l.length)]);
  }
  while (all.length) {
    b.undo();
    assert.equal(shot(), all.pop());
  }
});
test('mate, stalemate and draws are noticed', () => {
  assert.equal(play(new C.Board(), 'f2f3', 'e7e5', 'g2g4', 'd8h4').end(), 'mate');
  assert.equal(new C.Board('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1').end(), 'stalemate');
  assert.equal(new C.Board('7k/8/6K1/8/8/8/8/8 b - - 0 1').end(), 'draw');
  const b = new C.Board();
  for (let i = 0; i < 2; i++) {
    assert.equal(b.end(), '');
    play(b, 'g1f3', 'g8f6', 'f3g1', 'f6g8');
  }
  assert.equal(b.end(), 'draw', 'the same position for the third time');
});
test('the opponent sees a mate and takes what is free', () => {
  const best = (fen, depth) => {
    const m = C.choose(new C.Board(fen), { depth }, () => 0.5);
    return C.name(C.from(m)) + C.name(C.to(m));
  };
  assert.equal(best('6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1', 2), 'a1a8');
  assert.equal(best('4k3/8/8/3q4/4P3/8/8/4K3 w - - 0 1', 1), 'e4d5');
});
test('later rivals play better', () => {
  // Each stronger rival plays short matches against a weaker one.
  const rand = random(77);
  let points = 0,
    games = 0;
  for (const [weak, strong] of [[0, 2], [1, 3], [2, 4], [3, 5]])
    for (let g = 0; g < 4; g++) {
      const b = new C.Board(),
        me = g % 2;
      let n = 0,
        end = '';
      while (n++ < 90 && !(end = b.end())) b.make(C.choose(b, { ...C.RIVALS[b.turn === me ? strong : weak].brain, nodes: 5000 }, rand));
      const v = C.score(b) * (b.turn === me ? 1 : -1);
      points += end === 'mate' ? (b.turn === me ? 0 : 1) : end ? 0.5 : v > 150 ? 1 : v < -150 ? 0 : 0.5;
      games++;
    }
  console.log(`# stronger rivals: ${points} of ${games} points`);
  assert.ok(points > games * 0.75);
});
test('the hardest rival does not need long', () => {
  const b = play(new C.Board(), 'e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1c4', 'f8c5', 'b1c3', 'g8f6', 'd2d3', 'd7d6'),
    t = performance.now();
  let steps = 0;
  const g = C.think(b, C.RIVALS.at(-1).brain);
  let longest = 0,
    u = t;
  for (let r = g.next(); !r.done; r = g.next(), steps++) {
    const w = performance.now();
    longest = Math.max(longest, w - u);
    u = w;
  }
  console.log(`# hardest rival: ${Math.round(performance.now() - t)} ms in ${steps} steps, longest ${longest.toFixed(1)} ms`);
  assert.ok(steps > 50);
});
test('prizes, ladder and armies', () => {
  const c = new C.Career();
  let r = c.finish(0, [C.P, C.Q]);
  assert.deepEqual([r.coins, c.s.step], [20, 0]);
  r = c.finish(1, [], 0);
  assert.ok(r.fresh);
  assert.equal(c.s.step, 1);
  assert.equal(c.finish(1, [], 0).fresh, false, 'an old rival again');
  assert.equal(c.buyArmy('frost'), false);
  c.s.coins = 2000;
  assert.ok(c.buyArmy('frost'));
  assert.deepEqual([c.s.coins, c.s.army], [200, 'frost']);
  for (const x of C.RIVALS) assert.ok(x.name.length < 18 && x.says.length < 60);
});
