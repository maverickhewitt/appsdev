import 'dart:math';

/// Clockwise cell order around each of the four hubs.
const rings = [
  [0, 1, 4, 3],
  [1, 2, 5, 4],
  [3, 4, 7, 6],
  [4, 5, 8, 7],
];

String spin(String board, int hub, {bool reverse = false}) {
  final cells = board.split('');
  final ring = rings[hub];
  for (var i = 0; i < 4; i++) {
    cells[ring[(i + (reverse ? 3 : 1)) % 4]] = board[ring[i]];
  }
  return cells.join();
}

class Puzzle {
  Puzzle(int level) {
    final random = Random(level);
    final colors = '000111222'.split('');
    if (level > 2) colors.shuffle(random);
    goal = colors.join();

    // Reverse BFS covers at most 9! / (3!)^3 = 1680 arrangements.
    // Store the first forward turn on a shortest path from each one.
    final layers = [
      [goal],
    ];
    while (true) {
      final next = <String>[];
      for (final board in layers.last) {
        for (var hub = 0; hub < 4; hub++) {
          final before = spin(board, hub, reverse: true);
          if (before == goal || hints.containsKey(before)) continue;
          hints[before] = hub;
          next.add(before);
        }
      }
      if (next.isEmpty) break;
      layers.add(next);
    }
    final difficulty = min(level, 5 + level % 4);
    par = min(difficulty, layers.length - 1);
    final candidates = layers[par];
    start = level == 1
        ? candidates.first
        : candidates[random.nextInt(candidates.length)];
  }

  late final String goal;
  late final String start;
  late final int par;
  final hints = <String, int>{};
}
