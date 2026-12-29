import 'logic.dart';
import 'puzzle.dart';
import 'rng.dart';

enum Difficulty {
  easy(
    'Easy',
    size: (3, 4),
    equations: (3, 4),
    ops: [Op.add, Op.add, Op.sub],
    max: 20,
    blanks: (4, 7),
    hardest: Proof.oneEquation,
  ),
  medium(
    'Medium',
    size: (4, 4),
    equations: (5, 6),
    ops: [Op.add, Op.sub, Op.mul],
    max: 50,
    blanks: (7, 9),
    hardest: Proof.onlyPlace,
  ),
  hard(
    'Hard',
    size: (5, 4),
    equations: (7, 8),
    ops: [Op.add, Op.sub, Op.mul, Op.div],
    max: 99,
    blanks: (10, 13),
    hardest: Proof.onlyPlace,
  ),
  expert(
    'Expert',
    size: (5, 5),
    equations: (9, 10),
    ops: [Op.add, Op.sub, Op.mul, Op.div],
    max: 144,
    blanks: (14, 18),
    hardest: Proof.chain,
  );

  const Difficulty(
    this.label, {
    required this.size,
    required this.equations,
    required this.ops,
    required this.max,
    required this.blanks,
    required this.hardest,
  });

  final String label;

  /// Most rows and columns of number cells.
  final (int, int) size;
  final (int, int) equations;

  /// Repeated entries come up more often.
  final List<Op> ops;
  final int max;

  /// Fewest and most blanks.
  final (int, int) blanks;

  /// Hardest reasoning a puzzle may need.
  final Proof hardest;
}

/// Endless puzzle [number] (from 1) of a difficulty; always the same one.
Puzzle endlessPuzzle(Difficulty d, int number) =>
    generate(d, Rng.of([101, d.index, number]));

/// Draws a layout, fills it with true equations, then takes numbers away for
/// as long as pure logic can still bring them back. That proof is what makes
/// the solution unique.
Puzzle generate(Difficulty d, Rng rng) {
  while (true) {
    final slots = _layout(d, rng);
    if (slots == null) continue;
    final filled = _fill(d, slots, rng);
    if (filled == null) continue;
    final puzzle = _blankOut(d, filled, rng);
    if (puzzle != null) return puzzle;
  }
}

typedef _Slot = ({int row, int col, bool across});

List<(int, int)> _nodes(_Slot s) => [
  for (var i = 0; i < 3; i++)
    s.across ? (s.row, s.col + i) : (s.row + i, s.col),
];

/// Grows a connected crossword of three-number words.
List<_Slot>? _layout(Difficulty d, Rng rng) {
  var (rows, cols) = d.size;
  if (rows != cols && d == Difficulty.easy && rng.nextInt(2) == 0) {
    (rows, cols) = (cols, rows);
  }
  final all = <_Slot>[
    for (var r = 0; r < rows; r++)
      for (var c = 0; c < cols; c++) ...[
        if (c + 2 < cols) (row: r, col: c, across: true),
        if (r + 2 < rows) (row: r, col: c, across: false),
      ],
  ];
  final (low, high) = d.equations;
  final want = low + rng.nextInt(high - low + 1);
  final across = <(int, int)>{};
  final down = <(int, int)>{};
  final slots = <_Slot>[];
  while (slots.length < want) {
    final fits = all.where((s) {
      final mine = s.across ? across : down;
      final other = s.across ? down : across;
      final n = _nodes(s);
      return !n.any(mine.contains) && (slots.isEmpty || n.any(other.contains));
    }).toList();
    if (fits.isEmpty) return null;
    final s = rng.pick(fits);
    slots.add(s);
    (s.across ? across : down).addAll(_nodes(s));
  }
  return slots;
}

