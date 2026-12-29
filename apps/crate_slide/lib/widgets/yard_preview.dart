import 'package:material_ui/material_ui.dart';

import '../game/level.dart';
import 'crate_painter.dart';
import 'yard_painter.dart';

/// A still picture of a yard.
class YardPreview extends StatelessWidget {
  const YardPreview({
    super.key,
    required this.level,
    required this.positions,
    required this.seed,
  });

  final Level level;
  final List<int> positions;
  final int seed;

  @override
  Widget build(BuildContext context) => AspectRatio(
    aspectRatio: 1 / YardGeometry.aspect,
    child: RepaintBoundary(
      child: CustomPaint(
        painter: const YardPainter(),
        foregroundPainter: _PreviewPainter(level, positions, seed),
      ),
    ),
  );
}

class _PreviewPainter extends CustomPainter {
  const _PreviewPainter(this.level, this.positions, this.seed);
  final Level level;
  final List<int> positions;
  final int seed;

  @override
  void paint(Canvas canvas, Size size) {
    final g = YardGeometry(size.width);
    for (final (i, c) in level.crates.indexed) {
      final at = g.cornerOf(c, positions[i].toDouble());
      canvas
        ..save()
        ..translate(at.dx, at.dy);
      paintCrate(
        canvas,
        u: g.cell,
        length: c.length,
        horizontal: c.horizontal,
        look: i == 0 ? null : CrateLook.of(seed, i),
      );
      canvas.restore();
    }
  }

  @override
  bool shouldRepaint(_PreviewPainter old) =>
      old.level != level || old.positions != positions || old.seed != seed;
}
