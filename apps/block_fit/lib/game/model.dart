import 'dart:math';

const boardSize = 8;
const pieceColorCount = 7;

/// A cell position (row, column).
typedef Cell = (int, int);

/// A block shape: cells relative to its top-left corner.
class Shape {
  const Shape(this.cells, {this.weight = 10});
  final List<Cell> cells;

  /// Relative frequency when dealing.
  final int weight;

  int get rows => cells.map((c) => c.$1).reduce(max) + 1;
  int get cols => cells.map((c) => c.$2).reduce(max) + 1;

  /// Builds a shape from rows of '#' and '.'.
  factory Shape.parse(List<String> rows, {int weight = 10}) {
    final cells = <Cell>[
      for (var r = 0; r < rows.length; r++)
        for (var c = 0; c < rows[r].length; c++)
          if (rows[r][c] == '#') (r, c),
    ];
    return Shape(cells, weight: weight);
  }
}

/// Every shape, with all rotations listed separately.
final List<Shape> shapes = [
  Shape.parse(['#'], weight: 4),
  Shape.parse(['##'], weight: 8),
  Shape.parse(['#', '#'], weight: 8),
  Shape.parse(['###'], weight: 9),
  Shape.parse(['#', '#', '#'], weight: 9),
  Shape.parse(['####'], weight: 7),
  Shape.parse(['#', '#', '#', '#'], weight: 7),
  Shape.parse(['#####'], weight: 4),
  Shape.parse(['#', '#', '#', '#', '#'], weight: 4),
  Shape.parse(['##', '##'], weight: 10),
  Shape.parse(['###', '###', '###'], weight: 3),
  Shape.parse(['###', '###'], weight: 4),
  Shape.parse(['##', '##', '##'], weight: 4),
  // Small corners.
  Shape.parse(['##', '#.'], weight: 6),
  Shape.parse(['##', '.#'], weight: 6),
  Shape.parse(['#.', '##'], weight: 6),
  Shape.parse(['.#', '##'], weight: 6),
  // Big corners.
  Shape.parse(['###', '#..', '#..'], weight: 3),
  Shape.parse(['###', '..#', '..#'], weight: 3),
  Shape.parse(['#..', '#..', '###'], weight: 3),
  Shape.parse(['..#', '..#', '###'], weight: 3),
  // L tetrominoes.
  Shape.parse(['#.', '#.', '##'], weight: 4),
  Shape.parse(['.#', '.#', '##'], weight: 4),
  Shape.parse(['##', '#.', '#.'], weight: 4),
  Shape.parse(['##', '.#', '.#'], weight: 4),
  Shape.parse(['###', '#..'], weight: 4),
  Shape.parse(['###', '..#'], weight: 4),
  Shape.parse(['#..', '###'], weight: 4),
  Shape.parse(['..#', '###'], weight: 4),
  // T.
  Shape.parse(['###', '.#.'], weight: 4),
  Shape.parse(['.#.', '###'], weight: 4),
  Shape.parse(['#.', '##', '#.'], weight: 4),
  Shape.parse(['.#', '##', '.#'], weight: 4),
  // S / Z.
  Shape.parse(['.##', '##.'], weight: 3),
  Shape.parse(['##.', '.##'], weight: 3),
  Shape.parse(['#.', '##', '.#'], weight: 3),
  Shape.parse(['.#', '##', '#.'], weight: 3),
];

class Piece {
  const Piece(this.shape, this.color);
  final int shape;
  final int color;
  Shape get s => shapes[shape];
}

/// Result of placing a piece.
class PlaceResult {
  const PlaceResult({
    required this.rows,
    required this.cols,
    required this.cleared,
    required this.points,
    required this.combo,
  });
  final List<int> rows;
  final List<int> cols;

  /// Cells removed by the clear, with the color they had.
  final Map<Cell, int> cleared;
  final int points;

  /// Combo level after this move (0 = none).
  final int combo;
  int get lines => rows.length + cols.length;
}

class Game {
  Game({Random? random, int? seed})
    : rnd = random ?? Random(seed ?? DateTime.now().microsecondsSinceEpoch) {
    deal();
  }

  final Random rnd;

  /// Cell color or -1 when empty.
  final List<List<int>> grid = List.generate(
    boardSize,
    (_) => List.filled(boardSize, -1),
  );

  /// The tray: null once a piece has been used.
  List<Piece?> tray = [null, null, null];
  int score = 0;
  int combo = 0;

  /// Placements since the last clear (combo ends after 3 without a clear).
  int sinceClear = 0;
  bool revived = false;

  bool isEmpty(int r, int c) => grid[r][c] < 0;

  bool canPlace(Shape s, int r, int c) {
    for (final (dr, dc) in s.cells) {
      final rr = r + dr, cc = c + dc;
      if (rr < 0 || cc < 0 || rr >= boardSize || cc >= boardSize) return false;
      if (!isEmpty(rr, cc)) return false;
    }
    return true;
  }

  bool fitsAnywhere(Shape s) {
    for (var r = 0; r <= boardSize - s.rows; r++) {
      for (var c = 0; c <= boardSize - s.cols; c++) {
        if (canPlace(s, r, c)) return true;
      }
    }
    return false;
  }

  bool get isOver =>
      tray.every((p) => p == null || !fitsAnywhere(p.s)) &&
      tray.any((p) => p != null);

