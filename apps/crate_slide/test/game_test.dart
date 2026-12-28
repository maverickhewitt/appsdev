import 'package:crate_slide/game/level.dart';
import 'package:crate_slide/game/packs.dart';
import 'package:crate_slide/game/slide_game.dart';
import 'package:crate_slide/game/solver.dart';
import 'package:flutter_test/flutter_test.dart';

List<int> startOf(Level l) => [for (final c in l.crates) c.start];

void main() {
  final all = [for (final p in packs) ...p.levels];

  test('there are 280 levels in four packs that get harder', () {
    expect(packs.map((p) => p.levels.length), everyElement(70));
    for (final p in packs) {
      for (var i = 1; i < p.levels.length; i++) {
        expect(
          p.levels[i].par,
          greaterThanOrEqualTo(p.levels[i - 1].par),
          reason: '${p.name} ${i + 1}',
        );
      }
    }
    for (var i = 1; i < packs.length; i++) {
      expect(
        packs[i].levels.first.par,
        greaterThan(packs[i - 1].levels.last.par),
      );
    }
    expect(packs.last.levels.first.par, greaterThanOrEqualTo(20));
    expect(packs.last.levels.last.par, greaterThanOrEqualTo(35));
  });

  test('every level is well formed and different', () {
    final seen = <String>{};
    for (final l in all) {
      expect(l.crates.first.horizontal, isTrue);
      expect(l.crates.first.line, exitRow);
      expect(l.crates.first.length, 2);
      var occupied = 0;
      for (final c in l.crates) {
        expect(c.start, inInclusiveRange(0, c.maxPos));
        final mask = c.maskAt(c.start);
        expect(occupied & mask, 0, reason: l.encode());
        occupied |= mask;
        if (c != l.crates.first) {
          expect(c.horizontal && c.line == exitRow, isFalse);
        }
      }
      expect(Level.parse(l.encode()).encode(), l.encode());
      expect(seen.add(l.encode().split(':').last), isTrue);
    }
  });

  test('par of every level is the true optimum and hints lead out', () {
    var slowest = Duration.zero;
    for (final l in all) {
      final clock = Stopwatch()..start();
      final way = Solver(l.crates).solve(startOf(l))!;
      if (clock.elapsed > slowest) slowest = clock.elapsed;
      expect(way.length, l.par, reason: l.encode());
      final game = SlideGame(l);
      for (final m in way) {
        expect(game.solved, isFalse);
        expect(game.slide(m.crate, m.to), isTrue);
      }
      expect(game.solved, isTrue);
      expect(game.moves, l.par);
      expect(game.stars, 3);
    }
    // ignore: avoid_print
    print('slowest hint: ${slowest.inMilliseconds} ms');
    // A generous bound for a busy test machine.
    expect(slowest, lessThan(const Duration(milliseconds: 500)));
  });

  test('hints from any position go one step closer', () {
    final l = packs[2].levels[10];
    final game = SlideGame(l);
    // Wander off the best way first.
    for (var i = 0; i < 6; i++) {
      final crate = 1 + (i * 3) % (l.crates.length - 1);
      final (lo, hi) = game.range(crate);
      game.slide(crate, game.positions[crate] == lo ? hi : lo);
    }
    var left = Solver(l.crates).solve(game.positions)!.length;
    while (!game.solved) {
      final h = game.hint()!;
      expect(game.slide(h.crate, h.to), isTrue);
      expect(Solver(l.crates).solve(game.positions)!.length, --left);
    }
    expect(left, 0);
    expect(game.hint(), isNull);
  });

  group('rules', () {
    // Golden crate at 0; a tall crate in column 3 on rows 1-3.
    final level = Level.parse('2:ch9V');

    test('crates stop at walls and at each other', () {
      final game = SlideGame(level);
      expect(game.range(0), (0, 1));
      expect(game.range(1), (0, 3));
      expect(game.slide(0, 4), isFalse);
      expect(game.slide(1, 4), isFalse);
      expect(game.slide(1, 1), isFalse, reason: 'not a move');
      expect(game.slide(9, 1), isFalse);
      expect(game.moves, 0);
    });

    test('one crate slid in several steps is one move', () {
      final game = SlideGame(level);
      game.slide(1, 2);
      game.slide(1, 3);
      expect(game.moves, 1);
      game.slide(1, 1);
      expect(game.moves, 0, reason: 'back where it started');
      expect(game.canUndo, isFalse);
    });

    test('undo, restart and the end of the game', () {
      final game = SlideGame(level);
      game.slide(0, 1);
      game.slide(1, 0);
      expect(game.undo(), isTrue);
      expect(game.positions, [1, 1]);
      game.restart();
      expect(game.positions, [0, 1]);
      expect(game.undo(), isFalse);
      game.slide(1, 3);
      game.slide(0, 4);
      expect(game.solved, isTrue);
      expect(game.undo(), isFalse);
      expect(game.slide(1, 0), isFalse);
    });

    test('stars follow par', () {
      const l = Level([], 16);
      expect(l.starsFor(16), 3);
      expect(l.starsFor(18), 3);
      expect(l.starsFor(19), 2);
      expect(l.starsFor(27), 2);
      expect(l.starsFor(28), 1);
    });
  });

  test('a saved game comes back and a damaged one starts fresh', () {
    final level = packs[1].levels[5];
    final game = SlideGame(level);
    for (var i = 0; i < 4; i++) {
      final h = game.hint()!;
      game.slide(h.crate, h.to);
    }
    final again = SlideGame.restore(level, game.save());
    expect(again.positions, game.positions);
    expect(again.moves, 4);
    while (again.undo()) {}
    expect(again.positions, startOf(level));
    for (final bad in [
      null,
      '',
      '{}',
      '[[0]]',
      '[[0,4,0]]',
      '[[99,1,0]]',
      '[["a",1,0]]',
      game.save().replaceFirst(RegExp(r',\d\]'), ',5]'),
    ]) {
      final g = SlideGame.restore(level, bad);
      expect(g.moves, 0, reason: '$bad');
      expect(g.positions, startOf(level));
    }
  });
}
