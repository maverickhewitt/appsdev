import 'package:arrow_exit/game/generator.dart';
import 'package:arrow_exit/game/model.dart';
import 'package:flutter_test/flutter_test.dart';

/// Solves by repeatedly removing any free arrow. Removing an arrow never
/// blocks another, so greedy removal clears every solvable board.
bool solvable(Board b) {
  final board = b.copy();
  while (!board.isCleared) {
    final id = board.findFreeArrow();
    if (id == null) return false;
    board.remove(id);
  }
  return true;
}

void main() {
  test('levels 1..500 are all solvable and non-trivial', () {
    for (var level = 1; level <= 500; level++) {
      final b = generateLevel(level);
      expect(b.arrows.length, greaterThanOrEqualTo(4), reason: 'level $level');
      expect(solvable(b), isTrue, reason: 'level $level');
      // Not every arrow should be free at the start.
      final free = b.arrows.keys.where(b.canEscape).length;
      if (level >= 3) {
        expect(free, lessThan(b.arrows.length), reason: 'level $level');
      }
    }
  });

  test('levels are deterministic', () {
    final a = generateLevel(42), b = generateLevel(42);
    expect(
      a.arrows.values.map((x) => '${x.head}${x.dir}${x.length}').toList(),
      b.arrows.values.map((x) => '${x.head}${x.dir}${x.length}').toList(),
    );
  });

  test('arrows never overlap and stay in bounds', () {
    for (var level = 1; level <= 200; level++) {
      final b = generateLevel(level);
      final seen = <Cell>{};
      for (final a in b.arrows.values) {
        for (final c in a.cells) {
          expect(b.inBounds(c), isTrue);
          expect(seen.add(c), isTrue, reason: 'overlap in level $level');
        }
      }
    }
  });

  test('blocked tap reports distance and blocker', () {
    final b = Board(
      cols: 5,
      rows: 1,
      arrows: [
        Arrow(
          id: 0,
          head: const Cell(0, 0),
          dir: Dir.right,
          length: 1,
          colorIndex: 0,
        ),
        Arrow(
          id: 1,
          head: const Cell(3, 0),
          dir: Dir.right,
          length: 1,
          colorIndex: 0,
        ),
      ],
    );
    final r = b.tap(0);
    expect(r, isA<Blocked>());
    expect((r as Blocked).freeCells, 2);
    expect(r.blockerId, 1);
    expect(b.tap(1), isA<Escaped>());
    expect(b.tap(0), isA<Escaped>());
    expect(b.isCleared, isTrue);
  });
}
