/// One of the 100 stages, decoded from the compact text in stage_data.dart.
class Stage {
  const Stage({
    required this.number,
    required this.name,
    required this.balls,
    required this.par,
    required this.rows,
    required this.proof,
  });

  /// `name|balls|proof angles in degrees|rows`, rows from top to bottom.
  factory Stage.parse(int number, String text) {
    final p = text.split('|');
    final proof = [for (final a in p[2].split(',')) int.parse(a)];
    return Stage(
      number: number,
      name: p[0],
      balls: int.parse(p[1]),
      par: proof.length + 1,
      proof: proof,
      rows: [
        for (final row in p[3].split('/'))
          [for (final cell in row.split(' ')) decodeCell(cell)],
      ],
    );
  }

  final int number;
  final String name;
  final int balls;

  /// Volleys for three stars: one more than the bot needed.
  final int par;

  /// Positive = brick number, 0 = empty, negative = -(Cell index).
  final List<List<int>> rows;

  /// Shots with which the bot cleared this stage.
  final List<int> proof;

  static const pickupCodes = {'.': 0, '+': -2, 'r': -3, 'c': -4, 'g': -5};

  static int decodeCell(String s) => pickupCodes[s] ?? int.parse(s);

  int starsFor(int volleys) => volleys <= par
      ? 3
      : volleys <= par + 2
      ? 2
      : 1;
}
