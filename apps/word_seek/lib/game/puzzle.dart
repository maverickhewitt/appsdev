import 'dart:math';

import 'themes.dart';

typedef Cell = (int, int);

/// The 8 straight directions (row step, column step).
const allDirs = <Cell>[
  (0, 1), (1, 0), (1, 1), (-1, 1), // forward
  (0, -1), (-1, 0), (-1, -1), (1, -1), // backward
];

class PlacedWord {
  PlacedWord(this.word, this.cells);
  final String word;
  final List<Cell> cells;
  bool found = false;
}

class LevelSpec {
  LevelSpec(int level)
    : size = level <= 3
          ? 6
          : level <= 10
          ? 7
          : level <= 25
          ? 8
          : level <= 50
          ? 9
          : 10,
      words = min(4 + level ~/ 3, 10),
      dirs = level <= 4
          ? 2 // right, down
          : level <= 15
          ? 4 // + diagonals
          : level <= 30
          ? 6
          : 8; // + backwards

  final int size;
  final int words;
  final int dirs;
}

class Puzzle {
  Puzzle(this.theme, this.size, this.grid, this.words);
  final String theme;
  final int size;
  final List<List<String>> grid;
  final List<PlacedWord> words;

  bool get solved => words.every((w) => w.found);

  /// Letters along a straight line from [a] to [b], or null if not straight.
  static List<Cell>? line(Cell a, Cell b) {
    final dr = b.$1 - a.$1, dc = b.$2 - a.$2;
    if (dr != 0 && dc != 0 && dr.abs() != dc.abs()) return null;
    final n = max(dr.abs(), dc.abs());
    final sr = dr.sign, sc = dc.sign;
    return [for (var i = 0; i <= n; i++) (a.$1 + sr * i, a.$2 + sc * i)];
  }

  String read(List<Cell> cells) => cells.map((c) => grid[c.$1][c.$2]).join();

  /// Checks a selection; marks and returns the found word.
  PlacedWord? select(List<Cell> cells) {
    if (cells.length < 2) return null;
    final text = read(cells);
    final back = text.split('').reversed.join();
    for (final w in words) {
      if (w.found) continue;
      if (w.word == text || w.word == back) {
        w.found = true;
        // Show the capsule where the player actually found it.
        w.cells
          ..clear()
          ..addAll(w.word == text ? cells : cells.reversed);
        return w;
      }
    }
    return null;
  }
}

// English letter frequencies for filler letters.
const _freq =
    'EEEEEEEEEEEETTTTTTTTTAAAAAAAAOOOOOOOIIIIIIINNNNNNNSSSSSSHHHHHHRRRRRR'
    'DDDDLLLLCCCUUUMMMWWFFGGYYPPBVKJXQZ';

Puzzle generateLevel(int level) {
  final spec = LevelSpec(level);
  final theme = themes[(level - 1) % themes.length];
  for (var attempt = 0; attempt < 100; attempt++) {
    final rnd = Random(level * 9973 + attempt * 31 + 17);
    final p = _tryBuild(rnd, theme, spec);
    if (p != null) return p;
  }
  throw StateError('Could not build level $level');
}

Puzzle? _tryBuild(Random rnd, WordTheme theme, LevelSpec spec) {
  final n = spec.size;
  final pool = theme.words.where((w) => w.length <= n).toList()..shuffle(rnd);
  final grid = List.generate(n, (_) => List.filled(n, ''));
  final placed = <PlacedWord>[];
  final dirs = allDirs.take(spec.dirs).toList();
  // Longest words first fit best.
  final chosen = pool.take(spec.words + 4).toList()
    ..sort((a, b) => b.length.compareTo(a.length));
  for (final word in chosen) {
    if (placed.length >= spec.words) break;
    var ok = false;
    for (var t = 0; t < 150 && !ok; t++) {
      final (dr, dc) = dirs[rnd.nextInt(dirs.length)];
      final r0 = rnd.nextInt(n), c0 = rnd.nextInt(n);
      final cells = [
        for (var i = 0; i < word.length; i++) (r0 + dr * i, c0 + dc * i),
      ];
      if (cells.any((c) => c.$1 < 0 || c.$2 < 0 || c.$1 >= n || c.$2 >= n)) {
        continue;
      }
      var overlap = 0;
      var clash = false;
      for (var i = 0; i < word.length; i++) {
        final g = grid[cells[i].$1][cells[i].$2];
        if (g.isEmpty) continue;
        if (g != word[i]) {
          clash = true;
          break;
        }
        overlap++;
      }
      // Do not let one word swallow another.
      if (clash || overlap == word.length) continue;
      for (var i = 0; i < word.length; i++) {
        grid[cells[i].$1][cells[i].$2] = word[i];
      }
      placed.add(PlacedWord(word, cells));
      ok = true;
    }
  }
  if (placed.length < spec.words) return null;
  for (var r = 0; r < n; r++) {
    for (var c = 0; c < n; c++) {
      if (grid[r][c].isEmpty) grid[r][c] = _freq[rnd.nextInt(_freq.length)];
    }
  }
  placed.sort((a, b) => a.word.compareTo(b.word));
  return Puzzle(theme.name, n, grid, placed);
}
