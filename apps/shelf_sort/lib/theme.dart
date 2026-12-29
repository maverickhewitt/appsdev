import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';

/// Matches the colors in game/src/style.css.
const appStyle = GameStyle(
  outline: Color(0xFF3A2A5C),
  backgroundTop: Color(0xFFBFEBD8),
  backgroundBottom: Color(0xFF4FB59A),
  panel: Color(0xFF3E8F7C),
  primary: Color(0xFFFFC93C),
);

ThemeData buildTheme() => buildGameTheme(appStyle);
