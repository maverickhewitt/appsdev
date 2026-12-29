enum Op {
  add('+'),
  sub('−'),
  mul('×'),
  div('÷');

  const Op(this.sign);
  final String sign;

  /// Result of `a op b`, or null when it is not a whole number above zero.
  int? apply(int a, int b) {
    final r = switch (this) {
      add => a + b,
      sub => a - b,
      mul => a * b,
      div => b != 0 && a % b == 0 ? a ~/ b : 0,
    };
    return r > 0 ? r : null;
  }

  /// The third number of `a op b = c` when exactly one is missing (null);
  /// null if no whole number above zero fits.
  int? solve(int? a, int? b, int? c) {
    if (c == null) return apply(a!, b!);
    final r = switch (this) {
      add => a == null ? c - b! : c - a,
      sub => a == null ? c + b! : a - c,
      mul => a == null ? _exact(c, b!) : _exact(c, a),
      div => a == null ? c * b! : _exact(a, c),
    };
    return r > 0 ? r : null;
  }

  static int _exact(int x, int y) => x % y == 0 ? x ~/ y : 0;
}

/// Number cells sit on a lattice; operators are drawn in the gaps between.
class Cell {
  const Cell(this.row, this.col);
  final int row;
  final int col;
}

/// `cells[0] op cells[1] = cells[2]`, read across or down.
class Equation {
  const Equation(this.op, this.cells, {required this.across});
  final Op op;
  final List<int> cells;
  final bool across;

  bool holds(int a, int b, int c) => op.apply(a, b) == c;

  /// "7 + ? = 12" with [valueOf] giving null for a question mark.
  String text(int? Function(int cell) valueOf) {
    String v(int i) => '${valueOf(cells[i]) ?? '?'}';
    return '${v(0)} ${op.sign} ${v(1)} = ${v(2)}';
  }
}

class Puzzle {
  Puzzle({
    required this.rows,
    required this.cols,
    required this.cells,
    required this.equations,
    required this.solution,
    required this.given,
  }) : tiles = [
         for (var i = 0; i < cells.length; i++)
           if (!given[i]) solution[i],
       ]..sort();

  final int rows;
  final int cols;
  final List<Cell> cells;
  final List<Equation> equations;
  final List<int> solution;
  final List<bool> given;

  /// Values of the tray tiles, smallest first. One for every blank.
  final List<int> tiles;

  late final List<int> blanks = [
    for (var i = 0; i < cells.length; i++)
      if (!given[i]) i,
  ];

  /// Equations running through each cell (one or two).
  late final List<List<int>> equationsAt = [
    for (var i = 0; i < cells.length; i++)
      [
        for (var e = 0; e < equations.length; e++)
          if (equations[e].cells.contains(i)) e,
      ],
  ];

  Map<String, Object> toJson() => {
    'r': rows,
    'c': cols,
    'p': [
      for (final c in cells) ...[c.row, c.col],
    ],
    'e': [
      for (final e in equations) [e.op.index, e.across ? 1 : 0, ...e.cells],
    ],
    's': solution,
    'g': [for (final g in given) g ? 1 : 0],
  };

  /// Null when [json] is not a complete, correct puzzle (a damaged save).
  static Puzzle? fromJson(Object? json) {
    try {
      final m = json! as Map<String, dynamic>;
      List<int> ints(Object? v) => (v! as List).cast<int>().toList();
      final p = ints(m['p']);
      final puzzle = Puzzle(
        rows: m['r'] as int,
        cols: m['c'] as int,
        cells: [for (var i = 0; i < p.length; i += 2) Cell(p[i], p[i + 1])],
        equations: [
          for (final e in (m['e'] as List).map(ints))
            Equation(Op.values[e[0]], e.sublist(2), across: e[1] == 1),
        ],
        solution: ints(m['s']),
        given: [for (final g in ints(m['g'])) g == 1],
      );
      return puzzle.isValid ? puzzle : null;
    } catch (_) {
      return null;
    }
  }

  /// Right sizes, every equation true, all numbers above zero.
  bool get isValid {
    final n = cells.length;
    if (n == 0 || equations.isEmpty || blanks.isEmpty) return false;
    if (solution.length != n || given.length != n) return false;
    if (solution.any((v) => v < 1)) return false;
    if (cells.any(
      (c) => c.row < 0 || c.col < 0 || c.row >= rows || c.col >= cols,
    )) {
      return false;
    }
    return equations.every(
      (e) =>
          e.cells.length == 3 &&
          e.holds(
            solution[e.cells[0]],
            solution[e.cells[1]],
            solution[e.cells[2]],
          ),
    );
  }
}
