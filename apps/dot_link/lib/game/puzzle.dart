import 'dart:math';

/// A connect-the-dots puzzle: [size]×[size] cells, one pair of dots per
/// color. A known [solution] fills every cell.
class Puzzle {
  Puzzle(this.size, this.ends, this.solution);

  final int size;

  /// The two dot cells of each color.
  final List<(int, int)> ends;

  /// One full-board solution: a path per color from ends.$1 to ends.$2.
  final List<List<int>> solution;

  int get colors => ends.length;
  int get cells => size * size;
}

/// Board size and color count for a level (1-based).
(int size, int colors) levelSpec(int level) {
  final rnd = Random(level * 31 + 7);
  if (level <= 8) return (5, 5 + (level > 3 ? rnd.nextInt(2) : 0));
  if (level <= 25) return (6, 6 + rnd.nextInt(2));
  if (level <= 55) return (7, 7 + rnd.nextInt(2));
  if (level <= 95) return (8, 8 + rnd.nextInt(2));
  if (level <= 150) return (9, 9 + rnd.nextInt(2));
  return (10, 10 + rnd.nextInt(3));
}

List<int> neighbors(int cell, int size) {
  final x = cell % size, y = cell ~/ size;
  return [
    if (x > 0) cell - 1,
    if (x < size - 1) cell + 1,
    if (y > 0) cell - size,
    if (y < size - 1) cell + size,
  ];
}

bool adjacent(int a, int b, int size) {
  final ax = a % size, ay = a ~/ size, bx = b % size, by = b ~/ size;
  return (ax - bx).abs() + (ay - by).abs() == 1;
}

/// A random Hamiltonian path over the grid (backbite moves on a snake).
List<int> randomHamiltonian(int size, Random rnd) {
  final path = <int>[
    for (var y = 0; y < size; y++)
      for (var i = 0; i < size; i++) y * size + (y.isEven ? i : size - 1 - i),
  ];
  final n = path.length;
  final pos = List<int>.filled(n, 0);
  for (var i = 0; i < n; i++) {
    pos[path[i]] = i;
  }
  void reverse(int a, int b) {
    while (a < b) {
      final t = path[a];
      path[a] = path[b];
      path[b] = t;
      pos[path[a]] = a;
      pos[path[b]] = b;
      a++;
      b--;
    }
  }

  final steps = n * 60;
  for (var s = 0; s < steps; s++) {
    if (rnd.nextBool()) {
      // Backbite from the tail end.
      final end = path[n - 1];
      final nb = neighbors(end, size);
      final c = nb[rnd.nextInt(nb.length)];
      final i = pos[c];
      if (i == n - 2) continue;
      reverse(i + 1, n - 1);
    } else {
      final end = path[0];
      final nb = neighbors(end, size);
      final c = nb[rnd.nextInt(nb.length)];
      final i = pos[c];
      if (i == 1) continue;
      reverse(0, i - 1);
    }
  }
  return path;
}

/// Splits [total] into [k] parts, each at least [minLen], randomly.
List<int> _lengths(int total, int k, int minLen, Random rnd) {
  final weights = List.generate(k, (_) => 0.35 + rnd.nextDouble());
  final sum = weights.fold(0.0, (a, b) => a + b);
  final spare = total - k * minLen;
  final out = [for (final w in weights) minLen + (spare * w / sum).floor()];
  var left = total - out.fold(0, (a, b) => a + b);
  while (left > 0) {
    out[rnd.nextInt(k)]++;
    left--;
  }
  return out;
}

/// A path is "lazy" when its two dots touch but the path wanders: the player
/// would just join them directly, so such cuts are avoided.
bool _lazy(List<int> p, int size) =>
    p.length > 2 && adjacent(p.first, p.last, size);

/// Builds the level's puzzle (deterministic per level).
Puzzle generateLevel(int level) {
  final (size, colors) = levelSpec(level);
  return generatePuzzle(size, colors, Random(level * 7919 + 13));
}

Puzzle generatePuzzle(int size, int colors, Random rnd) {
  List<List<int>>? best;
  var bestLazy = 1 << 30;
  for (var attempt = 0; attempt < 40 && bestLazy > 0; attempt++) {
    final path = randomHamiltonian(size, rnd);
    for (var cut = 0; cut < 6 && bestLazy > 0; cut++) {
      final lens = _lengths(path.length, colors, 3, rnd);
      final segs = <List<int>>[];
      var i = 0;
      for (final l in lens) {
        segs.add(path.sublist(i, i + l));
        i += l;
      }
      final lazy = segs.where((s) => _lazy(s, size)).length;
      if (lazy < bestLazy) {
        bestLazy = lazy;
        best = segs;
      }
    }
  }
  final segs = best!..shuffle(rnd);
  return Puzzle(size, [for (final s in segs) (s.first, s.last)], segs);
}

/// The player's board: one path per color.
class Board {
  Board(this.puzzle)
    : paths = List.generate(puzzle.colors, (_) => <int>[]),
      _dotColor = List.filled(puzzle.cells, -1) {
    for (var c = 0; c < puzzle.colors; c++) {
      _dotColor[puzzle.ends[c].$1] = c;
      _dotColor[puzzle.ends[c].$2] = c;
    }
  }

  final Puzzle puzzle;
  final List<List<int>> paths;
  final List<int> _dotColor;
  int moves = 0;
  int _lastMoved = -1;
  final List<(List<List<int>>, int, int)> _history = [];

