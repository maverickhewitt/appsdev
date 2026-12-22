import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';

/// Matches the colors in game/src/style.css.
const appStyle = GameStyle(
  outline: Color(0xFF43264F),
  backgroundTop: Color(0xFFFF9CC4),
  backgroundBottom: Color(0xFFB45CA8),
  panel: Color(0xFF7A3F86),
  primary: Color(0xFFFFCF3F),
);

ThemeData buildTheme() => buildGameTheme(appStyle);
