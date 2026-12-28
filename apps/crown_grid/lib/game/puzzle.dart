/// Color names in the same order as `regionColors` in theme.dart, so hints
/// can talk about "the pink region".
const regionNames = [
  'violet',
  'blue',
  'green',
  'orange',
  'pink',
  'cream',
  'red',
  'lime',
  'grey',
];

/// One Crown Grid board: an n×n map of n colored regions.
///
/// Cells are numbered row by row: `cell = row * size + column`.
class CrownPuzzle {
  CrownPuzzle(this.size, this.regions)
    : assert(regions.length == size * size),
      solution = solve(size, regions);

  /// Reads the compact form used in boards.dart: one letter per cell.
  factory CrownPuzzle.parse(String code) {
    var n = 1;
    while (n * n < code.length) {
      n++;
    }
    return CrownPuzzle(n, [for (final c in code.codeUnits) c - 97]);
  }

  final int size;
  final List<int> regions;

  /// Crown column for every row. Boards are verified to have exactly one.
  final List<int> solution;

  int get cellCount => size * size;
  int row(int cell) => cell ~/ size;
  int col(int cell) => cell % size;
  bool isCrown(int cell) => solution[row(cell)] == col(cell);

  String get code => String.fromCharCodes([for (final r in regions) r + 97]);

  /// True if crowns on [a] and [b] would break a rule.
  bool clash(int a, int b) {
    if (a == b) return false;
    final dr = (row(a) - row(b)).abs(), dc = (col(a) - col(b)).abs();
    return dr == 0 ||
        dc == 0 ||
        regions[a] == regions[b] ||
        (dr == 1 && dc == 1);
  }

  /// The same board turned/mirrored ([kind] 0..7). Used to stretch the daily
  /// pool over many years.
  CrownPuzzle transformed(int kind) =>
      CrownPuzzle(size, transformRegions(size, regions, kind));

  static List<int> transformRegions(int n, List<int> regions, int kind) =>
      List.generate(n * n, (i) {
        var r = i ~/ n, c = i % n;
        if (kind & 1 != 0) c = n - 1 - c;
        if (kind & 2 != 0) r = n - 1 - r;
        if (kind & 4 != 0) (r, c) = (c, r);
        return regions[r * n + c];
      });

  /// First solution as a column per row, or an empty list.
  static List<int> solve(int n, List<int> regions) {
    final all = solutions(n, regions, limit: 1);
    return all.isEmpty ? const [] : all.first;
  }

  /// Up to [limit] solutions; two are enough to disprove uniqueness.
  static List<List<int>> solutions(int n, List<int> regions, {int limit = 2}) {
    final found = <List<int>>[];
    final cols = List.filled(n, 0);
    void place(int r, int usedCols, int usedRegions) {
      if (r == n) {
        found.add([...cols]);
        return;
      }
      for (var c = 0; c < n && found.length < limit; c++) {
        if (usedCols >> c & 1 != 0) continue;
        if (r > 0 && (cols[r - 1] - c).abs() <= 1) continue;
        final g = 1 << regions[r * n + c];
        if (usedRegions & g != 0) continue;
        cols[r] = c;
        place(r + 1, usedCols | 1 << c, usedRegions | g);
      }
    }

    place(0, 0, 0);
    return found;
  }

  /// Whether every region is one connected patch.
  static bool connected(int n, List<int> regions) {
    for (var g = 0; g < n; g++) {
      final start = regions.indexOf(g);
      if (start < 0) return false;
      final seen = {start};
      final todo = [start];
      while (todo.isNotEmpty) {
        for (final next in neighbours(n, todo.removeLast())) {
          if (regions[next] == g && seen.add(next)) todo.add(next);
        }
      }
      if (seen.length != regions.where((r) => r == g).length) return false;
    }
    return true;
  }

  /// Cells sharing an edge with [cell].
  static List<int> neighbours(int n, int cell) => [
    if (cell >= n) cell - n,
    if (cell % n > 0) cell - 1,
    if (cell % n < n - 1) cell + 1,
    if (cell < n * n - n) cell + n,
  ];
}
