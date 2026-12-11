import 'dart:math';

enum Difficulty {
  easy('Easy', 40),
  medium('Medium', 33),
  hard('Hard', 28),
  expert('Expert', 24);

  const Difficulty(this.label, this.clues);
  final String label;

  /// Target number of given digits (fewer = harder).
  final int clues;
}

int rowOf(int i) => i ~/ 9;
int colOf(int i) => i % 9;
int boxOf(int i) => (i ~/ 27) * 3 + (i % 9) ~/ 3;

/// The 20 cells sharing a row, column or box with each cell.
final List<List<int>> peers = List.generate(81, (i) {
  return [
    for (var j = 0; j < 81; j++)
      if (j != i &&
          (rowOf(j) == rowOf(i) ||
              colOf(j) == colOf(i) ||
              boxOf(j) == boxOf(i)))
        j,
  ];
});

/// Counts solutions of [grid] (0 = empty), stopping at [limit].
/// When [out] is given, the first solution found is written into it.
int countSolutions(
  List<int> grid, {
  int limit = 2,
  List<int>? out,
  Random? rnd,
}) {
  final g = List.of(grid);
  final rows = List.filled(9, 0),
      cols = List.filled(9, 0),
      boxes = List.filled(9, 0);
  for (var i = 0; i < 81; i++) {
    final v = g[i];
    if (v == 0) continue;
    final bit = 1 << v;
    if ((rows[rowOf(i)] | cols[colOf(i)] | boxes[boxOf(i)]) & bit != 0) {
      return 0;
    }
    rows[rowOf(i)] |= bit;
    cols[colOf(i)] |= bit;
    boxes[boxOf(i)] |= bit;
  }
  var count = 0;
  final digits = [1, 2, 3, 4, 5, 6, 7, 8, 9];

  bool solve() {
    // Most constrained empty cell first.
    var best = -1, bestFree = 0, bestCount = 10;
    for (var i = 0; i < 81; i++) {
      if (g[i] != 0) continue;
      final used = rows[rowOf(i)] | cols[colOf(i)] | boxes[boxOf(i)];
      final free = ~used & 0x3FE;
      var c = 0;
      for (var x = free; x != 0; x &= x - 1) {
        c++;
      }
      if (c < bestCount) {
        best = i;
        bestFree = free;
        bestCount = c;
        if (c <= 1) break;
      }
    }
    if (best < 0) {
      count++;
      if (out != null && count == 1) out.setAll(0, g);
      return count >= limit;
    }
    if (bestCount == 0) return false;
    final order = rnd == null ? digits : (List.of(digits)..shuffle(rnd));
    final r = rowOf(best), c = colOf(best), b = boxOf(best);
    for (final v in order) {
      final bit = 1 << v;
      if (bestFree & bit == 0) continue;
      g[best] = v;
      rows[r] |= bit;
      cols[c] |= bit;
      boxes[b] |= bit;
      if (solve()) return true;
      rows[r] &= ~bit;
      cols[c] &= ~bit;
      boxes[b] &= ~bit;
      g[best] = 0;
    }
    return false;
  }

  solve();
  return count;
}

/// A new puzzle: (givens with 0 for blanks, full solution).
(List<int>, List<int>) generatePuzzle(Difficulty d, Random rnd) {
  final solution = List.filled(81, 0);
  countSolutions(List.filled(81, 0), limit: 1, out: solution, rnd: rnd);
  final puzzle = List.of(solution);
  var clues = 81;
  // Remove symmetric pairs while the answer stays unique.
  final cells = List.generate(41, (i) => i)..shuffle(rnd);
  for (final i in cells) {
    if (clues <= d.clues) break;
    final j = 80 - i;
    final a = puzzle[i], b = puzzle[j];
    puzzle[i] = 0;
    puzzle[j] = 0;
    if (countSolutions(puzzle) == 1) {
      clues -= i == j ? 1 : 2;
    } else {
      puzzle[i] = a;
      puzzle[j] = b;
    }
  }
  // Then single cells, for the hardest levels.
  final singles = List.generate(81, (i) => i)..shuffle(rnd);
  for (final i in singles) {
    if (clues <= d.clues) break;
    if (puzzle[i] == 0) continue;
    final a = puzzle[i];
    puzzle[i] = 0;
    if (countSolutions(puzzle) == 1) {
      clues--;
    } else {
      puzzle[i] = a;
    }
  }
  return (puzzle, solution);
}

/// A game in progress.
class SudokuGame {
  SudokuGame({
    required this.difficulty,
    required this.solution,
    required List<int> puzzle,
  }) : given = [for (final v in puzzle) v != 0],
       values = List.of(puzzle),
       notes = List.filled(81, 0);

