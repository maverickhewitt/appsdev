import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';

/// Block Fit's colors on the shared game UI kit: deep blue + sky.
const appStyle = GameStyle(
  backgroundTop: Color(0xFF2E3C9A),
  backgroundBottom: Color(0xFF10153F),
  panel: Color(0xFF1D2766),
  primary: GameColors.sky,
);

ThemeData buildTheme() => buildGameTheme(appStyle);
