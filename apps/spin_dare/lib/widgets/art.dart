import 'dart:math';

import 'package:material_ui/material_ui.dart';

import '../game/spin_physics.dart';
import '../game/wheel_themes.dart';
import '../theme.dart';
import 'spin_wheel.dart';

const _ink = AppColors.ink;

Paint _stroke(double w) => Paint()
  ..style = PaintingStyle.stroke
  ..strokeWidth = w
  ..strokeJoin = StrokeJoin.round
  ..strokeCap = StrokeCap.round
  ..color = _ink;

enum ToolArt { wheel, cards, fingers, bottle }

/// Emblems for the home tiles, drawn from the same pieces as the tools.
class ToolArtPainter extends CustomPainter {
  const ToolArtPainter(this.art);
  final ToolArt art;

  @override
  void paint(Canvas canvas, Size size) {
    final s = size.shortestSide;
    canvas.translate((size.width - s) / 2, (size.height - s) / 2);
    switch (art) {
      case ToolArt.wheel:
        paintMiniWheel(canvas, s);
      case ToolArt.cards:
        paintCards(canvas, s);
      case ToolArt.fingers:
        for (final (x, y, r, c) in const [
          (0.3, 0.34, 0.2, 1),
          (0.73, 0.3, 0.17, 2),
          (0.62, 0.7, 0.25, 0),
          (0.2, 0.76, 0.14, 3),
        ]) {
          paintFinger(
            canvas,
            Offset(x * s, y * s),
            r * s,
            AppColors.people[c],
            chosen: c == 0,
          );
        }
      case ToolArt.bottle:
        canvas.translate(s / 2, s / 2);
        canvas.rotate(0.7);
        paintBottle(canvas, s * 1.02);
    }
  }

  @override
  bool shouldRepaint(ToolArtPainter old) => old.art != art;
}

/// A label-free wheel for icons and logos.
void paintMiniWheel(
  Canvas canvas,
  double s, {
  int slices = 6,
  double rotation = 0.3,
  WheelTheme? theme,
}) {
  final t = theme ?? wheelThemes.first;
  final center = Offset(s / 2, s * 0.515);
  paintWheelBase(canvas, center, s, Color(t.rim));
  canvas.save();
  canvas.translate(center.dx, center.dy);
  canvas.rotate(rotation);
  paintDisc(canvas, s, [
    for (var i = 0; i < slices; i++)
      SliceLook('', Color(t.colorFor(i, slices))),
  ], Color(t.rim));
  canvas.restore();
  paintWheelTop(canvas, center, s);
}

/// Truth card behind, dare card in front.
void paintCards(Canvas canvas, double s) {
  void card(double angle, Offset at, Color color, bool bolt) {
    canvas.save();
    canvas.translate(at.dx, at.dy);
    canvas.rotate(angle);
    final rect = Rect.fromCenter(
      center: Offset.zero,
      width: s * 0.5,
      height: s * 0.68,
    );
    final rr = RRect.fromRectAndRadius(rect, Radius.circular(s * 0.08));
    final line = _stroke(max(2, s * 0.03));
    canvas.drawRRect(rr.shift(Offset(0, s * 0.045)), Paint()..color = _ink);
    canvas.drawRRect(rr.shift(Offset(0, s * 0.045)), line);
    canvas.drawRRect(rr, Paint()..color = color);
    canvas.drawRRect(
      rr.deflate(s * 0.05),
      Paint()..color = Colors.white.withValues(alpha: 0.4),
    );
    canvas.drawRRect(rr, line);
    if (bolt) {
      final b = Path()
        ..moveTo(s * 0.05, -s * 0.2)
        ..lineTo(-s * 0.12, s * 0.04)
        ..lineTo(-s * 0.01, s * 0.04)
        ..lineTo(-s * 0.05, s * 0.2)
        ..lineTo(s * 0.12, -s * 0.05)
        ..lineTo(s * 0.01, -s * 0.05)
        ..close();
      canvas.drawPath(b, Paint()..color = AppColors.amber);
      canvas.drawPath(b, _stroke(max(1.5, s * 0.024)));
    } else {
      // Speech bubble for "truth".
      final b = Path()
        ..addRRect(
          RRect.fromRectAndRadius(
            Rect.fromCenter(
              center: Offset(-s * 0.02, -s * 0.05),
              width: s * 0.3,
              height: s * 0.2,
            ),
            Radius.circular(s * 0.07),
          ),
        );
      final tail = Path()
        ..moveTo(-s * 0.1, s * 0.03)
        ..lineTo(-s * 0.1, s * 0.14)
        ..lineTo(s * 0.01, s * 0.04)
        ..close();
      final bubble = Path.combine(PathOperation.union, b, tail);
      canvas.drawPath(bubble, Paint()..color = Colors.white);
      canvas.drawPath(bubble, _stroke(max(1.5, s * 0.024)));
    }
    canvas.restore();
  }

  card(-0.2, Offset(s * 0.34, s * 0.45), AppColors.truth, false);
  card(0.17, Offset(s * 0.64, s * 0.52), AppColors.dare, true);
}

