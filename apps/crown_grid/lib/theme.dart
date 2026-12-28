import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';

/// Crown Grid's colors on the shared game UI kit: royal violet, gold and
/// parchment.
const appStyle = GameStyle(
  outline: Color(0xFF1D0B3A),
  panel: Color(0xFF45188F),
  backgroundTop: Color(0xFF7C3AED),
  backgroundBottom: Color(0xFF3A0F82),
  primary: gold,
);

const gold = Color(0xFFFACC15);
const parchment = Color(0xFFFAF5FF);
const conflictRed = Color(0xFFE11D48);

/// Region fills, in the order of `regionNames` in game/puzzle.dart. They
/// differ in brightness as well as hue; thick borders do the rest.
const regionColors = [
  Color(0xFFA98BF5), // violet
  Color(0xFF6CBCF7), // blue
  Color(0xFF55CB93), // green
  Color(0xFFFFA24D), // orange
  Color(0xFFFFA8D2), // pink
  Color(0xFFFFF0C9), // cream
  Color(0xFFF26B66), // red
  Color(0xFFCBEB6A), // lime
  Color(0xFFA7B0C2), // grey
];

ThemeData buildTheme() => buildGameTheme(appStyle);
