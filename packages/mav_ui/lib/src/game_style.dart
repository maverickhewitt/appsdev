import 'package:material_ui/material_ui.dart';

/// Font family to use in TextStyles (bundled in this package).
const gameFont = 'packages/mav_ui/Fredoka';

/// Ready-made bright button colors that read well with a dark outline.
abstract final class GameColors {
  static const mint = Color(0xFFA8F0D1);
  static const lime = Color(0xFFD4EE8C);
  static const peach = Color(0xFFFFC98A);
  static const coral = Color(0xFFFF9C9C);
  static const sky = Color(0xFF9FD8FF);
  static const lilac = Color(0xFFCDB4FF);
  static const sun = Color(0xFFFFE27A);
  static const disabled = Color(0xFF8A8FA3);
}

/// Per-app look: outline color, panel color and background gradient.
class GameStyle extends ThemeExtension<GameStyle> {
  const GameStyle({
    this.outline = const Color(0xFF0B0D1A),
    this.panel = const Color(0xFF1A1E38),
    this.backgroundTop = const Color(0xFF262B52),
    this.backgroundBottom = const Color(0xFF10122A),
    this.primary = GameColors.lime,
  });

  /// Thick border and default button text color.
  final Color outline;
  final Color panel;
  final Color backgroundTop;
  final Color backgroundBottom;

  /// Default color for the main call-to-action button.
  final Color primary;

  static GameStyle of(BuildContext context) =>
      Theme.of(context).extension<GameStyle>() ?? const GameStyle();

  @override
  GameStyle copyWith({
    Color? outline,
    Color? panel,
    Color? backgroundTop,
    Color? backgroundBottom,
    Color? primary,
  }) => GameStyle(
    outline: outline ?? this.outline,
    panel: panel ?? this.panel,
    backgroundTop: backgroundTop ?? this.backgroundTop,
    backgroundBottom: backgroundBottom ?? this.backgroundBottom,
    primary: primary ?? this.primary,
  );

  @override
  GameStyle lerp(GameStyle? other, double t) => other == null
      ? this
      : t < .5
      ? this
      : other;
}

/// A dark theme using the Fredoka font and the given [style].
ThemeData buildGameTheme(GameStyle style) {
  final scheme = ColorScheme.fromSeed(
    seedColor: style.primary,
    brightness: Brightness.dark,
  );
  final base = ThemeData(
    colorScheme: scheme,
    brightness: Brightness.dark,
    useMaterial3: true,
    fontFamily: gameFont,
  );
  return base.copyWith(
    scaffoldBackgroundColor: style.backgroundBottom,
    extensions: [style],
    textTheme: base.textTheme.apply(
      fontFamily: gameFont,
      bodyColor: Colors.white,
      displayColor: Colors.white,
    ),
    snackBarTheme: SnackBarThemeData(
      behavior: SnackBarBehavior.floating,
      backgroundColor: style.panel,
      contentTextStyle: const TextStyle(
        fontFamily: gameFont,
        fontWeight: FontWeight.w600,
        color: Colors.white,
        fontSize: 16,
      ),
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(16),
        side: BorderSide(color: style.outline, width: 3),
      ),
    ),
    switchTheme: SwitchThemeData(
      thumbColor: WidgetStatePropertyAll(style.outline),
      trackColor: WidgetStateProperty.resolveWith(
        (s) => s.contains(WidgetState.selected)
            ? style.primary
            : GameColors.disabled,
      ),
      trackOutlineColor: WidgetStatePropertyAll(style.outline),
    ),
  );
}

/// Full-screen vertical gradient using the app's [GameStyle].
class GameBackground extends StatelessWidget {
  const GameBackground({super.key, required this.child});
  final Widget child;

  @override
  Widget build(BuildContext context) {
    final s = GameStyle.of(context);
    return DecoratedBox(
      decoration: BoxDecoration(
        gradient: LinearGradient(
          begin: Alignment.topCenter,
          end: Alignment.bottomCenter,
          colors: [s.backgroundTop, s.backgroundBottom],
        ),
      ),
      child: child,
    );
  }
}
