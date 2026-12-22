import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';

/// Matches the colors in game/src/style.css.
const appStyle = GameStyle(
  outline: Color(0xFF43264F),
  backgroundTop: Color(0xFF8EDBFF),
  backgroundBottom: Color(0xFF3FAE6A),
  panel: Color(0xFF2C7A55),
  primary: Color(0xFFFFCF3F),
);

ThemeData buildTheme() => buildGameTheme(appStyle);
