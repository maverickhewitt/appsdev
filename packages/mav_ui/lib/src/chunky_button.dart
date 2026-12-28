import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';

import 'game_style.dart';

/// Chunky 3D game button: thick outline, darker "lip" underneath, and the
/// face sinks into the lip while pressed.
class ChunkyButton extends StatefulWidget {
  const ChunkyButton({
    super.key,
    required this.label,
    this.onPressed,
    this.icon,
    this.trailing,
    this.color,
    this.textColor,
    this.height = 62,
    this.width,
    this.fontSize = 24,
    this.depth = 7,
    this.radius = 24,
    this.haptics = true,
  });

  final String label;
  final VoidCallback? onPressed;
  final IconData? icon;

  /// Extra widget after the label (e.g. a "watch ad" badge).
  final Widget? trailing;
  final Color? color;
  final Color? textColor;
  final double height;

  /// Null = fill available width.
  final double? width;
  final double fontSize;
  final double depth;
  final double radius;
  final bool haptics;

  @override
  State<ChunkyButton> createState() => _ChunkyButtonState();
}

class _ChunkyButtonState extends State<ChunkyButton> {
  bool _down = false;

  void _set(bool v) {
    if (_down != v) setState(() => _down = v);
  }

  @override
  Widget build(BuildContext context) {
    final s = GameStyle.of(context);
    final enabled = widget.onPressed != null;
    final face = enabled ? (widget.color ?? s.primary) : GameColors.disabled;
    final ink = widget.textColor ?? s.outline;
    return _Pressable(
      enabled: enabled,
      down: _down,
      onDown: () => _set(true),
      onUp: () => _set(false),
      onTap: () {
        if (widget.haptics) HapticFeedback.lightImpact();
        widget.onPressed?.call();
      },
      height: widget.height,
      width: widget.width,
      depth: widget.depth,
      radius: widget.radius,
      face: face,
      outline: s.outline,
      padding: const EdgeInsets.symmetric(horizontal: 14),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          if (widget.icon != null) ...[
            Icon(widget.icon, color: ink, size: widget.fontSize * 1.15),
            const SizedBox(width: 8),
          ],
          Flexible(
            child: Text(
              widget.label,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: TextStyle(
                fontFamily: gameFont,
                fontWeight: FontWeight.w700,
                fontSize: widget.fontSize,
                color: ink,
                letterSpacing: 0.5,
              ),
            ),
          ),
          if (widget.trailing != null) ...[
            const SizedBox(width: 8),
            widget.trailing!,
          ],
        ],
      ),
    );
  }
}

/// Square chunky button with an icon and an optional corner badge.
class ChunkyIconButton extends StatefulWidget {
  const ChunkyIconButton({
    super.key,
    required this.icon,
    this.onPressed,
    this.color,
    this.size = 52,
    this.badge,
    this.badgeColor,
    this.tooltip,
  });

  final IconData icon;
  final VoidCallback? onPressed;
  final Color? color;
  final double size;

  /// Small widget shown in the top-right corner (a count or an ad icon).
  final Widget? badge;
  final Color? badgeColor;
  final String? tooltip;

  @override
  State<ChunkyIconButton> createState() => _ChunkyIconButtonState();
}

class _ChunkyIconButtonState extends State<ChunkyIconButton> {
  bool _down = false;

