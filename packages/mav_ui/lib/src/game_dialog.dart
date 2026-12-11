import 'package:material_ui/material_ui.dart';

import 'game_panel.dart';
import 'game_style.dart';
import 'outlined_text.dart';

/// Shows a game-style popup: big icon, outlined title, message, buttons.
///
/// Build buttons with [ChunkyButton]; pop with `Navigator.of(ctx).pop(value)`.
Future<T?> showGameDialog<T>({
  required BuildContext context,
  required String title,
  String? message,
  IconData? icon,
  Color iconColor = GameColors.sun,
  Color? titleColor,
  bool dismissible = false,
  required List<Widget> Function(BuildContext ctx) actions,
}) {
  return showGeneralDialog<T>(
    context: context,
    barrierDismissible: dismissible,
    barrierLabel: title,
    barrierColor: Colors.black.withValues(alpha: 0.6),
    transitionDuration: const Duration(milliseconds: 260),
    pageBuilder: (ctx, _, _) => SafeArea(
      child: Center(
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 28),
          child: Material(
            type: MaterialType.transparency,
            child: GamePanel(
              padding: const EdgeInsets.fromLTRB(22, 22, 22, 18),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  if (icon != null)
                    Icon(
                      icon,
                      size: 80,
                      color: iconColor,
                      shadows: [
                        Shadow(
                          color: GameStyle.of(ctx).outline,
                          offset: const Offset(0, 5),
                        ),
                      ],
                    ),
                  const SizedBox(height: 6),
                  OutlinedText(
                    title,
                    size: 32,
                    color: titleColor ?? Colors.white,
                  ),
                  if (message != null) ...[
                    const SizedBox(height: 10),
                    Text(
                      message,
                      textAlign: TextAlign.center,
                      style: const TextStyle(
                        fontFamily: gameFont,
                        fontWeight: FontWeight.w600,
                        fontSize: 18,
                        color: Colors.white70,
                      ),
                    ),
                  ],
                  const SizedBox(height: 20),
                  for (final a in actions(ctx)) ...[
                    a,
                    const SizedBox(height: 10),
                  ],
                ],
              ),
            ),
          ),
        ),
      ),
    ),
    transitionBuilder: (ctx, anim, _, child) => ScaleTransition(
      scale: CurvedAnimation(parent: anim, curve: Curves.easeOutBack),
      child: FadeTransition(opacity: anim, child: child),
    ),
  );
}
