import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';

/// Word Seek's colors on the shared game UI kit: warm plum + sun.
const appStyle = GameStyle(
  backgroundTop: Color(0xFF7A2E6E),
  backgroundBottom: Color(0xFF2A0E2F),
  panel: Color(0xFF4E1D4E),
  primary: GameColors.sun,
);

ThemeData buildTheme() => buildGameTheme(appStyle);
