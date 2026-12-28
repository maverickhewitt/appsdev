/// The yard is 6x6 and the golden master crate leaves through the right side
/// of this row.
const boardSize = 6;
const exitRow = 2;

/// Column at which the master crate touches the gate: it is free from there.
const exitColumn = boardSize - 2;

/// One crate: it only slides along its own [line] (a row if [horizontal],
/// else a column).
class Crate {
  const Crate({
    required this.horizontal,
    required this.line,
    required this.start,
    required this.length,
  });

  final bool horizontal;
  final int line;

  /// First cell on the line when the level begins.
  final int start;
  final int length;

  int get maxPos => boardSize - length;

  int cellAt(int pos, int i) =>
      horizontal ? line * boardSize + pos + i : (pos + i) * boardSize + line;

  /// Bit mask of the cells covered with the first cell at [pos].
  int maskAt(int pos) {
    var mask = 0;
    for (var i = 0; i < length; i++) {
      mask |= 1 << cellAt(pos, i);
    }
    return mask;
  }

  Crate movedTo(int pos) =>
      Crate(horizontal: horizontal, line: line, start: pos, length: length);
}

/// A yard to clear. Crate 0 is always the golden master crate.
class Level {
  const Level(this.crates, this.par);

  /// Reads the compact form used in level_data.dart: the par, a colon, then two
  /// characters per crate: its first cell in base 36 and its kind (h/H = 2/3
  /// long across, v/V = 2/3 long down).
  factory Level.parse(String code) {
    final colon = code.indexOf(':');
    final crates = <Crate>[];
    for (var i = colon + 1; i + 1 < code.length; i += 2) {
      final cell = int.parse(code[i], radix: 36);
      final kind = code[i + 1];
      final across = kind == 'h' || kind == 'H';
      final row = cell ~/ boardSize, col = cell % boardSize;
      crates.add(
        Crate(
          horizontal: across,
          line: across ? row : col,
          start: across ? col : row,
          length: kind == 'h' || kind == 'v' ? 2 : 3,
        ),
      );
    }
    return Level(crates, int.parse(code.substring(0, colon)));
  }

  final List<Crate> crates;

  /// Fewest possible moves; one move is one crate slid any distance.
  final int par;

  String encode() {
    final out = StringBuffer('$par:');
    for (final c in crates) {
      out.write(c.cellAt(c.start, 0).toRadixString(36));
      final kind = c.horizontal ? 'h' : 'v';
      out.write(c.length == 2 ? kind : kind.toUpperCase());
    }
    return out.toString();
  }

  /// Most moves that still earn three stars: a little slack on long levels.
  int get threeStarMoves => par + par ~/ 8;
  int get twoStarMoves => par + (par * 0.6).ceil() + 1;

  int starsFor(int moves) => moves <= threeStarMoves
      ? 3
      : moves <= twoStarMoves
      ? 2
      : 1;
}
