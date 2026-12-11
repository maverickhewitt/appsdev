import 'dart:math';

import 'package:bolt_drop/game/generator.dart';
import 'package:bolt_drop/game/model.dart';
import 'package:flutter_test/flutter_test.dart';

/// Plays with a simple greedy strategy + backtracking-free hint usage.
/// Returns true if the hint-guided player clears the level.
bool hintPlayerWins(GameState g) {
  for (var steps = 0; steps < 1000; steps++) {
    if (g.isWon) return true;
    final h = g.smartHint();
    if (h == null || g.place(h) == null) return false;
    g.settle();
  }
  return false;
}

void main() {
  test('cover rules', () {
    final bottom = Plate(
      id: 0,
      kind: PlateKind.disc,
      center: const Offset(5, 5),
      size: 1.2,
      angle: 0,
      tint: 0,
      z: 0,
    );
    final top = Plate(
      id: 1,
      kind: PlateKind.bar,
      center: const Offset(5, 5),
      size: 4,
      angle: 0,
      tint: 0,
      z: 1,
    );
    final s0 = Screw(id: 0, plateId: 0, pos: const Offset(5, 5), color: 0);
    final s1 = Screw(id: 1, plateId: 1, pos: const Offset(3.6, 5), color: 0);
    final s2 = Screw(id: 2, plateId: 1, pos: const Offset(6.4, 5), color: 0);
    bottom.screwIds.add(0);
    top.screwIds.addAll([1, 2]);
    final g = GameState(
      plates: [bottom, top],
      screws: [s0, s1, s2],
      boxColors: [0],
    );
    expect(g.isFree(s0), isFalse);
    expect(g.place(0), isNull);
    expect(g.place(1), isNotNull);
    final (_, fell) = g.place(2)!;
    expect(fell, 1);
    expect(g.isFree(s0), isTrue);
    g.place(0);
    g.settle();
    expect(g.isWon, isTrue);
  });

  test('levels 1..150 generate, are deterministic and well-formed', () {
    for (var level = 1; level <= 150; level++) {
      final g = generateLevel(level);
      expect(g.screws.length % screwsPerBox, 0);
      final counts = <int, int>{};
      for (final s in g.screws) {
        counts[s.color] = (counts[s.color] ?? 0) + 1;
      }
      expect(
        counts.values.every((n) => n % screwsPerBox == 0),
        isTrue,
        reason: 'level $level',
      );
      expect(g.screws.every((s) => !s.removed), isTrue);
      expect(g.screws.any(g.isFree), isTrue);
    }
    final a = generateLevel(20), b = generateLevel(20);
    expect(
      [for (final s in a.screws) '${s.pos}${s.color}'],
      [for (final s in b.screws) '${s.pos}${s.color}'],
    );
  });

  test('the hint player clears most levels (levels are solvable)', () {
    var wins = 0;
    for (var level = 1; level <= 100; level++) {
      if (hintPlayerWins(generateLevel(level))) wins++;
    }
    // Hints search ahead (bounded), so they should find the guaranteed
    // solution essentially always.
    expect(wins, greaterThanOrEqualTo(98));
    // ignore: avoid_print
    print('hint player cleared $wins/100');
  });

  test('random clicking usually gets stuck on later levels (not trivial)', () {
    var stuck = 0;
    for (var level = 20; level < 40; level++) {
      final g = generateLevel(level)..bufferSize = 5;
      final rnd = Random(level);
      while (!g.isWon && !g.isStuck) {
        final options = [
          for (final s in g.screws)
            if (g.canPlace(s)) s.id,
        ];
        g.place(options[rnd.nextInt(options.length)]);
        g.settle();
      }
      if (g.isStuck) stuck++;
    }
    // ignore: avoid_print
    print('random player stuck on $stuck/20');
    expect(stuck, greaterThan(0));
  });
}
