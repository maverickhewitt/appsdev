import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';

/// Matches the cozy honey-morning colors in game/src/style.css.
const appStyle = GameStyle(
  outline: Color(0xFF472435),
  backgroundTop: Color(0xFFFF9671),
  backgroundBottom: Color(0xFFC95A52),
  panel: Color(0xFF8C3B4A),
  primary: Color(0xFFFFBF3F),
);

ThemeData buildTheme() => buildGameTheme(appStyle);