  int get filled =>
      grid.fold(0, (a, row) => a + row.where((v) => v >= 0).length);

  /// Rows and columns that would be full after placing [s] at (r, c).
  (List<int>, List<int>) linesIf(Shape s, int r, int c) {
    final add = {for (final (dr, dc) in s.cells) (r + dr, c + dc)};
    bool full(Cell x) => add.contains(x) || !isEmpty(x.$1, x.$2);
    final rows = [
      for (var i = 0; i < boardSize; i++)
        if (List.generate(boardSize, (j) => (i, j)).every(full)) i,
    ];
    final cols = [
      for (var j = 0; j < boardSize; j++)
        if (List.generate(boardSize, (i) => (i, j)).every(full)) j,
    ];
    return (rows, cols);
  }

  /// Places tray piece [index] at (r, c). Returns null if it does not fit.
  PlaceResult? place(int index, int r, int c) {
    final piece = tray[index];
    if (piece == null || !canPlace(piece.s, r, c)) return null;
    final (rows, cols) = linesIf(piece.s, r, c);
    for (final (dr, dc) in piece.s.cells) {
      grid[r + dr][c + dc] = piece.color;
    }
    final cleared = <Cell, int>{};
    for (final i in rows) {
      for (var j = 0; j < boardSize; j++) {
        cleared[(i, j)] = grid[i][j];
      }
    }
    for (final j in cols) {
      for (var i = 0; i < boardSize; i++) {
        cleared[(i, j)] = grid[i][j];
      }
    }
    for (final (i, j) in cleared.keys) {
      grid[i][j] = -1;
    }
    final lines = rows.length + cols.length;
    var points = piece.s.cells.length;
    if (lines > 0) {
      combo++;
      sinceClear = 0;
      // 1 line 10, 2 lines 30, 3 lines 60, ... times the combo.
      points += 10 * lines * (lines + 1) ~/ 2 * combo;
      if (filled == 0) points += 300; // board cleared bonus
    } else {
      sinceClear++;
      if (sinceClear >= 3) combo = 0;
    }
    score += points;
    tray[index] = null;
    if (tray.every((p) => p == null)) deal();
    return PlaceResult(
      rows: rows,
      cols: cols,
      cleared: cleared,
      points: points,
      combo: lines > 0 ? combo : 0,
    );
  }

  Piece _randomPiece({int maxCells = 99}) {
    final pool = [
      for (var i = 0; i < shapes.length; i++)
        if (shapes[i].cells.length <= maxCells) i,
    ];
    final total = pool.fold(0, (a, i) => a + shapes[i].weight);
    var x = rnd.nextInt(total);
    for (final i in pool) {
      x -= shapes[i].weight;
      if (x < 0) return Piece(i, rnd.nextInt(pieceColorCount));
    }
    return Piece(pool.last, 0);
  }

  /// Deals three new pieces. Fair dealing: tries to make sure at least one
  /// piece fits, and on a crowded board leans to smaller pieces.
  void deal() {
    final crowded = filled > boardSize * boardSize * 0.55;
    for (var attempt = 0; attempt < 30; attempt++) {
      tray = [
        for (var i = 0; i < 3; i++)
          _randomPiece(maxCells: crowded && rnd.nextBool() ? 4 : 99),
      ];
      if (tray.any((p) => fitsAnywhere(p!.s))) return;
    }
  }

  /// Rescue after game over: clears the three fullest rows and deals fresh
  /// pieces. Returns the cleared cells (for animation).
  Map<Cell, int> revive() {
    revived = true;
    final order = List.generate(boardSize, (i) => i)
      ..sort(
        (a, b) => grid[b]
            .where((v) => v >= 0)
            .length
            .compareTo(grid[a].where((v) => v >= 0).length),
      );
    final cleared = <Cell, int>{};
    for (final i in order.take(3)) {
      for (var j = 0; j < boardSize; j++) {
        if (grid[i][j] >= 0) cleared[(i, j)] = grid[i][j];
        grid[i][j] = -1;
      }
    }
    deal();
    return cleared;
  }

  // ------------------------------------------------------------ save/load

  Map<String, Object?> toJson() => {
    'grid': [for (final row in grid) ...row],
    'tray': [
      for (final p in tray) p == null ? null : [p.shape, p.color],
    ],
    'score': score,
    'combo': combo,
    'since': sinceClear,
    'revived': revived,
  };

  static Game? fromJson(Map<String, Object?> j) {
    try {
      final g = Game(seed: 1);
      final cells = (j['grid'] as List).cast<int>();
      if (cells.length != boardSize * boardSize) return null;
      for (var i = 0; i < cells.length; i++) {
        g.grid[i ~/ boardSize][i % boardSize] = cells[i];
      }
      g.tray = [
        for (final p in (j['tray'] as List))
          p == null ? null : Piece((p as List)[0] as int, p[1] as int),
      ];
      if (g.tray.length != 3 ||
          g.tray.any((p) => p != null && p.shape >= shapes.length)) {
        return null;
      }
      g.score = j['score'] as int;
      g.combo = j['combo'] as int;
      g.sinceClear = j['since'] as int;
      g.revived = j['revived'] as bool;
      return g;
    } catch (_) {
      return null;
    }
  }
}
