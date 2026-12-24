import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';

/// Matches the colors in game/src/style.css.
const appStyle = GameStyle(
  outline: Color(0xFF3A2A4F),
  backgroundTop: Color(0xFF7FD8FF),
  backgroundBottom: Color(0xFF8FE07A),
  panel: Color(0xFF3F9B5F),
  primary: Color(0xFFFFC93C),
);

ThemeData buildTheme() => buildGameTheme(appStyle);
