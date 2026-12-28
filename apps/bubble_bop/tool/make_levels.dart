// Builds every level and writes lib/game/levels.dart. Same output every time:
//   dart run tool/make_levels.dart
//
// Each level is a named formation filled with a color pattern. Bots then play
// it with the real rules: a sharp one proves it can be won, relaxed ones with
// shaky aim show how many shots a person needs, which sets the shot budget.
import 'dart:io';
import 'dart:math' as math;

import 'package:bubble_bop/game/bot.dart';
import 'package:bubble_bop/game/bubble_game.dart';
import 'package:bubble_bop/game/hex_grid.dart';
import 'package:bubble_bop/game/level.dart';
import 'package:bubble_bop/game/rng.dart';

const levelCount = 160;

/// Whether a bubble sits in row [r] of [n], [u] radii right of the middle.
typedef Mask = bool Function(int r, int n, double u);

double _wave(double v) => math.sin(v * math.pi);

/// Pictures: rows of 11 characters stretched over the board.
Mask _picture(List<String> rows) => (r, n, u) {
  if (r >= rows.length) return false;
  final c = ((u + 10) / 2).round().clamp(0, 10);
  return rows[r][c] == '#';
};

final formations = <(String, Mask)>[
  ('Curtain', (r, n, u) => true),
  ('Pyramid', (r, n, u) => u.abs() <= 10 * (1 - r / n) + 1),
  ('Arches', (r, n, u) => r <= 1 + (n - 2) * _wave(u / 10).abs()),
  ('Pillars', (r, n, u) => r < 2 || ((u + 11) % 8 - 3).abs() < 2.1),
  ('Diamond', (r, n, u) => u.abs() <= 11 - 7 * (2 * r / (n - 1) - 1).abs()),
  (
    'Heart',
    _picture([
      '..##...##..',
      '.####.####.',
      '###########',
      '###########',
      '.#########.',
      '..#######..',
      '...#####...',
      '....###....',
      '.....#.....',
    ]),
  ),
  ('Stairs', (r, n, u) => u <= 11 - 20 * r / n),
  ('Hourglass', (r, n, u) => u.abs() <= 2 + 9 * (2 * r / (n - 1) - 1).abs()),
  (
    'Fish',
    _picture([
      '...####....',
      '..######..#',
      '.########.#',
      '##.########',
      '###########',
      '.########.#',
      '..######..#',
      '...####....',
    ]),
  ),
  ('Icicles', (r, n, u) => r <= 1 + (n - 2) * ((u * 7).round() % 5) / 4),
  ('Honeycomb', (r, n, u) => r.isEven || ((u + 11).round() ~/ 2) % 3 != 1),
  (
    'Umbrella',
    _picture([
      '..#######..',
      '.#########.',
      '###########',
      '###########',
      '#.#..#..#.#',
      '.....#.....',
      '.....#.....',
      '...#.#.....',
      '...###.....',
    ]),
  ),
  ('Snake', (r, n, u) => (u - 5 * _wave(r / 4)).abs() <= 6),
  (
    'Ring',
    (r, n, u) {
      final v = (2 * r / (n - 1) - 1) * 9;
      final d = math.sqrt(u * u + v * v);
      return d <= 10 && d >= 4.5;
    },
  ),
  (
    'Butterfly',
    _picture([
      '##.......##',
      '####...####',
      '#####.#####',
      '.#########.',
      '...#####...',
      '.#########.',
      '#####.#####',
      '###..#..###',
      '.#.......#.',
    ]),
  ),
  ('Bridge', (r, n, u) => r < 2 || r >= n - 3 || (u.abs() - 6).abs() < 1.6),
  (
    'Crown',
    _picture([
      '#....#....#',
      '##..###..##',
      '##.#####.##',
      '###########',
      '###########',
      '.#########.',
      '###########',
      '###########',
    ]),
  ),
  ('Tide', (r, n, u) => r <= n * 0.6 + n * 0.38 * _wave((u + 5) / 8)),
  (
    'Grapes',
    (r, n, u) {
      final v = (u + 11) % 7.4 - 3.7;
      return r == 0 || v.abs() <= 3.8 * (1 - r / n) + 0.6;
    },
  ),
  (
    'Anchor',
    _picture([
      '...#####...',
      '...##.##...',
      '...#####...',
      '.#########.',
      '.....#.....',
      '#....#....#',
      '##...#...##',
      '.##..#..##.',
      '..#######..',
      '....###....',
    ]),
  ),
];

