import 'package:material_ui/material_ui.dart';

import '../theme.dart';

final _ink = appStyle.outline;

/// Paints a chunky gold crown with outline, drop lip and gloss.
void paintCrown(
  Canvas canvas,
  Offset center,
  double size, {
  bool wrong = false,
}) {
  final face = wrong ? const Color(0xFFFF6B81) : gold;
  final shade = wrong ? const Color(0xFFB4103A) : const Color(0xFFD98E04);
  final jewel = wrong ? parchment : const Color(0xFF7C3AED);
  canvas.save();
  canvas.translate(center.dx - size / 2, center.dy - size / 2);
  canvas.scale(size / 100);
  final body = Path()
    ..moveTo(20, 82)
    ..lineTo(10, 38)
    ..lineTo(33, 54)
    ..lineTo(50, 22)
    ..lineTo(67, 54)
    ..lineTo(90, 38)
    ..lineTo(80, 82)
    ..close();
  const tips = [Offset(10, 34), Offset(50, 18), Offset(90, 34)];
  final outline = Paint()
    ..color = _ink
    ..style = PaintingStyle.stroke
    ..strokeWidth = 13
    ..strokeJoin = StrokeJoin.round;
  final inkFill = Paint()..color = _ink;
  void silhouette() {
    canvas.drawPath(body, outline);
    for (final t in tips) {
      canvas.drawCircle(t, 14, inkFill);
    }
  }

  canvas.save();
  canvas.translate(0, 6);
  silhouette();
  canvas.restore();
  silhouette();

  canvas.drawPath(body, Paint()..color = face);
  canvas.save();
  canvas.clipPath(body);
  canvas.drawRect(const Rect.fromLTRB(0, 68, 100, 90), Paint()..color = shade);
  canvas.drawPath(
    Path()
      ..moveTo(17, 46)
      ..lineTo(33, 57)
      ..lineTo(29, 65)
      ..lineTo(20, 65)
      ..close(),
    Paint()..color = Colors.white.withValues(alpha: 0.55),
  );
  canvas.restore();
  for (final t in tips) {
    canvas.drawCircle(t, 8, Paint()..color = face);
    canvas.drawCircle(
      t.translate(-2, -2.5),
      2.6,
      Paint()..color = Colors.white.withValues(alpha: 0.8),
    );
  }
  canvas.drawCircle(const Offset(50, 62), 8.5, inkFill);
  canvas.drawCircle(const Offset(50, 62), 5.5, Paint()..color = jewel);
  canvas.restore();
}

/// Paints an × mark. [soft] is the automatic one.
void paintCross(
  Canvas canvas,
  Offset center,
  double size, {
  bool soft = false,
}) {
  final r = size * (soft ? 0.15 : 0.19);
  final paint = Paint()
    ..color = _ink.withValues(alpha: soft ? 0.38 : 0.85)
    ..strokeWidth = size * (soft ? 0.075 : 0.11)
    ..strokeCap = StrokeCap.round;
  canvas.drawLine(center.translate(-r, -r), center.translate(r, r), paint);
  canvas.drawLine(center.translate(r, -r), center.translate(-r, r), paint);
}

/// A crown as a widget.
class CrownIcon extends StatelessWidget {
  const CrownIcon({super.key, this.size = 32});
  final double size;

  @override
  Widget build(BuildContext context) =>
      CustomPaint(size: Size.square(size), painter: const _CrownPainter());
}

class _CrownPainter extends CustomPainter {
  const _CrownPainter();

  @override
  void paint(Canvas canvas, Size size) =>
      paintCrown(canvas, size.center(Offset.zero), size.shortestSide * 0.94);

  @override
  bool shouldRepaint(_CrownPainter old) => false;
}
