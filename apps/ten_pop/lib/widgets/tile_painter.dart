import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';

import '../theme.dart';

final _digits = <(int, int, Color), TextPainter>{};

/// Digits are laid out once per size and color; a board repaints often.
TextPainter _digitText(int digit, double size, Color color) {
  final key = (digit, (size * 4).round(), color);
  if (_digits.length > 200) _digits.clear();
  return _digits[key] ??= TextPainter(
    text: TextSpan(
      text: '$digit',
      style: TextStyle(
        fontFamily: gameFont,
        fontWeight: FontWeight.w700,
        fontSize: key.$2 / 4,
        height: 1,
        color: color,
      ),
    ),
    textDirection: TextDirection.ltr,
  )..layout();
}

void paintDigit(
  Canvas canvas,
  Offset center,
  int digit,
  double size,
  Color color,
) {
  final text = _digitText(digit, size, color);
  text.paint(canvas, center - text.size.center(Offset.zero));
}

/// One number tile in a [side] sized cell around [center].
void paintTile(
  Canvas canvas,
  Offset center,
  double side,
  int digit, {
  required bool colored,
  bool selected = false,
  double scale = 1,
}) {
  if (scale <= 0) return;
  final s = side * scale;
  final lip = s * .08;
  final face = Rect.fromCenter(
    center: center - Offset(0, lip / 2),
    width: s * .9,
    height: s * .9 - lip,
  );
  final radius = Radius.circular(s * .22);
  final color = selected
      ? AppColors.ink
      : colored
      ? AppColors.digit(digit)
      : AppColors.plainTile;
  final stroke = Paint()
    ..style = PaintingStyle.stroke
    ..strokeWidth = s * .055
    ..color = AppColors.ink;
  final under = RRect.fromRectAndRadius(face.shift(Offset(0, lip)), radius);
  final top = RRect.fromRectAndRadius(face, radius);
  canvas
    ..drawRRect(under, Paint()..color = Color.lerp(color, AppColors.ink, .4)!)
    ..drawRRect(under, stroke)
    ..drawRRect(top, Paint()..color = color)
    ..drawRRect(top, stroke);
  // Gloss
  canvas.drawRRect(
    RRect.fromLTRBR(
      face.left + s * .14,
      face.top + s * .07,
      face.right - s * .14,
      face.top + s * .16,
      Radius.circular(s),
    ),
    Paint()..color = Colors.white.withValues(alpha: selected ? .25 : .6),
  );
  paintDigit(
    canvas,
    face.center + Offset(0, s * .03),
    digit,
    s * .62,
    selected ? Colors.white : AppColors.ink,
  );
}

/// A single tile as a widget (help, logo).
class NumberTile extends StatelessWidget {
  const NumberTile(this.digit, {super.key, this.size = 40, this.faded = false});
  final int digit;
  final double size;

  /// Drawn like a cleared cell.
  final bool faded;

  @override
  Widget build(BuildContext context) =>
      CustomPaint(size: Size.square(size), painter: _TilePainter(digit, faded));
}

class _TilePainter extends CustomPainter {
  _TilePainter(this.digit, this.faded);
  final int digit;
  final bool faded;

  @override
  void paint(Canvas canvas, Size size) {
    final center = size.center(Offset.zero);
    if (faded) {
      paintDigit(canvas, center, digit, size.width * .5, Colors.white38);
    } else {
      paintTile(canvas, center, size.width, digit, colored: true);
    }
  }

  @override
  bool shouldRepaint(_TilePainter old) =>
      old.digit != digit || old.faded != faded;
}

/// Two tiles that make ten on a star burst: the logo and the launcher icon.
class LogoArt extends StatelessWidget {
  const LogoArt({super.key, this.size = 150});
  final double size;

  @override
  Widget build(BuildContext context) =>
      CustomPaint(size: Size.square(size), painter: _LogoPainter());
}

class _LogoPainter extends CustomPainter {
  @override
  void paint(Canvas canvas, Size size) {
    final k = size.width / 100;
    canvas.save();
    canvas.scale(k);
    final burst = Path();
    for (var i = 0; i < 24; i++) {
      final p =
          const Offset(50, 48) +
          Offset.fromDirection(i * 3.14159265 / 12 + .13, i.isEven ? 48 : 35);
      i == 0 ? burst.moveTo(p.dx, p.dy) : burst.lineTo(p.dx, p.dy);
    }
    burst.close();
    final stroke = Paint()
      ..style = PaintingStyle.stroke
      ..strokeWidth = 4
      ..strokeJoin = StrokeJoin.round
      ..color = AppColors.ink;
    canvas
      ..drawPath(
        burst.shift(const Offset(0, 4)),
        Paint()..color = AppColors.ink,
      )
      ..drawPath(burst.shift(const Offset(0, 4)), stroke)
      ..drawPath(burst, Paint()..color = AppColors.card)
      ..drawPath(burst, stroke);
    void tile(Offset at, double turn, int digit) {
      canvas
        ..save()
        ..translate(at.dx, at.dy)
        ..rotate(turn);
      paintTile(canvas, Offset.zero, 52, digit, colored: true);
      canvas.restore();
    }

    tile(const Offset(31, 37), -.14, 3);
    tile(const Offset(68, 62), .14, 7);
    canvas.restore();
  }

  @override
  bool shouldRepaint(_LogoPainter old) => false;
}