Puzzle? _fill(Difficulty d, List<_Slot> slots, Rng rng) {
  final value = <(int, int), int>{};
  final op = <_Slot, Op>{};
  var budget = 300;

  bool place(List<_Slot> todo) {
    if (todo.isEmpty) return true;
    if (budget-- <= 0) return false;
    // The most constrained equation first.
    var next = todo.first;
    var most = -1;
    for (final s in todo) {
      final n = _nodes(s).where(value.containsKey).length;
      if (n > most) {
        most = n;
        next = s;
      }
    }
    final nodes = _nodes(next);
    final rest = [
      for (final s in todo)
        if (s != next) s,
    ];
    final ops = [...d.ops];
    rng.shuffle(ops);
    for (final o in {...ops}) {
      final trios = _trios(d, o, [for (final n in nodes) value[n]]);
      rng.shuffle(trios);
      for (final t in trios.take(4)) {
        final added = [
          for (var i = 0; i < 3; i++)
            if (!value.containsKey(nodes[i])) i,
        ];
        for (final i in added) {
          value[nodes[i]] = [t.$1, t.$2, t.$3][i];
        }
        op[next] = o;
        if (place(rest)) return true;
        for (final i in added) {
          value.remove(nodes[i]);
        }
      }
    }
    return false;
  }

  if (!place(slots)) return null;
  final used = op.values.toSet();
  // Hard puzzles should not end up as addition only.
  if (d != Difficulty.easy && !used.contains(Op.mul)) return null;
  if (d.ops.contains(Op.div) && !used.contains(Op.div)) return null;

  // Crop empty edges and number the cells in reading order.
  final nodes = value.keys.toList()
    ..sort((a, b) => a.$1 != b.$1 ? a.$1 - b.$1 : a.$2 - b.$2);
  final top = nodes.map((n) => n.$1).reduce((a, b) => a < b ? a : b);
  final left = nodes.map((n) => n.$2).reduce((a, b) => a < b ? a : b);
  final bottom = nodes.map((n) => n.$1).reduce((a, b) => a > b ? a : b);
  final right = nodes.map((n) => n.$2).reduce((a, b) => a > b ? a : b);
  final index = {for (var i = 0; i < nodes.length; i++) nodes[i]: i};
  return Puzzle(
    rows: bottom - top + 1,
    cols: right - left + 1,
    cells: [for (final n in nodes) Cell(n.$1 - top, n.$2 - left)],
    equations: [
      for (final s in slots)
        Equation(op[s]!, [
          for (final n in _nodes(s)) index[n]!,
        ], across: s.across),
    ],
    solution: [for (final n in nodes) value[n]!],
    given: List.filled(nodes.length, true),
  );
}

/// All `a op b = c` within the difficulty's range that match the numbers
/// already [fixed].
List<(int, int, int)> _trios(Difficulty d, Op op, List<int?> fixed) {
  final max = d.max;
  final factor = op == Op.mul || op == Op.div;
  final [fa, fb, fc] = fixed;
  // Factors stay within the times table; 1 is dull, so it never multiplies.
  final factorMax = d == Difficulty.expert ? 12 : 10;
  final out = <(int, int, int)>[];
  void test(int a, int b) {
    final c = op.apply(a, b);
    if (c == null || c > max || (fc != null && c != fc)) return;
    if (op == Op.mul && (a < 2 || a > factorMax)) return;
    if (op == Op.div && (c < 2 || c > factorMax)) return;
    out.add((a, b, c));
  }

  final bs = fb != null
      ? [fb]
      : [for (var b = factor ? 2 : 1; b <= (factor ? factorMax : max); b++) b];
  for (final b in bs) {
    if (factor && (b < 2 || b > factorMax)) continue;
    if (fa != null) {
      test(fa, b);
    } else if (fc != null) {
      final a = op.solve(null, b, fc);
      if (a != null && a <= max) test(a, b);
    } else {
      for (var a = 1; a <= max; a++) {
        test(a, b);
      }
    }
  }
  return out;
}

Puzzle? _blankOut(Difficulty d, Puzzle full, Rng rng) {
  final (low, high) = d.blanks;
  final want = low + rng.nextInt(high - low + 1);
  final given = List.filled(full.cells.length, true);
  Puzzle now() => Puzzle(
    rows: full.rows,
    cols: full.cols,
    cells: full.cells,
    equations: full.equations,
    solution: full.solution,
    given: [...given],
  );

  var blanks = 0;
  void tryBlank(int cell) {
    if (!given[cell] || blanks >= want) return;
    given[cell] = false;
    if (solvableByLogic(now(), d.hardest)) {
      blanks++;
    } else {
      given[cell] = true;
    }
  }

  // Every equation gets something to fill in, then blank at random.
  final eqs = [...full.equations];
  rng.shuffle(eqs);
  for (final e in eqs) {
    if (e.cells.every((c) => given[c])) tryBlank(rng.pick(e.cells));
  }
  final order = [for (var i = 0; i < given.length; i++) i];
  rng.shuffle(order);
  order.forEach(tryBlank);

  if (blanks < low) return null;
  if (full.equations.any((e) => e.cells.every((c) => given[c]))) return null;
  return now();
}
