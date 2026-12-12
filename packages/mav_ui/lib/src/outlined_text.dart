import 'package:material_ui/material_ui.dart';

import 'game_style.dart';

/// Sticker-style text: colored fill, thick dark outline and a drop "lip".
class OutlinedText extends StatelessWidget {
  const OutlinedText(
    this.text, {
    super.key,
    this.size = 32,
    this.color = Colors.white,
    this.outlineColor,
    this.strokeWidth,
    this.depth,
    this.textAlign = TextAlign.center,
    this.letterSpacing = 0.5,
  });

  final String text;
  final double size;
  final Color color;
  final Color? outlineColor;
  final double? strokeWidth;
  final double? depth;
  final TextAlign textAlign;
  final double letterSpacing;

  @override
  Widget build(BuildContext context) {
    final outline = outlineColor ?? GameStyle.of(context).outline;
    final stroke = strokeWidth ?? (size * 0.16).clamp(3.0, 14.0);
    final drop = depth ?? (size * 0.07).clamp(2.0, 8.0);
    TextStyle style(Paint? fg, Color? c) => TextStyle(
      fontFamily: gameFont,
      fontWeight: FontWeight.w700,
      fontSize: size,
      height: 1.1,
      letterSpacing: letterSpacing,
      foreground: fg,
      color: fg == null ? c : null,
    );
    Paint strokePaint() => Paint()
      ..style = PaintingStyle.stroke
      ..strokeWidth = stroke
      ..strokeJoin = StrokeJoin.round
      ..color = outline;
    return Stack(
      children: [
        Transform.translate(
          offset: Offset(0, drop),
          child: Text(
            text,
            textAlign: textAlign,
            style: style(strokePaint(), null),
          ),
        ),
        Text(text, textAlign: textAlign, style: style(strokePaint(), null)),
        Text(text, textAlign: textAlign, style: style(null, color)),
      ],
    );
  }
}
