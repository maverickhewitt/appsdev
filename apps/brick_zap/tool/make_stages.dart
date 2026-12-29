// Builds lib/game/stage_data.dart: 100 formations with brick numbers tuned by
// playing them with the bot on the real engine. Run from the app folder:
//   dart run tool/make_stages.dart
import 'dart:io';
import 'dart:isolate';
import 'dart:math';

import 'package:brick_zap/game/bot.dart';
import 'package:brick_zap/game/stage.dart';
import 'package:brick_zap/game/zap_game.dart';

/// 1-3 = how heavy a brick is; + r c g = pickups; . = gap.
const shapes = {
  'Diamond': '...1.../..121../.12321./123g321/.12321./..1+1../...1...',
  'Pyramid': '...3.../..2+2../..222../.11r11./.11111./1111111',
  'Ring': '.11111./12...21/1..+..1/1..g..1/1..+..1/12...21/.11111.',
  'Checkers': '1+1.1+1/.2.2.2./1.1g1.1/.2.2.2./1.1+1.1',
  'Heart': '.22.22./2222222/22g+g22/.22222./..222../...2...',
  'Crown': '2..2..2/2+.2.+2/22.2.22/2222222/2gc2cg2/1111111',
  'Arrow': '...2.../..222../.22222./2222222/..1+1../..1g1../..1+1..',
  'Cross': '..111../..1+1../1122211/1+2g2+1/1122211/..1+1../..111..',
  'Hourglass': '2222222/.22222./..1+1../...3.../..1g1../.2r222./2222222',
  'Waves': '1..1..1/11.1.11/.1+1+1./1..1..1/11g1.11/.1.1+1.',
  'Columns': '2.2.2.2/1+1.1+1/2.2c2.2/1.1.1.1/2.2g2.2/1.1+1.1',
  'Castle': '2.2.2.2/2222222/.1+1+1./.1g1.1./.11c11./2222222',
  'Zigzag': '22...../.22+.../...22.g/.+..22./...22.r/.22+.../22.....',
  'Butterfly': '2.....2/22.+.22/222.222/.2g3g2./222.222/22.+.22/2.....2',
  'Tunnel': '333.333/2+2.2+2/1.1.1.1/1.1g1.1/2.2c2.2/111.111',
  'Rocket': '...2.../..232../..2g2../..222../.12+21./112r211/1..+..1',
  'Shield': '2222222/2+232+2/2.232.2/22g3g22/.22+22./..222..',
  'Stairs': '2....../22+..../122..../1122.g./11122+./111122./1r11122',
  'Fish': '..222.2/.22+222/2g2222./22222../.22+222/..222.2',
  'Anchor': '..222../..2+2../...2.../.22222./2..2..2/22.2.22/.2+2g2.',
  'Smile': '.22222./2.....2/2.3+3.2/2..g..2/2+3.3+2/2.333.2/.22222.',
  'Spiral': '2222222/2.....2/2+222.2/2.2g2.2/2.2.+.2/2.22222/2......',
  'Umbrella': '..222../.22222./2222222/2+2r2+2/...1.../.1.1.../.111g..',
  'Lattice': '1.2.2.1/.1+1+1./2.1g1.2/.1.1.1./1.2c2.1/.1+1.1.',
  'Fortress': '3333333/3+...+3/3.222.3/3.2g2.3/3.222.3/3+.r.+3/33...33',
};

typedef Grid = List<String>;

Grid mirror(Grid g) => [for (final r in g) r.split('').reversed.join()];
Grid flip(Grid g) => g.reversed.toList();

/// 25 shapes in four tiers: plain, turned over, and two kinds of pairs.
(String, Grid) layout(int number) {
  final names = shapes.keys.toList();
  final i = (number - 1) % 25, tier = (number - 1) ~/ 25;
  Grid shape(int n) => shapes[names[n % 25]]!.split('/');
  final other = (i * 7 + 11 * tier) % 25;
  final mate = other == i ? (i + 1) % 25 : other;
  return switch (tier) {
    0 => (names[i], shape(i)),
    1 => ('${names[i]} Flip', flip(mirror(shape(i)))),
    2 => ('${names[i]} & ${names[mate]}', [...shape(mate), ...shape(i)]),
    _ => (
      '${names[mate]} & ${names[i]}',
      [...mirror(shape(i)), '.+.g.+.', ...flip(shape(mate))],
    ),
  };
}

String build(int number, double scale, String proof) {
  final (name, grid) = layout(number);
  // Deterministic speckle, so equal weights do not all show one number.
  final rng = Random(number);
  final rows = [
    for (final row in grid)
      [
        for (final ch in row.split(''))
          if ('123'.contains(ch))
            '${max(1, (int.parse(ch) * scale * (0.8 + rng.nextDouble() * 0.4)).round())}'
          else
            ch,
      ].join(' '),
  ].join('/');
  final balls = 12 + (number - 1) * 28 ~/ 99;
  return '$name|$balls|$proof|$rows';
}

/// Proof for this scale, or null if the bot loses, needs too long, or lets the
/// bricks get closer to the danger line than this stage should.
List<int>? prove(int number, double scale) {
  final (_, grid) = layout(number);
  final stage = Stage.parse(number, build(number, scale, '90'));
  final spare = number <= 10 ? 2 : 1;
  final wanted = grid.length <= 8 ? (4 + number ~/ 12) : grid.length;
  final bot = Bot(seed: number);
  final shots = bot.play(ZapGame.stage(stage), maxVolleys: wanted);
  return shots == null || bot.margin <= spare ? null : shots;
}

String tune(int number) {
  var good = 0.0, misses = 0;
  // One unlucky aim should not stop the climb, two in a row do.
  for (var s = 1.0; s < 400 && misses < 2; s *= 1.22) {
    if (prove(number, s) == null) {
      misses++;
    } else {
      good = s;
      misses = 0;
    }
  }
  if (good == 0) throw StateError('Stage $number cannot be won');
  // Ease off a little: people aim worse than the bot.
  for (var s = good * 0.85; s > 0.3; s *= 0.93) {
    final shots = prove(number, s);
    if (shots != null) return build(number, s, shots.join(','));
  }
  throw StateError('Stage $number has no proof');
}

Future<void> main(List<String> args) async {
  final lines = List.filled(100, '');
  var next = 0;
  Future<void> worker() async {
    while (next < 100) {
      final n = ++next;
      lines[n - 1] = await Isolate.run(() => tune(n));
      stdout.writeln('$n ${lines[n - 1]}');
    }
  }

  await Future.wait([worker(), worker(), worker()]);
  File('lib/game/stage_data.dart').writeAsStringSync('''
// Made by tool/make_stages.dart. Do not edit by hand.
import 'stage.dart';

final List<Stage> stages = [
  for (final (i, text) in _data.indexed) Stage.parse(i + 1, text),
];

const _data = [
${lines.map((l) => "  '$l',").join('\n')}
];
''');
}
