import 'hex_grid.dart';

enum Goal { clear, stars }

/// One shipped level. The data is written by `tool/make_levels.dart`.
class Level {
  const Level(
    this.name,
    this.goal,
    this.seed,
    this.shots,
    this.twoStars,
    this.threeStars,
    this.board,
  );

  final String name;
  final Goal goal;

  /// Decides the order of the bubbles in the launcher.
  final int seed;

  /// Shot budget.
  final int shots;

  /// Finishing with at most this many shots earns 2 or 3 stars.
  final int twoStars;
  final int threeStars;

  /// [HexGrid.encode] text.
  final String board;

  int starsFor(int shotsUsed) => shotsUsed <= threeStars
      ? 3
      : shotsUsed <= twoStars
      ? 2
      : 1;
}
