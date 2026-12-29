import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';

import 'game/generator.dart';

/// Sum Grid's colors on the shared game UI kit: a cream notebook page with
/// indigo panels and amber tiles.
abstract final class Pal {
  /// Outlines and all text placed directly on the cream page.
  static const dark = Color(0xFF1E1B4B);
  static const indigo = Color(0xFF4F46E5);
  static const indigoDeep = Color(0xFF3730A3);
  static const amber = Color(0xFFF59E0B);
  static const tile = Color(0xFFFFB938);
  static const paper = Color(0xFFFFFBEB);
  static const paperLow = Color(0xFFFDECC0);
  static const line = Color(0x2E4F46E5);
  static const right = Color(0xFF16A34A);
  static const rightTile = Color(0xFF86EFAC);
  static const wrong = Color(0xFFDC2F55);
  static const wrongTile = Color(0xFFFF9C9C);
  static const hintTile = Color(0xFFCDB4FF);
}

const appStyle = GameStyle(
  outline: Pal.dark,
  panel: Pal.indigoDeep,
  backgroundTop: Pal.paper,
  backgroundBottom: Pal.paperLow,
  primary: Pal.tile,
);

ThemeData buildTheme() => buildGameTheme(appStyle);

Color difficultyColor(Difficulty d) => switch (d) {
  Difficulty.easy => GameColors.mint,
  Difficulty.medium => GameColors.sky,
  Difficulty.hard => GameColors.peach,
  Difficulty.expert => GameColors.coral,
};

/// Text on the cream page.
const pageText = TextStyle(
  fontFamily: gameFont,
  fontWeight: FontWeight.w600,
  fontSize: 16,
  color: Pal.dark,
);
