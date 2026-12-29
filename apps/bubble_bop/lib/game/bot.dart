import 'dart:math' as math;

import 'bubble_game.dart';
import 'flight.dart';
import 'hex_grid.dart';
import 'rng.dart';

/// A computer player using the real flight and rules. It sets the shot budgets
/// (`tool/make_levels.dart`) and proves in the tests that every shipped level
/// can be won.
class Bot {
  /// [slip] is the aiming error in radians, and with [sloppy] it often takes
  /// its second or third best idea, like a relaxed human player.
  Bot({this.slip = 0, this.sloppy = false, int seed = 1}) : _rng = Rng(seed);

  final double slip;
  final bool sloppy;
  final Rng _rng;

  static const _angles = 85;

  /// Plays until the game ends or [maxShots] were taken.
  void play(BubbleGame game, {int maxShots = 200}) {
    while (game.status == GameStatus.playing && game.shotsUsed < maxShots) {
      game.land(chooseShot(game)..finish());
    }
  }

  /// The best shot; swaps the launcher first if the other bubble is better.
  Flight chooseShot(BubbleGame game) {
    final options = <(double, bool, double)>[];
    final seen = <int>{};
    const from = Flight.minAngle;
    const span = math.pi - 2 * from;
    for (var i = 0; i < _angles; i++) {
      final angle = from + span * i / (_angles - 1);
      final flight = game.aim(angle)..finish();
      if (!seen.add(flight.landing!)) continue;
      options.add((
        _value(game.grid, flight.landing!, game.current),
        false,
        angle,
      ));
      if (game.next != Kind.empty && game.next != game.current) {
        options.add((
          _value(game.grid, flight.landing!, game.next),
          true,
          angle,
        ));
      }
    }
    options.sort((a, b) => b.$1.compareTo(a.$1));
    var pick = 0;
    if (sloppy) {
      final roll = _rng.unit();
      pick = roll < 0.65 ? 0 : (roll < 0.85 ? 1 : 2);
      pick = math.min(pick, options.length - 1);
    }
    final (_, swap, angle) = options[pick];
    if (swap) game.swap();
    return game.aim(angle + (_rng.unit() * 2 - 1) * slip);
  }

  double _value(HexGrid board, int cell, int kind) {
    final grid = board.copy();
    grid.cells[cell] = kind;
    final cluster = grid.cluster(cell);
    final row = HexGrid.rowOf(cell);
    if (cluster.length < 3) {
      // Prefer building a pair, high up and out of the way.
      return (cluster.length == 2 ? -1.0 : -4.0) - row * 0.2;
    }
    for (final c in cluster) {
      grid.cells[c] = Kind.empty;
    }
    var value = cluster.length.toDouble();
    for (final c in grid.floating()) {
      value += grid.cells[c] == Kind.star ? 20 : 1.5;
      grid.cells[c] = Kind.empty;
    }
    // A color that is gone is never offered again.
    return value +
        (board.colorsPresent().length - grid.colorsPresent().length) * 6;
  }
}
