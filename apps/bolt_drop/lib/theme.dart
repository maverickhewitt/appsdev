import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';

/// Bolt Drop's colors on the shared game UI kit: workshop teal + orange.
const appStyle = GameStyle(
  backgroundTop: Color(0xFF1F6F7A),
  backgroundBottom: Color(0xFF0B2B38),
  panel: Color(0xFF15485A),
  primary: GameColors.peach,
);

ThemeData buildTheme() => buildGameTheme(appStyle);
