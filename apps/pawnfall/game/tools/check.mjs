// Plays the built page in a browser, as the app does, and checks every message.
// Needs Playwright: npm run build && node tools/check.mjs [folder for screenshots] [name of one check]
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const url = new URL('../../assets/game/index.html', import.meta.url).href,
  shots = process.argv[2],
  browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });

const only = process.argv[3]; // the name of a single check
async function check(name, career, run, viewport = { width: 360, height: 640 }) {
  if (only && !name.startsWith(only)) return;
  const p = await browser.newPage({ viewport }),
    errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  await p.addInitScript(() => {
    window.sent = [];
    window.Mav = { postMessage: (m) => window.sent.push(JSON.parse(m)) };
  });
  // "still": the check moves the time itself; drawing every frame would only cost time.
  await p.goto(`${url}?debug&still`);
  await p.waitForFunction(() => window.sent.some((m) => m.type === 'ready'));
  await p.evaluate((c) => window.Pawnfall.configure(JSON.stringify({ sound: true, ...(c && { career: c }) })), career);
  const js = (f, a) => p.evaluate(f, a),
    state = () => js(() => window.Pawnfall.state),
    sent = (type) => js((t) => window.sent.filter((m) => m.type === t).length, type),
    go = (...a) =>
      js((v) => {
        window.Pawnfall.debug.go(...v);
        window.Pawnfall.debug.draw();
      }, a),
    move = (...a) =>
      js((v) => {
        window.Pawnfall.debug.move(...v);
        return window.Pawnfall.debug.settle();
      }, a),
    settle = () => js(() => window.Pawnfall.debug.settle()),
    where = (...a) => js((v) => window.Pawnfall.debug.where(...v), a);
  await run({ p, js, state, sent, go, move, settle, where });
  if (shots) await p.screenshot({ path: `${shots}/check-${name}.png` });
  await p.close();
  assert.deepEqual(errors, [], name);
  console.log('ok', name);
}
/** All fighters stand where the rules say. */
const agree = () => {
  const { board, on } = window.Pawnfall.debug;
  let wrong = 0;
  for (let s = 0; s < 64; s++) {
    const p = board.at[s],
      b = on[s];
    if (!!p !== !!b || (p && (b.kind !== (p & 7) || b.side !== p >> 3 || b.sq !== s || b.y !== 0))) wrong++;
  }
  return wrong;
};

