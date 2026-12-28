import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';

/// Word Hive's colors on the shared game UI kit.
const appStyle = GameStyle(
  outline: Color(0xFF3B1D06),
  panel: Color(0xFF7C3F0A),
  backgroundTop: Color(0xFF0284C7),
  backgroundBottom: Color(0xFF075985),
  primary: honeyLight,
);

const honey = Color(0xFFD97706);
const honeyLight = Color(0xFFFBBF24);
const honeyDeep = Color(0xFF92400E);
const sky = Color(0xFF0284C7);
const cream = Color(0xFFFFFBEB);
const ink = Color(0xFF3B1D06);

ThemeData buildTheme() => buildGameTheme(appStyle);
