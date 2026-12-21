import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';

/// Gag Pop's colors on the shared game UI kit: hazard gold + dark workshop obsidian.
const appStyle = GameStyle(
  backgroundTop: Color(0xFF4C3A12),
  backgroundBottom: Color(0xFF151007),
  panel: Color(0xFF2E240E),
  primary: GameColors.sun,
);

const hazardOrange = Color(0xFFFF8E3C);
const sirenRed = Color(0xFFFF4D67);
const clipperSteel = Color(0xFFD2DCE8);
const clipperSteelDark = Color(0xFF8C9BB0);

ThemeData buildTheme() => buildGameTheme(appStyle);
