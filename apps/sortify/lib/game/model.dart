/// A ball-sort puzzle: tubes of colored balls (colors are ints 0..n-1).
/// Index 0 of each tube is the bottom; the last element is the top.
class Puzzle {
  Puzzle(List<List<int>> tubes, {this.capacity = 4})
    : tubes = [for (final t in tubes) List<int>.of(t)];

  final List<List<int>> tubes;
  final int capacity;

  Puzzle copy() => Puzzle(tubes, capacity: capacity);

  /// Number of same-color balls on top of tube [i].
  int topRun(int i) {
    final t = tubes[i];
    if (t.isEmpty) return 0;
    var n = 1;
    while (n < t.length && t[t.length - 1 - n] == t.last) {
      n++;
    }
    return n;
  }

  bool canMove(int from, int to) {
    if (from == to) return false;
    final a = tubes[from], b = tubes[to];
    if (a.isEmpty || b.length >= capacity) return false;
    return b.isEmpty || b.last == a.last;
  }

  /// How many balls a move from [from] to [to] would carry (0 if illegal).
  int moveCount(int from, int to) {
    if (!canMove(from, to)) return 0;
    final space = capacity - tubes[to].length;
    final run = topRun(from);
    return run < space ? run : space;
  }

  /// Moves as many matching top balls as fit. Returns how many moved.
  int move(int from, int to) {
    final n = moveCount(from, to);
    for (var k = 0; k < n; k++) {
      tubes[to].add(tubes[from].removeLast());
    }
    return n;
  }

  /// Every tube is empty or full of one color.
  bool get isSolved => tubes.every(
    (t) => t.isEmpty || (t.length == capacity && t.every((c) => c == t.first)),
  );

  /// True when a tube is complete (full, one color).
  bool isTubeDone(int i) {
    final t = tubes[i];
    return t.length == capacity && t.every((c) => c == t.first);
  }

  /// Moves that make progress (excludes pointless shuffles of a
  /// single-colored tube into an empty one).
  Iterable<(int, int)> usefulMoves() sync* {
    for (var i = 0; i < tubes.length; i++) {
      if (tubes[i].isEmpty || isTubeDone(i)) continue;
      final uniform = topRun(i) == tubes[i].length;
      var triedEmpty = false;
      for (var j = 0; j < tubes.length; j++) {
        if (!canMove(i, j)) continue;
        if (tubes[j].isEmpty) {
          if (uniform || triedEmpty) continue; // all empties are equivalent
          triedEmpty = true;
        }
        yield (i, j);
      }
    }
  }

  bool get hasMoves => usefulMoves().isNotEmpty;

  /// Order-independent key for visited-state sets.
  String get key {
    final parts = [for (final t in tubes) t.join(',')]..sort();
    return parts.join('|');
  }
}
