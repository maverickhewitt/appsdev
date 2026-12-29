import 'picture.dart';

/// What is known about a square: null = nothing yet.
typedef Known = bool?;

/// Everything one line's clue proves, given what is already [known].
/// Returns null if the clue cannot fit any more.
List<Known>? deduceLine(List<int> clue, List<Known> known) {
  final n = known.length, m = clue.length;
  final memo = List<bool?>.filled((n + 2) * (m + 1), null);

  bool blockFits(int at, int length) {
    if (at + length > n) return false;
    for (var i = at; i < at + length; i++) {
      if (known[i] == false) return false;
    }
    return at + length == n || known[at + length] != true;
  }

  // Can groups j.. fill squares i..?
  bool ok(int i, int j) {
    if (i >= n) return j == m;
    final key = i * (m + 1) + j;
    final hit = memo[key];
    if (hit != null) return hit;
    final result =
        (known[i] != true && ok(i + 1, j)) ||
        (j < m && blockFits(i, clue[j]) && ok(i + clue[j] + 1, j + 1));
    return memo[key] = result;
  }

  if (!ok(0, 0)) return null;
  final canFill = List.filled(n, false), canClear = List.filled(n, false);
  final seen = <int>{};
  void walk(int i, int j) {
    if (i >= n || !seen.add(i * (m + 1) + j)) return;
    if (known[i] != true && ok(i + 1, j)) {
      canClear[i] = true;
      walk(i + 1, j);
    }
    if (j < m && blockFits(i, clue[j]) && ok(i + clue[j] + 1, j + 1)) {
      final end = i + clue[j];
      for (var k = i; k < end; k++) {
        canFill[k] = true;
      }
      if (end < n) canClear[end] = true;
      walk(end + 1, j + 1);
    }
  }

  walk(0, 0);
  return [
    for (var i = 0; i < n; i++) canFill[i] && canClear[i] ? null : canFill[i],
  ];
}

/// Solves a nonogram from its clues only.
class NonoSolver {
  NonoSolver(this.rows, this.columns);

  NonoSolver.of(Picture p)
    : rows = [for (var i = 0; i < p.size; i++) p.rowClue(i)],
      columns = [for (var i = 0; i < p.size; i++) p.columnClue(i)];

  final List<List<int>> rows;
  final List<List<int>> columns;

  int get size => rows.length;

  /// Repeats line logic until nothing new is proved. A grid without nulls is
  /// the only solution: every step was forced. Returns null on contradiction.
  List<Known>? lineSolve([List<Known>? start]) {
    final n = size;
    final grid = [...start ?? List<Known>.filled(n * n, null)];
    var changed = true;
    while (changed) {
      changed = false;
      for (var line = 0; line < n * 2; line++) {
        int at(int i) => line < n ? line * n + i : i * n + line - n;
        final before = [for (var i = 0; i < n; i++) grid[at(i)]];
        final after = deduceLine(
          line < n ? rows[line] : columns[line - n],
          before,
        );
        if (after == null) return null;
        for (var i = 0; i < n; i++) {
          if (after[i] != before[i]) {
            grid[at(i)] = after[i];
            changed = true;
          }
        }
      }
    }
    return grid;
  }

  /// Number of solutions, counting up to [limit] (line logic + guessing).
  int countSolutions({int limit = 2, List<Known>? start}) {
    final grid = lineSolve(start);
    if (grid == null) return 0;
    final open = grid.indexOf(null);
    if (open < 0) return 1;
    var found = 0;
    for (final guess in [true, false]) {
      found += countSolutions(
        limit: limit - found,
        start: [...grid]..[open] = guess,
      );
      if (found >= limit) break;
    }
    return found;
  }

  /// True if the clues force one solution without any guessing.
  bool get lineSolvable => !(lineSolve()?.contains(null) ?? true);
}
