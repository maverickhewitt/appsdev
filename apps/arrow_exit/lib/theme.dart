import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';

/// Arrow Exit's colors on the shared game UI kit.
const appStyle = GameStyle(
  backgroundTop: Color(0xFF233062),
  backgroundBottom: Color(0xFF0E1230),
  panel: Color(0xFF1C2550),
  primary: GameColors.sky,
);

const heartColor = Color(0xFFFF5C7A);

ThemeData buildTheme() => buildGameTheme(appStyle);
