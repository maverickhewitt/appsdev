import 'dart:math';

import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';

import '../theme.dart';
import 'prank_catalog.dart';

/// Chunky, dark-outlined animated electric hair clipper illustration.
class HairClipperArt extends StatelessWidget {
  const HairClipperArt({
    super.key,
    required this.style,
    required this.running,
    required this.turbo,
    required this.phase,
    required this.onToggle,
    this.width = 180,
    this.height = 290,
  });

  final ClipperStyle style;
  final bool running;
  final bool turbo;
  final double phase;
  final VoidCallback onToggle;
  final double width;
  final double height;

  @override
  Widget build(BuildContext context) {
    final s = GameStyle.of(context);
    final jitterX = running
        ? sin(phase * pi * (turbo ? 24 : 14)) * (turbo ? 4.5 : 2.2)
        : 0.0;
    final jitterY = running
        ? cos(phase * pi * (turbo ? 20 : 12)) * (turbo ? 2.5 : 1.2)
        : 0.0;
    return GestureDetector(
      onTap: onToggle,
      child: Transform.translate(
        offset: Offset(jitterX, jitterY),
        child: SizedBox(
          width: width,
          height: height,
          child: CustomPaint(
            painter: _HairClipperPainter(
              style: style,
              outline: s.outline,
              running: running,
              turbo: turbo,
              phase: phase,
            ),
          ),
        ),
      ),
    );
  }
}

class _HairClipperPainter extends CustomPainter {
  const _HairClipperPainter({
    required this.style,
    required this.outline,
    required this.running,
    required this.turbo,
    required this.phase,
  });

  final ClipperStyle style;
  final Color outline;
  final bool running;
  final bool turbo;
  final double phase;

