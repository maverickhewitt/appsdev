import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';

/// Spin Dare's colors on the shared game UI kit: carnival magenta + sunshine.
const appStyle = GameStyle(
  outline: Color(0xFF2B0616),
  panel: Color(0xFF6B1036),
  backgroundTop: Color(0xFFE11D48),
  backgroundBottom: Color(0xFF9F1239),
  primary: AppColors.sunshine,
);

abstract final class AppColors {
  static const sunshine = Color(0xFFFBB62B);
  static const amber = Color(0xFFF59E0B);
  static const cream = Color(0xFFFFF1F2);
  static const ink = Color(0xFF2B0616);
  static const truth = Color(0xFF7DD3FC);
  static const dare = Color(0xFFFDBA74);

  /// One bright color per player or finger.
  static const people = [
    Color(0xFFFACC15),
    Color(0xFF22D3EE),
    Color(0xFFF472B6),
    Color(0xFFA3E635),
    Color(0xFFFB923C),
    Color(0xFFC084FC),
    Color(0xFF34D399),
    Color(0xFFFFF1F2),
    Color(0xFF60A5FA),
    Color(0xFFFCA5A5),
  ];

  /// Dark or cream ink, whichever reads better on [c].
  static Color inkOn(Color c) => c.computeLuminance() > 0.22 ? ink : cream;
}

ThemeData buildTheme() => buildGameTheme(appStyle);
