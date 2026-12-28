// How long classic runs last for players of different skill:
//   dart run tool/classic_stats.dart
// ignore_for_file: avoid_print
import 'dart:math';

import 'package:brick_zap/game/bot.dart';
import 'package:brick_zap/game/zap_game.dart';

void main() {
  for (final tries in [1, 2, 4, 8]) {
    final scores = <int>[];
    for (var seed = 1; seed <= 15; seed++) {
      final g = ZapGame.classic(seed: seed);
      final bot = Bot(tries: tries, seed: seed);
      while (g.phase == Phase.aiming && g.score < 250) {
        g
          ..launch(bot.bestAngle(g) * pi / 180)
          ..finishVolley();
      }
      scores.add(g.score);
    }
    print('$tries tries: ${scores..sort()}');
  }
}
