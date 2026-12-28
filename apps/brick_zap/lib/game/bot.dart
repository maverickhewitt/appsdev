import 'dart:math';

import 'zap_game.dart';

/// A modest player: tries a few angles on a copy of the board and fires the
/// one that hurts the most, low bricks first. Used to tune and prove stages.
class Bot {
  Bot({this.tries = 10, int seed = 1}) : _rng = Random(seed);

  final int tries;
  final Random _rng;

  /// Smallest number of free rows above the danger line seen in [play].
  int margin = ZapGame.dangerRow;

  /// Pain of a board: its numbers, weighted by how low they are.
  static double pressure(ZapGame g) {
    var sum = 0.0;
    for (var i = 0; i < g.kinds.length; i++) {
      if (g.kinds[i] != 1) continue;
      final row = i ~/ ZapGame.cols;
      sum += (g.hp[i] + 2) * (1 + pow(row / 4, 3));
      if (row >= ZapGame.dangerRow) sum += 1e6;
    }
    return sum;
  }

  int bestAngle(ZapGame g) {
    var best = 90, bestScore = double.infinity;
    for (var i = 0; i < tries; i++) {
      // One try in each slice of the fan.
      final angle = 12 + ((i + _rng.nextDouble()) * 156 / tries).floor();
      final copy = g.clone()
        ..launch(angle * pi / 180)
        ..finishVolley();
      if (copy.phase == Phase.won) return angle;
      final score = pressure(copy) - copy.balls * 3;
      if (score < bestScore) {
        bestScore = score;
        best = angle;
      }
    }
    return best;
  }

  /// Plays on until the run ends or [maxVolleys]; returns the shots, or null
  /// when the run was not won.
  List<int>? play(ZapGame g, {int maxVolleys = 40}) {
    final shots = <int>[];
    while (g.phase == Phase.aiming && shots.length < maxVolleys) {
      final angle = bestAngle(g);
      shots.add(angle);
      g
        ..launch(angle * pi / 180)
        ..finishVolley();
      margin = min(margin, ZapGame.dangerRow - g.lowestBrickRow);
    }
    return g.phase == Phase.won ? shots : null;
  }
}
