import 'dart:collection';
import 'dart:math';

/// Bitmask directions in clockwise order: North, East, South, West.
const dirNorth = 1 << 0;
const dirEast = 1 << 1;
const dirSouth = 1 << 2;
const dirWest = 1 << 3;

const _dr = [-1, 0, 1, 0];
const _dc = [0, 1, 0, -1];

/// Rotates a 4-bit direction mask clockwise by [turns] quarter-turns (90°).
int rotateMask(int mask, int turns) {
  final t = ((turns % 4) + 4) % 4;
  if (t == 0) return mask;
  var out = 0;
  for (var d = 0; d < 4; d++) {
    if ((mask & (1 << d)) != 0) {
      out |= 1 << ((d + t) % 4);
    }
  }
  return out;
}

int bitCount(int mask) {
  var c = 0;
  for (var d = 0; d < 4; d++) {
    if ((mask & (1 << d)) != 0) c++;
  }
  return c;
}

/// Grid size progression across endless levels.
int gridSizeForLevel(int level) {
  if (level <= 3) return 4;
  if (level <= 9) return 5;
  if (level <= 22) return 6;
  return 7;
}

/// One rotatable (or fixed) pipe tile on the grid.
class PipeTile {
  PipeTile({
    required this.row,
    required this.col,
    required this.solvedMask,
    required this.isSource,
    required this.fixed,
    required this.turns,
  }) : isEnd = !isSource && bitCount(solvedMask) == 1,
       initialTurns = turns;

  final int row;
  final int col;

  /// Canonical connection mask in the solved orientation (turns == 0).
  final int solvedMask;
  final bool isSource;
  final bool isEnd;

  /// True for the source tank and 4-way cross pieces (rotation has no effect).
  final bool fixed;

  /// Initial scrambled quarter-turns for reset support.
  final int initialTurns;

  /// Cumulative clockwise 90° turns from [solvedMask].
  int turns;

  /// Locked into its solved orientation by a Hint.
  bool hintLocked = false;

  /// True while water from the source reaches this tile.
  bool powered = false;

  bool get locked => fixed || hintLocked;
  int get currentMask => rotateMask(solvedMask, turns);
  bool get matchesSolved => currentMask == solvedMask;

  /// Minimum clockwise taps needed to reach [solvedMask] from [currentMask].
  int get tapsToSolve {
    for (var k = 0; k < 4; k++) {
      if (rotateMask(solvedMask, turns + k) == solvedMask) return k;
    }
    return 0;
  }
}

/// Complete state of a Pipe Spin puzzle level.
class PipePuzzle {
  PipePuzzle({
    required this.level,
    required this.size,
    required this.sourceRow,
    required this.sourceCol,
    required this.tiles,
    required this.parMoves,
  }) {
    recomputeFlow();
  }

  final int level;
  final int size;
  final int sourceRow;
  final int sourceCol;
  final List<List<PipeTile>> tiles;
  final int parMoves;

  final List<(int, int)> _history = [];
  int moves = 0;
  bool _hasLeak = false;
  int poweredCount = 0;
  int poweredEnds = 0;
  int totalEnds = 0;

  bool get canUndo => _history.isNotEmpty;
  bool get hasLeak => _hasLeak;

  /// Solved when every tile is hydrated from the source with zero open leaks.
  bool get solved => poweredCount == size * size && !_hasLeak;

  int get starsEarned {
    if (moves <= parMoves + size) return 3;
    if (moves <= parMoves * 2 + size) return 2;
    return 1;
  }

  /// Rotates the tile at ([row], [col]) 90° clockwise. Returns true if moved.
  bool tap(int row, int col) {
    final tile = tiles[row][col];
    if (tile.locked) return false;
    tile.turns++;
    moves++;
    _history.add((row, col));
    recomputeFlow();
    return true;
  }

  /// Reverts the most recent player rotation.
  bool undo() {
    while (_history.isNotEmpty) {
      final (r, c) = _history.removeLast();
      final tile = tiles[r][c];
      if (tile.locked) continue;
      tile.turns--;
      if (moves > 0) moves--;
      recomputeFlow();
      return true;
    }
    return false;
  }

  /// Resets all non-hint-locked tiles back to the level's starting scramble.
  void reset() {
    for (final row in tiles) {
      for (final t in row) {
        if (!t.locked) t.turns = t.initialTurns;
      }
    }
    _history.clear();
    moves = 0;
    recomputeFlow();
  }

  /// Snaps one unsolved tile into its exact solved orientation and locks it.
  /// Returns the locked tile, or null if every tile already matches.
  PipeTile? applyHint([Random? rnd]) {
    final candidates = <PipeTile>[];
    for (final row in tiles) {
      for (final t in row) {
        if (!t.locked && !t.matchesSolved) {
          candidates.add(t);
        }
      }
    }
    if (candidates.isEmpty) {
      // Every tile already matches solved orientation; lock any unlocked one.
      for (final row in tiles) {
        for (final t in row) {
          if (!t.locked) candidates.add(t);
        }
      }
    }
    if (candidates.isEmpty) return null;
    final pick = candidates[(rnd ?? Random()).nextInt(candidates.length)];
    pick.turns += pick.tapsToSolve;
    pick.hintLocked = true;
    recomputeFlow();
    return pick;
  }