/// Colored ring under a finger. A chosen one is filled and gets a star.
void paintFinger(
  Canvas canvas,
  Offset at,
  double r,
  Color color, {
  bool chosen = false,
  double progress = 0,
  double alpha = 1,
}) {
  final line = max(2.0, r * 0.09);
  Color a(Color c) => c.withValues(alpha: c.a * alpha);
  canvas.drawCircle(
    at + Offset(0, r * 0.12),
    r + line / 2,
    Paint()..color = a(_ink),
  );
  canvas.drawCircle(at, r, Paint()..color = a(color));
  canvas.drawCircle(at, r, _stroke(line)..color = a(_ink));
  if (chosen) {
    final star = starPath(at, r * 0.62);
    canvas.drawPath(star, _stroke(line * 2.2)..color = a(_ink));
    canvas.drawPath(star, Paint()..color = a(Colors.white));
  } else {
    canvas.drawCircle(at, r * 0.68, Paint()..color = a(_ink));
    canvas.drawCircle(
      at,
      r * 0.6,
      Paint()..color = a(Color.lerp(color, _ink, 0.55)!),
    );
  }
  canvas.drawArc(
    Rect.fromCircle(center: at, radius: r * 0.84),
    -pi * 0.95,
    pi * 0.35,
    false,
    _stroke(r * 0.1)..color = a(Colors.white.withValues(alpha: 0.65)),
  );
  if (progress > 0) {
    final rect = Rect.fromCircle(center: at, radius: r * 1.28);
    canvas.drawArc(
      rect,
      -pi / 2,
      tau * progress,
      false,
      _stroke(r * 0.2)..color = a(_ink),
    );
    canvas.drawArc(
      rect,
      -pi / 2,
      tau * progress,
      false,
      _stroke(r * 0.1)..color = a(Colors.white),
    );
  }
}

