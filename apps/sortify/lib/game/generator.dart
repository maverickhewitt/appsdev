import 'dart:math';

import 'model.dart';
import 'solver.dart';

const capacity = 4;
const maxColors = 12;

/// Colors in [level]: 3 at the start, one more every 2 levels, up to 12.
int colorsForLevel(int level) => min(3 + (level - 1) ~/ 2, maxColors);

/// Builds a shuffled, verified-solvable puzzle for [level] with two empty
/// tubes. The same level always gives the same puzzle.
Puzzle generateLevel(int level) {
  final colors = colorsForLevel(level);
  for (var attempt = 0; ; attempt++) {
    final rnd = Random(level * 9973 + attempt * 31 + 7);
    final balls = [
      for (var c = 0; c < colors; c++)
        for (var k = 0; k < capacity; k++) c,
    ]..shuffle(rnd);
    final tubes = [
      for (var t = 0; t < colors; t++)
        balls.sublist(t * capacity, (t + 1) * capacity),
      <int>[],
      <int>[],
    ];
    final p = Puzzle(tubes, capacity: capacity);
    // Reject boards that start too easy: any tube already 3+ of one color.
    var tooEasy = false;
    for (var i = 0; i < colors; i++) {
      if (p.topRun(i) >= 3) tooEasy = true;
    }
    if (tooEasy && attempt < 50) continue;
    if (solve(p, maxNodes: 60000) != null) return p;
  }
}
