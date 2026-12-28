import 'dart:math' as math;

import 'hex_grid.dart';

/// One bubble in the air, moved in fixed steps much shorter than a bubble so
/// it can never skip through one. The aim line runs this same class, so what
/// it shows is exactly what the shot will do.
class Flight {
  Flight(HexGrid grid, double angle) : this._(grid, clampAngle(angle));
  Flight._(this.grid, this.angle)
    : x = launcherX,
      y = launcherY,
      _dx = math.cos(angle) * stepLength,
      _dy = math.sin(angle) * stepLength;

  static const launcherX = HexGrid.width / 2;
  static const launcherY = 26.4;
  static const stepLength = 0.2;

  /// Bubbles touch at 2.0; a little less lets shots slip through gaps.
  static const _hit = 1.7;

  static const minAngle = 10 * math.pi / 180;

  /// Keeps shots pointing upward. 0 is right, pi / 2 straight up.
  static double clampAngle(double a) =>
      a.clamp(minAngle, math.pi - minAngle).toDouble();

  final HexGrid grid;

  /// Direction it was fired in.
  final double angle;
  double x;
  double y;
  double _dx;
  final double _dy;
  int bounces = 0;

  /// The cell the bubble settles in once it has touched something.
  int? landing;
  bool get done => landing != null;

  /// Advances one step. Returns true when the bubble has landed.
  bool step() {
    if (done) return true;
    x += _dx;
    y -= _dy;
    if (x < 1 || x > HexGrid.width - 1) {
      x = x < 1 ? 2 - x : 2 * (HexGrid.width - 1) - x;
      _dx = -_dx;
      bounces++;
    }
    if (y <= 1 || _touches()) landing = _settle();
    return done;
  }

  void finish() {
    while (!step()) {}
  }

  int get _row => ((y - 1) / HexGrid.rowHeight).round();

  bool _touches() {
    final mid = _row;
    for (var r = math.max(0, mid - 1); r <= mid + 1; r++) {
      if (r >= HexGrid.rows) break;
      final c = ((x - (grid.isShort(r) ? 2 : 1)) / 2).round();
      for (var k = math.max(0, c - 1); k <= c + 1; k++) {
        if (!grid.isCell(r, k)) continue;
        final cell = r * HexGrid.cols + k;
        if (grid.cells[cell] != Kind.empty && _distance2(cell) < _hit * _hit) {
          return true;
        }
      }
    }
    return false;
  }

  double _distance2(int cell) {
    final ex = grid.x(cell) - x, ey = grid.y(cell) - y;
    return ex * ex + ey * ey;
  }

  /// Nearest free cell that hangs on the ceiling or on another bubble.
  int _settle() {
    var best = -1;
    var bestDistance = double.infinity;
    void consider(int fromRow, int toRow) {
      for (var r = math.max(0, fromRow); r <= toRow; r++) {
        for (var c = 0; c < HexGrid.cols; c++) {
          if (!grid.isCell(r, c)) continue;
          final cell = r * HexGrid.cols + c;
          if (grid.cells[cell] != Kind.empty) continue;
          final d = _distance2(cell);
          if (d >= bestDistance) continue;
          var held = r == 0;
          if (!held) {
            grid.neighbours(cell, (n) => held |= grid.cells[n] != Kind.empty);
          }
          if (held) {
            best = cell;
            bestDistance = d;
          }
        }
      }
    }

    consider(_row - 2, math.min(_row + 2, HexGrid.rows - 1));
    if (best < 0) consider(0, HexGrid.rows - 1);
    return best;
  }
}
