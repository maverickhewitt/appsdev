import 'model.dart';

/// Finds a sequence of moves that solves [start], or null if none was found
/// within [maxNodes] explored states. Depth-first with a visited set; moves
/// onto matching colors are tried before moves into empty tubes.
List<(int, int)>? solve(Puzzle start, {int maxNodes = 200000}) {
  final visited = <String>{start.key};
  final path = <(int, int)>[];
  final p = start.copy();
  var nodes = 0;

  int priority((int, int) m) {
    final (from, to) = m;
    var score = 0;
    if (p.tubes[to].isNotEmpty) score += 10; // stack onto same color
    if (p.moveCount(from, to) == p.topRun(from)) score += 5; // whole run fits
    if (p.topRun(from) == p.tubes[from].length) score -= 3; // breaks nothing
    return -score;
  }

  bool dfs() {
    if (p.isSolved) return true;
    if (++nodes > maxNodes) return false;
    final moves = p.usefulMoves().toList()
      ..sort((a, b) => priority(a).compareTo(priority(b)));
    for (final m in moves) {
      final (from, to) = m;
      final n = p.move(from, to);
      final k = p.key;
      if (visited.add(k)) {
        path.add(m);
        if (dfs()) return true;
        path.removeLast();
      }
      // undo
      for (var i = 0; i < n; i++) {
        p.tubes[from].add(p.tubes[to].removeLast());
      }
      if (nodes > maxNodes) return false;
    }
    return false;
  }

  return dfs() ? path : null;
}
