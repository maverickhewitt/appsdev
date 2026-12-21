import 'dart:convert';
import 'dart:math';

enum MoveDir { up, down, left, right }

/// Milestone tile goals that give players satisfying progression breaks.
const milestoneTargets = <int>[64, 128, 256, 512, 1024, 2048, 4096, 8192];

/// Result of a single swipe attempt.
class MoveOutcome {
  const MoveOutcome({
    required this.moved,
    required this.pointsGained,
    required this.maxMergedValue,
    this.newMilestone,
  });

  final bool moved;
  final int pointsGained;
  final int maxMergedValue;

  /// Non-null when this swipe reached a new milestone target (e.g. 256, 2048).
  final int? newMilestone;
}

class _Snapshot {
  const _Snapshot(this.grid, this.score, this.reachedMilestone);
  final List<List<int>> grid;
  final int score;
  final int reachedMilestone;
}

/// Core 2048 number-merge puzzle engine supporting 4×4 and 5×5 grids,
/// undo history, Tile Smash power-up, Game Over Revive, and JSON persistence.
class MergeGame {
  MergeGame({required this.size, Random? random})
    : _rnd = random ?? Random(),
      grid = List.generate(size, (_) => List.filled(size, 0)),
      mergedMask = List.generate(size, (_) => List.filled(size, false)) {
    spawnTile();
    spawnTile();
  }

  MergeGame._restored({
    required this.size,
    required this.grid,
    required this.score,
    required this.reachedMilestone,
    Random? random,
  }) : _rnd = random ?? Random(),
       mergedMask = List.generate(size, (_) => List.filled(size, false));

  final int size;
  final Random _rnd;
  final List<List<int>> grid;
  final List<List<bool>> mergedMask;
  final List<_Snapshot> _undoStack = [];

  int score = 0;
  int reachedMilestone = 0;
  (int, int)? lastSpawned;

  bool get canUndo => _undoStack.isNotEmpty;

  int get tileCount {
    var count = 0;
    for (final row in grid) {
      for (final v in row) {
        if (v > 0) count++;
      }
    }
    return count;
  }

  int get highestTile {
    var best = 0;
    for (final row in grid) {
      for (final v in row) {
        if (v > best) best = v;
      }
    }
    return best;
  }

  /// Next unreached milestone target (e.g. 64 → 128 → 256 → … → 2048).
  int get nextMilestone {
    for (final m in milestoneTargets) {
      if (m > reachedMilestone) return m;
    }
    return (reachedMilestone * 2).clamp(2048, 65536);
  }

  /// True while at least one empty cell or one valid merge exists.
  bool get hasMoves {
    for (var r = 0; r < size; r++) {
      for (var c = 0; c < size; c++) {
        final v = grid[r][c];
        if (v == 0) return true;
        if (r + 1 < size && grid[r + 1][c] == v) return true;
        if (c + 1 < size && grid[r][c + 1] == v) return true;
      }
    }
    return false;
  }

  bool get isGameOver => !hasMoves;

  /// Spawns a 2 (90%) or 4 (10%) on a random empty cell.
  bool spawnTile() {
    final empty = <(int, int)>[];
    for (var r = 0; r < size; r++) {
      for (var c = 0; c < size; c++) {
        if (grid[r][c] == 0) empty.add((r, c));
      }
    }
    if (empty.isEmpty) return false;
    final (r, c) = empty[_rnd.nextInt(empty.length)];
    grid[r][c] = _rnd.nextDouble() < 0.90 ? 2 : 4;
    lastSpawned = (r, c);
    return true;
  }

  /// Slides and merges all tiles in [dir].
  MoveOutcome move(MoveDir dir) {
    final before = _cloneGrid();
    final beforeScore = score;
    final beforeMilestone = reachedMilestone;

    for (var r = 0; r < size; r++) {
      for (var c = 0; c < size; c++) {
        mergedMask[r][c] = false;
      }
    }

    var moved = false;
    var gained = 0;
    var maxMerged = 0;

    for (var i = 0; i < size; i++) {
      final coords = _lineCoords(dir, i);
      final original = [for (final (r, c) in coords) grid[r][c]];
      final nonZero = [for (final v in original) if (v != 0) v];

      final out = <int>[];
      final outMerged = <bool>[];
      var idx = 0;
      while (idx < nonZero.length) {
        if (idx + 1 < nonZero.length && nonZero[idx] == nonZero[idx + 1]) {
          final mergedVal = nonZero[idx] * 2;
          out.add(mergedVal);
          outMerged.add(true);
          gained += mergedVal;
          if (mergedVal > maxMerged) maxMerged = mergedVal;
          idx += 2;
        } else {
          out.add(nonZero[idx]);
          outMerged.add(false);
          idx += 1;
        }
      }
      while (out.length < size) {
        out.add(0);
        outMerged.add(false);
      }

      for (var k = 0; k < size; k++) {
        final (r, c) = coords[k];
        if (grid[r][c] != out[k]) moved = true;
        grid[r][c] = out[k];
        mergedMask[r][c] = outMerged[k];
      }
    }

    if (!moved) {
      return const MoveOutcome(
        moved: false,
        pointsGained: 0,
        maxMergedValue: 0,
      );
    }

    _pushUndo(before, beforeScore, beforeMilestone);
    score += gained;
    spawnTile();

    int? milestoneHit;
    final top = highestTile;
    for (final m in milestoneTargets) {
      if (top >= m && m > reachedMilestone) {
        reachedMilestone = m;
        milestoneHit = m;
      }
    }

    return MoveOutcome(
      moved: true,
      pointsGained: gained,
      maxMergedValue: maxMerged,
      newMilestone: milestoneHit,
    );
  }

