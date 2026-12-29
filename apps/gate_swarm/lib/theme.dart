import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';

/// Matches the colors in game/src/style.css.
const appStyle = GameStyle(
  outline: Color(0xFF23305E),
  backgroundTop: Color(0xFF9FE0FF),
  backgroundBottom: Color(0xFF4C8DF0),
  panel: Color(0xFF3566C4),
  primary: Color(0xFFFFD23C),
);

ThemeData buildTheme() => buildGameTheme(appStyle);
