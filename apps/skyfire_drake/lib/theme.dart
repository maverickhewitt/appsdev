import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';

/// Matches the colors in game/src/style.css.
const appStyle = GameStyle(
  outline: Color(0xFF1D1233),
  backgroundTop: Color(0xFFC4487E),
  backgroundBottom: Color(0xFF2A2468),
  panel: Color(0xFF4A2A6E),
  primary: Color(0xFFFFB52E),
);

ThemeData buildTheme() => buildGameTheme(appStyle);
