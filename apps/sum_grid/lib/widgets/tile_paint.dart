import 'dart:math' as math;

import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';

import '../game/puzzle.dart';
import '../theme.dart';

final _texts = <(String, int, int), TextPainter>{};

/// Draws [text] centered in [box], shrunk to fit its width.
void paintNumber(Canvas canvas, Rect box, String text, Color color) {
  // Half-pixel sizes keep the cache small while tiles grow and shrink.
  final half = (box.height * 0.6 * 2).round();
  if (half < 2) return;
  if (_texts.length > 400) _texts.clear();
  final p = _texts[(text, half, color.toARGB32())] ??= TextPainter(
    textDirection: TextDirection.ltr,
    text: TextSpan(
      text: text,
      style: TextStyle(
        fontFamily: gameFont,
        fontWeight: FontWeight.w700,
        fontSize: half / 2,
        height: 1,
        color: color,
      ),
    ),
  )..layout();
  final scale = math.min(1.0, box.width * 0.84 / p.width);
  canvas
    ..save()
    ..translate(box.center.dx, box.center.dy)
    ..scale(scale);
  p.paint(canvas, Offset(-p.width / 2, -p.height / 2));
  canvas.restore();
}

/// A chunky number tile: drop lip, dark outline and gloss. [lift] raises the
/// face off its lip.
void paintTile(
  Canvas canvas,
  Rect rect,
  String text,
  Color face, {
  double lift = 0,
  Color ink = Pal.dark,
}) {
  final s = rect.shortestSide;
  final radius = Radius.circular(s * 0.24);
  final stroke = math.max(1.6, s * 0.06);
  final depth = s * 0.1 + lift;
  final body = RRect.fromRectAndRadius(rect, radius);
  final outline = Paint()..color = Pal.dark;
  canvas
    ..drawRRect(body.shift(Offset(0, depth)).inflate(stroke / 2), outline)
    ..drawRRect(
      body.shift(Offset(0, depth)).deflate(stroke / 2),
      Paint()..color = Color.lerp(face, Colors.black, 0.35)!,
    )
    ..drawRRect(body.inflate(stroke / 2), outline)
    ..drawRRect(body.deflate(stroke / 2), Paint()..color = face)
    ..drawRRect(
      RRect.fromRectAndRadius(
        Rect.fromLTWH(
          rect.left + s * 0.2,
          rect.top + s * 0.1,
          rect.width - s * 0.4,
          s * 0.12,
        ),
        Radius.circular(s),
      ),
      Paint()..color = Colors.white.withValues(alpha: 0.5),
    );
  paintNumber(canvas, rect.translate(0, s * 0.03), text, ink);
}

/// A sunken blank waiting for a tile.
void paintBlank(Canvas canvas, Rect rect, {bool active = false}) {
  final s = rect.shortestSide;
  final body = RRect.fromRectAndRadius(rect, Radius.circular(s * 0.24));
  canvas
    ..drawRRect(
      body,
      Paint()..color = active ? const Color(0xFFFFE27A) : Pal.dark,
    )
    ..drawRRect(
      body.deflate(math.max(1.6, s * (active ? 0.09 : 0.06))),
      Paint()..color = active ? Pal.indigo : const Color(0xFF2B2676),
    );
}

/// Operators are drawn as thick strokes, so they stay crisp at any size.
void paintSign(Canvas canvas, Offset c, double size, String sign, Color color) {
  final p = Paint()
    ..color = color
    ..strokeWidth = size * 0.2
    ..strokeCap = StrokeCap.round
    ..style = PaintingStyle.stroke;
  final h = size * 0.38;
  void line(double x1, double y1, double x2, double y2) =>
      canvas.drawLine(c + Offset(x1, y1), c + Offset(x2, y2), p);
  if (sign == '=') {
    line(-h, -h * 0.5, h, -h * 0.5);
    line(-h, h * 0.5, h, h * 0.5);
  } else if (sign == Op.add.sign) {
    line(-h, 0, h, 0);
    line(0, -h, 0, h);
  } else if (sign == Op.sub.sign) {
    line(-h, 0, h, 0);
  } else if (sign == Op.mul.sign) {
    final d = h * 0.8;
    line(-d, -d, d, d);
    line(-d, d, d, -d);
  } else {
    line(-h, 0, h, 0);
    final dot = Paint()..color = color;
    canvas
      ..drawCircle(c + Offset(0, -h * 0.85), size * 0.12, dot)
      ..drawCircle(c + Offset(0, h * 0.85), size * 0.12, dot);
  }
}

/// The strips behind equations: every outline first, then every fill, so
/// crossing strips melt into one shape.
void paintStrips(Canvas canvas, List<(RRect, Color)> strips, double unit) {
  final w = math.max(2.0, unit * 0.06);
  final outline = Paint()..color = Pal.dark;
  for (final (r, _) in strips) {
    canvas
      ..drawRRect(r.inflate(w), outline)
      ..drawRRect(r.inflate(w).shift(Offset(0, unit * 0.13)), outline);
  }
  for (final (r, color) in strips) {
    canvas.drawRRect(r, Paint()..color = color);
  }
}
