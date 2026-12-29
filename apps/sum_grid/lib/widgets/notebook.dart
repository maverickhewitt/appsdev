import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';

import '../theme.dart';

/// Cream squared-paper page behind every screen.
class Notebook extends StatelessWidget {
  const Notebook({super.key, required this.child});
  final Widget child;

  @override
  Widget build(BuildContext context) => GameBackground(
    child: CustomPaint(
      painter: const _Squares(),
      child: SizedBox.expand(child: child),
    ),
  );
}

class _Squares extends CustomPainter {
  const _Squares();

  @override
  void paint(Canvas canvas, Size size) {
    final p = Paint()
      ..color = Pal.line
      ..strokeWidth = 1;
    const step = 24.0;
    for (var x = step / 2; x < size.width; x += step) {
      canvas.drawLine(Offset(x, 0), Offset(x, size.height), p);
    }
    for (var y = step / 2; y < size.height; y += step) {
      canvas.drawLine(Offset(0, y), Offset(size.width, y), p);
    }
  }

  @override
  bool shouldRepaint(_Squares old) => false;
}

/// Back button and title shared by the plain pages.
class PageHeader extends StatelessWidget {
  const PageHeader(this.title, {super.key, this.actions = const []});
  final String title;
  final List<Widget> actions;

  @override
  Widget build(BuildContext context) => Row(
    children: [
      ChunkyIconButton(
        icon: Icons.arrow_back_rounded,
        size: 46,
        tooltip: 'Back',
        onPressed: () => Navigator.of(context).maybePop(),
      ),
      const SizedBox(width: 14),
      Expanded(
        child: FittedBox(
          alignment: Alignment.centerLeft,
          fit: BoxFit.scaleDown,
          child: OutlinedText(title, size: 32),
        ),
      ),
      ...actions,
    ],
  );
}
