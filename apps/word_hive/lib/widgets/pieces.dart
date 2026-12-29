import 'dart:math';

import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';

import '../theme.dart';

/// Pointy-top hexagon with slightly rounded corners.
Path hexPath(Offset c, double r) {
  final p = Path();
  Offset corner(int i) => c + Offset(sin(i * pi / 3), -cos(i * pi / 3)) * r;
  for (var i = 0; i < 6; i++) {
    final at = corner(i);
    final from = Offset.lerp(at, corner(i + 5), 0.18)!;
    final to = Offset.lerp(at, corner(i + 1), 0.18)!;
    i == 0 ? p.moveTo(from.dx, from.dy) : p.lineTo(from.dx, from.dy);
    p.quadraticBezierTo(at.dx, at.dy, to.dx, to.dy);
  }
  return p..close();
}

final _letterCache = <(String, int, int), TextPainter>{};

/// Draws a capital [letter] centered on [c].
void paintLetter(
  Canvas canvas,
  String letter,
  Offset c,
  double size,
  Color color,
) {
  // Whole pixels only, so a zooming letter does not flood the cache.
  final key = (letter, size.round(), color.toARGB32());
  if (_letterCache.length > 600) {
    for (final p in _letterCache.values) {
      p.dispose();
    }
    _letterCache.clear();
  }
  final text = _letterCache[key] ??= TextPainter(
    text: TextSpan(
      text: letter.toUpperCase(),
      style: TextStyle(
        fontFamily: gameFont,
        fontWeight: FontWeight.w700,
        fontSize: key.$2.toDouble(),
        height: 1,
        color: color,
      ),
    ),
    textDirection: TextDirection.ltr,
  )..layout();
  text.paint(canvas, c - Offset(text.width / 2, text.height / 2));
}

/// A glossy honeycomb cell with a letter.
void paintHexLetter(
  Canvas canvas,
  String letter,
  Offset c,
  double r, {
  bool lit = false,
}) {
  final stroke = r * 0.13;
  final face = lit ? honeyLight : cream;
  final line = Paint()
    ..color = ink
    ..style = PaintingStyle.stroke
    ..strokeWidth = stroke;
  final lip = hexPath(c + Offset(0, r * 0.13), r);
  canvas
    ..drawPath(lip, Paint()..color = lit ? honeyDeep : honey)
    ..drawPath(lip, line)
    ..drawPath(hexPath(c, r), Paint()..color = face)
    ..drawPath(hexPath(c, r), line)
    ..drawLine(
      c + Offset(-r * 0.28, -r * 0.62),
      c + Offset(r * 0.12, -r * 0.78),
      Paint()
        ..color = Colors.white.withValues(alpha: lit ? 0.75 : 1)
        ..strokeCap = StrokeCap.round
        ..strokeWidth = r * 0.1,
    );
  paintLetter(canvas, letter, c + Offset(0, r * 0.04), r * 1.02, ink);
}

/// One crossword square: an empty comb cell, or an opened letter tile.
void paintTile(
  Canvas canvas,
  Rect rect,
  String? letter, {
  bool marked = false,
}) {
  final s = rect.width;
  final box = RRect.fromRectAndRadius(
    rect.deflate(s * 0.05),
    Radius.circular(s * 0.22),
  );
  final line = Paint()
    ..color = ink
    ..style = PaintingStyle.stroke
    ..strokeWidth = max(1.4, s * 0.06);
  if (letter == null) {
    canvas
      ..drawRRect(
        box,
        Paint()
          ..color = marked ? const Color(0xFFBAE6FD) : const Color(0xE6FFFBEB),
      )
      ..drawRRect(box, line);
    return;
  }
  canvas
    ..drawRRect(box.shift(Offset(0, s * 0.06)), Paint()..color = honeyDeep)
    ..drawRRect(box.shift(Offset(0, s * 0.06)), line)
    ..drawRRect(
      box,
      Paint()
        ..shader = const LinearGradient(
          begin: Alignment.topCenter,
          end: Alignment.bottomCenter,
          colors: [honeyLight, Color(0xFFF59E0B)],
        ).createShader(rect),
    )
    ..drawRRect(box, line)
    ..drawRRect(
      RRect.fromLTRBR(
        box.left + s * 0.14,
        box.top + s * 0.08,
        box.right - s * 0.14,
        box.top + s * 0.17,
        Radius.circular(s * 0.05),
      ),
      Paint()..color = Colors.white.withValues(alpha: 0.5),
    );
  paintLetter(canvas, letter, rect.center + Offset(0, s * 0.03), s * 0.66, ink);
}

