import 'dart:typed_data';

/// What a cell or the launcher can hold.
abstract final class Kind {
  static const empty = 0;

  /// 1 to [colors] are the bubble colors.
  static const colors = 6;
  static const star = 7;
  static const rainbow = 8;
  static const fireball = 9;

  static bool isColor(int k) => k >= 1 && k <= colors;
}

/// Hex-packed bubbles hanging from the ceiling, in units of one bubble radius.
///
/// Long rows hold 11 bubbles, short rows 10 and sit half a bubble to the right.
/// [topShort] says which kind row 0 is: pushing a row in at the top flips it,
/// so the bubbles already on the board keep their column and x position.
class HexGrid {
  HexGrid() : cells = Int8List(rows * cols), topShort = false;
  HexGrid._(this.cells, this.topShort);

  static const cols = 11;

  /// Storage rows; a bubble in row [dangerRow] or lower loses the game.
  static const rows = 17;
  static const dangerRow = 13;
  static const width = 22.0;
  static const rowHeight = 1.7320508075688772;

  final Int8List cells;
  bool topShort;

  HexGrid copy() => HexGrid._(Int8List.fromList(cells), topShort);

  bool isShort(int row) => row.isOdd != topShort;
  int colsIn(int row) => isShort(row) ? cols - 1 : cols;
  bool isCell(int row, int col) =>
      row >= 0 && row < rows && col >= 0 && col < colsIn(row);

  static int rowOf(int cell) => cell ~/ cols;

  double x(int cell) =>
      1 + 2.0 * (cell % cols) + (isShort(rowOf(cell)) ? 1 : 0);
  double y(int cell) => 1 + rowHeight * rowOf(cell);

  /// Calls [visit] for each of the up to six cells touching [cell].
  void neighbours(int cell, void Function(int cell) visit) {
    final r = rowOf(cell), c = cell % cols;
    final shift = isShort(r) ? 0 : -1;
    if (c > 0) visit(cell - 1);
    if (isCell(r, c + 1)) visit(cell + 1);
    for (final nr in [r - 1, r + 1]) {
      if (isCell(nr, c + shift)) visit(nr * cols + c + shift);
      if (isCell(nr, c + shift + 1)) visit(nr * cols + c + shift + 1);
    }
  }

  /// Connected bubbles of the same color as [cell], nearest first.
  List<int> cluster(int cell) {
    final kind = cells[cell];
    final found = [cell];
    final seen = Uint8List(rows * cols)..[cell] = 1;
    for (var i = 0; i < found.length; i++) {
      neighbours(found[i], (n) {
        if (seen[n] == 0 && cells[n] == kind) {
          seen[n] = 1;
          found.add(n);
        }
      });
    }
    return found;
  }

  /// Bubbles and stars with no chain of contacts up to the ceiling.
  List<int> floating() {
    final seen = Uint8List(rows * cols);
    final held = <int>[];
    for (var c = 0; c < colsIn(0); c++) {
      if (cells[c] != Kind.empty) {
        seen[c] = 1;
        held.add(c);
      }
    }
    for (var i = 0; i < held.length; i++) {
      neighbours(held[i], (n) {
        if (seen[n] == 0 && cells[n] != Kind.empty) {
          seen[n] = 1;
          held.add(n);
        }
      });
    }
    return [
      for (var i = 0; i < cells.length; i++)
        if (cells[i] != Kind.empty && seen[i] == 0) i,
    ];
  }

  /// Moves everything down one row and hangs [row] at the ceiling.
  void pushRow(List<int> row) {
    cells.setRange(cols, cells.length, Int8List.fromList(cells));
    topShort = !topShort;
    for (var c = 0; c < cols; c++) {
      cells[c] = c < colsIn(0) ? row[c] : Kind.empty;
    }
  }

  /// Colors still hanging on the board, in order.
  List<int> colorsPresent() {
    var mask = 0;
    for (final k in cells) {
      if (Kind.isColor(k)) mask |= 1 << k;
    }
    return [
      for (var k = 1; k <= Kind.colors; k++)
        if (mask & (1 << k) != 0) k,
    ];
  }

  int count(bool Function(int kind) test) => cells.where(test).length;
  int get stars => count((k) => k == Kind.star);
  int get bubbles => count(Kind.isColor);

  /// Lowest used row, or -1 on an empty board.
  int get lowestRow {
    for (var i = cells.length - 1; i >= 0; i--) {
      if (cells[i] != Kind.empty) return rowOf(i);
    }
    return -1;
  }

  static const _chars = '.abcdef*';

  /// Rows from the ceiling down, `a` to `f` for colors and `*` for a star.
  String encode() => [
    for (var r = 0; r <= lowestRow; r++)
      [for (var c = 0; c < colsIn(r); c++) _chars[cells[r * cols + c]]].join(),
  ].join('/');

  /// Reads [encode]'s format; throws [FormatException] if it is not a board.
  static HexGrid decode(String text, {bool topShort = false}) {
    final grid = HexGrid()..topShort = topShort;
    if (text.isEmpty) return grid;
    final lines = text.split('/');
    if (lines.length > rows) throw const FormatException('too many rows');
    for (var r = 0; r < lines.length; r++) {
      if (lines[r].length != grid.colsIn(r)) {
        throw FormatException('row $r has the wrong length');
      }
      for (var c = 0; c < lines[r].length; c++) {
        final kind = _chars.indexOf(lines[r][c]);
        if (kind < 0) throw FormatException('unknown bubble in row $r');
        grid.cells[r * cols + c] = kind;
      }
    }
    return grid;
  }
}
