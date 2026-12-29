import 'dart:math';

import 'package:material_ui/material_ui.dart';

import '../theme.dart';

/// One burst of confetti over its area, then nothing.
class Confetti extends StatefulWidget {
  const Confetti({super.key});

  @override
  State<Confetti> createState() => _ConfettiState();
}

class _ConfettiState extends State<Confetti>
    with SingleTickerProviderStateMixin {
  late final _anim = AnimationController(
    vsync: this,
    duration: const Duration(milliseconds: 2400),
  )..forward();

  @override
  void dispose() {
    _anim.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => IgnorePointer(
    child: RepaintBoundary(
      child: CustomPaint(size: Size.infinite, painter: _ConfettiPainter(_anim)),
    ),
  );
}

class _ConfettiPainter extends CustomPainter {
  _ConfettiPainter(this.anim) : super(repaint: anim);
  final Animation<double> anim;

  @override
  void paint(Canvas canvas, Size size) {
    if (anim.isCompleted) return;
    final t = anim.value * 2.4;
    final rng = Random(11);
    final paint = Paint();
    final outline = Paint()
      ..color = appStyle.outline
      ..style = PaintingStyle.stroke
      ..strokeWidth = 1.5;
    for (var i = 0; i < 90; i++) {
      final left = i.isEven;
      final angle = -pi / 2 + (left ? 1 : -1) * (0.15 + rng.nextDouble() * 0.7);
      final v = size.height * (0.75 + rng.nextDouble() * 0.6);
      final spin = rng.nextDouble() * 10 - 5;
      final w = 6 + rng.nextDouble() * 7;
      final color = regionColors[rng.nextInt(regionColors.length)];
      final x = (left ? 0 : size.width) + cos(angle) * v * t * 0.75;
      final y =
          size.height * 0.8 + sin(angle) * v * t + size.height * 0.75 * t * t;
      if (y > size.height + 20) continue;
      canvas.save();
      canvas.translate(x, y);
      canvas.rotate(spin * t);
      canvas.scale(1, cos(spin * 2 * t).abs() * 0.8 + 0.2);
      final r = Rect.fromCenter(center: Offset.zero, width: w, height: w * 0.7);
      canvas.drawRect(r, paint..color = color);
      canvas.drawRect(r, outline);
      canvas.restore();
    }
  }

  @override
  bool shouldRepaint(_ConfettiPainter old) => false;
}
