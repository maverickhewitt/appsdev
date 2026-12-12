import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';

/// Solitaire Joy's colors on the shared game UI kit: card-table green.
const appStyle = GameStyle(
  backgroundTop: Color(0xFF2E8B57),
  backgroundBottom: Color(0xFF0F4A2E),
  panel: Color(0xFF1C5E3D),
  primary: GameColors.sun,
);

/// Card backs.
const cardBackColor = Color(0xFFD7263D);

ThemeData buildTheme() => buildGameTheme(appStyle);
