import 'dart:math';

import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';

import 'klondike.dart';

const cardRed = Color(0xFFD7263D);
const cardBlack = Color(0xFF1B2440);
const _rankText = [
  'A',
  '2',
  '3',
  '4',
  '5',
  '6',
  '7',
  '8',
  '9',
  '10',
  'J',
  'Q',
  'K',
];

/// Suit shapes drawn as paths (no font glyphs needed).
Path suitPath(int suit, Offset c, double s) {
  final p = Path();
  final h = s / 2;
  switch (suit) {
    case 1: // heart
      p.moveTo(c.dx, c.dy + h * 0.9);
      p.cubicTo(
        c.dx - h * 1.25,
        c.dy + h * 0.05,
        c.dx - h * 0.85,
        c.dy - h * 1.05,
        c.dx,
        c.dy - h * 0.35,
      );
      p.cubicTo(
        c.dx + h * 0.85,
        c.dy - h * 1.05,
        c.dx + h * 1.25,
        c.dy + h * 0.05,
        c.dx,
        c.dy + h * 0.9,
      );
    case 2: // diamond
      p.moveTo(c.dx, c.dy - h);
      p.quadraticBezierTo(
        c.dx + h * 0.35,
        c.dy - h * 0.35,
        c.dx + h * 0.78,
        c.dy,
      );
      p.quadraticBezierTo(c.dx + h * 0.35, c.dy + h * 0.35, c.dx, c.dy + h);
      p.quadraticBezierTo(
        c.dx - h * 0.35,
        c.dy + h * 0.35,
        c.dx - h * 0.78,
        c.dy,
      );
      p.quadraticBezierTo(c.dx - h * 0.35, c.dy - h * 0.35, c.dx, c.dy - h);
    case 0: // spade
      p.moveTo(c.dx, c.dy - h);
      p.cubicTo(
        c.dx + h * 1.3,
        c.dy - h * 0.1,
        c.dx + h * 0.75,
        c.dy + h * 0.85,
        c.dx + h * 0.05,
        c.dy + h * 0.3,
      );
      p.lineTo(c.dx + h * 0.35, c.dy + h);
      p.lineTo(c.dx - h * 0.35, c.dy + h);
      p.lineTo(c.dx - h * 0.05, c.dy + h * 0.3);
      p.cubicTo(
        c.dx - h * 0.75,
        c.dy + h * 0.85,
        c.dx - h * 1.3,
        c.dy - h * 0.1,
        c.dx,
        c.dy - h,
      );
    default: // club
      final r = h * 0.42;
      p.addOval(Rect.fromCircle(center: c + Offset(0, -h * 0.45), radius: r));
      p.addOval(
        Rect.fromCircle(center: c + Offset(-h * 0.48, h * 0.12), radius: r),
      );
      p.addOval(
        Rect.fromCircle(center: c + Offset(h * 0.48, h * 0.12), radius: r),
      );
      p.moveTo(c.dx + h * 0.08, c.dy);
      p.lineTo(c.dx + h * 0.35, c.dy + h);
      p.lineTo(c.dx - h * 0.35, c.dy + h);
      p.lineTo(c.dx - h * 0.08, c.dy);
      p.close();
  }
  return p;
}

final _textCache = <String, TextPainter>{};

TextPainter _label(String t, double size, Color color) {
  final key = '$t|${size.toStringAsFixed(1)}|${color.toARGB32()}';
  return _textCache.putIfAbsent(key, () {
    if (_textCache.length > 400) _textCache.clear();
    return TextPainter(
      text: TextSpan(
        text: t,
        style: TextStyle(
          fontFamily: gameFont,
          fontWeight: FontWeight.w700,
          fontSize: size,
          color: color,
          height: 1,
          letterSpacing: -0.5,
        ),
      ),
      textDirection: TextDirection.ltr,
    )..layout();
  });
}

