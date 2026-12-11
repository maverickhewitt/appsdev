import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';

/// Sudoku Pop's colors on the shared game UI kit: calm slate + sky.
const appStyle = GameStyle(
  backgroundTop: Color(0xFF3A4A6B),
  backgroundBottom: Color(0xFF161D2E),
  panel: Color(0xFF26324D),
  primary: GameColors.sky,
);

ThemeData buildTheme() => buildGameTheme(appStyle);
