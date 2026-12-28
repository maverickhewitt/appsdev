import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';

/// Matches the colors in game/src/style.css.
const appStyle = GameStyle(
  outline: Color(0xFF4A2C3A),
  backgroundTop: Color(0xFF8FDCFF),
  backgroundBottom: Color(0xFF7CC653),
  panel: Color(0xFF5C9A3F),
  primary: Color(0xFFFFC93C),
);

ThemeData buildTheme() => buildGameTheme(appStyle);
