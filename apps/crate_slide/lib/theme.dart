import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';

/// Warm timber warehouse and golden cargo. Panels are deep teal so that their
/// white text reads well; put [ink] on anything light.
abstract final class YardColors {
  static const ink = Color(0xFF3A1A06);
  static const timber = Color(0xFFB45309);
  static const teal = Color(0xFF0D9488);
  static const cream = Color(0xFFFEF3C7);
  static const gold = Color(0xFFFFC22E);
  static const floor = Color(0xFF6B4023);
}

const appStyle = GameStyle(
  outline: YardColors.ink,
  panel: Color(0xFF0C5C56),
  backgroundTop: YardColors.cream,
  backgroundBottom: Color(0xFFF2BF6B),
  primary: YardColors.gold,
);

ThemeData buildTheme() => buildGameTheme(appStyle);
