import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';

/// Matches the colors in game/src/style.css.
const appStyle = GameStyle(
  outline: Color(0xFF4A2338),
  backgroundTop: Color(0xFFFFD9A0),
  backgroundBottom: Color(0xFFF08A4B),
  panel: Color(0xFFC2543A),
  primary: Color(0xFFFFC93C),
);

ThemeData buildTheme() => buildGameTheme(appStyle);