/// The Honey Jar, filled to [fill] (0 to 1).
class JarPainter extends CustomPainter {
  JarPainter(this.fill);
  final double fill;

  @override
  void paint(Canvas canvas, Size size) {
    final w = size.width, h = size.height;
    final line = Paint()
      ..color = ink
      ..style = PaintingStyle.stroke
      ..strokeWidth = w * 0.06;
    final body = RRect.fromLTRBR(
      w * 0.08,
      h * 0.24,
      w * 0.92,
      h * 0.94,
      Radius.circular(w * 0.2),
    );
    canvas
      ..drawRRect(body.shift(Offset(0, h * 0.04)), Paint()..color = ink)
      ..drawRRect(body, Paint()..color = const Color(0xFFE0F2FE))
      ..save()
      ..clipRRect(body);
    final top = body.bottom - body.height * fill.clamp(0, 1) * 0.92;
    if (fill > 0) {
      canvas.drawPath(
        Path()
          ..moveTo(0, top)
          ..quadraticBezierTo(w * 0.25, top - h * 0.05, w * 0.5, top)
          ..quadraticBezierTo(w * 0.75, top + h * 0.05, w, top)
          ..lineTo(w, h)
          ..lineTo(0, h)
          ..close(),
        Paint()..color = const Color(0xFFF59E0B),
      );
    }
    final lid = RRect.fromLTRBR(
      w * 0.14,
      h * 0.06,
      w * 0.86,
      h * 0.26,
      Radius.circular(w * 0.08),
    );
    canvas
      ..drawRRect(
        RRect.fromLTRBR(
          w * 0.2,
          h * 0.34,
          w * 0.3,
          h * 0.74,
          Radius.circular(w * 0.05),
        ),
        Paint()..color = Colors.white.withValues(alpha: 0.7),
      )
      ..restore()
      ..drawRRect(body, line)
      ..drawRRect(lid, Paint()..color = const Color(0xFFEF4444))
      ..drawRRect(lid, line);
  }

  @override
  bool shouldRepaint(JarPainter old) => old.fill != fill;
}

/// A [ChunkyIconButton] of any size. The kit's own padding pushes the icon off
/// center below about 62 px, so it is laid out big and scaled down.
class ToolButton extends StatelessWidget {
  const ToolButton({
    super.key,
    required this.icon,
    required this.tooltip,
    required this.onPressed,
    this.color,
    this.badge,
    this.size = 46,
  });

  final IconData icon;
  final String tooltip;
  final VoidCallback? onPressed;
  final Color? color;
  final Widget? badge;
  final double size;

  @override
  Widget build(BuildContext context) => SizedBox(
    width: size,
    height: size * 69 / 64,
    child: FittedBox(
      child: ChunkyIconButton(
        icon: icon,
        size: 64,
        color: color,
        tooltip: tooltip,
        // Larger than the kit's badge text, as everything is scaled down.
        badge: badge == null
            ? null
            : DefaultTextStyle.merge(
                style: const TextStyle(fontSize: 19),
                child: IconTheme.merge(
                  data: const IconThemeData(size: 22),
                  child: badge!,
                ),
              ),
        badgeColor: cream,
        onPressed: onPressed,
      ),
    ),
  );
}

/// Coins the player owns.
class CoinChip extends StatelessWidget {
  const CoinChip(this.coins, {super.key});
  final int coins;

  @override
  Widget build(BuildContext context) => FittedBox(
    fit: BoxFit.scaleDown,
    child: HudChip(
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          const Icon(
            Icons.monetization_on_rounded,
            color: honeyLight,
            size: 22,
          ),
          const SizedBox(width: 6),
          Text('$coins'),
        ],
      ),
    ),
  );
}