/// Hangs loose parts on strings of bubbles up to something that holds.
void _hang(HexGrid grid, int filler) {
  for (;;) {
    final loose = grid.floating();
    if (loose.isEmpty) return;
    final isLoose = loose.toSet();
    var cell = loose.first;
    for (;;) {
      final r = HexGrid.rowOf(cell);
      if (r == 0) break;
      // Of the two cells above, take the one nearer the middle.
      final up = <int>[];
      grid.neighbours(cell, (n) {
        if (HexGrid.rowOf(n) == r - 1) up.add(n);
      });
      up.sort(
        (a, b) => (grid.x(a) - 11).abs().compareTo((grid.x(b) - 11).abs()),
      );
      cell = up.first;
      final held = grid.cells[cell] != Kind.empty && !isLoose.contains(cell);
      if (held) break;
      if (grid.cells[cell] == Kind.empty) grid.cells[cell] = filler;
    }
  }
}

HexGrid _build(int index, Rng rng) {
  final hard = index / (levelCount - 1);
  // Levels 1 and 2 are tiny.
  final rows = index == 0
      ? 3
      : (index == 1 ? 4 : 5 + (hard * 4.4 + rng.below(2)).floor());
  final colors = index < 10 ? 3 : (index < 45 ? 4 : (index < 100 ? 5 : 6));
  final mask = formations[index % formations.length].$2;
  final grid = HexGrid();
  const filler = 1;
  for (var r = 0; r < 10; r++) {
    for (var c = 0; c < grid.colsIn(r); c++) {
      final cell = r * HexGrid.cols + c;
      final u = grid.x(cell) - 11;
      if ((r < rows || _isPicture(index)) && mask(r, rows, u)) {
        grid.cells[cell] = filler;
      }
    }
  }
  _hang(grid, filler);

  // Colors: a shuffled palette in bands, rings or loose patches.
  final palette = [1, 2, 3, 4, 5, 6];
  for (var i = 5; i > 0; i--) {
    final k = rng.below(i + 1);
    final t = palette[i];
    palette[i] = palette[k];
    palette[k] = t;
  }
  final scheme = index < 2 ? 1 : rng.below(6);
  final stray = 0.04 + hard * 0.2;
  final order = [
    for (var i = 0; i < grid.cells.length; i++)
      if (grid.cells[i] != Kind.empty) i,
  ];
  final picked = <int, int>{};
  for (final cell in order) {
    final r = HexGrid.rowOf(cell);
    final u = grid.x(cell) - 11;
    int band;
    switch (scheme) {
      case 0:
        band = r ~/ 2 + (u > 0 ? 1 : 0);
      case 1:
        band = (u + 10) ~/ 4 + r ~/ 3;
      case 2:
        band = ((u + r * 1.7 + 40) / 4).floor();
      case 3:
        band = (math.sqrt(u * u + math.pow((r - rows / 2) * 1.7, 2)) / 3)
            .floor();
      case 4:
        band = (u.abs() / 3).floor() + r ~/ 2;
      default:
        // Patches: mostly the color of a neighbor that has one already.
        final near = <int>[];
        grid.neighbours(cell, (n) {
          if (picked.containsKey(n)) near.add(picked[n]!);
        });
        band = near.isNotEmpty && rng.unit() < 0.78 - hard * 0.25
            ? near[rng.below(near.length)]
            : rng.below(colors);
    }
    if (rng.unit() < stray) band = rng.below(colors);
    picked[cell] = band % colors;
  }
  picked.forEach((cell, band) => grid.cells[cell] = palette[band]);

  if (_goal(index) == Goal.stars) {
    final stars = math.min(6, 1 + index ~/ 20 + rng.below(2));
    final low = math.max(2, grid.lowestRow ~/ 3);
    final spots = order.where((c) => HexGrid.rowOf(c) >= low).toList();
    final chosen = <int>[];
    for (var tries = 0; tries < 200 && chosen.length < stars; tries++) {
      final cell = spots[rng.below(spots.length)];
      final free = chosen.every(
        (o) =>
            math.pow(grid.x(o) - grid.x(cell), 2) +
                math.pow(grid.y(o) - grid.y(cell), 2) >
            15,
      );
      if (free) chosen.add(cell);
    }
    for (final c in chosen) {
      grid.cells[c] = Kind.star;
    }
  }
  return grid;
}

