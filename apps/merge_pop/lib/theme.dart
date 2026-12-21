import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';

/// Merge Pop's colors on the shared game UI kit: deep ocean jade + vibrant rainbow tiles.
const appStyle = GameStyle(
  backgroundTop: Color(0xFF136066),
  backgroundBottom: Color(0xFF071E24),
  panel: Color(0xFF0E3C42),
  primary: GameColors.sun,
);

/// Vibrant, high-contrast colors for each 2048 tile power.
Color tileColorFor(int value) => switch (value) {
  2 => const Color(0xFFE7F9F0),
  4 => const Color(0xFFA8E8FF),
  8 => const Color(0xFFC5F277),
  16 => const Color(0xFFFFE066),
  32 => const Color(0xFFFFB463),
  64 => const Color(0xFFFF7B7B),
  128 => const Color(0xFFD5A6FF),
  256 => const Color(0xFFFF78C4),
  512 => const Color(0xFF4BE8F2),
  1024 => const Color(0xFFFF922B),
  2048 => const Color(0xFFFFD43B),
  _ => const Color(0xFFFF5964),
};

Color tileTextColorFor(int value) =>
    value >= 2048 ? const Color(0xFF0B0D1A) : const Color(0xFF0B0D1A);

ThemeData buildTheme() => buildGameTheme(appStyle);
