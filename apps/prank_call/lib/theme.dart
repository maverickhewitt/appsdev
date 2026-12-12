import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';

/// Prank Call's colors on the shared game UI kit.
const appStyle = GameStyle(
  backgroundTop: Color(0xFF15384A),
  backgroundBottom: Color(0xFF081620),
  panel: Color(0xFF173343),
  primary: GameColors.lime,
);

const callGreen = Color(0xFF2ECC71);
const callRed = Color(0xFFFF3B30);

ThemeData buildTheme() => buildGameTheme(appStyle);
