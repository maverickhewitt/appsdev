import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';

/// Matches the colors in game/src/style.css.
const appStyle = GameStyle(
  outline: Color(0xFF14120F),
  backgroundTop: Color(0xFF2A3038),
  backgroundBottom: Color(0xFF0F1114),
  panel: Color(0xFF403C37),
  primary: Color(0xFFD98A2B),
);

ThemeData buildTheme() => buildGameTheme(appStyle);
