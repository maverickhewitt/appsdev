import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';

/// Ten Pop's colors on the shared game UI kit: a mint table with coral accents.
const appStyle = GameStyle(
  outline: AppColors.ink,
  panel: Color(0xFF0B5C49),
  backgroundTop: Color(0xFF7BEBC0),
  backgroundBottom: AppColors.mint,
  primary: AppColors.coral,
);

ThemeData buildTheme() => buildGameTheme(appStyle);

abstract final class AppColors {
  static const ink = Color(0xFF06281F);
  static const mint = Color(0xFF10B981);
  static const coral = Color(0xFFFB7185);
  static const card = Color(0xFFF0FDF4);
  static const grid = Color(0xFFC9F2DA);
  static const plainTile = Color(0xFFFFFFFF);

  /// Tile color of a digit: the same for the two digits that make ten.
  static Color digit(int d) => switch (d < 5 ? d : 10 - d) {
    1 => const Color(0xFFFFA3AE),
    2 => const Color(0xFF93D5FF),
    3 => const Color(0xFFFFDD6B),
    4 => const Color(0xFFCDB2FF),
    _ => const Color(0xFF7FE8B4),
  };
}
