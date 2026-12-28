/// The number board: nine columns, read left to right and top to bottom.
///
/// A live number is 1..9. A cleared one is kept as its negative, so the board
/// can still show it faintly and undo can bring it back.
class Board {
  Board(this.cells);

  factory Board.fromDigits(String digits) =>
      Board([for (final c in digits.codeUnits) c - 48]);

  static const cols = 9;

  final List<int> cells;

  int get rows => (cells.length + cols - 1) ~/ cols;
  int get liveCount => cells.where((c) => c > 0).length;
  bool get isCleared => !cells.any((c) => c > 0);

  bool isLive(int i) => i >= 0 && i < cells.length && cells[i] > 0;

  static bool digitsMatch(int a, int b) => a == b || a + b == 10;

  /// First live cell after [i] in reading order, or -1.
  int _nextInOrder(int i) {
    for (var j = i + 1; j < cells.length; j++) {
      if (cells[j] > 0) return j;
    }
    return -1;
  }

  /// First live cell below [i], moving [dx] columns per row, or -1.
  int _nextBelow(int i, int dx) {
    var x = i % cols + dx;
    var j = i + cols + dx;
    while (x >= 0 && x < cols && j < cells.length) {
      if (cells[j] > 0) return j;
      x += dx;
      j += cols + dx;
    }
    return -1;
  }

  /// The live cells that [i] can see further on: reading order, then down,
  /// down-right and down-left.
  Iterable<int> _neighbours(int i) sync* {
    final next = _nextInOrder(i);
    if (next >= 0) yield next;
    for (final dx in const [0, 1, -1]) {
      final j = _nextBelow(i, dx);
      // Straight down can also be the next cell in reading order.
      if (j >= 0 && j != next) yield j;
    }
  }

  /// True when nothing live stands between two live cells.
  bool linked(int a, int b) {
    if (a == b || !isLive(a) || !isLive(b)) return false;
    return _neighbours(a < b ? a : b).contains(a < b ? b : a);
  }

  bool canMatch(int a, int b) =>
      linked(a, b) && digitsMatch(cells[a], cells[b]);

  /// Every pair that can be cleared now, in a fixed order.
  List<(int, int)> pairs() => [
    for (var i = 0; i < cells.length; i++)
      if (cells[i] > 0)
        for (final j in _neighbours(i))
          if (digitsMatch(cells[i], cells[j])) (i, j),
  ];

  bool get hasPair {
    for (var i = 0; i < cells.length; i++) {
      if (cells[i] <= 0) continue;
      for (final j in _neighbours(i)) {
        if (digitsMatch(cells[i], cells[j])) return true;
      }
    }
    return false;
  }

  /// True when the two cells touch (row ends count as touching).
  static bool touching(int a, int b) {
    final d = (a - b).abs();
    if (d == 1) return true;
    final dx = (a % cols - b % cols).abs();
    return dx <= 1 && (a ~/ cols - b ~/ cols).abs() == 1;
  }

  void clearPair(int a, int b) {
    cells[a] = -cells[a];
    cells[b] = -cells[b];
  }

  /// Takes out rows with no live number left; returns their old row numbers.
  List<int> collapse() {
    final removed = <int>[
      for (var r = 0; r < rows; r++)
        if (!_rowCells(r).any((c) => c > 0)) r,
    ];
    for (final r in removed.reversed) {
      final end = (r + 1) * cols;
      cells.removeRange(r * cols, end < cells.length ? end : cells.length);
    }
    return removed;
  }

  Iterable<int> _rowCells(int r) => cells.skip(r * cols).take(cols);

  /// Copies the remaining numbers to the end; returns how many were added.
  int addRemaining() {
    final live = [
      for (final c in cells)
        if (c > 0) c,
    ];
    cells.addAll(live);
    return live.length;
  }

  /// One letter per cell: 1-9 live, a-i cleared.
  String encode() =>
      String.fromCharCodes([for (final c in cells) c > 0 ? 48 + c : 96 - c]);

  /// Throws [FormatException] on anything [encode] cannot produce.
  static Board decode(String text) => Board([
    for (final c in text.codeUnits)
      if (c > 48 && c < 58)
        c - 48
      else if (c > 96 && c < 106)
        96 - c
      else
        throw const FormatException('bad board'),
  ]);
}
