import 'dart:math';

import 'model.dart';

/// Difficulty knobs derived from the level number.
class LevelSpec {
  LevelSpec(this.level)
    : cols = (4 + (level - 1) ~/ 4).clamp(4, 9),
      rows = (5 + (level - 1) ~/ 3).clamp(5, 13),
      fill = (0.62 + level * 0.006).clamp(0.62, 0.9),
      maxLength = level < 4 ? 2 : (level < 15 ? 3 : 4),
      tangle = (0.35 + level * 0.02).clamp(0.35, 0.95),
      samples = (6 + level ~/ 2).clamp(6, 30);

  final int level;
  final int cols;
  final int rows;

  /// Fraction of cells to try to cover with arrows.
  final double fill;
  final int maxLength;

  /// How strongly new arrows prefer to block existing ones (0..1).
  /// Higher = longer chains of "this one must go first".
  final double tangle;

  /// Candidates tried per placement; more = more tangled boards.
  final int samples;
}

/// Builds a solvable board for [level]. The same level always gives the
/// same board on every device.
///
/// Arrows are placed one at a time, and each new arrow's escape path must be
/// clear of every arrow placed before it. Removing arrows in reverse
/// placement order therefore always works, so every board is solvable.
Board generateLevel(int level) {
  final spec = LevelSpec(level);
  final rnd = Random(level * 7919 + 104729);
  final cols = spec.cols;
  final rows = spec.rows;
  final occupied = <Cell>{};
  final placed = <Arrow>[];
  final target = (cols * rows * spec.fill).round();

  bool inBounds(Cell c) => c.x >= 0 && c.y >= 0 && c.x < cols && c.y < rows;

  bool rayClear(Cell head, Dir d) {
    var c = Cell(head.x + d.dx, head.y + d.dy);
    while (inBounds(c)) {
      if (occupied.contains(c)) return false;
      c = Cell(c.x + d.dx, c.y + d.dy);
    }
    return true;
  }

  // Arrows whose escape path is already crossed by a later arrow.
  final blocked = <int>{};

  // Ids of not-yet-blocked arrows this candidate would block.
  List<int> blocks(List<Cell> body) {
    final set = body.toSet();
    final ids = <int>[];
    for (final a in placed) {
      if (blocked.contains(a.id)) continue;
      var c = Cell(a.head.x + a.dir.dx, a.head.y + a.dir.dy);
      while (inBounds(c)) {
        if (set.contains(c)) {
          ids.add(a.id);
          break;
        }
        c = Cell(c.x + a.dir.dx, c.y + a.dir.dy);
      }
    }
    return ids;
  }

  // Length of a cell's clear path to the edge (long paths get blocked later).
  int rayLength(Cell head, Dir d) => switch (d) {
    Dir.up => head.y,
    Dir.down => rows - 1 - head.y,
    Dir.left => head.x,
    Dir.right => cols - 1 - head.x,
  };

  var attempts = 0;
  var covered = 0;
  while (covered < target && attempts < cols * rows * 40) {
    attempts++;
    // Sample a few legal candidates and maybe keep the most "tangled" one.
    final candidates = <(Arrow, List<Cell>, List<int>)>[];
    for (var k = 0; k < spec.samples; k++) {
      final head = Cell(rnd.nextInt(cols), rnd.nextInt(rows));
      if (occupied.contains(head)) continue;
      final dir = Dir.values[rnd.nextInt(4)];
      if (!rayClear(head, dir)) continue;
      var len = 1 + rnd.nextInt(spec.maxLength);
      final body = <Cell>[head];
      for (var i = 1; i < len; i++) {
        final c = Cell(head.x - dir.dx * i, head.y - dir.dy * i);
        if (!inBounds(c) || occupied.contains(c)) break;
        body.add(c);
      }
      len = body.length;
      final arrow = Arrow(
        id: placed.length,
        head: head,
        dir: dir,
        length: len,
        colorIndex: rnd.nextInt(1 << 16),
      );
      candidates.add((arrow, body, blocks(body)));
    }
    if (candidates.isEmpty) continue;
    var pick = candidates[rnd.nextInt(candidates.length)];
    if (rnd.nextDouble() < spec.tangle) {
      int score((Arrow, List<Cell>, List<int>) c) =>
          c.$3.length * 100 + rayLength(c.$1.head, c.$1.dir) * 4 + c.$2.length;
      for (final c in candidates) {
        if (score(c) > score(pick)) pick = c;
      }
    }
    blocked.addAll(pick.$3);
    placed.add(pick.$1);
    occupied.addAll(pick.$2);
    covered += pick.$2.length;
  }

  return Board(cols: cols, rows: rows, arrows: placed);
}
