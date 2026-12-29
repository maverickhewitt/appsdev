import 'dart:math' as math;
import 'dart:ui';

import '../game/puzzle.dart';

/// Where everything of a puzzle goes inside a box: the crossing equations on
/// top, the tray of tiles below.
class FieldLayout {
  FieldLayout(this.puzzle, this.size) {
    final n = puzzle.tiles.length;
    final unitsWide = puzzle.cols + (puzzle.cols - 1) * gap + 0.35;
    final unitsHigh = puzzle.rows + (puzzle.rows - 1) * rowGap + 0.5;
    // Try each number of tray rows and keep the one with the biggest pieces.
    var best = -1.0;
    for (var rows = 1; rows <= 4; rows++) {
      final perRow = (n / rows).ceil();
      final t = math.min(size.width / (perRow * _pitch + 0.4), 58.0);
      final tray = rows * t * _pitch + t * 0.45;
      final u = math.min(
        size.width / unitsWide,
        math.min((size.height - tray - 10) / unitsHigh, 72.0),
      );
      final score = math.min(u, t * 1.15) + 0.1 * u;
      if (score > best) {
        best = score;
        unit = math.max(u, 4);
        tile = math.min(t, unit * 1.15);
        perTrayRow = perRow;
        trayRows = rows;
      }
    }
    final trayHeight = trayRows * tile * _pitch + tile * 0.45;
    final boardHeight = unit * unitsHigh;
    final spare = math.max(0.0, size.height - trayHeight - boardHeight);
    _origin = Offset(
      (size.width - unit * (unitsWide - 0.35)) / 2,
      spare * 0.42 + unit * 0.17,
    );
    trayRect = Rect.fromCenter(
      center: Offset(
        size.width / 2,
        size.height - trayHeight / 2 - math.min(spare * 0.2, 16),
      ),
      width: math.min(size.width, (perTrayRow * _pitch + 0.4) * tile),
      height: trayHeight,
    );
  }

  /// Width of the operator gap between two number cells, in cell units.
  static const gap = 0.62;

  /// Rows sit a little closer, as screens are short on height.
  static const rowGap = 0.52;
  static const _pitch = 1.2;

  final Puzzle puzzle;
  final Size size;

  /// Side of a number cell on the board.
  late double unit;

  /// Side of a tile in the tray.
  late double tile;
  late int perTrayRow;
  late int trayRows;
  late final Offset _origin;
  late final Rect trayRect;

  Rect cell(int i) {
    final c = puzzle.cells[i];
    return Rect.fromLTWH(
      _origin.dx + c.col * unit * (1 + gap),
      _origin.dy + c.row * unit * (1 + rowGap),
      unit,
      unit,
    ).deflate(unit * 0.04);
  }

  Offset sign(Equation e, int which) =>
      (cell(e.cells[which]).center + cell(e.cells[which + 1]).center) / 2;

  Rect strip(Equation e) =>
      cell(e.cells.first)
          .expandToInclude(cell(e.cells.last))
          .inflate(unit * 0.07);

  Rect traySlot(int i) {
    final row = i ~/ perTrayRow;
    final n = puzzle.tiles.length;
    final inRow = math.min(perTrayRow, n - row * perTrayRow);
    final step = tile * _pitch;
    return Rect.fromCenter(
      center: Offset(
        trayRect.center.dx + (i % perTrayRow - (inRow - 1) / 2) * step,
        trayRect.top + tile * 0.18 + (row + 0.5) * step,
      ),
      width: tile,
      height: tile,
    );
  }

  /// The cell under [p], a bit generous around the edges.
  int? cellAt(Offset p) {
    if (trayRect.contains(p)) return null;
    int? best;
    var nearest = unit * 0.78;
    for (var i = 0; i < puzzle.cells.length; i++) {
      final d = (cell(i).center - p).distance;
      if (d < nearest) {
        nearest = d;
        best = i;
      }
    }
    return best;
  }

  int? trayAt(Offset p) {
    if (!trayRect.inflate(6).contains(p)) return null;
    for (var i = 0; i < puzzle.tiles.length; i++) {
      if (traySlot(i).inflate(tile * 0.1).contains(p)) return i;
    }
    return null;
  }
}