  final Difficulty difficulty;
  final List<int> solution;
  final List<bool> given;
  final List<int> values;

  /// Pencil marks: bit v set = note v.
  final List<int> notes;
  int mistakes = 0;
  int seconds = 0;
  int hintsUsed = 0;
  bool secondChanceUsed = false;
  final List<(int, int, int)> _undo = []; // cell, old value, old notes

  static const maxMistakes = 3;

  bool get won =>
      List.generate(81, (i) => values[i] == solution[i]).every((x) => x);
  bool get lost => mistakes >= maxMistakes;
  bool get canUndo => _undo.isNotEmpty;

  /// How many of digit [v] are correctly placed.
  int placed(int v) {
    var n = 0;
    for (var i = 0; i < 81; i++) {
      if (values[i] == v && solution[i] == v) n++;
    }
    return n;
  }

  bool isWrong(int i) => values[i] != 0 && values[i] != solution[i];

  /// Enters [v] in cell [i]. Returns false for a mistake.
  bool enter(int i, int v) {
    if (given[i] || values[i] == solution[i]) return true;
    _undo.add((i, values[i], notes[i]));
    values[i] = v;
    notes[i] = 0;
    if (v != solution[i]) {
      mistakes++;
      return false;
    }
    // Clear this digit from the notes of its peers.
    for (final p in peers[i]) {
      notes[p] &= ~(1 << v);
    }
    return true;
  }

  void toggleNote(int i, int v) {
    if (given[i] || values[i] == solution[i]) return;
    _undo.add((i, values[i], notes[i]));
    values[i] = 0;
    notes[i] ^= 1 << v;
  }

  void erase(int i) {
    if (given[i] || values[i] == solution[i]) return;
    if (values[i] == 0 && notes[i] == 0) return;
    _undo.add((i, values[i], notes[i]));
    values[i] = 0;
    notes[i] = 0;
  }

  int? undo() {
    if (_undo.isEmpty) return null;
    final (i, v, n) = _undo.removeLast();
    values[i] = v;
    notes[i] = n;
    return i;
  }

  /// Fills a cell with its answer: [preferred] if it needs one, else
  /// the first empty or wrong cell.
  int? hint(int? preferred) {
    int? cell;
    if (preferred != null && values[preferred] != solution[preferred]) {
      cell = preferred;
    } else {
      for (var i = 0; i < 81; i++) {
        if (values[i] != solution[i]) {
          cell = i;
          break;
        }
      }
    }
    if (cell == null) return null;
    _undo.add((cell, values[cell], notes[cell]));
    values[cell] = solution[cell];
    notes[cell] = 0;
    for (final p in peers[cell]) {
      notes[p] &= ~(1 << solution[cell]);
    }
    hintsUsed++;
    return cell;
  }

  /// Rows, columns and boxes completed by filling cell [i]
  /// (as lists of cells), for the flash animation.
  List<List<int>> completedBy(int i) {
    bool ok(Iterable<int> cells) =>
        cells.every((c) => values[c] == solution[c]);
    final r = rowOf(i), c = colOf(i), b = boxOf(i);
    final groups = [
      [for (var k = 0; k < 9; k++) r * 9 + k],
      [for (var k = 0; k < 9; k++) k * 9 + c],
      [
        for (var k = 0; k < 81; k++)
          if (boxOf(k) == b) k,
      ],
    ];
    return groups.where(ok).toList();
  }

  Map<String, Object?> toJson() => {
    'd': difficulty.index,
    's': solution.join(),
    'g': [for (final x in given) x ? 1 : 0].join(),
    'v': values.join(),
    'n': notes,
    'm': mistakes,
    't': seconds,
    'h': hintsUsed,
    'c': secondChanceUsed,
  };

  static SudokuGame? fromJson(Map<String, Object?> j) {
    try {
      List<int> digits(String s) => [
        for (final ch in s.split('')) int.parse(ch),
      ];
      final sol = digits(j['s'] as String);
      final giv = digits(j['g'] as String);
      final vals = digits(j['v'] as String);
      if (sol.length != 81 || giv.length != 81 || vals.length != 81) {
        return null;
      }
      final g = SudokuGame(
        difficulty: Difficulty.values[j['d'] as int],
        solution: sol,
        puzzle: [for (var i = 0; i < 81; i++) giv[i] == 1 ? sol[i] : 0],
      );
      g.values.setAll(0, vals);
      g.notes.setAll(0, (j['n'] as List).cast<int>());
      g.mistakes = j['m'] as int;
      g.seconds = j['t'] as int;
      g.hintsUsed = j['h'] as int;
      g.secondChanceUsed = j['c'] as bool;
      return g;
    } catch (_) {
      return null;
    }
  }
}
