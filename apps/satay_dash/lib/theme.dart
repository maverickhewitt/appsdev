import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';

/// Matches the colors in game/src/style.css.
const appStyle = GameStyle(
  outline: Color(0xFF3B2350),
  backgroundTop: Color(0xFF5A3F9E),
  backgroundBottom: Color(0xFFFF8F7A),
  panel: Color(0xFF6A3F8E),
  primary: Color(0xFFFFC93C),
);

ThemeData buildTheme() => buildGameTheme(appStyle);