const queue = [
  // From the start screen to the prize, with ads and the army.
  () =>
    check('match', { coins: 700, step: 1, wins: 1, played: 2 }, async ({ p, js, state, sent, go, move }) => {
      await js(() => window.Pawnfall.setInset(62));
      assert.equal(await p.textContent('#r-name'), 'Old Marta');
      await p.click('#r-prev');
      assert.equal(await p.textContent('#r-name'), 'Pip the Page');
      await p.click('#r-next');
      assert.ok(await p.isDisabled('#r-next'), 'later rivals are still locked');
      const low = await p.locator('#s-army').boundingBox();
      assert.ok(low.y + low.height <= 640 - 62 - 4, 'the buttons keep clear of the banner');
      await p.click('#s-army');
      await p.click('[data-key=river]');
      await p.click('#army-done');
      assert.equal((await state()).coins, 100);
      await p.click('#play');
      assert.equal(await sent('start'), 1);
      assert.equal((await state()).goals.length > 0, true);
      // A mate in one move against the current rival.
      await go('6k1/5ppp/8/8/8/8/5PPP/R5K1 w - - 0 1', 'a1', { rival: 1 });
      assert.equal(await move('a1', 'a8'), 'won');
      assert.equal(await sent('over'), 1);
      const { coins, step } = await state(),
        pay = coins - 100;
      assert.equal(step, 2);
      assert.ok(pay > 0);
      assert.match(await p.textContent('#w-title'), /Victory/);
      assert.ok(await p.isHidden('#double'));
      await js(() => window.Pawnfall.setRewarded(true));
      await p.click('#double');
      await js(() => (window.Pawnfall.reward('double'), window.Pawnfall.reward('double')));
      assert.equal((await state()).coins, 100 + pay * 2, 'only once');
      await p.click('#next');
      assert.equal(await sent('again'), 1);
      await js(() => window.Pawnfall.start());
      assert.equal((await state()).mode, 'play');
      assert.equal((await state()).moves, 0);
      assert.ok((await sent('save')) > 2);
    }),
  // A real finger: switch, tap a square, tap an enemy, look around, use the map.
  () =>
    check('fingers', null, async ({ p, js, state, go, settle, where }) => {
      const draw = () => js(() => window.Pawnfall.debug.draw()),
        tap = async (s, up = 0) => {
          const [x, y] = await where(s);
          await p.mouse.click(x, y - up);
        };
      await go('4k3/8/8/4p3/3P4/8/8/R3K3 w - - 0 1', 'd4');
      const first = (await state()).hero;
      await p.click('#h0 .after');
      assert.notEqual((await state()).hero, first, 'the arrow changes who we are');
      await p.click('#h0 .prev');
      assert.equal((await state()).hero, first);
      await js(() => window.Pawnfall.debug.skip(3));
      const yaw = await js(() => window.Pawnfall.debug.look.yaw);
      await p.mouse.move(180, 250);
      await p.mouse.down();
      await p.mouse.move(230, 250, { steps: 5 });
      await p.mouse.up();
      assert.ok(Math.abs((await js(() => window.Pawnfall.debug.look.yaw)) - yaw) > 0.1, 'a swipe looks around');
      await js(() => {
        const { look, skip } = window.Pawnfall.debug;
        look.yaw = -0.55;
        look.pitch = -0.25;
        skip(1.5);
      });
      await draw();
      await tap('e5', 90);
      const s = await state();
      assert.ok(s.busy && s.moves === 1, 'a tap on an enemy attacks');
      assert.equal(await settle(), 'play');
      assert.ok((await state()).moves >= 2, 'the rival answers');
      // The map: once to enlarge, then a fighter, then a square.
      await go('4k3/8/8/4p3/3P4/8/8/R3K3 w - - 0 1', 'd4');
      await p.click('#h0 .map');
      const b = await p.locator('#h0 .map').boundingBox(),
        on = (f, r) => p.mouse.click(b.x + ((f + 0.5) * b.width) / 8, b.y + ((7 - r + 0.5) * b.height) / 8);
      assert.ok(b.width > 280, `the big map is ${b.width} wide`);
      await on(0, 0);
      assert.equal((await state()).hero, '4 a1');
      await on(0, 6);
      assert.equal((await state()).moves, 1);
      await settle();
      assert.equal(await js(() => window.Pawnfall.debug.board.past.length), 2);
    }),
  // Undo, hint and pause; a match that is left goes on later.
  () =>
    check('help', { coins: 5, step: 0, played: 1, undos: 1, hints: 1 }, async ({ p, js, state, sent, move, settle }) => {
      await p.click('#play');
      await p.click('#hint');
      assert.equal(await p.textContent('#hint b'), '0');
      await move('e2', 'e4');
      await settle();
      const two = await state();
      assert.equal(two.moves, 2);
      assert.equal(two.turn, 0);
      await p.click('#pause');
      assert.equal(await sent('paused'), 1);
      await p.click('#p-settings');
      assert.equal(await sent('settings'), 1);
      await p.click('#leave');
      assert.equal(await p.textContent('#play'), 'Fight on');
      await p.click('#play');
      assert.equal((await state()).moves, 2, 'the match goes on');
      assert.equal(await js(() => window.Pawnfall.debug.board.at[28]), 1);
      await p.click('#undo');
      assert.equal((await state()).moves, 0);
      assert.equal((await state()).undos, 0);
      await js(() => window.Pawnfall.setRewarded(true));
      await move('d2', 'd4');
      await p.click('#undo');
      assert.equal(await sent('reward'), 1, 'more help costs an advert');
      await js(() => window.Pawnfall.reward('help'));
      assert.equal((await state()).undos, 3);
      await p.click('#sound');
      assert.equal(await p.getAttribute('#sound', 'aria-pressed'), 'false');
    }),
  // Every kind of fighter takes something, from both sides, and the special moves.
  () =>
    check('attacks', null, async ({ js, state, go, move }) => {
      const list = [
        ['4k3/8/8/4p3/3P4/8/8/4K3 w - - 0 1', 'd4', 'e5'],
        ['4k3/8/8/4p3/8/5N2/8/4K3 w - - 0 1', 'f3', 'e5'],
        ['4k3/8/8/6p1/8/8/8/2B1K3 w - - 0 1', 'c1', 'g5'],
        ['4k3/8/8/p7/8/8/8/R3K3 w - - 0 1', 'a1', 'a5'],
        ['4k3/8/8/8/3p4/8/8/3QK3 w - - 0 1', 'd1', 'd4'],
        ['4k3/8/8/8/8/8/4p3/4K3 w - - 0 1', 'e1', 'e2'],
        ['4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 1', 'e5', 'd6'],
        ['1n2k3/P7/8/8/8/8/8/4K3 w - - 0 1', 'a7', 'b8', 5],
        ['4k3/8/8/8/8/8/8/R3K2R w KQ - 0 1', 'e1', 'c1'],
        ['4k3/8/8/8/8/8/8/R3K2R w KQ - 0 1', 'e1', 'g1'],
      ];
      for (const [fen, a, b, p] of list) {
        await go(fen, a, { two: 'pass' });
        await move(a, b, p);
        assert.equal(await js(agree), 0, `${a}${b}`);
        assert.equal((await state()).turn, 1);
        assert.ok((await state()).hero, 'someone of the other army is chosen');
      }
      // The enemy takes one of ours: we fall and wake up in another body.
      for (const [fen, a, b] of [['4k3/8/8/4p3/3P4/8/8/4K3 b - - 0 1', 'e5', 'd4'], ['3qk3/8/8/8/3N4/8/8/4K3 b - - 0 1', 'd8', 'd4'], ['4k3/8/3r4/8/3N4/8/8/4K3 b - - 0 1', 'd6', 'd4']]) {
        await go(fen, 'd4');
        await move(a, b);
        assert.equal(await js(agree), 0, `${a}${b}`);
        assert.equal((await state()).hero, '6 e1');
        assert.equal((await state()).turn, 0);
      }
    }),
  // Both choices for two players, with a finger in each half.
  () =>
    check('split', null, async ({ p, js, state, go, move, settle, where }) => {
      const draw = () => js(() => window.Pawnfall.debug.draw()),
        turned = () => js(() => getComputedStyle(document.getElementById('h1')).transform.startsWith('matrix(-1'));
      await p.click('#duel');
      await p.click('#t-pass');
      assert.equal((await state()).split, false);
      await move('e2', 'e4');
      assert.match(await p.textContent('#h0 .banner'), /Dark army.*Pass the phone/);
      assert.equal((await state()).turn, 1);
      assert.match((await state()).hero, /7$/, 'the other player takes over the picture');
      await p.click('#pause');
      await p.click('#leave');
      await p.click('#duel');
      await p.click('#t-split');
      assert.ok((await state()).split && (await turned()), 'the upper half is upside down');
      for (const facing of [true, false]) {
        if (!facing) {
          await p.click('#pause');
          await p.click('#leave');
          await p.click('#duel');
          await p.click('#seats');
          await p.click('#t-split');
        }
        assert.equal(await turned(), facing);
        const fen = '4k3/8/8/3np3/3P4/2N5/8/4K3 w - - 0 1';
        await go(fen, 'd4', { two: 'split' });
        // Whoever waits may look around and change bodies, but not move.
        const low = () => js(() => window.Pawnfall.debug.views.map((v) => [v.hero.sq, v.look.yaw, v.goals.length])),
          before = await low();
        await p.click('#h1 .after');
        await js(() => {
          const f = (type, id, x, y) => document.getElementById('scene').dispatchEvent(new PointerEvent(type, { pointerId: id, clientX: x, clientY: y, bubbles: true }));
          f('pointerdown', 1, 100, 480);
          f('pointerdown', 2, 100, 160);
          for (let i = 1; i < 7; i++) f('pointermove', 1, 100 + i * 9, 480), f('pointermove', 2, 100 + i * 9, 160);
          f('pointerup', 1, 154, 480);
          f('pointerup', 2, 154, 160);
        });
        const after = await low();
        assert.notEqual(after[1][0], before[1][0], 'the second player is somebody else');
        assert.equal(after[1][2], 0, 'but cannot move yet');
        assert.ok(after[0][1] > before[0][1] + 0.1, 'two fingers, two heads');
        // The first player taps the enemy, then the second one takes back with the big map.
        await js(() => {
          const { views, skip } = window.Pawnfall.debug;
          Object.assign(views[0].look, { yaw: -0.7, pitch: -0.25 });
          skip(1.5);
        });
        await draw();
        const [x, y] = await where('e5', 0, 1);
        assert.ok(y > 320, 'in the lower half');
        await p.mouse.click(x, y);
        assert.equal((await state()).moves, 1);
        await settle();
        assert.equal(await js(agree), 0);
        await js(() => window.Pawnfall.debug.go('4k3/8/8/3np3/3P4/2N5/8/4K3 b - - 0 1', 'e5', { two: 'split' }));
        await p.click('#h1 .map');
        const b = await p.locator('#h1 .map').boundingBox(),
          on = (f, r) => {
            // Seen by the dark side; with facing seats everything is turned once more.
            const [c, d] = facing ? [f, 7 - r] : [7 - f, r];
            return p.mouse.click(b.x + ((c + 0.5) * b.width) / 8, b.y + ((d + 0.5) * b.height) / 8);
          };
        assert.ok(b.width > 240 && b.y >= 0 && b.y + b.height <= 320, 'the big map fits its half');
        await on(3, 4);
        assert.equal((await state()).hero, '2 d5');
        await on(2, 2);
        assert.equal((await state()).moves, 1);
        await settle();
        assert.equal(await js(agree), 0);
        assert.equal((await state()).turn, 0);
        // A pawn arrives in the upper half: the choice is there too.
        await js(() => window.Pawnfall.debug.go('4k3/8/8/8/8/8/p7/1N2K3 b - - 0 1', 'a2', { two: 'split' }));
        await draw();
        const at = await where('b1', 1, 1);
        assert.ok(at[1] < 320);
        await p.mouse.click(...at);
        assert.equal((await state()).mode, 'promo');
        const card = await p.locator('#promo .card').boundingBox();
        assert.ok(card.y + card.height <= 321 && card.y >= 0, `the card is in the upper half: ${card.y} ${card.height}`);
        await p.click('#p-list [data-key="5"]');
        await settle();
        assert.equal(await js(agree), 0);
        await p.click('#undo');
        assert.equal((await state()).moves, 0);
      }
    }),
  // All eighteen ways to win a duel, seen by the winner and the loser at once.
  ...[[1, 2, 3], [4, 5, 6]].map((kinds) => () =>
    check(`ways${kinds[0]}`, null, async ({ js }) => {
      const wrong = await js((kinds) => {
        const { debug } = window.Pawnfall,
          list = [, ['d4', 'e5'], ['f3', 'e5'], ['c1', 'g5'], ['a1', 'a5'], ['d1', 'd5'], ['e1', 'e2']],
          // The pawns at the edge keep it from being a draw.
          fens = [, '4k3/7p/8/4p3/3P4/8/7P/4K3', '4k3/7p/8/4p3/8/5N2/7P/4K3', '4k3/7p/8/6p1/8/8/7P/2B1K3', '4k3/7p/8/p7/8/8/7P/R3K3', '4k3/7p/8/3p4/8/8/7P/3QK3', '4k3/7p/8/8/8/8/4p2P/4K3'],
          bad = [];
        for (const k of kinds)
          for (const how of [0, 1, 2]) {
            debug.how = how;
            debug.go(`${fens[k]} w - - 0 1`, list[k][0], { two: 'split' });
            debug.move(...list[k]);
            let time = 0,
              fell = 0;
            while (debug.script && time < 12) {
              debug.skip(0.25);
              time += 0.25;
              fell ||= debug.dying.length && time;
            }
            debug.draw();
            const b = Object.values(debug.on),
              ok = fell && time < 8.5 && b.every((x) => x.y === 0 && !x.tilt && !x.twist && x.flat === 1) && debug.views.every((v) => !v.shot && !v.watch && !v.fallen && debug.on[v.hero.sq] === v.hero && !v.el.classList.contains('grey'));
            if (!ok) bad.push([k, how, fell, time]);
            debug.skip(4);
            if (debug.dying.length) bad.push([k, how, 'still there']);
          }
        return bad;
      }, kinds);
      assert.deepEqual(wrong, []);
    }),
  ),
  // The last scenes: every kind gives mate, we lose, two players, and a draw.
  () =>
    check('ends', { coins: 0, step: 7, wins: 9, played: 9 }, async ({ p, js, state, sent, go, move }) => {
      const list = [
        ['6k1/5ppp/8/8/8/8/8/K3R3 w - - 0 1', 'e1', 'e8'],
        ['7k/8/5KQ1/8/8/8/8/8 w - - 0 1', 'g6', 'g7'],
        ['6rk/6pp/8/6N1/8/8/8/K7 w - - 0 1', 'g5', 'f7'],
      ];
      let n = 0;
      for (const [fen, a, b] of list)
        for (const two of [null, 'split']) {
          await js((h) => (window.Pawnfall.debug.how = h), n % 3);
          await go(fen, a, { rival: 1, two });
          assert.equal(await move(a, b), 'won', `${a}${b}`);
          assert.equal(await sent('over'), ++n);
          assert.match(await p.textContent('#w-title'), two ? /Light army wins/ : /Victory/);
          if (two) assert.deepEqual(await p.locator('.fate').allTextContents(), ['Victory!', 'Defeated']);
          assert.ok(await js(() => Object.values(window.Pawnfall.debug.on).every((b) => b.side === 0)), 'the losing army is gone');
        }
      assert.ok((await state()).coins > 0);
      // Beaten by the rival, in each way.
      for (const how of [0, 1, 2]) {
        await js((h) => (window.Pawnfall.debug.how = h), how);
        await go('k3r3/8/8/8/8/8/5PPP/6K1 b - - 0 1', 'g1', { rival: 1 });
        assert.equal(await move('e8', 'e1'), 'won');
        assert.match(await p.textContent('#w-title'), /Defeated/);
      }
      await go('7k/8/8/6Q1/8/8/8/K7 w - - 0 1', 'g5', { two: 'split' });
      assert.equal(await move('g5', 'g6'), 'won');
      assert.deepEqual(await p.locator('.fate').allTextContents(), ['Draw', 'Draw']);
      await p.click('#next');
      await js(() => window.Pawnfall.start());
      const s = await state();
      assert.ok(s.mode === 'play' && s.split, 'the rematch is in split screen again');
      await p.click('#pause');
      await p.click('#leave');
      assert.equal(await js(() => document.body.classList.contains('split')), false);
    }),
  // Whole matches on every court: a quick player against the rivals.
  ...[0, 3, 6].map((rival) => () =>
    check(`rival${rival}`, { step: 7, wins: 9, played: 9 }, async ({ js, state }) => {
      const end = await js(async (r) => {
        const { debug } = window.Pawnfall;
        debug.go('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', 'e2', { rival: r, place: r / 3 });
        for (let i = 0; i < 9 && window.Pawnfall.state.mode === 'play'; i++) {
          const l = debug.board.moves(),
            takes = l.filter((m) => debug.board.at[(m >> 6) & 63]),
            m = (takes.length ? takes : l)[(i * 7) % (takes.length || l.length)];
          debug.play(m);
          debug.settle();
        }
        debug.draw();
        return debug.board.past.length;
      }, rival);
      assert.ok(end >= 6, `${end} moves`);
      assert.equal(await js(agree), 0);
      assert.ok((await state()).triangles > 0);
    }),
  ),
];
// Three pages at a time are quick without choking a small computer.
await Promise.all([0, 1, 2].map(async () => {
  while (queue.length) await queue.shift()();
}));
await browser.close();
