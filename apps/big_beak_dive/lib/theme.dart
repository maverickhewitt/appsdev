import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';

/// Matches the colors in game/src/style.css.
const appStyle = GameStyle(
  outline: Color(0xFF1F2F5C),
  backgroundTop: Color(0xFF5CC4FF),
  backgroundBottom: Color(0xFF1F9FD0),
  panel: Color(0xFF2A6FAE),
  primary: Color(0xFFFFC93C),
);

ThemeData buildTheme() => buildGameTheme(appStyle);
