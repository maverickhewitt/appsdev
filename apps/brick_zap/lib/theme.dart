import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';

/// Brick Zap's colors on the shared game UI kit: neon on a dark arcade screen.
abstract final class Neon {
  static const lime = Color(0xFF84CC16);
  static const indigo = Color(0xFF6366F1);
  static const night = Color(0xFF0F172A);
  static const ink = Color(0xFF060914);
  static const well = Color(0xFF0B1020);
  static const danger = Color(0xFFFF4D6D);

  /// Lighter indigo, readable under dark button text.
  static const iris = Color(0xFFA5A8FF);
  static const cyan = Color(0xFF4DE3FF);
  static const gem = Color(0xFF5BF0D0);

  static const _bands = [
    (4, Color(0xFFA3E635)),
    (10, Color(0xFF38DDF8)),
    (20, Color(0xFF8B8EFF)),
    (35, Color(0xFFC77DFF)),
    (60, Color(0xFFFF77C8)),
    (100, Color(0xFFFFA24C)),
  ];

  /// Bricks cool down from orange to lime as their number drops.
  static Color brick(int hp) {
    for (final (limit, color) in _bands) {
      if (hp <= limit) return color;
    }
    return const Color(0xFFFF6B6B);
  }
}

const appStyle = GameStyle(
  outline: Neon.ink,
  panel: Color(0xFF232759),
  backgroundTop: Color(0xFF312E81),
  backgroundBottom: Neon.night,
  primary: Neon.lime,
);

ThemeData buildTheme() => buildGameTheme(appStyle);
