import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';

/// Flask Pour's colors on the shared game UI kit: a warm, sunny lab with
/// turquoise glass.
const appStyle = GameStyle(
  outline: Color(0xFF0B2A3F),
  panel: Color(0xFF0B5A82),
  backgroundTop: Color(0xFFFEF9C3),
  backgroundBottom: Color(0xFF8BD8F7),
  primary: Color(0xFFFFD34D),
);

/// Text placed straight on the light background.
const ink = Color(0xFF0B2A3F);
const lab = Color(0xFF0EA5E9);

/// Liquids 1..11, ordered so that levels with few colors get the ones that
/// are easiest to tell apart.
const liquids = <Color>[
  Color(0xFFEF3E46), // red
  Color(0xFF2F6BFF), // blue
  Color(0xFFFFD21F), // yellow
  Color(0xFF18A957), // green
  Color(0xFFFF8A1E), // orange
  Color(0xFF8B45E0), // purple
  Color(0xFFFF93CB), // pink
  Color(0xFF45DDE8), // aqua
  Color(0xFF94532A), // brown
  Color(0xFFB4EC3C), // lime
  Color(0xFF5B6675), // slate
];

const liquidNames = <String>[
  'red',
  'blue',
  'yellow',
  'green',
  'orange',
  'purple',
  'pink',
  'aqua',
  'brown',
  'lime',
  'gray',
];

Color liquid(int color) => liquids[color - 1];

ThemeData buildTheme() => buildGameTheme(appStyle);
