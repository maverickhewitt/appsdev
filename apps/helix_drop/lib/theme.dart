import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';

/// Matches the colors in game/src/style.css.
const appStyle = GameStyle(
  outline: Color(0xFF2B1B52),
  backgroundTop: Color(0xFF7B5CF0),
  backgroundBottom: Color(0xFF2A1A6B),
  panel: Color(0xFF5A3FC0),
  primary: Color(0xFFFFD23C),
);

ThemeData buildTheme() => buildGameTheme(appStyle);
