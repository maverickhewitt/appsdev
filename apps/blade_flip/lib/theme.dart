import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';

/// Matches the colors in game/src/style.css.
const appStyle = GameStyle(
  outline: Color(0xFF2D2A55),
  backgroundTop: Color(0xFFFFD3DF),
  backgroundBottom: Color(0xFFF58BA8),
  panel: Color(0xFFD9607F),
  primary: Color(0xFFFFC93C),
);

ThemeData buildTheme() => buildGameTheme(appStyle);
