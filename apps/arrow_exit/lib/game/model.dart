import 'dart:math';

/// The four directions an arrow can point in.
enum Dir {
  up(0, -1),
  down(0, 1),
  left(-1, 0),
  right(1, 0);

  const Dir(this.dx, this.dy);
  final int dx;
  final int dy;

  Dir get opposite => switch (this) {
    Dir.up => Dir.down,
    Dir.down => Dir.up,
    Dir.left => Dir.right,
    Dir.right => Dir.left,
  };
}

typedef Cell = Point<int>;

/// A straight arrow occupying [length] cells, ending at [head], pointing [dir].
class Arrow {
  Arrow({
    required this.id,
    required this.head,
    required this.dir,
    required this.length,
    required this.colorIndex,
  });

  final int id;
  final Cell head;
  final Dir dir;
  final int length;
  final int colorIndex;

  /// Cells from tail to head.
  List<Cell> get cells => [
    for (var i = length - 1; i >= 0; i--)
      Cell(head.x - dir.dx * i, head.y - dir.dy * i),
  ];

  Cell get tail => cells.first;
}

/// Outcome of tapping an arrow.
sealed class MoveResult {
  const MoveResult();
}

/// The arrow slid off the board.
class Escaped extends MoveResult {
  const Escaped();
}

/// The arrow hit another arrow after moving [freeCells] empty cells.
class Blocked extends MoveResult {
  const Blocked(this.freeCells, this.blockerId);
  final int freeCells;
  final int blockerId;
}

/// A puzzle board: a [cols] x [rows] grid holding non-overlapping arrows.
class Board {
  Board({required this.cols, required this.rows, required List<Arrow> arrows})
    : arrows = {for (final a in arrows) a.id: a} {
    for (final a in arrows) {
      for (final c in a.cells) {
        _owner[c] = a.id;
      }
    }
  }

  final int cols;
  final int rows;
  final Map<int, Arrow> arrows;
  final Map<Cell, int> _owner = {};

  bool get isCleared => arrows.isEmpty;

  bool inBounds(Cell c) => c.x >= 0 && c.y >= 0 && c.x < cols && c.y < rows;

  int? ownerAt(Cell c) => _owner[c];

  /// What would happen if arrow [id] were tapped (does not change the board).
  MoveResult probe(int id) {
    final a = arrows[id]!;
    var c = a.head;
    var free = 0;
    while (true) {
      c = Cell(c.x + a.dir.dx, c.y + a.dir.dy);
      if (!inBounds(c)) return const Escaped();
      final other = _owner[c];
      if (other != null) return Blocked(free, other);
      free++;
    }
  }

  bool canEscape(int id) => probe(id) is Escaped;

  /// Taps arrow [id]: removes it if it escapes. Returns the result.
  MoveResult tap(int id) {
    final r = probe(id);
    if (r is Escaped) remove(id);
    return r;
  }

  void remove(int id) {
    final a = arrows.remove(id);
    if (a == null) return;
    for (final c in a.cells) {
      _owner.remove(c);
    }
  }

  /// Any arrow that can escape right now, or null. Used for hints.
  int? findFreeArrow() {
    for (final id in arrows.keys) {
      if (canEscape(id)) return id;
    }
    return null;
  }

  Board copy() => Board(cols: cols, rows: rows, arrows: arrows.values.toList());
}
