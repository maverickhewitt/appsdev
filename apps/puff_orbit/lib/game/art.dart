import 'dart:math';

import 'package:material_ui/material_ui.dart';

import '../theme.dart';
import 'puzzle.dart';

/// Each puff has its own silhouette and expression as well as a color.
void drawPuff(Canvas c, Offset center, double radius, int kind) {
  c.save();
  c.translate(center.dx, center.dy);
  c.scale(radius / 50);
  final ink = appStyle.outline;
  final color = puffColors[kind];
  final paint = Paint();
  void dot(double x, double y, double r, Color fill) =>
      c.drawCircle(Offset(x, y), r, paint..color = fill);
  final body = Path()
    ..fillType = PathFillType.nonZero
    ..addOval(const Rect.fromLTWH(-44, -39, 88, 79));
  if (kind == 0) {
    for (final s in [-1, 1]) {
      body.addOval(
        Rect.fromCenter(center: Offset(19.0 * s, -33), width: 21, height: 35),
      );
    }
  } else if (kind == 1) {
    for (var i = 0; i < 7; i++) {
      body.addOval(
        Rect.fromCircle(
          center: Offset.fromDirection(2 * pi * i / 7 - pi / 2, 31),
          radius: 17,
        ),
      );
    }
  } else {
    body.addOval(const Rect.fromLTWH(-9, -52, 18, 22));
  }
  c.drawPath(
    body.shift(const Offset(0, 4)),
    Paint()
      ..style = PaintingStyle.stroke
      ..strokeWidth = 7
      ..color = ink,
  );
  c.drawPath(
    body,
    Paint()
      ..style = PaintingStyle.stroke
      ..strokeWidth = 7
      ..color = ink,
  );
  c.drawPath(body, paint..color = Color.lerp(color, ink, .32)!);
  c.save();
  c.clipPath(body);
  c.drawPath(body.shift(const Offset(0, -7)), paint..color = color);
  c.restore();
  dot(-22, -23, 5, Colors.white70);
  dot(-12, -27, 2.5, Colors.white70);
  for (final side in [-1.0, 1.0]) {
    dot(side * 23, 10, 6, const Color(0x66ed4077));
    final x = side * 15;
    if (kind == 2 && side > 0) {
      c.drawPath(
        Path()
          ..moveTo(x + 4, -6)
          ..lineTo(x - 4, 0)
          ..lineTo(x + 4, 3),
        Paint()
          ..color = ink
          ..style = PaintingStyle.stroke
          ..strokeCap = StrokeCap.round
          ..strokeWidth = 4,
      );
    } else {
      dot(x, -1, 6.5, ink);
      dot(x + 1.5, -3, 2, Colors.white);
    }
  }
  if (kind == 1) {
    dot(0, 9, 4, ink);
  } else {
    c.drawPath(
      Path()
        ..moveTo(-7, 6)
        ..quadraticBezierTo(0, 10, 7, 6)
        ..quadraticBezierTo(0, 24, -7, 6),
      paint..color = ink,
    );
  }
  c.restore();
}

class OrbitArt extends CustomPainter {
  const OrbitArt();
  @override
  void paint(Canvas canvas, Size size) {
    canvas.save();
    canvas.scale(size.width / 300, size.height / 210);
    final orbit = Rect.fromCenter(
      center: const Offset(150, 108),
      width: 274,
      height: 104,
    );
    canvas.save();
    canvas.translate(150, 108);
    canvas.rotate(-.32);
    canvas.translate(-150, -108);
    canvas.drawOval(
      orbit,
      Paint()
        ..color = Colors.white60
        ..style = PaintingStyle.stroke
        ..strokeWidth = 4,
    );
    canvas.restore();
    for (final p in const [
      Offset(55, 40),
      Offset(252, 161),
      Offset(99, 181),
      Offset(197, 26),
    ]) {
      for (final angle in [0.0, pi / 2]) {
        canvas.save();
        canvas.translate(p.dx, p.dy);
        canvas.rotate(angle);
        canvas.drawOval(
          const Rect.fromLTWH(-3, -12, 6, 24),
          Paint()..color = Colors.white,
        );
        canvas.restore();
      }
    }
    drawPuff(canvas, const Offset(58, 119), 48, 1);
    drawPuff(canvas, const Offset(239, 85), 53, 2);
    drawPuff(canvas, const Offset(147, 105), 73, 0);
    canvas.restore();
  }

  @override
  bool shouldRepaint(OrbitArt old) => false;
}

class BoardArt extends CustomPainter {
  const BoardArt(this.board, {this.hub, this.turn = 0});
  final String board;
  final int? hub;
  final double turn;

  @override
  void paint(Canvas canvas, Size size) {
    final step = size.width / 3;
    for (var i = 0; i < 9; i++) {
      var point = Offset(i % 3 + .5, i ~/ 3 + .5);
      if (hub != null && rings[hub!].contains(i)) {
        final pivot = Offset(hub! % 2 + 1.0, hub! ~/ 2 + 1.0);
        point =
            pivot +
            Offset.fromDirection(
              (point - pivot).direction + turn * pi / 2,
              sqrt(.5),
            );
      }
      drawPuff(canvas, point * step, step * .398, int.parse(board[i]));
    }
  }

  @override
  bool shouldRepaint(BoardArt old) =>
      board != old.board || hub != old.hub || turn != old.turn;
}
