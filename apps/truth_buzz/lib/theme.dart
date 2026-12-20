import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';

/// Truth Buzz's colors on the shared game UI kit: deep crimson-berry lab + mint.
const appStyle = GameStyle(
  backgroundTop: Color(0xFF541C3E),
  backgroundBottom: Color(0xFF14091D),
  panel: Color(0xFF33142B),
  primary: GameColors.mint,
);

const truthGreen = Color(0xFF3CE07A);
const lieRed = Color(0xFFFF4766);
const susAmber = Color(0xFFFFD23F);

ThemeData buildTheme() => buildGameTheme(appStyle);
