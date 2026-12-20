import 'dart:math';

import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';

import 'skins.dart';

/// Chunky, dark-outlined fingerprint scanner pad with animated scan laser beam.
class FingerprintPad extends StatelessWidget {
  const FingerprintPad({
    super.key,
    required this.skin,
    required this.progress,
    required this.scanning,
    required this.onPressStart,
    required this.onPressEnd,
    this.size = 196,
    this.label = 'HOLD TO SCAN',
    this.showBadge = true,
  });

  final ScannerSkin skin;

  /// Scan completion from 0.0 to 1.0.
  final double progress;
  final bool scanning;
  final VoidCallback onPressStart;
  final VoidCallback onPressEnd;
  final double size;
  final String label;
  final bool showBadge;

  @override
  Widget build(BuildContext context) {
    final s = GameStyle.of(context);
    return Listener(
      onPointerDown: (_) => onPressStart(),
      onPointerUp: (_) => onPressEnd(),
      onPointerCancel: (_) => onPressEnd(),
      child: SizedBox(
        width: size,
        height: size + 8,
        child: CustomPaint(
          painter: _FingerprintPadPainter(
            skin: skin,
            outline: s.outline,
            progress: progress,
            scanning: scanning,
          ),
          child: showBadge
              ? Align(
                  alignment: Alignment.bottomCenter,
                  child: Padding(
                    padding: const EdgeInsets.only(bottom: 18),
                    child: Container(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 10,
                        vertical: 3,
                      ),
                      decoration: BoxDecoration(
                        color: s.outline.withValues(alpha: 0.85),
                        borderRadius: BorderRadius.circular(12),
                        border: Border.all(color: skin.beamColor, width: 2),
                      ),
                      child: Text(
                        scanning ? '${(progress * 100).round()}%' : label,
                        style: TextStyle(
                          fontFamily: gameFont,
                          fontWeight: FontWeight.w700,
                          fontSize: size < 150 ? 12 : 14,
                          color: skin.beamColor,
                          letterSpacing: 0.7,
                        ),
                      ),
                    ),
                  ),
                )
              : null,
        ),
      ),
    );
  }
}

class _FingerprintPadPainter extends CustomPainter {
  const _FingerprintPadPainter({
    required this.skin,
    required this.outline,
    required this.progress,
    required this.scanning,
  });

  final ScannerSkin skin;
  final Color outline;
  final double progress;
  final bool scanning;

  @override
  void paint(Canvas canvas, Size size) {
    final w = size.width;
    final h = size.height - 8;
    final center = Offset(w / 2, h / 2);
    final r = min(w, h) / 2 - 4;
    const lipDepth = 7.0;

    // 3D drop lip matching mav_ui style
    final lipPaint = Paint()..color = outline;
    canvas.drawCircle(center + const Offset(0, lipDepth), r + 3, lipPaint);

    // Pad face
    final faceColor = scanning
        ? Color.lerp(skin.padColor, skin.beamColor, 0.14)!
        : skin.padColor;
    canvas.drawCircle(center, r, Paint()..color = faceColor);

    // Subtle inner glow while scanning
    if (scanning) {
      final glow = Paint()
        ..shader = RadialGradient(
          colors: [
            skin.beamColor.withValues(alpha: 0.32),
            skin.beamColor.withValues(alpha: 0.0),
          ],
        ).createShader(Rect.fromCircle(center: center, radius: r));
      canvas.drawCircle(center, r, glow);
    }

    // Concentric stylized fingerprint arcs
    final ridgePaint = Paint()
      ..color = skin.ridgeColor.withValues(alpha: scanning ? 0.95 : 0.62)
      ..style = PaintingStyle.stroke
      ..strokeWidth = (w * 0.024).clamp(3.0, 5.5)
      ..strokeCap = StrokeCap.round;

    final fpCenter = Offset(w / 2, h * 0.45);
    final maxFpR = r * 0.62;
    const rings = 5;
    for (var i = 1; i <= rings; i++) {
      final rr = maxFpR * (i / rings);
      final oval = Rect.fromCenter(
        center: fpCenter,
        width: rr * 1.55,
        height: rr * 2.0,
      );
      // Two broken arcs per ring so it unmistakably reads as a fingerprint.
      final gapA = 0.38 + (i.isEven ? 0.2 : 0.0);
      canvas.drawArc(oval, -pi + gapA, pi * 0.85, false, ridgePaint);
      canvas.drawArc(oval, 0.18 + (i * 0.12), pi * 0.72, false, ridgePaint);
    }
    // Inner core loop
    canvas.drawLine(
      fpCenter + Offset(0, -maxFpR * 0.14),
      fpCenter + Offset(0, maxFpR * 0.14),
      ridgePaint,
    );

    // Animated scanning laser bar clipped to the pad circle
    if (scanning) {
      canvas.save();
      canvas.clipPath(
        Path()..addOval(Rect.fromCircle(center: center, radius: r - 3)),
      );
      final sweep = (sin(progress * pi * 5 - pi / 2) + 1) / 2;
      final beamY = (center.dy - r * 0.78) + sweep * (r * 1.56);
      final glowRect = Rect.fromLTWH(
        center.dx - r,
        beamY - 14,
        r * 2,
        28,
      );
      canvas.drawRect(
        glowRect,
        Paint()
          ..shader = LinearGradient(
            begin: Alignment.topCenter,
            end: Alignment.bottomCenter,
            colors: [
              skin.beamColor.withValues(alpha: 0),
              skin.beamColor.withValues(alpha: 0.45),
              skin.beamColor.withValues(alpha: 0),
            ],
          ).createShader(glowRect),
      );
      canvas.drawLine(
        Offset(center.dx - r, beamY),
        Offset(center.dx + r, beamY),
        Paint()
          ..color = Colors.white
          ..strokeWidth = 3.5,
      );
      canvas.restore();
    }

    // Thick dark outer border
    canvas.drawCircle(
      center,
      r,
      Paint()
        ..color = outline
        ..style = PaintingStyle.stroke
        ..strokeWidth = 4.5,
    );

    // Outer progress ring arc
    if (progress > 0) {
      final ringRect = Rect.fromCircle(center: center, radius: r - 6);
      canvas.drawArc(
        ringRect,
        -pi / 2,
        2 * pi * progress.clamp(0.0, 1.0),
        false,
        Paint()
          ..color = skin.beamColor
          ..style = PaintingStyle.stroke
          ..strokeWidth = 6.5
          ..strokeCap = StrokeCap.round,
      );
    }
  }

