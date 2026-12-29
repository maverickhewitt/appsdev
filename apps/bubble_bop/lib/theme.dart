import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';

const berry = Color(0xFFEC4899);
const lagoon = Color(0xFF06B6D4);
const cream = Color(0xFFFDF2F8);

/// Dark ink for text on light areas; also every outline.
const ink = Color(0xFF3B0A2E);

/// Bubble Bop's colors on the shared game UI kit.
const appStyle = GameStyle(
  outline: ink,
  panel: Color(0xFF86164F),
  backgroundTop: Color(0xFF5FDCF0),
  backgroundBottom: Color(0xFFF9A8D4),
  primary: Color(0xFFFFD84D),
);

/// Bubble colors for kinds 1 to 6; the shapes on them differ too.
const bubbleColors = [
  Color(0xFFF9509E),
  Color(0xFF2CCBEE),
  Color(0xFFFFD42E),
  Color(0xFF54D66B),
  Color(0xFF9A6BFF),
  Color(0xFFFF8A2B),
];

ThemeData buildTheme() => buildGameTheme(appStyle);
