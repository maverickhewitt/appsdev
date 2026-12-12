import 'package:flutter_test/flutter_test.dart';
import 'package:sortify/game/generator.dart';
import 'package:sortify/game/model.dart';
import 'package:sortify/game/solver.dart';

void main() {
  test('move rules', () {
    final p = Puzzle([
      [0, 1, 1],
      [2, 1],
      [],
    ]);
    expect(p.canMove(0, 1), isTrue);
    expect(p.moveCount(0, 1), 2); // two 1s fit on top of [2,1]
    expect(p.move(0, 1), 2);
    expect(p.tubes[1], [2, 1, 1, 1]);
    expect(p.canMove(0, 1), isFalse); // full
    expect(p.canMove(0, 2), isTrue); // empty tube
  });

  test('solved detection', () {
    expect(Puzzle([[0, 0, 0, 0], [], [1, 1, 1, 1]]).isSolved, isTrue);
    expect(Puzzle([[0, 0, 0], [0], [1, 1, 1, 1]]).isSolved, isFalse);
  });

  test('levels 1..120 are solvable, deterministic, and well-formed', () {
    for (var level = 1; level <= 120; level++) {
      final p = generateLevel(level);
      final colors = colorsForLevel(level);
      expect(p.tubes.length, colors + 2);
      final counts = <int, int>{};
      for (final t in p.tubes) {
        for (final c in t) {
          counts[c] = (counts[c] ?? 0) + 1;
        }
      }
      expect(counts.length, colors);
      expect(counts.values.every((n) => n == capacity), isTrue);
      expect(p.isSolved, isFalse, reason: 'level $level');

      final path = solve(p);
      expect(path, isNotNull, reason: 'level $level');
      final replay = p.copy();
      for (final (a, b) in path!) {
        expect(replay.move(a, b), greaterThan(0));
      }
      expect(replay.isSolved, isTrue);
    }
    expect(generateLevel(33).key, generateLevel(33).key);
  });
}
