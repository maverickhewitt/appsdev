import 'dart:math';

import 'package:material_ui/material_ui.dart';

import '../theme.dart';

/// One-shot paper confetti over whatever is below. Bump [burst] to fire.
class ConfettiLayer extends StatefulWidget {
  const ConfettiLayer({super.key, required this.burst, this.origin});

  final int burst;

  /// Where it starts; default is the upper middle.
  final Alignment? origin;

  @override
  State<ConfettiLayer> createState() => _ConfettiLayerState();
}

class _ConfettiLayerState extends State<ConfettiLayer>
    with SingleTickerProviderStateMixin {
  late final _anim = AnimationController(
    vsync: this,
    duration: const Duration(milliseconds: 1900),
  );
  List<_Bit> _bits = const [];

  @override
  void didUpdateWidget(ConfettiLayer old) {
    super.didUpdateWidget(old);
    if (widget.burst != old.burst && widget.burst > 0) {
      final rng = Random();
      _bits = List.generate(70, (i) => _Bit(rng, i));
      _anim.forward(from: 0);
    }
  }

  @override
  void dispose() {
    _anim.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => IgnorePointer(
    child: CustomPaint(
      size: Size.infinite,
      painter: _ConfettiPainter(
        _anim,
        _bits,
        widget.origin ?? const Alignment(0, -0.25),
      ),
    ),
  );
}

class _Bit {
  _Bit(Random rng, int i)
    : angle = -pi / 2 + (rng.nextDouble() - 0.5) * 2.6,
      speed = 0.5 + rng.nextDouble() * 0.9,
      spin = (rng.nextDouble() - 0.5) * 18,
      size = 6 + rng.nextDouble() * 6,
      round = i % 4 == 0,
      color = AppColors.people[i % AppColors.people.length];

  final double angle, speed, spin, size;
  final bool round;
  final Color color;
}

class _ConfettiPainter extends CustomPainter {
  _ConfettiPainter(this.anim, this.bits, this.origin) : super(repaint: anim);

  final Animation<double> anim;
  final List<_Bit> bits;
  final Alignment origin;

  @override
  void paint(Canvas canvas, Size size) {
    if (!anim.isAnimating) return;
    final t = anim.value * 1.9;
    final from = origin.alongSize(size);
    final reach = size.shortestSide;
    final fade = ((1 - anim.value) * 4).clamp(0.0, 1.0);
    for (final b in bits) {
      final v = Offset.fromDirection(b.angle, b.speed * reach);
      // Air slows the paper down, gravity takes over.
      final slow = (1 - exp(-2.2 * t)) / 2.2;
      final at = from + v * slow * 1.6 + Offset(0, 0.32 * reach * t * t);
      canvas.save();
      canvas.translate(at.dx, at.dy);
      canvas.rotate(b.spin * t);
      canvas.scale(1, cos(b.spin * t * 0.7).abs() * 0.8 + 0.2);
      final fill = Paint()..color = b.color.withValues(alpha: fade);
      final edge = Paint()
        ..style = PaintingStyle.stroke
        ..strokeWidth = 1.5
        ..color = AppColors.ink.withValues(alpha: fade);
      final rect = Rect.fromCenter(
        center: Offset.zero,
        width: b.size,
        height: b.round ? b.size : b.size * 1.5,
      );
      if (b.round) {
        canvas.drawOval(rect, fill);
        canvas.drawOval(rect, edge);
      } else {
        canvas.drawRect(rect, fill);
        canvas.drawRect(rect, edge);
      }
      canvas.restore();
    }
  }

  @override
  bool shouldRepaint(_ConfettiPainter old) => old.bits != bits;
}