  @override
  void paint(Canvas canvas, Size size) {
    final w = size.width;
    final h = size.height;
    final cx = w / 2;

    // Animated sound wave arcs around blade when running
    if (running) {
      final waveColor = turbo ? sirenRed : GameColors.sun;
      for (var i = 0; i < 2; i++) {
        final spread = 14.0 + i * 16.0 + (phase * 10.0 % 10.0);
        final p = Paint()
          ..color = waveColor.withValues(alpha: (0.75 - i * 0.3).clamp(0.1, 1.0))
          ..style = PaintingStyle.stroke
          ..strokeWidth = 4.5
          ..strokeCap = StrokeCap.round;
        canvas.drawArc(
          Rect.fromCenter(
            center: Offset(cx, h * 0.14),
            width: w * 0.72 + spread * 2,
            height: h * 0.22 + spread,
          ),
          -pi * 0.85,
          pi * 0.22,
          false,
          p,
        );
        canvas.drawArc(
          Rect.fromCenter(
            center: Offset(cx, h * 0.14),
            width: w * 0.72 + spread * 2,
            height: h * 0.22 + spread,
          ),
          -pi * 0.37,
          pi * 0.22,
          false,
          p,
        );
      }
    }

    // 1. Metallic vibrating blade head at the top
    final bladeShift = running ? sin(phase * pi * 20) * 3.5 : 0.0;
    final bladeW = w * 0.62;
    final bladeTop = h * 0.07;
    final bladeH = h * 0.14;
    final bladeRect = RRect.fromRectAndRadius(
      Rect.fromLTWH(cx - bladeW / 2 + bladeShift, bladeTop, bladeW, bladeH),
      const Radius.circular(10),
    );
    canvas.drawRRect(bladeRect, Paint()..color = clipperSteel);
    // Blade teeth notches
    final toothPaint = Paint()
      ..color = outline
      ..strokeWidth = 3.2
      ..strokeCap = StrokeCap.round;
    const teeth = 9;
    for (var i = 1; i < teeth; i++) {
      final tx = (cx - bladeW / 2 + bladeShift) + (bladeW * i / teeth);
      canvas.drawLine(
        Offset(tx, bladeTop + 2),
        Offset(tx, bladeTop + bladeH * 0.52),
        toothPaint,
      );
    }
    canvas.drawRRect(
      bladeRect,
      Paint()
        ..color = outline
        ..style = PaintingStyle.stroke
        ..strokeWidth = 4.5,
    );

    // 2. Clipper tapered handle body (with 3D drop lip)
    final bodyTop = h * 0.19;
    final bodyBot = h * 0.92;
    Path bodyPath(double dy) {
      return Path()
        ..moveTo(cx - w * 0.34, bodyTop + dy)
        ..lineTo(cx + w * 0.34, bodyTop + dy)
        ..quadraticBezierTo(
          cx + w * 0.40,
          h * 0.46 + dy,
          cx + w * 0.29,
          bodyBot - 16 + dy,
        )
        ..quadraticBezierTo(
          cx + w * 0.26,
          bodyBot + dy,
          cx,
          bodyBot + dy,
        )
        ..quadraticBezierTo(
          cx - w * 0.26,
          bodyBot + dy,
          cx - w * 0.29,
          bodyBot - 16 + dy,
        )
        ..quadraticBezierTo(
          cx - w * 0.40,
          h * 0.46 + dy,
          cx - w * 0.34,
          bodyTop + dy,
        )
        ..close();
    }

    // Shadow lip
    canvas.drawPath(bodyPath(8), Paint()..color = outline);
    // Main handle fill
    canvas.drawPath(bodyPath(0), Paint()..color = style.bodyColor);
    // Glossy left highlight strip
    canvas.drawRRect(
      RRect.fromRectAndRadius(
        Rect.fromLTWH(cx - w * 0.26, bodyTop + 14, w * 0.08, h * 0.54),
        const Radius.circular(12),
      ),
      Paint()..color = Colors.white.withValues(alpha: 0.28),
    );
    // Dark outline
    canvas.drawPath(
      bodyPath(0),
      Paint()
        ..color = outline
        ..style = PaintingStyle.stroke
        ..strokeWidth = 5.0
        ..strokeJoin = StrokeJoin.round,
    );

    // 3. Center dark rubber grip inset
    final gripRect = RRect.fromRectAndRadius(
      Rect.fromCenter(
        center: Offset(cx, h * 0.56),
        width: w * 0.42,
        height: h * 0.44,
      ),
      const Radius.circular(24),
    );
    canvas.drawRRect(gripRect, Paint()..color = style.accentColor);
    canvas.drawRRect(
      gripRect,
      Paint()
        ..color = outline
        ..style = PaintingStyle.stroke
        ..strokeWidth = 4,
    );

    // 4. Power LED indicator
    final ledColor = running
        ? (turbo ? sirenRed : const Color(0xFF45F088))
        : Colors.white24;
    canvas.drawCircle(
      Offset(cx, h * 0.40),
      10,
      Paint()..color = outline,
    );
    canvas.drawCircle(
      Offset(cx, h * 0.40),
      7,
      Paint()..color = ledColor,
    );

    // 5. Chunky slide power switch
    final swY = running ? h * 0.54 : h * 0.62;
    final swRect = RRect.fromRectAndRadius(
      Rect.fromCenter(center: Offset(cx, swY), width: w * 0.26, height: h * 0.13),
      const Radius.circular(14),
    );
    canvas.drawRRect(
      swRect.shift(const Offset(0, 4)),
      Paint()..color = outline,
    );
    canvas.drawRRect(
      swRect,
      Paint()..color = running ? GameColors.lime : GameColors.coral,
    );
    canvas.drawRRect(
      swRect,
      Paint()
        ..color = outline
        ..style = PaintingStyle.stroke
        ..strokeWidth = 3.5,
    );
    // Grip ridges on switch
    for (final dy in [-6.0, 0.0, 6.0]) {
      canvas.drawLine(
        Offset(cx - w * 0.07, swY + dy),
        Offset(cx + w * 0.07, swY + dy),
        Paint()
          ..color = outline
          ..strokeWidth = 2.5
          ..strokeCap = StrokeCap.round,
      );
    }
  }

  @override
  bool shouldRepaint(_HairClipperPainter old) =>
      old.running != running ||
      old.turbo != turbo ||
      old.phase != phase ||
      old.style != style;
}
