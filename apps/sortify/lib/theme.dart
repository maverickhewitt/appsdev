import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';

/// Sortify's colors on the shared game UI kit.
const appStyle = GameStyle(
  backgroundTop: Color(0xFF3B2A72),
  backgroundBottom: Color(0xFF160F35),
  panel: Color(0xFF2A1F57),
  primary: GameColors.mint,
);

ThemeData buildTheme() => buildGameTheme(appStyle);
