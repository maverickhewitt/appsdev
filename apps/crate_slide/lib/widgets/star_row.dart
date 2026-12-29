import 'package:material_ui/material_ui.dart';

import '../theme.dart';
import 'crate_painter.dart';

/// Three stars of which [count] are lit. With [animate] they pop in one by one.
class StarRow extends StatelessWidget {
  const StarRow({
    super.key,
    required this.count,
    this.size = 20,
    this.animate = false,
  });

  final int count;
  final double size;
  final bool animate;

  @override
  Widget build(BuildContext context) {
    Widget row(double t) => CustomPaint(
      size: Size(size * 3.2, size * 1.1),
      painter: _StarsPainter(count, t),
    );
    return Semantics(
      label: '$count of 3 stars',
      child: animate
          ? TweenAnimationBuilder(
              tween: Tween(begin: 0.0, end: 1.0),
              duration: const Duration(milliseconds: 1100),
              builder: (_, t, _) => row(t),
            )
          : row(1),
    );
  }
}

class _StarsPainter extends CustomPainter {
  const _StarsPainter(this.count, this.t);
  final int count;
  final double t;

  @override
  void paint(Canvas canvas, Size size) {
    final r = size.width / 3.2 * 0.42;
    for (var i = 0; i < 3; i++) {
      final c = Offset(size.width * (i + 0.5) / 3, size.height * 0.52);
      paintStar(canvas, c, r * 1.28, YardColors.ink);
      paintStar(canvas, c, r * 0.9, const Color(0xFF8B6B52));
      if (i >= count) continue;
      final pop = Curves.easeOutBack.transform(
        ((t - 0.15 - i * 0.22) / 0.4).clamp(0.0, 1.0),
      );
      if (pop > 0) paintStar(canvas, c, r * 0.9 * pop, YardColors.gold);
    }
  }

  @override
  bool shouldRepaint(_StarsPainter old) => old.count != count || old.t != t;
}