/// Draws one card (face or back) into [r].
void paintCard(
  Canvas canvas,
  Rect r,
  int card, {
  required bool faceUp,
  required Color outline,
  required Color back,
  bool highlight = false,
}) {
  final w = r.width;
  final rr = RRect.fromRectAndRadius(r, Radius.circular(w * 0.12));
  final stroke = max(1.5, w * 0.035);
  canvas.drawRRect(
    rr.shift(Offset(0, w * 0.05)),
    Paint()..color = outline.withValues(alpha: 0.55),
  );
  if (!faceUp) {
    canvas.drawRRect(rr, Paint()..color = back);
    final inner = rr.deflate(w * 0.09);
    canvas.drawRRect(
      inner,
      Paint()
        ..style = PaintingStyle.stroke
        ..strokeWidth = max(1.0, w * 0.03)
        ..color = Colors.white.withValues(alpha: 0.55),
    );
    // Little diamond pattern.
    canvas.save();
    canvas.clipRRect(inner);
    final dot = Paint()..color = Colors.white.withValues(alpha: 0.16);
    final step = w * 0.2;
    for (var y = r.top; y < r.bottom; y += step) {
      for (var x = r.left; x < r.right; x += step) {
        final o = ((y - r.top) / step).round().isOdd ? step / 2 : 0;
        canvas.drawPath(suitPath(2, Offset(x + o, y), step * 0.45), dot);
      }
    }
    canvas.restore();
  } else {
    canvas.drawRRect(rr, Paint()..color = Colors.white);
    final color = isRed(card) ? cardRed : cardBlack;
    final rank = rankOf(card), suit = suitOf(card);
    final t = _label(
      _rankText[rank - 1],
      w * (rank == 10 ? 0.34 : 0.38),
      color,
    );
    t.paint(canvas, r.topLeft + Offset(w * 0.08, w * 0.08));
    canvas.drawPath(
      suitPath(suit, r.topLeft + Offset(w * 0.78, w * 0.24), w * 0.3),
      Paint()..color = color,
    );
    if (rank > 10) {
      final big = _label(
        _rankText[rank - 1],
        w * 0.62,
        color.withValues(alpha: 0.9),
      );
      big.paint(
        canvas,
        r.center + Offset(-big.width / 2, -big.height / 2 + w * 0.22),
      );
    } else {
      canvas.drawPath(
        suitPath(suit, r.center + Offset(0, w * 0.24), w * 0.62),
        Paint()..color = color,
      );
    }
  }
  canvas.drawRRect(
    rr,
    Paint()
      ..style = PaintingStyle.stroke
      ..strokeWidth = stroke
      ..color = highlight ? GameColors.sun : outline,
  );
  if (highlight) {
    canvas.drawRRect(
      rr.inflate(stroke),
      Paint()
        ..style = PaintingStyle.stroke
        ..strokeWidth = stroke * 1.5
        ..color = GameColors.sun,
    );
  }
}

/// An empty pile slot.
void paintSlot(Canvas canvas, Rect r, {String? label, int? suit}) {
  final w = r.width;
  final rr = RRect.fromRectAndRadius(r, Radius.circular(w * 0.12));
  canvas.drawRRect(rr, Paint()..color = Colors.black.withValues(alpha: 0.18));
  canvas.drawRRect(
    rr,
    Paint()
      ..style = PaintingStyle.stroke
      ..strokeWidth = max(1.5, w * 0.03)
      ..color = Colors.white.withValues(alpha: 0.3),
  );
  if (suit != null) {
    canvas.drawPath(
      suitPath(suit, r.center, w * 0.45),
      Paint()..color = Colors.white.withValues(alpha: 0.25),
    );
  }
  if (label != null) {
    final t = _label(label, w * 0.4, Colors.white.withValues(alpha: 0.35));
    t.paint(canvas, r.center - Offset(t.width / 2, t.height / 2));
  }
}
