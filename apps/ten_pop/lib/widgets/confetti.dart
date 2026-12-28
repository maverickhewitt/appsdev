import 'dart:math';

import 'package:material_ui/material_ui.dart';

import '../theme.dart';

/// One burst of falling paper over its parent, then [onDone].
class Confetti extends StatefulWidget {
  const Confetti({super.key, required this.onDone});
  final VoidCallback onDone;

  @override
  State<Confetti> createState() => _ConfettiState();
}

class _ConfettiState extends State<Confetti>
    with SingleTickerProviderStateMixin {
  late final _c =
      AnimationController(
          vsync: this,
          duration: const Duration(milliseconds: 2600),
        )
        ..addStatusListener((s) {
          if (s == AnimationStatus.completed) widget.onDone();
        })
        ..forward();

  @override
  void dispose() {
    _c.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => IgnorePointer(
    child: CustomPaint(size: Size.infinite, painter: _ConfettiPainter(_c)),
  );
}

class _ConfettiPainter extends CustomPainter {
  _ConfettiPainter(this.t) : super(repaint: t);
  final Animation<double> t;

  @override
  void paint(Canvas canvas, Size size) {
    final rng = Random(7);
    final time = t.value * 2.6;
    for (var i = 0; i < 90; i++) {
      final x0 = size.width * (.5 + (rng.nextDouble() - .5) * .3);
      final vx = (rng.nextDouble() - .5) * size.width * .9;
      final vy = -size.height * (.35 + rng.nextDouble() * .75);
      final spin = rng.nextDouble() * 12;
      final color = AppColors.digit(1 + i % 5);
      final y = size.height * .55 + vy * time + size.height * .55 * time * time;
      if (y > size.height + 20) continue;
      canvas
        ..save()
        ..translate(x0 + vx * time, y)
        ..rotate(spin * time)
        ..scale(1, cos(spin * time * 1.7).abs() * .8 + .2);
      final r = RRect.fromLTRBR(-6, -4, 6, 4, const Radius.circular(2));
      canvas
        ..drawRRect(r, Paint()..color = color)
        ..drawRRect(
          r,
          Paint()
            ..style = PaintingStyle.stroke
            ..strokeWidth = 1.5
            ..color = AppColors.ink,
        )
        ..restore();
    }
  }

  @override
  bool shouldRepaint(_ConfettiPainter old) => false;
}
