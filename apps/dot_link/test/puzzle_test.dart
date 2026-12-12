import 'package:dot_link/game/puzzle.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  test('every level has a valid full-board solution', () {
    final sw = Stopwatch()..start();
    var lazy = 0, total = 0;
    for (var level = 1; level <= 300; level++) {
      final p = generateLevel(level);
      final (size, colors) = levelSpec(level);
      expect(p.size, size);
      expect(p.colors, colors);
      final seen = <int>{};
      for (var c = 0; c < p.colors; c++) {
        final s = p.solution[c];
        expect(s.length, greaterThanOrEqualTo(3));
        expect((s.first, s.last), p.ends[c]);
        for (var i = 1; i < s.length; i++) {
          expect(adjacent(s[i - 1], s[i], size), isTrue);
        }
        seen.addAll(s);
        total++;
        if (adjacent(s.first, s.last, size)) lazy++;
      }
      expect(seen.length, p.cells, reason: 'level $level');
    }
    // ignore: avoid_print
    print('300 levels in ${sw.elapsedMilliseconds}ms, lazy pairs $lazy/$total');
    expect(generateLevel(42).ends, generateLevel(42).ends);
  });

  test('drawing, crossing, restoring and connecting', () {
    // 3x3 hand-made puzzle: red 0..2 along the top, blue 3..8 snake.
    final p = Puzzle(
      3,
      [(0, 2), (3, 6)],
      [
        [0, 1, 2],
        [3, 4, 5, 8, 7, 6],
      ],
    );
    final b = Board(p);
    expect(b.begin(3), 1);
    expect(b.extend(4), isTrue);
    expect(b.extend(1), isTrue); // goes up into the top row
    expect(b.extend(0), isFalse); // red dot blocks
    expect(b.end(), isTrue);
    expect(b.moves, 1);
    expect(b.paths[1], [3, 4, 1]);

    // Red crosses blue at 1; blue is cut while red is there...
    expect(b.begin(0), 0);
    expect(b.extend(1), isTrue);
    expect(b.paths[1], [3, 4]);
    // ...and restored when red backs off.
    expect(b.extend(0), isTrue);
    expect(b.paths[1], [3, 4, 1]);
    expect(b.extend(1), isTrue);
    expect(b.extend(2), isTrue);
    expect(b.connected(0), isTrue);
    expect(b.extend(5), isFalse); // finished lines stop
    b.end();
    expect(b.paths[1], [3, 4]);
    expect(b.moves, 2);

    // Grab blue's end and finish it.
    expect(b.begin(4), 1);
    for (final c in [5, 8, 7, 6]) {
      expect(b.extend(c), isTrue);
    }
    b.end();
    expect(b.won, isTrue);
    expect(b.perfect, isFalse); // blue was touched twice
    expect(b.fillPercent, 100);

    expect(b.undo(), isTrue);
    expect(b.won, isFalse);
    expect(b.paths[1], [3, 4]);
    expect(b.moves, 2);
  });

  test('tapping a dot clears its line; non-adjacent moves are refused', () {
    final p = Puzzle(
      3,
      [(0, 2), (3, 6)],
      [
        [0, 1, 2],
        [3, 4, 5, 8, 7, 6],
      ],
    );
    final b = Board(p);
    b.begin(3);
    expect(b.extend(4), isTrue);
    expect(b.extend(8), isFalse); // diagonal
    expect(b.extend(2), isFalse); // far away
    expect(b.end(), isTrue);
    expect(b.paths[1], [3, 4]);
    b.begin(3);
    expect(b.end(), isTrue);
    expect(b.paths[1], isEmpty);
    // Tapping an empty cell does nothing.
    expect(b.begin(8), isNull);
    expect(b.end(), isFalse);
  });

  test('hints lay solution lines until the board is solved', () {
    for (var level in [1, 30, 120, 200]) {
      final b = Board(generateLevel(level));
      // Scribble something wrong first.
      final (a, _) = b.puzzle.ends[0];
      b.begin(a);
      for (final c in neighbors(a, b.size)) {
        if (b.extend(c)) break;
      }
      b.end();
      var n = 0;
      while (!b.won && n < 30) {
        expect(b.hint(), isNotNull);
        n++;
      }
      expect(b.won, isTrue, reason: 'level $level');
      expect(b.hint(), isNull);
    }
  });
}
