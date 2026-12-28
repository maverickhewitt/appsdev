import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';

/// Matches the colors in game/src/style.css.
const appStyle = GameStyle(
  outline: Color(0xFF15120F),
  backgroundTop: Color(0xFF1A2740),
  backgroundBottom: Color(0xFF0C0E14),
  panel: Color(0xFF3E3A38),
  primary: Color(0xFFCF9A3C),
);

ThemeData buildTheme() => buildGameTheme(appStyle);