  // Active drag.
  int? active;
  List<List<int>>? _start;

  int get size => puzzle.size;

  /// Color of the dot at [cell], or -1.
  int dotAt(int cell) => _dotColor[cell];

  /// Color whose path covers [cell], or -1.
  int ownerOf(int cell) {
    for (var c = 0; c < paths.length; c++) {
      if (paths[c].contains(cell)) return c;
    }
    return -1;
  }

  bool connected(int c) {
    final p = paths[c];
    final (a, b) = puzzle.ends[c];
    return p.length >= 2 &&
        ((p.first == a && p.last == b) || (p.first == b && p.last == a));
  }

  int get flowsDone =>
      [for (var c = 0; c < paths.length; c++) connected(c)]
          .where((x) => x)
          .length;

  /// Cells covered by a pipe (a lone dot does not count).
  int get filled {
    final seen = <int>{};
    for (final p in paths) {
      if (p.length >= 2) seen.addAll(p);
    }
    return seen.length;
  }

  int get fillPercent => (filled * 100 / puzzle.cells).floor();

  bool get allConnected => flowsDone == paths.length;
  bool get won => allConnected && filled == puzzle.cells;
  bool get perfect => won && moves <= paths.length;
  bool get canUndo => _history.isNotEmpty;

  List<List<int>> _copy() => [for (final p in paths) List<int>.of(p)];

  void _restore(List<List<int>> from) {
    for (var c = 0; c < paths.length; c++) {
      paths[c]
        ..clear()
        ..addAll(from[c]);
    }
  }

  /// Starts drawing at [cell]. Returns the active color, or null.
  /// Touching a dot restarts its line; touching a line cuts it there.
  int? begin(int cell) {
    final start = _copy();
    var c = dotAt(cell);
    if (c >= 0) {
      paths[c]
        ..clear()
        ..add(cell);
    } else {
      c = ownerOf(cell);
      if (c < 0) return null;
      _cutAfter(c, paths[c].indexOf(cell));
    }
    _start = start;
    active = c;
    return c;
  }

  void _cutAfter(int c, int i) => paths[c].removeRange(i + 1, paths[c].length);

  /// Extends the active path to [cell] (must touch its head).
  /// Returns true if the path changed.
  bool extend(int cell) {
    final c = active;
    if (c == null) return false;
    final p = paths[c];
    final i = p.indexOf(cell);
    if (i >= 0) {
      if (i == p.length - 1) return false;
      _cutAfter(c, i);
      _reapplyOthers(c);
      return true;
    }
    if (!adjacent(p.last, cell, size)) return false;
    if (p.length > 1 && dotAt(p.last) == c) return false; // already joined
    final d = dotAt(cell);
    if (d >= 0 && d != c) return false;
    p.add(cell);
    _reapplyOthers(c);
    return true;
  }

  /// Other colors are their drag-start paths, cut where the active path
  /// crosses them, so backing off restores them.
  void _reapplyOthers(int c) {
    final base = _start!;
    final mine = paths[c].toSet();
    for (var d = 0; d < paths.length; d++) {
      if (d == c) continue;
      final b = base[d];
      var k = 0;
      while (k < b.length && !mine.contains(b[k])) {
        k++;
      }
      paths[d]
        ..clear()
        ..addAll(b.sublist(0, k));
    }
  }

  /// Ends the drag. Returns true if the board changed (a move was made).
  bool end() {
    final c = active, start = _start;
    active = null;
    _start = null;
    if (c == null || start == null) return false;
    if (paths[c].length == 1) paths[c].clear(); // a lone dot is no line
    var changed = false;
    for (var d = 0; d < paths.length && !changed; d++) {
      final a = paths[d], b = start[d];
      if (a.length != b.length) {
        changed = true;
      } else {
        for (var i = 0; i < a.length; i++) {
          if (a[i] != b[i]) {
            changed = true;
            break;
          }
        }
      }
    }
    if (!changed) return false;
    _history.add((start, moves, _lastMoved));
    if (c != _lastMoved) {
      moves++;
      _lastMoved = c;
    }
    return true;
  }

  bool undo() {
    if (_history.isEmpty) return false;
    final (snap, m, last) = _history.removeLast();
    _restore(snap);
    moves = m;
    _lastMoved = last;
    return true;
  }

  void reset() {
    for (final p in paths) {
      p.clear();
    }
    _history.clear();
    moves = 0;
    _lastMoved = -1;
  }

  /// Lays one solution path. Returns its color, or null if all are right.
  int? hint() {
    int? pick;
    for (var c = 0; c < paths.length; c++) {
      if (!_matchesSolution(c)) {
        pick = c;
        if (!connected(c)) break;
      }
    }
    if (pick == null) return null;
    _history.add((_copy(), moves, _lastMoved));
    final sol = puzzle.solution[pick];
    final mine = sol.toSet();
    for (var d = 0; d < paths.length; d++) {
      if (d == pick) continue;
      final p = paths[d];
      final k = p.indexWhere(mine.contains);
      if (k >= 0) p.removeRange(k, p.length);
    }
    paths[pick]
      ..clear()
      ..addAll(sol);
    return pick;
  }

  bool _matchesSolution(int c) {
    final p = paths[c], s = puzzle.solution[c];
    if (p.length != s.length) return false;
    var same = true, rev = true;
    for (var i = 0; i < p.length; i++) {
      if (p[i] != s[i]) same = false;
      if (p[i] != s[s.length - 1 - i]) rev = false;
    }
    return same || rev;
  }
}
