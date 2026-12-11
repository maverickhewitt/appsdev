import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';

/// Tile Trio's colors on the shared game UI kit: leafy green + sun.
const appStyle = GameStyle(
  backgroundTop: Color(0xFF2F8F5B),
  backgroundBottom: Color(0xFF0E3B2A),
  panel: Color(0xFF1E5E40),
  primary: GameColors.sun,
);

ThemeData buildTheme() => buildGameTheme(appStyle);