  @override
  Widget build(BuildContext context) {
    final s = GameStyle.of(context);
    final enabled = widget.onPressed != null;
    final face = enabled ? (widget.color ?? s.panel) : GameColors.disabled;
    final onFace = ThemeData.estimateBrightnessForColor(face) == Brightness.dark
        ? Colors.white
        : s.outline;
    Widget button = _Pressable(
      enabled: enabled,
      down: _down,
      onDown: () => setState(() => _down = true),
      onUp: () => setState(() => _down = false),
      onTap: () {
        HapticFeedback.lightImpact();
        widget.onPressed?.call();
      },
      height: widget.size,
      width: widget.size,
      depth: 5,
      radius: widget.size * 0.32,
      face: face,
      outline: s.outline,
      // Side padding would leave a small button too narrow for its icon.
      padding: EdgeInsets.zero,
      child: Icon(widget.icon, color: onFace, size: widget.size * 0.55),
    );
    if (widget.badge != null) {
      button = Stack(
        clipBehavior: Clip.none,
        children: [
          button,
          Positioned(
            right: -8,
            top: -8,
            child: Container(
              constraints: const BoxConstraints(minWidth: 26, minHeight: 26),
              padding: const EdgeInsets.symmetric(horizontal: 5),
              alignment: Alignment.center,
              decoration: BoxDecoration(
                color: widget.badgeColor ?? GameColors.sun,
                borderRadius: BorderRadius.circular(13),
                border: Border.all(color: s.outline, width: 2.5),
              ),
              child: DefaultTextStyle.merge(
                style: TextStyle(
                  fontFamily: gameFont,
                  fontWeight: FontWeight.w700,
                  fontSize: 14,
                  color: s.outline,
                ),
                child: IconTheme.merge(
                  data: IconThemeData(color: s.outline, size: 16),
                  child: widget.badge!,
                ),
              ),
            ),
          ),
        ],
      );
    }
    if (widget.tooltip != null) {
      button = Tooltip(message: widget.tooltip!, child: button);
    }
    return button;
  }
}

/// Shared press mechanics + drawing for chunky buttons.
class _Pressable extends StatelessWidget {
  const _Pressable({
    required this.enabled,
    required this.down,
    required this.onDown,
    required this.onUp,
    required this.onTap,
    required this.height,
    required this.width,
    required this.depth,
    required this.radius,
    required this.face,
    required this.outline,
    required this.padding,
    required this.child,
  });

  final bool enabled;
  final bool down;
  final VoidCallback onDown;
  final VoidCallback onUp;
  final VoidCallback onTap;
  final double height;
  final double? width;
  final double depth;
  final double radius;
  final Color face;
  final Color outline;

  /// Space around [child] inside the face.
  final EdgeInsets padding;
  final Widget child;

  @override
  Widget build(BuildContext context) {
    final lip = Color.lerp(face, Colors.black, 0.35)!;
    final darkFace =
        ThemeData.estimateBrightnessForColor(face) == Brightness.dark;
    final border = Border.all(color: outline, width: 3.5);
    final sink = down ? depth - 1 : 0.0;
    return Semantics(
      button: true,
      enabled: enabled,
      child: GestureDetector(
        onTapDown: enabled ? (_) => onDown() : null,
        onTapUp: enabled ? (_) => onUp() : null,
        onTapCancel: enabled ? onUp : null,
        onTap: enabled ? onTap : null,
        child: SizedBox(
          height: height + depth,
          width: width,
          child: Stack(
            children: [
              // Lip
              Positioned.fill(
                top: depth,
                child: DecoratedBox(
                  decoration: BoxDecoration(
                    color: lip,
                    borderRadius: BorderRadius.circular(radius),
                    border: border,
                  ),
                ),
              ),
              // Face
              AnimatedPositioned(
                duration: const Duration(milliseconds: 60),
                left: 0,
                right: 0,
                top: sink,
                height: height,
                child: DecoratedBox(
                  decoration: BoxDecoration(
                    color: face,
                    borderRadius: BorderRadius.circular(radius),
                    border: border,
                  ),
                  child: Stack(
                    children: [
                      // Glossy highlight strip
                      Positioned(
                        left: radius * 0.6,
                        right: radius * 0.6,
                        top: height * 0.12,
                        height: height * 0.16,
                        child: DecoratedBox(
                          decoration: BoxDecoration(
                            color: Colors.white.withValues(
                              alpha: darkFace ? 0.08 : 0.35,
                            ),
                            borderRadius: BorderRadius.circular(height),
                          ),
                        ),
                      ),
                      Center(
                        child: Padding(padding: padding, child: child),
                      ),
                    ],
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
