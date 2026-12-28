import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';

/// A [ChunkyIconButton] of any size, with an optional caption. Below about
/// 62 px the kit's own padding pushes the icon off center, so it is laid out
/// big and scaled down.
class ToolButton extends StatelessWidget {
  const ToolButton({
    super.key,
    required this.icon,
    required this.tooltip,
    required this.onPressed,
    this.color,
    this.badge,
    this.size = 46,
    this.caption,
  });

  final IconData icon;
  final String tooltip;
  final VoidCallback? onPressed;
  final Color? color;
  final Widget? badge;
  final double size;
  final String? caption;

  static const _full = 64.0;

  @override
  Widget build(BuildContext context) {
    final button = SizedBox(
      width: size,
      height: size * (_full + 5) / _full,
      child: FittedBox(
        child: ChunkyIconButton(
          icon: icon,
          size: _full,
          color: color,
          tooltip: tooltip,
          badge: badge,
          onPressed: onPressed,
        ),
      ),
    );
    if (caption == null) return button;
    return Column(
      mainAxisSize: MainAxisSize.min,
      children: [
        button,
        const SizedBox(height: 3),
        SizedBox(
          width: size * 1.5,
          height: 20,
          child: FittedBox(
            fit: BoxFit.scaleDown,
            child: Text(
              caption!,
              style: TextStyle(
                fontSize: 16,
                fontWeight: FontWeight.w700,
                color: GameStyle.of(context).outline,
              ),
            ),
          ),
        ),
      ],
    );
  }
}
