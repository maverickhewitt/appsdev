import 'package:material_ui/material_ui.dart';

import 'game_style.dart';

/// Rounded card with a thick outline, used to frame content.
class GamePanel extends StatelessWidget {
  const GamePanel({
    super.key,
    required this.child,
    this.color,
    this.padding = const EdgeInsets.all(20),
    this.radius = 28,
  });

  final Widget child;
  final Color? color;
  final EdgeInsetsGeometry padding;
  final double radius;

  @override
  Widget build(BuildContext context) {
    final s = GameStyle.of(context);
    return Container(
      padding: padding,
      decoration: BoxDecoration(
        color: color ?? s.panel,
        borderRadius: BorderRadius.circular(radius),
        border: Border.all(color: s.outline, width: 3.5),
        boxShadow: [BoxShadow(color: s.outline, offset: const Offset(0, 6))],
      ),
      child: child,
    );
  }
}

/// Small outlined pill for HUD values (level, hearts, coins...).
class HudChip extends StatelessWidget {
  const HudChip({super.key, required this.child, this.color});
  final Widget child;
  final Color? color;

  @override
  Widget build(BuildContext context) {
    final s = GameStyle.of(context);
    return Container(
      height: 44,
      padding: const EdgeInsets.symmetric(horizontal: 14),
      decoration: BoxDecoration(
        color: color ?? s.panel,
        borderRadius: BorderRadius.circular(22),
        border: Border.all(color: s.outline, width: 3),
        boxShadow: [BoxShadow(color: s.outline, offset: const Offset(0, 4))],
      ),
      // widthFactor 1: hug the content instead of stretching.
      child: Align(
        widthFactor: 1,
        child: DefaultTextStyle.merge(
          style: const TextStyle(
            fontFamily: gameFont,
            fontWeight: FontWeight.w700,
            fontSize: 18,
            color: Colors.white,
          ),
          child: child,
        ),
      ),
    );
  }
}
