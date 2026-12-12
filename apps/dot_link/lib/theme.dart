import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';

/// Dot Link's colors on the shared game UI kit: deep night purple, so the
/// bright lines glow.
const appStyle = GameStyle(
  backgroundTop: Color(0xFF3B2A6B),
  backgroundBottom: Color(0xFF140D2B),
  panel: Color(0xFF2A1F52),
  primary: GameColors.mint,
);

/// Line colors, in the order levels use them.
const dotColors = [
  Color(0xFFF2433A), // red
  Color(0xFF2F7BFF), // blue
  Color(0xFF2EC44B), // green
  Color(0xFFFFD23F), // yellow
  Color(0xFFFF8A1F), // orange
  Color(0xFF35E0F0), // cyan
  Color(0xFFF03CC8), // magenta
  Color(0xFF9B6BFF), // purple
  Color(0xFFF2F2F2), // white
  Color(0xFFFF9EC0), // pink
  Color(0xFFB8F03C), // lime
  Color(0xFFC8A27A), // tan
];

ThemeData buildTheme() => buildGameTheme(appStyle);
