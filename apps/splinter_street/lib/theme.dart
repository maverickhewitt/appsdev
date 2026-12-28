import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';

/// Matches the colors in game/src/style.css.
const appStyle = GameStyle(
  outline: Color(0xFF1D130E),
  backgroundTop: Color(0xFF3A2A20),
  backgroundBottom: Color(0xFF1A1310),
  panel: Color(0xFF5A4232),
  primary: Color(0xFFD9983A),
);

ThemeData buildTheme() => buildGameTheme(appStyle);
