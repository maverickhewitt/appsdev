import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';

/// Nono Bloom's colors on the shared game UI kit: a cozy garden notebook in
/// sage green and terracotta.
abstract final class Bloom {
  static const ink = Color(0xFF16301F);
  static const leaf = Color(0xFF16A34A);
  static const sage = Color(0xFF9BD08A);
  static const terracotta = Color(0xFFFF9457);
  static const clay = Color(0xFFEA580C);
  static const cream = Color(0xFFFFFDF2);
  static const heart = Color(0xFFF0475B);

  /// Clue strips, plain and for finished lines.
  static const strip = Color(0xFFE3F3C6);
  static const stripAlt = Color(0xFFD3EAB0);
  static const doneInk = Color(0xFF93A886);
}

const appStyle = GameStyle(
  outline: Bloom.ink,
  panel: Color(0xFF22603A),
  backgroundTop: Color(0xFFF7FEE7),
  backgroundBottom: Color(0xFFCBE8A3),
  primary: Bloom.terracotta,
);

ThemeData buildTheme() => buildGameTheme(appStyle);
