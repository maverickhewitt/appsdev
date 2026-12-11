import 'dart:math';
import 'dart:ui' show Offset;

import 'model.dart';

const screwColorCount = 7;
const plateTintCount = 6;

/// The intended solution never fills more than this many of the 5 tray slots.
const trayLimit = 4;

class LevelSpec {
  LevelSpec(int level)
    : plates = (6 + (level * 0.6).floor()).clamp(6, 22),
      colors = (3 + level ~/ 3).clamp(3, screwColorCount),
      bufferChance = (0.25 + level * 0.03).clamp(0.25, 0.7);

  final int plates;
  final int colors;

  /// How often the intended solution parks a screw in the tray.
  final double bufferChance;
}

/// Builds a solvable level. The generator plays the level itself (in a
/// random legal order) while choosing screw colors, keeping the tray at most
/// 3 full, so there is always a solution with room to spare.
GameState generateLevel(int level) {
  final spec = LevelSpec(level);
  for (var attempt = 0; attempt < 200; attempt++) {
    final rnd = Random(level * 7349 + attempt * 101 + 3);
    final g = _geometry(rnd, spec);
    if (g == null) continue;
    final (plates, screws) = g;
    final state = _colorize(rnd, spec, plates, screws);
    if (state != null) return state;
  }
  throw StateError('Could not generate level $level');
}

(List<Plate>, List<Screw>)? _geometry(Random rnd, LevelSpec spec) {
  final plates = <Plate>[];
  final screws = <Screw>[];
  double r(double a, double b) => a + rnd.nextDouble() * (b - a);
  // Centers cluster in the middle so plates overlap.
  Offset center(double margin) => Offset(
    (boardW / 2 + (rnd.nextDouble() * 2 - 1) * boardW * 0.4).clamp(
      margin,
      boardW - margin,
    ),
    (boardH / 2 + (rnd.nextDouble() * 2 - 1) * boardH * 0.4).clamp(
      margin,
      boardH - margin,
    ),
  );
  bool clear(Offset p) =>
      p.dx > 0.6 &&
      p.dy > 0.6 &&
      p.dx < boardW - 0.6 &&
      p.dy < boardH - 0.6 &&
      screws.every((s) => (s.pos - p).distance > 1.05);

  for (var i = 0; i < spec.plates; i++) {
    var placed = false;
    for (var tries = 0; tries < 150 && !placed; tries++) {
      final isBar = rnd.nextDouble() < 0.72;
      final List<Offset> points;
      final Plate plate;
      if (isBar) {
        final len = r(2.6, 5.6);
        const angles = [0.0, pi / 2, pi / 4, -pi / 4];
        final ang = angles[rnd.nextInt(4)] + r(-0.12, 0.12);
        final c = center(1.0);
        plate = Plate(
          id: i,
          kind: PlateKind.bar,
          center: c,
          size: len,
          angle: ang,
          tint: rnd.nextInt(plateTintCount),
          z: i,
        );
        final half = len / 2 - 0.62;
        points = [c + plate.axis * -half, c + plate.axis * half];
        if (len > 4.2 && rnd.nextDouble() < 0.6) points.add(c);
      } else {
        final rad = r(0.95, 1.4);
        final c = center(rad);
        plate = Plate(
          id: i,
          kind: PlateKind.disc,
          center: c,
          size: rad,
          angle: 0,
          tint: rnd.nextInt(plateTintCount),
          z: i,
        );
        final n = 1 + rnd.nextInt(3);
        final a0 = r(0, 2 * pi);
        points = n == 1
            ? [c]
            : [
                for (var k = 0; k < n; k++)
                  c +
                      Offset(
                            cos(a0 + k * 2 * pi / n),
                            sin(a0 + k * 2 * pi / n),
                          ) *
                          (rad * 0.55),
              ];
      }
      if (!points.every(clear)) continue;
      // Corners of bars must stay on the board.
      if (isBar) {
        final ends = [
          plate.center + plate.axis * (plate.size / 2),
          plate.center - plate.axis * (plate.size / 2),
        ];
        if (ends.any(
          (e) =>
              e.dx < 0.4 ||
              e.dy < 0.4 ||
              e.dx > boardW - 0.4 ||
              e.dy > boardH - 0.4,
        )) {
          continue;
        }
      }
      for (final p in points) {
        final s = Screw(id: screws.length, plateId: plate.id, pos: p);
        screws.add(s);
        plate.screwIds.add(s.id);
      }
      plates.add(plate);
      placed = true;
    }
    // A crowded board: keep what fits.
    if (!placed) {
      if (plates.length < 4) return null;
      break;
    }
  }

  // Total screws must fill whole boxes: drop extra screws from plates that
  // have more than one.
  while (screws.length % screwsPerBox != 0) {
    final p = plates.reversed.firstWhere(
      (p) => p.screwIds.length > 1,
      orElse: () => plates.first,
    );
    if (p.screwIds.length <= 1) return null;
    p.screwIds.removeLast();
    final keep = {for (final pl in plates) ...pl.screwIds};
    final kept = [
      for (final s in screws)
        if (keep.contains(s.id)) s,
    ];
    screws
      ..clear()
      ..addAll([
        for (var i = 0; i < kept.length; i++)
          Screw(id: i, plateId: kept[i].plateId, pos: kept[i].pos),
      ]);
    for (final pl in plates) {
      pl.screwIds.clear();
    }
    for (final s in screws) {
      plates[s.plateId].screwIds.add(s.id);
    }
  }
  if (screws.length < screwsPerBox * 2) return null;
  return (plates, screws);
}

