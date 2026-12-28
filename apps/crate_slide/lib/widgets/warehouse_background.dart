import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';

import 'yard_painter.dart';

/// [GameBackground] with a plank wall painted on it.
class WarehouseBackground extends StatelessWidget {
  const WarehouseBackground({super.key, required this.child});
  final Widget child;

  @override
  Widget build(BuildContext context) => GameBackground(
    child: Stack(
      children: [
        const Positioned.fill(
          child: RepaintBoundary(
            child: CustomPaint(painter: WarehousePainter()),
          ),
        ),
        Positioned.fill(child: child),
      ],
    ),
  );
}
