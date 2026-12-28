import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';

/// Matches the colors in game/src/style.css.
const appStyle = GameStyle(
  outline: Color(0xFF15120F),
  backgroundTop: Color(0xFF3A2A20),
  backgroundBottom: Color(0xFF0C0B0B),
  panel: Color(0xFF3E3A38),
  primary: Color(0xFFE8792A),
);

ThemeData buildTheme() => buildGameTheme(appStyle);