GameState? _colorize(
  Random rnd,
  LevelSpec spec,
  List<Plate> plates,
  List<Screw> screws,
) {
  final boxes = screws.length ~/ screwsPerBox;
  // Box colors: spread evenly over the palette, shuffled.
  final palette = List.generate(screwColorCount, (i) => i)..shuffle(rnd);
  final colors = palette.take(spec.colors).toList();
  final boxColors = [for (var i = 0; i < boxes; i++) colors[i % colors.length]]
    ..shuffle(rnd);

  final quota = <int, int>{};
  for (final c in boxColors) {
    quota[c] = (quota[c] ?? 0) + screwsPerBox;
  }

  final sim = GameState(
    plates: plates,
    screws: screws,
    boxColors: boxColors,
    bufferSize: 99,
  );

  while (sim.screws.any((s) => !s.removed)) {
    final free = [
      for (final s in sim.screws)
        if (sim.isFree(s)) s,
    ];
    if (free.isEmpty) return null;
    final s = free[rnd.nextInt(free.length)];

    // Colors the open boxes still need.
    final need = <int, int>{};
    for (final b in sim.active) {
      if (b != null && !b.full) {
        need[b.color] = (need[b.color] ?? 0) + screwsPerBox - b.filled;
      }
    }
    final toBox = [
      for (final c in need.keys)
        if ((quota[c] ?? 0) > 0) c,
    ];
    final toTray = [
      for (final e in quota.entries)
        if (e.value - (need[e.key] ?? 0) > 0) e.key,
    ];
    int color;
    if (toTray.isNotEmpty &&
        sim.buffer.length < trayLimit &&
        (toBox.isEmpty || rnd.nextDouble() < spec.bufferChance)) {
      color = toTray[rnd.nextInt(toTray.length)];
    } else if (toBox.isNotEmpty) {
      color = toBox[rnd.nextInt(toBox.length)];
    } else {
      return null;
    }
    s.color = color;
    quota[color] = quota[color]! - 1;
    if (sim.place(s.id) == null) return null;
    sim.settle();
    if (sim.buffer.length > trayLimit) return null;
  }
  if (!sim.isWon) return null;

  // Fresh state for the player with the chosen colors.
  for (final p in plates) {
    p.fallen = false;
  }
  for (final s in screws) {
    s.removed = false;
  }
  return GameState(plates: plates, screws: screws, boxColors: boxColors);
}
