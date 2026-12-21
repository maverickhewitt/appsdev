import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';

/// Pipe Spin's colors on the shared game UI kit: warm copper workshop + glowing aqua.
const appStyle = GameStyle(
  backgroundTop: Color(0xFF6B341B),
  backgroundBottom: Color(0xFF1E0D09),
  panel: Color(0xFF442012),
  primary: GameColors.sky,
);

const pipeDry = Color(0xFFC57D48);
const pipeDryHighlight = Color(0xFFE6A46D);
const waterGlow = Color(0xFF3CE8FF);
const waterCore = Color(0xFFA8F7FF);
const bulbLit = Color(0xFFFFE27A);
const bulbDry = Color(0xFF6B4230);
const lockGold = Color(0xFFFFD23F);

ThemeData buildTheme() => buildGameTheme(appStyle);
