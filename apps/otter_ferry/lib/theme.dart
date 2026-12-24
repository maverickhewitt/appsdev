import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';

/// Matches the colors in game/src/style.css.
const appStyle = GameStyle(
  outline: Color(0xFF1F2F56),
  backgroundTop: Color(0xFF7FDCF5),
  backgroundBottom: Color(0xFF2A8FD0),
  panel: Color(0xFF1F6FA8),
  primary: Color(0xFFFFC93C),
);

ThemeData buildTheme() => buildGameTheme(appStyle);