/// A message in a bottle around (0, 0), cork pointing up, [s] long.
void paintBottle(Canvas canvas, double s) {
  final line = max(2.0, s * 0.02);
  Path glass() => Path()
    ..moveTo(-s * 0.06, -s * 0.34)
    ..lineTo(-s * 0.06, -s * 0.19)
    ..cubicTo(-s * 0.06, -s * 0.1, -s * 0.17, -s * 0.1, -s * 0.17, s * 0.02)
    ..lineTo(-s * 0.17, s * 0.36)
    ..quadraticBezierTo(-s * 0.17, s * 0.44, -s * 0.09, s * 0.44)
    ..lineTo(s * 0.09, s * 0.44)
    ..quadraticBezierTo(s * 0.17, s * 0.44, s * 0.17, s * 0.36)
    ..lineTo(s * 0.17, s * 0.02)
    ..cubicTo(s * 0.17, -s * 0.1, s * 0.06, -s * 0.1, s * 0.06, -s * 0.19)
    ..lineTo(s * 0.06, -s * 0.34)
    ..close();
  final body = glass();

  // Cork tip: this end does the pointing.
  final cork = RRect.fromRectAndRadius(
    Rect.fromLTRB(-s * 0.048, -s * 0.46, s * 0.048, -s * 0.32),
    Radius.circular(s * 0.02),
  );
  canvas.drawRRect(cork, _stroke(line * 1.6));
  canvas.drawRRect(cork, Paint()..color = const Color(0xFFE0A15E));
  canvas.drawPath(body, _stroke(line * 2));
  canvas.drawPath(body, Paint()..color = const Color(0xFF5EEAD4));

  // Rolled letter with a red ribbon.
  final roll = RRect.fromRectAndRadius(
    Rect.fromLTRB(-s * 0.085, -s * 0.03, s * 0.085, s * 0.36),
    Radius.circular(s * 0.035),
  );
  canvas.drawRRect(roll, Paint()..color = const Color(0xFFFFF3D0));
  canvas.drawRRect(roll, _stroke(line * 0.8));
  for (final y in [0.04, 0.09, 0.26, 0.31]) {
    canvas.drawLine(
      Offset(-s * 0.045, s * y),
      Offset(s * 0.045, s * y),
      _stroke(line * 0.6)..color = const Color(0xFFC9A063),
    );
  }
  final ribbon = Rect.fromLTRB(-s * 0.085, s * 0.14, s * 0.085, s * 0.205);
  canvas.drawRect(ribbon, Paint()..color = const Color(0xFFF43F5E));
  canvas.drawRect(ribbon, _stroke(line * 0.6));

  // Glass tint and shine over the letter.
  canvas.drawPath(
    body,
    Paint()..color = const Color(0xFF99F6E4).withValues(alpha: 0.22),
  );
  canvas.drawLine(
    Offset(-s * 0.125, s * 0.05),
    Offset(-s * 0.125, s * 0.3),
    _stroke(s * 0.028)..color = Colors.white.withValues(alpha: 0.75),
  );
  final collar = RRect.fromRectAndRadius(
    Rect.fromLTRB(-s * 0.082, -s * 0.355, s * 0.082, -s * 0.295),
    Radius.circular(s * 0.025),
  );
  canvas.drawRRect(collar, Paint()..color = const Color(0xFF2DD4BF));
  canvas.drawRRect(collar, _stroke(line));
}

/// Sandy island in blue water, the table for the bottle.
void paintIsland(Canvas canvas, Offset c, double r) {
  final line = max(2.0, r * 0.02);
  canvas.drawCircle(c + Offset(0, r * 0.045), r, Paint()..color = _ink);
  canvas.drawCircle(c, r, Paint()..color = const Color(0xFF0EA5E9));
  canvas.drawCircle(c, r * 0.95, Paint()..color = const Color(0xFF38BDF8));
  canvas.drawCircle(c, r, _stroke(line * 1.3));
  // Wavy foam and sand.
  Path wavy(double base, double amp) {
    final p = Path();
    for (var i = 0; i <= 120; i++) {
      final a = tau * i / 120;
      final o = c + Offset.fromDirection(a, base + amp * sin(a * 12));
      i == 0 ? p.moveTo(o.dx, o.dy) : p.lineTo(o.dx, o.dy);
    }
    return p..close();
  }

  canvas.drawPath(
    wavy(r * 0.76, r * 0.015),
    Paint()..color = Colors.white.withValues(alpha: 0.75),
  );
  canvas.drawPath(
    wavy(r * 0.72, r * 0.015),
    Paint()..color = const Color(0xFFFDE68A),
  );
  canvas.drawCircle(c, r * 0.6, Paint()..color = const Color(0xFFFCD97A));
  final dot = Paint()..color = const Color(0xFFD9A441);
  for (var i = 0; i < 26; i++) {
    final o = c + Offset.fromDirection(i * 2.4, r * 0.64 * sqrt(i / 26));
    canvas.drawCircle(o, r * 0.011, dot);
  }
}