  @override
  bool shouldRepaint(_FingerprintPadPainter old) =>
      old.progress != progress || old.scanning != scanning || old.skin != skin;
}

/// Live animated polygraph / ECG pulse oscilloscope with chunky dark framing.
class PolygraphWave extends StatelessWidget {
  const PolygraphWave({
    super.key,
    required this.skin,
    required this.phase,
    required this.active,
    this.bpm = 72,
    this.height = 84,
  });

  final ScannerSkin skin;
  final double phase;
  final bool active;
  final int bpm;
  final double height;

  @override
  Widget build(BuildContext context) {
    final s = GameStyle.of(context);
    return Container(
      height: height,
      decoration: BoxDecoration(
        color: s.outline.withValues(alpha: 0.72),
        borderRadius: BorderRadius.circular(20),
        border: Border.all(color: s.outline, width: 3.5),
        boxShadow: [BoxShadow(color: s.outline, offset: const Offset(0, 4))],
      ),
      child: ClipRRect(
        borderRadius: BorderRadius.circular(16),
        child: Stack(
          children: [
            Positioned.fill(
              child: CustomPaint(
                painter: _PolygraphPainter(
                  color: skin.waveColor,
                  phase: phase,
                  active: active,
                ),
              ),
            ),
            Positioned(
              left: 12,
              top: 7,
              child: Row(
                children: [
                  Icon(
                    Icons.monitor_heart_rounded,
                    size: 18,
                    color: active ? skin.waveColor : Colors.white54,
                  ),
                  const SizedBox(width: 4),
                  Text(
                    active ? '$bpm BPM · SCANNING' : 'READY · $bpm BPM',
                    style: TextStyle(
                      fontFamily: gameFont,
                      fontWeight: FontWeight.w700,
                      fontSize: 13,
                      color: active ? skin.waveColor : Colors.white60,
                    ),
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _PolygraphPainter extends CustomPainter {
  const _PolygraphPainter({
    required this.color,
    required this.phase,
    required this.active,
  });

  final Color color;
  final double phase;
  final bool active;

  @override
  void paint(Canvas canvas, Size size) {
    // Subtle oscilloscope grid
    final gridPaint = Paint()
      ..color = Colors.white.withValues(alpha: 0.08)
      ..strokeWidth = 1;
    for (var x = 24.0; x < size.width; x += 24) {
      canvas.drawLine(Offset(x, 0), Offset(x, size.height), gridPaint);
    }
    canvas.drawLine(
      Offset(0, size.height * 0.56),
      Offset(size.width, size.height * 0.56),
      gridPaint,
    );

    final midY = size.height * 0.56;
    final amp = active ? size.height * 0.34 : size.height * 0.09;
    final path = Path();
    const steps = 90;
    for (var i = 0; i <= steps; i++) {
      final t = i / steps;
      final x = t * size.width;
      final u = (t * 3.0 + phase * 2.4) % 1.0;
      double spike = 0;
      if (u > 0.35 && u < 0.42) {
        spike = -0.35;
      } else if (u >= 0.42 && u < 0.48) {
        spike = 1.0;
      } else if (u >= 0.48 && u < 0.54) {
        spike = -0.7;
      } else if (u >= 0.54 && u < 0.62) {
        spike = 0.28;
      } else {
        spike = sin((t * 14 + phase * 10) * pi) * 0.08;
      }
      if (active) {
        spike += sin((t * 26 + phase * 18) * pi) * 0.14;
      }
      final y = midY - spike * amp;
      if (i == 0) {
        path.moveTo(x, y);
      } else {
        path.lineTo(x, y);
      }
    }

    // Glow under-stroke
    canvas.drawPath(
      path,
      Paint()
        ..color = color.withValues(alpha: 0.32)
        ..style = PaintingStyle.stroke
        ..strokeWidth = 7
        ..strokeCap = StrokeCap.round
        ..strokeJoin = StrokeJoin.round,
    );
    // Crisp main trace
    canvas.drawPath(
      path,
      Paint()
        ..color = color
        ..style = PaintingStyle.stroke
        ..strokeWidth = 3.2
        ..strokeCap = StrokeCap.round
        ..strokeJoin = StrokeJoin.round,
    );
  }

  @override
  bool shouldRepaint(_PolygraphPainter old) =>
      old.phase != phase || old.active != active || old.color != color;
}
