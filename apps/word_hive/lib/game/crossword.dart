/// One answer in a level's grid.
class PlacedWord {
  const PlacedWord(this.text, this.x, this.y, {required this.across});

  final String text;
  final int x;
  final int y;
  final bool across;

  /// The word's cells in reading order.
  List<Cell> get cells => [
    for (var i = 0; i < text.length; i++)
      across ? Cell(x + i, y) : Cell(x, y + i),
  ];

  static const _digits = '0123456789';

  String encode() => '$text$x$y${across ? 'a' : 'd'}';

  /// Reads `word`, one digit x, one digit y and `a`(cross) or `d`(own).
  static PlacedWord decode(String code) {
    final n = code.length - 3;
    return PlacedWord(
      code.substring(0, n),
      _digits.indexOf(code[n]),
      _digits.indexOf(code[n + 1]),
      across: code[n + 2] == 'a',
    );
  }
}

/// A grid position, usable as a map key.
class Cell {
  const Cell(this.x, this.y);
  final int x;
  final int y;

  @override
  bool operator ==(Object other) =>
      other is Cell && other.x == x && other.y == y;

  @override
  int get hashCode => y * 100 + x;

  @override
  String toString() => '($x,$y)';
}

/// A wheel of letters and the crossword its words fill.
class Level {
  Level(this.letters, this.words)
    : grid = {
        for (final w in words)
          for (final (i, c) in w.cells.indexed) c: w.text[i],
      };

  /// Wheel letters, lower case, in shuffled order.
  final String letters;
  final List<PlacedWord> words;
  final Map<Cell, String> grid;

  int get cols => grid.keys.fold(0, (m, c) => c.x >= m ? c.x + 1 : m);
  int get rows => grid.keys.fold(0, (m, c) => c.y >= m ? c.y + 1 : m);

  String encode() => [letters, ...words.map((w) => w.encode())].join(' ');

  static Level decode(String line) {
    final parts = line.split(' ');
    return Level(parts.first, parts.skip(1).map(PlacedWord.decode).toList());
  }
}

/// Whether [word] can be spelled using each wheel letter at most once.
bool canSpell(String letters, String word) {
  final left = letters.split('');
  return word.split('').every(left.remove);
}

/// Every run of two or more letters in the grid, across and down. In a sound
/// crossword these are exactly the level's words.
List<String> gridRuns(Level level) {
  final runs = <String>[];
  for (final c in level.grid.keys) {
    for (final (dx, dy) in const [(1, 0), (0, 1)]) {
      if (level.grid.containsKey(Cell(c.x - dx, c.y - dy))) continue;
      final run = StringBuffer();
      var p = c;
      while (level.grid.containsKey(p)) {
        run.write(level.grid[p]);
        p = Cell(p.x + dx, p.y + dy);
      }
      if (run.length > 1) runs.add('$run');
    }
  }
  return runs;
}

/// Whether all cells hang together in one piece.
bool isConnected(Level level) {
  final cells = level.grid.keys.toSet();
  final open = [cells.first];
  cells.remove(open.first);
  while (open.isNotEmpty) {
    final c = open.removeLast();
    for (final n in [
      Cell(c.x + 1, c.y),
      Cell(c.x - 1, c.y),
      Cell(c.x, c.y + 1),
      Cell(c.x, c.y - 1),
    ]) {
      if (cells.remove(n)) open.add(n);
    }
  }
  return cells.isEmpty;
}