  /// BFS flood-fill from the source tank + leak check across the entire board.
  void recomputeFlow() {
    for (final row in tiles) {
      for (final t in row) {
        t.powered = false;
      }
    }

    final q = Queue<(int, int)>();
    tiles[sourceRow][sourceCol].powered = true;
    q.add((sourceRow, sourceCol));
    var count = 1;

    while (q.isNotEmpty) {
      final (r, c) = q.removeFirst();
      final mask = tiles[r][c].currentMask;
      for (var d = 0; d < 4; d++) {
        if ((mask & (1 << d)) == 0) continue;
        final nr = r + _dr[d];
        final nc = c + _dc[d];
        if (nr < 0 || nr >= size || nc < 0 || nc >= size) continue;
        final nb = tiles[nr][nc];
        if (nb.powered) continue;
        final opp = 1 << ((d + 2) % 4);
        if ((nb.currentMask & opp) != 0) {
          nb.powered = true;
          count++;
          q.add((nr, nc));
        }
      }
    }

    var leaks = false;
    var ends = 0;
    var litEnds = 0;
    for (var r = 0; r < size; r++) {
      for (var c = 0; c < size; c++) {
        final t = tiles[r][c];
        if (t.isEnd) {
          ends++;
          if (t.powered) litEnds++;
        }
        final mask = t.currentMask;
        for (var d = 0; d < 4; d++) {
          if ((mask & (1 << d)) == 0) continue;
          final nr = r + _dr[d];
          final nc = c + _dc[d];
          if (nr < 0 || nr >= size || nc < 0 || nc >= size) {
            leaks = true;
            break;
          }
          final opp = 1 << ((d + 2) % 4);
          if ((tiles[nr][nc].currentMask & opp) == 0) {
            leaks = true;
            break;
          }
        }
      }
    }

    poweredCount = count;
    totalEnds = ends;
    poweredEnds = litEnds;
    _hasLeak = leaks;
  }
}

/// Deterministically generates a guaranteed-solvable Pipe Spin level.
PipePuzzle generateLevel(int level) {
  final safeLevel = level < 1 ? 1 : level;
  final size = gridSizeForLevel(safeLevel);
  final rnd = Random(safeLevel * 7919 + 101);

  final sourceRow = size ~/ 2;
  final sourceCol = size ~/ 2;

  // Build a spanning tree over the full size x size grid using a randomized
  // growing-tree algorithm (mix of newest + random frontier cells creates
  // satisfying winding pipes plus forks).
  final masks = List.generate(size, (_) => List.filled(size, 0));
  final visited = List.generate(size, (_) => List.filled(size, false));
  final frontier = <(int, int)>[(sourceRow, sourceCol)];
  visited[sourceRow][sourceCol] = true;

  while (frontier.isNotEmpty) {
    // 65% newest (winding corridors), 35% random (interesting branches).
    final pickIdx = rnd.nextDouble() < 0.65
        ? frontier.length - 1
        : rnd.nextInt(frontier.length);
    final (r, c) = frontier[pickIdx];

    final dirs = <int>[];
    for (var d = 0; d < 4; d++) {
      final nr = r + _dr[d];
      final nc = c + _dc[d];
      if (nr >= 0 && nr < size && nc >= 0 && nc < size && !visited[nr][nc]) {
        dirs.add(d);
      }
    }

    if (dirs.isEmpty) {
      frontier.removeAt(pickIdx);
      continue;
    }

    final d = dirs[rnd.nextInt(dirs.length)];
    final nr = r + _dr[d];
    final nc = c + _dc[d];
    masks[r][c] |= 1 << d;
    masks[nr][nc] |= 1 << ((d + 2) % 4);
    visited[nr][nc] = true;
    frontier.add((nr, nc));
  }

  // Scramble every rotatable tile while keeping source & 4-way crosses fixed.
  final tiles = List.generate(size, (r) {
    return List.generate(size, (c) {
      final mask = masks[r][c];
      final isSource = r == sourceRow && c == sourceCol;
      final isCross = mask == 15;
      final fixed = isSource || isCross;
      int turns = 0;
      if (!fixed) {
        final isStraight = mask == (dirNorth | dirSouth) ||
            mask == (dirEast | dirWest);
        if (isStraight) {
          turns = rnd.nextDouble() < 0.72 ? (rnd.nextBool() ? 1 : 3) : 0;
        } else {
          turns = rnd.nextDouble() < 0.80 ? (1 + rnd.nextInt(3)) : 0;
        }
      }
      return PipeTile(
        row: r,
        col: c,
        solvedMask: mask,
        isSource: isSource,
        fixed: fixed,
        turns: turns,
      );
    });
  });

  // Guarantee the level never starts already solved.
  var par = 0;
  for (final row in tiles) {
    for (final t in row) {
      par += t.tapsToSolve;
    }
  }
  if (par == 0) {
    for (final row in tiles) {
      for (final t in row) {
        if (!t.fixed) {
          t.turns = 1;
          par = t.tapsToSolve;
          break;
        }
      }
      if (par > 0) break;
    }
  }

  return PipePuzzle(
    level: safeLevel,
    size: size,
    sourceRow: sourceRow,
    sourceCol: sourceCol,
    tiles: tiles,
    parMoves: par,
  );
}
