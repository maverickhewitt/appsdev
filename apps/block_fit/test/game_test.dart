import 'dart:math';

import 'package:block_fit/game/model.dart';
import 'package:flutter_test/flutter_test.dart';

int shapeIndex(List<String> rows) {
  final s = Shape.parse(rows);
  return shapes.indexWhere(
    (x) =>
        x.cells.toSet().containsAll(s.cells) &&
        x.cells.length == s.cells.length,
  );
}

void main() {
  test('shapes are unique and in bounds', () {
    final keys = shapes
        .map(
          (s) =>
              (s.cells.toList()
                    ..sort((a, b) => a.$1 != b.$1 ? a.$1 - b.$1 : a.$2 - b.$2))
                  .toString(),
        )
        .toSet();
    expect(keys.length, shapes.length);
    expect(shapes.every((s) => s.rows <= 5 && s.cols <= 5), isTrue);
  });

  test('placing completes a row and a column and scores', () {
    final g = Game(seed: 3);
    for (var j = 0; j < boardSize - 1; j++) {
      g.grid[0][j] = 1;
    }
    for (var i = 1; i < boardSize; i++) {
      g.grid[i][boardSize - 1] = 2;
    }
    g.tray = [
      Piece(shapeIndex(['#']), 0),
      null,
      Piece(shapeIndex(['##']), 1),
    ];
    expect(g.canPlace(shapes[shapeIndex(['#'])], 0, boardSize), isFalse);
    final r = g.place(0, 0, boardSize - 1)!;
    expect(r.rows, [0]);
    expect(r.cols, [boardSize - 1]);
    expect(r.cleared.length, boardSize * 2 - 1);
    expect(g.filled, 0);
    expect(r.points, 1 + 30 + 300);
    expect(g.place(0, 0, 0), isNull); // already used
  });

  test('tray refills after three pieces and game over is detected', () {
    final g = Game(seed: 5);
    final one = shapeIndex(['#']);
    g.tray = [Piece(one, 0), Piece(one, 0), Piece(one, 0)];
    g.place(0, 3, 3);
    g.place(1, 5, 5);
    g.place(2, 7, 7);
    expect(g.tray.every((p) => p != null), isTrue);

    // Checkerboard: nothing but singles fits.
    for (var i = 0; i < boardSize; i++) {
      for (var j = 0; j < boardSize; j++) {
        g.grid[i][j] = (i + j).isEven ? 0 : -1;
      }
    }
    final big = shapeIndex(['##', '##']);
    g.tray = [Piece(big, 0), Piece(big, 1), null];
    expect(g.isOver, isTrue);
    final cleared = g.revive();
    expect(cleared, isNotEmpty);
    expect(g.isOver, isFalse);
  });

  test('save and load round trip', () {
    final g = Game(seed: 9);
    g.grid[2][3] = 4;
    g.score = 1234;
    g.tray[1] = null;
    final back = Game.fromJson(g.toJson())!;
    expect(back.grid[2][3], 4);
    expect(back.score, 1234);
    expect(back.tray[1], isNull);
    expect(back.tray[0]!.shape, g.tray[0]!.shape);
    expect(
      Game.fromJson({
        'grid': [1, 2],
      }),
      isNull,
    );
  });

  test('a simple bot survives a while (dealing is fair)', () {
    var total = 0;
    for (var seed = 0; seed < 20; seed++) {
      final g = Game(random: Random(seed));
      var moves = 0;
      while (!g.isOver && moves < 2000) {
        // Greedy: the move that clears most lines, else lowest position.
        (int, int, int)? best;
        var bestScore = -1 << 30;
        for (var k = 0; k < 3; k++) {
          final p = g.tray[k];
          if (p == null) continue;
          for (var r = 0; r < boardSize; r++) {
            for (var c = 0; c < boardSize; c++) {
              if (!g.canPlace(p.s, r, c)) continue;
              final (rows, cols) = g.linesIf(p.s, r, c);
              final sc = (rows.length + cols.length) * 100 + r + c;
              if (sc > bestScore) {
                bestScore = sc;
                best = (k, r, c);
              }
            }
          }
        }
        if (best == null) break;
        g.place(best.$1, best.$2, best.$3);
        moves++;
      }
      total += moves;
    }
    // ignore: avoid_print
    print('average moves ${total / 20}');
    expect(total / 20, greaterThan(30));
  });
}
