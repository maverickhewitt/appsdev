import 'dart:math';

import 'level_data.dart';

/// Layers a flask holds.
const flaskSize = 4;

/// Colors of a level number, before any easing for mystery or rest levels.
int _baseColors(int number) => switch (number) {
  <= 3 => 3,
  <= 8 => 4,
  <= 18 => 5,
  <= 35 => 6,
  <= 60 => 7,
  <= 100 => 8,
  <= 160 => 9,
  <= 250 => 10,
  _ => 11,
};

/// Every 5th level hides all layers below the top color.
bool isMystery(int number) => number % 5 == 0;

/// Mystery levels, and the level after them, are a bit smaller.
int colorsFor(int number) {
  final base = _baseColors(number);
  if (number < 20) return base;
  return switch (number % 5) {
    0 => base - 1,
    1 => base - 2,
    _ => base,
  };
}

/// A start position. Flasks list their colors (1..11) from bottom to top.
class Level {
  const Level(this.number, this.flasks, this.par);

  final int number;
  final List<List<int>> flasks;

  /// Pours in the best solution the generator found.
  final int par;

  int get colors => flasks.where((f) => f.isNotEmpty).length;
  bool get mystery => isMystery(number);

  int get threeStarMoves => par + (par * 0.2).ceil();
  int get twoStarMoves => par + (par * 0.5).ceil();

  int starsFor(int moves) => moves <= threeStarMoves
      ? 3
      : moves <= twoStarMoves
      ? 2
      : 1;
}

/// Levels stored in [levelData], each checked by the solver.
int get storedLevels => levelData.length;

/// Level [number], from 1. Past the stored levels it goes on forever with
/// recolored and reordered versions of the second half: that keeps them
/// solvable, and keeps the mystery rhythm because the half is divisible by 5.
Level levelFor(int number) {
  if (number <= storedLevels) return _decode(number, levelData[number - 1]);
  final half = storedLevels ~/ 2;
  final source = half + (number - storedLevels - 1) % half;
  final base = _decode(number, levelData[source]);
  final random = Random(number);
  final colors = [for (var i = 1; i <= base.colors; i++) i]..shuffle(random);
  final full = [
    for (final f in base.flasks)
      if (f.isNotEmpty) [for (final c in f) colors[c - 1]],
  ]..shuffle(random);
  return Level(number, [...full, [], []], base.par);
}

/// Format: par, '|', then one letter per layer ('a' = color 1), 4 per flask.
Level _decode(int number, String data) {
  final split = data.indexOf('|');
  final layers = [for (final u in data.substring(split + 1).codeUnits) u - 96];
  return Level(number, [
    for (var i = 0; i < layers.length; i += flaskSize)
      layers.sublist(i, i + flaskSize),
    [],
    [],
  ], int.parse(data.substring(0, split)));
}