  /// Reverts the last move or smash.
  bool undo() {
    if (_undoStack.isEmpty) return false;
    final snap = _undoStack.removeLast();
    for (var r = 0; r < size; r++) {
      for (var c = 0; c < size; c++) {
        grid[r][c] = snap.grid[r][c];
        mergedMask[r][c] = false;
      }
    }
    score = snap.score;
    reachedMilestone = snap.reachedMilestone;
    lastSpawned = null;
    return true;
  }

  /// Power-up: removes one chosen tile from the board (keeps at least 1 tile).
  bool smashTile(int row, int col) {
    if (grid[row][col] == 0 || tileCount <= 1) return false;
    _pushUndo(_cloneGrid(), score, reachedMilestone);
    grid[row][col] = 0;
    mergedMask[row][col] = false;
    lastSpawned = null;
    return true;
  }

  /// Rewarded Second Chance: clears all 2s & 4s (or the 2 smallest tiles if
  /// none are <= 4) so the player can keep pushing their high score.
  int revive() {
    _pushUndo(_cloneGrid(), score, reachedMilestone);
    var cleared = 0;
    for (var r = 0; r < size; r++) {
      for (var c = 0; c < size; c++) {
        if (grid[r][c] > 0 && grid[r][c] <= 4) {
          grid[r][c] = 0;
          cleared++;
        }
      }
    }
    if (cleared == 0) {
      final filled = <(int, int, int)>[];
      for (var r = 0; r < size; r++) {
        for (var c = 0; c < size; c++) {
          if (grid[r][c] > 0) filled.add((grid[r][c], r, c));
        }
      }
      filled.sort((a, b) => a.$1.compareTo(b.$1));
      for (final (_, r, c) in filled.take(2)) {
        grid[r][c] = 0;
        cleared++;
      }
    }
    lastSpawned = null;
    return cleared;
  }

  String toJson() => jsonEncode({
    'size': size,
    'score': score,
    'milestone': reachedMilestone,
    'grid': grid,
  });

  static MergeGame? fromJson(String? raw, int expectedSize) {
    if (raw == null || raw.isEmpty) return null;
    try {
      final data = jsonDecode(raw) as Map<String, dynamic>;
      if (data['size'] != expectedSize) return null;
      final rows = (data['grid'] as List<dynamic>)
          .map(
            (r) => (r as List<dynamic>).map((v) => (v as num).toInt()).toList(),
          )
          .toList();
      if (rows.length != expectedSize ||
          rows.any((r) => r.length != expectedSize)) {
        return null;
      }
      return MergeGame._restored(
        size: expectedSize,
        grid: rows,
        score: (data['score'] as num).toInt(),
        reachedMilestone: (data['milestone'] as num).toInt(),
      );
    } catch (_) {
      return null;
    }
  }

  List<(int, int)> _lineCoords(MoveDir dir, int index) => switch (dir) {
    MoveDir.left => [for (var c = 0; c < size; c++) (index, c)],
    MoveDir.right => [for (var c = size - 1; c >= 0; c--) (index, c)],
    MoveDir.up => [for (var r = 0; r < size; r++) (r, index)],
    MoveDir.down => [for (var r = size - 1; r >= 0; r--) (r, index)],
  };

  List<List<int>> _cloneGrid() => [
    for (final row in grid) List<int>.of(row),
  ];

  void _pushUndo(List<List<int>> snapGrid, int snapScore, int snapMilestone) {
    _undoStack.add(_Snapshot(snapGrid, snapScore, snapMilestone));
    if (_undoStack.length > 15) _undoStack.removeAt(0);
  }
}
