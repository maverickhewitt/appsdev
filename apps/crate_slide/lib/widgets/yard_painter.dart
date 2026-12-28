import 'dart:math';

import 'package:material_ui/material_ui.dart';

import '../game/level.dart';
import '../theme.dart';

/// Where things are on a board drawn [width] wide.
class YardGeometry {
  const YardGeometry(this.width);
  final double width;

  /// Frame around the floor, in cells.
  static const _frame = 0.34;
  static const _lip = 0.16;

  /// Height divided by width.
  static const aspect =
      (boardSize + 2 * _frame + _lip) / (boardSize + 2 * _frame);

  double get cell => width / (boardSize + 2 * _frame);
  double get frame => cell * _frame;
  double get lip => cell * _lip;
  double get height => width * aspect;
  Offset get origin => Offset(frame, frame);
  Rect get floor => origin & Size.square(cell * boardSize);

  /// Top left corner of a crate whose first cell is at [pos].
  Offset cornerOf(Crate c, double pos) =>
      origin +
      (c.horizontal
          ? Offset(pos * cell, c.line * cell)
          : Offset(c.line * cell, pos * cell));

  Size sizeOf(Crate c) =>
      c.horizontal ? Size(c.length * cell, cell) : Size(cell, c.length * cell);
}

/// The timber tray with its floor and the exit gate.
class YardPainter extends CustomPainter {
  const YardPainter();

  @override
  void paint(Canvas canvas, Size size) {
    final g = YardGeometry(size.width);
    final u = g.cell;
    final radius = Radius.circular(u * 0.36);
    final outline = Paint()
      ..color = YardColors.ink
      ..style = PaintingStyle.stroke
      ..strokeWidth = u * 0.07;
    final frame = RRect.fromRectAndRadius(
      Rect.fromLTWH(0, 0, g.width, g.width),
      radius,
    );
    final below = frame.shift(Offset(0, g.lip));
    canvas
      ..drawRRect(below, Paint()..color = const Color(0xFF6E3105))
      ..drawRRect(below, outline)
      ..drawRRect(frame, Paint()..color = YardColors.timber)
      ..drawRRect(
        frame.deflate(u * 0.09),
        Paint()
          ..color = const Color(0xFFD9822B)
          ..style = PaintingStyle.stroke
          ..strokeWidth = u * 0.07,
      )
      ..drawRRect(frame, outline);

    // Floor: slightly different slabs so that cells can be counted.
    final floor = g.floor;
    canvas.drawRect(floor, Paint()..color = YardColors.floor);
    final slab = Paint()..color = const Color(0xFF7D4D2C);
    for (var r = 0; r < boardSize; r++) {
      for (var c = 0; c < boardSize; c++) {
        canvas.drawRRect(
          RRect.fromRectAndRadius(
            (floor.topLeft + Offset(c * u, r * u) & Size.square(u)).deflate(
              u * 0.035,
            ),
            Radius.circular(u * 0.08),
          ),
          slab,
        );
      }
    }
    // The way out is painted on the floor of the master's row.
    final lane = Paint()
      ..color = YardColors.gold.withValues(alpha: 0.3)
      ..style = PaintingStyle.stroke
      ..strokeWidth = u * 0.07
      ..strokeCap = StrokeCap.round
      ..strokeJoin = StrokeJoin.round;
    final laneY = floor.top + (exitRow + 0.5) * u;
    for (var c = 0; c < boardSize; c++) {
      final x = floor.left + (c + 0.5) * u;
      canvas.drawPath(
        Path()
          ..moveTo(x - u * 0.09, laneY - u * 0.17)
          ..lineTo(x + u * 0.09, laneY)
          ..lineTo(x - u * 0.09, laneY + u * 0.17),
        lane,
      );
    }
    canvas.drawRect(floor, outline);

    // Gate: an opening in the frame between two striped posts.
    final gate = Rect.fromLTRB(
      floor.right - u * 0.04,
      floor.top + exitRow * u,
      g.width + u * 0.05,
      floor.top + (exitRow + 1) * u,
    );
    canvas.drawRect(gate, Paint()..color = const Color(0xFFFFD65C));
    final arrow = Paint()
      ..color = YardColors.ink
      ..style = PaintingStyle.stroke
      ..strokeWidth = u * 0.08
      ..strokeCap = StrokeCap.round
      ..strokeJoin = StrokeJoin.round;
    canvas.drawPath(
      Path()
        ..moveTo(gate.center.dx - u * 0.05, laneY - u * 0.18)
        ..lineTo(gate.center.dx + u * 0.1, laneY)
        ..lineTo(gate.center.dx - u * 0.05, laneY + u * 0.18),
      arrow,
    );
    for (final y in [gate.top - u * 0.3, gate.bottom]) {
      final post = Rect.fromLTWH(
        floor.right - u * 0.05,
        y,
        g.frame + u * 0.12,
        u * 0.3,
      );
      canvas
        ..save()
        ..clipRect(post)
        ..drawRect(post, Paint()..color = YardColors.cream);
      final stripe = Paint()
        ..color = YardColors.teal
        ..strokeWidth = u * 0.1;
      for (var x = -1; x < 4; x++) {
        final left = post.left + x * u * 0.2;
        canvas.drawLine(
          Offset(left, post.bottom),
          Offset(left + post.height, post.top),
          stripe,
        );
      }
      canvas
        ..restore()
        ..drawRect(post, outline);
    }
  }

  @override
  bool shouldRepaint(YardPainter oldDelegate) => false;
}

/// Pale plank wall and floor boards behind every screen.
class WarehousePainter extends CustomPainter {
  const WarehousePainter();

  @override
  void paint(Canvas canvas, Size size) {
    final seam = Paint()
      ..color = YardColors.timber.withValues(alpha: 0.13)
      ..strokeWidth = 2.5;
    final grain = Paint()
      ..color = YardColors.timber.withValues(alpha: 0.08)
      ..strokeWidth = 2
      ..strokeCap = StrokeCap.round;
    final random = Random(7);
    const plank = 58.0;
    for (var y = 0.0; y < size.height; y += plank) {
      canvas.drawLine(Offset(0, y), Offset(size.width, y), seam);
      final joint = random.nextDouble() * size.width;
      canvas.drawLine(Offset(joint, y), Offset(joint, y + plank), seam);
      for (var i = 0; i < 3; i++) {
        final x = random.nextDouble() * size.width;
        final gy = y + 12 + random.nextDouble() * (plank - 24);
        canvas.drawLine(
          Offset(x, gy),
          Offset(x + 30 + random.nextDouble() * 60, gy),
          grain,
        );
      }
    }
  }

  @override
  bool shouldRepaint(WarehousePainter oldDelegate) => false;
}