/// Pictures keep all their rows; other formations stretch.
bool _isPicture(int index) => const {
  5, 8, 11, 14, 16, 19, //
}.contains(index % formations.length);

Goal _goal(int index) => index >= 3 && index % 3 == 0 ? Goal.stars : Goal.clear;

/// Shots [bot] needs, or null if it loses.
int? _shotsNeeded(Level level, int index, Bot bot) {
  final game = BubbleGame.level(index, level);
  bot.play(game, maxShots: 119);
  return game.status == GameStatus.won ? game.shotsUsed : null;
}

void main() {
  final out = StringBuffer()
    ..writeln('// Written by tool/make_levels.dart; do not edit by hand.')
    ..writeln("import 'level.dart';")
    ..writeln()
    ..writeln('const levels = <Level>[');
  for (var i = 0; i < levelCount; i++) {
    // Difficulty should climb steadily: of several tries keep the one closest
    // to the wanted length, with every fifth level a breather.
    final target = i < 2
        ? 4 + 2 * i
        : (8 + 30 * math.pow(i / levelCount, 0.8)) * (i % 5 == 4 ? 0.75 : 1);
    Level? best;
    var bestMiss = double.infinity;
    var note = '';
    var valid = 0;
    for (var attempt = 0; attempt < 40 && valid < 6; attempt++) {
      final seed = 1000 * (i + 1) + attempt;
      final board = _build(i, Rng(seed)).encode();
      final name = formations[i % formations.length].$1;
      Level level(int shots, int two, int three) =>
          Level(name, _goal(i), seed, shots, two, three, board);
      final open = level(120, 0, 0);
      final sharp = _shotsNeeded(open, i, Bot());
      if (sharp == null) continue;
      final relaxed = [
        for (var s = 1; s <= 9; s++)
          _shotsNeeded(open, i, Bot(slip: 0.03, sloppy: true, seed: s)) ?? 120,
      ]..sort();
      // Early on nearly every relaxed game fits, later about half of them.
      final hard = i / (levelCount - 1);
      final usual = relaxed[(7 - 3 * hard).round()];
      if (usual == 120) continue;
      // No level may fall to a lucky first shot or two.
      if (math.min(sharp, relaxed.first) <
          target * (attempt < 16 ? 0.4 : 0.25)) {
        continue;
      }
      valid++;
      final shots = math.max(sharp + 4, usual + (3 - 2 * hard).round());
      final slack = shots - sharp;
      final miss = (relaxed[4] - target).abs().toDouble();
      if (miss < bestMiss) {
        bestMiss = miss;
        best = level(
          shots,
          sharp + (slack * 0.75).floor(),
          sharp + (slack * 0.45).floor(),
        );
        note = 'sharp $sharp relaxed $relaxed budget $shots';
      }
    }
    if (best == null) throw StateError('no winnable board for level ${i + 1}');
    // The proof that counts: the real budget.
    final proof = _shotsNeeded(best, i, Bot());
    if (proof == null || best.starsFor(proof) != 3) {
      throw StateError('level ${i + 1} fails with its real budget');
    }
    stderr.writeln('${i + 1} ${best.name} ${best.goal.name} $note');
    out.writeln(
      "  Level('${best.name}', ${best.goal}, ${best.seed}, ${best.shots}, "
      "${best.twoStars}, ${best.threeStars}, '${best.board}'),",
    );
  }
  out.writeln('];');
  File('lib/game/levels.dart').writeAsStringSync(out.toString());
  Process.runSync('dart', ['format', 'lib/game/levels.dart']);
}
