import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';

/// Matches the colors in game/src/style.css.
const appStyle = GameStyle(
  outline: Color(0xFF43264F),
  backgroundTop: Color(0xFF55C3E6),
  backgroundBottom: Color(0xFF2B7FA8),
  panel: Color(0xFF2A6285),
  primary: Color(0xFFFFC93C),
);

ThemeData buildTheme() => buildGameTheme(appStyle);
