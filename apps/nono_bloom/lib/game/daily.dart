import 'dart:math';

import 'picture.dart';
import 'solver.dart';

/// Small PRNG of our own (mulberry32): the daily bloom must be the same on
/// every phone and must not change with the Dart SDK.
class SeededRandom {
  SeededRandom(this._state);
  int _state;

  static int _mul(int a, int b) =>
      ((a & 0xFFFF) * b + ((((a >> 16) * b) & 0xFFFF) << 16)) & 0xFFFFFFFF;

  double nextDouble() {
    _state = (_state + 0x6D2B79F5) & 0xFFFFFFFF;
    var t = _state;
    t = _mul(t ^ (t >> 15), t | 1);
    t ^= (t + _mul(t ^ (t >> 7), t | 61)) & 0xFFFFFFFF;
    return ((t ^ (t >> 14)) & 0xFFFFFFFF) / 4294967296;
  }

  int nextInt(int max) => (nextDouble() * max).floor();
  double range(double a, double b) => a + (b - a) * nextDouble();
  T pick<T>(List<T> list) => list[nextInt(list.length)];
}

/// Stable number of a calendar day, e.g. 20270115.
int dayNumber(DateTime d) => d.year * 10000 + d.month * 100 + d.day;

DateTime dayOfNumber(int n) => DateTime(n ~/ 10000, n ~/ 100 % 100, n % 100);

/// Weekdays bring a 10x10 bloom, Saturday and Sunday a big 15x15 one.
int dailySize(DateTime day) => day.weekday >= DateTime.saturday ? 15 : 10;

final _dailyCache = <int, Picture>{};

/// The Daily Picture: a procedural bloom, the same for everyone on [day] and
/// checked to be solvable by pure logic.
Picture dailyPicture(DateTime day) => _dailyCache.putIfAbsent(
  dayNumber(day),
  () => _generateBloom(dayNumber(day), dailySize(day)),
);

/// Consecutive days solved, ending today or yesterday.
int dailyStreak(Set<int> solvedDays, DateTime today) {
  var day = DateTime(today.year, today.month, today.day);
  if (!solvedDays.contains(dayNumber(day))) {
    day = DateTime(day.year, day.month, day.day - 1);
  }
  var streak = 0;
  while (solvedDays.contains(dayNumber(day))) {
    streak++;
    day = DateTime(day.year, day.month, day.day - 1);
  }
  return streak;
}

/// Name, outer petals, inner petals, heart, backdrops that suit them.
const _schemes = <(String, String, String, String, List<int>)>[
  ('Ruby', 'r', 'm', 'y', [1, 4, 0]),
  ('Rosy', 'p', 'h', 'y', [1, 0]),
  ('Amber', 'o', 'y', 't', [0, 3]),
  ('Golden', 'y', 'o', 'b', [0, 3]),
  ('Violet', 'x', 'q', 'y', [4, 1]),
  ('Azure', 'u', 'c', 'y', [4, 2]),
  ('Coral', 'p', 'o', 'l', [0, 1]),
  ('Lilac', 'q', 'x', 'o', [4, 1]),
  ('Teal', 'e', 'c', 'y', [2, 4]),
  ('Copper', 't', 'o', 'l', [1, 0]),
];
const _flowers = [
  'Dahlia',
  'Aster',
  'Zinnia',
  'Daisy',
  'Rosette',
  'Cosmos',
  'Anemone',
  'Primrose',
  'Marigold',
  'Lotus',
];

Picture _generateBloom(int seed, int size) {
  final rnd = SeededRandom(seed * 7919);
  while (true) {
    final p = _tryBloom(rnd, size);
    final share = p.filledCount / p.length;
    if (share < .42 || share > .8) continue;
    // A blank edge would make the bloom look off center and small; only
    // flowers on a stem (color d) may be slim.
    if (p.rowClue(0).isEmpty ||
        p.rowClue(size - 1).isEmpty ||
        (p.columnClue(0).isEmpty && !p.cells.contains('d'))) {
      continue;
    }
    if (NonoSolver.of(p).lineSolvable) return p;
  }
}

Picture _tryBloom(SeededRandom rnd, int size) {
  final (color, outer, inner, heart, tints) = rnd.pick(_schemes);
  final stem = rnd.nextDouble() < .45;
  final c = (size - 1) / 2;
  final radius = stem ? size * rnd.range(.33, .37) : size * rnd.range(.5, .58);
  final cy = stem ? radius - .4 : c;
  final petals = rnd.pick(stem ? [5, 6, 8] : [4, 5, 6, 8]);
  final valley = rnd.range(.45, .75); // how deep the petals are cut
  final point = rnd.range(.4, 1.6); // round or pointed petals
  final heartRadius = radius * rnd.range(.2, .34);
  final innerEdge = rnd.range(.5, .75);
  final gap = rnd.nextDouble() < .55; // an empty ring around the heart
  final split = rnd.nextDouble() < .5; // empty lines between the petals
  final sepals = !stem && rnd.nextDouble() < .6;
  final turned = rnd.nextDouble() < .35 ? pi / petals : 0.0;
  final leafRow = size - 2 - rnd.nextInt(size ~/ 6 + 1);
  final leafLength = size * rnd.range(.2, .4);

  final out = StringBuffer();
  for (var y = 0; y < size; y++) {
    for (var x = 0; x < size; x++) {
      // Mirrored left to right, like a pressed flower.
      final dx = (x - c).abs(), dy = y - cy;
      final r = sqrt(dx * dx + dy * dy);
      final wave = cos((atan2(dx, -dy) + turned) * petals / 2).abs();
      final reach =
          radius * (valley + (1 - valley) * pow(wave, point).toDouble());
      var cell = '.';
      if (r <= heartRadius + .3) {
        cell = heart;
      } else if (r <= reach) {
        if (gap && r <= heartRadius + 1.3) {
          cell = '.';
        } else if (split && wave < .3 && r > radius * .45) {
          cell = '.';
        } else {
          cell = r / reach < innerEdge ? inner : outer;
        }
      } else if (sepals && wave < .55 && r < radius * 1.12) {
        cell = 'g';
      }
      if (cell == '.' && stem && y > cy) {
        final slope = (leafRow - y).toDouble();
        if (dx < .8 && r > heartRadius + 1.3) {
          cell = 'd';
        } else if (y > cy + radius * .7 &&
            dx <= leafLength &&
            slope <= dx * .8 &&
            slope >= dx * .8 - 1.7) {
          cell = 'g';
        }
      }
      out.write(cell);
    }
  }
  return Picture(
    '$color ${rnd.pick(_flowers)}',
    size,
    rnd.pick(tints),
    out.toString(),
  );
}
