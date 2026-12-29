import 'dart:math' as math;
import 'dart:ui' as ui;

import 'package:material_ui/material_ui.dart';

import '../game/hex_grid.dart';
import '../theme.dart';

/// Draws bubbles, stars and power bubbles in any size.
abstract final class BubbleArt {
  static Color colorOf(int kind) => Kind.isColor(kind)
      ? bubbleColors[kind - 1]
      : kind == Kind.star
      ? const Color(0xFFFFE27A)
      : kind == Kind.rainbow
      ? Colors.white
      : const Color(0xFFFF6A2B);

  static final _outline = Paint()..color = ink;
  static final _fill = Paint();
  static final _gloss = Paint()..color = Colors.white.withValues(alpha: 0.75);
  static final _line = Paint()
    ..style = PaintingStyle.stroke
    ..strokeJoin = StrokeJoin.round
    ..strokeCap = StrokeCap.round;

  static Color _shade(Color c, double t) => Color.lerp(c, Colors.black, t)!;
  static Color _tint(Color c, double t) => Color.lerp(c, Colors.white, t)!;

  // Mixed once; this runs for every bubble of every frame.
  static final _lips = [for (final c in bubbleColors) _shade(c, 0.28)];
  static final _tops = [for (final c in bubbleColors) _tint(c, 0.28)];
  static final _marks = [for (final c in bubbleColors) _shade(c, 0.45)];

  /// Paints [kind] around [center]. [radius] is half the distance between two
  /// touching bubbles, so neighbours share one outline.
  static void paint(
    Canvas canvas,
    Offset center,
    double radius,
    int kind, {
    bool shapes = true,
  }) {
    canvas.save();
    canvas.translate(center.dx, center.dy);
    canvas.scale(radius);
    canvas.drawCircle(Offset.zero, 1.02, _outline);
    if (Kind.isColor(kind)) {
      final i = kind - 1;
      canvas.drawCircle(Offset.zero, 0.87, _fill..color = _lips[i]);
      canvas.drawOval(
        const Rect.fromLTRB(-0.86, -0.87, 0.86, 0.66),
        _fill..color = bubbleColors[i],
      );
      canvas.drawOval(
        const Rect.fromLTRB(-0.68, -0.8, 0.68, 0.1),
        _fill..color = _tops[i],
      );
      if (shapes) {
        canvas.drawPath(_shapes[i], _fill..color = _marks[i]);
      }
    } else if (kind == Kind.star) {
      canvas.drawCircle(Offset.zero, 0.87, _fill..color = lagoon);
      canvas.drawOval(
        const Rect.fromLTRB(-0.86, -0.87, 0.86, 0.66),
        _fill..color = const Color(0xFFD5F8FF),
      );
      _outlined(canvas, _star, const Color(0xFFFFC21F));
    } else if (kind == Kind.rainbow) {
      const box = Rect.fromLTRB(-0.87, -0.87, 0.87, 0.87);
      for (var i = 0; i < 6; i++) {
        canvas.drawArc(
          box,
          i * math.pi / 3 - math.pi / 2,
          math.pi / 3 + 0.02,
          true,
          _fill..color = bubbleColors[const [0, 5, 2, 3, 1, 4][i]],
        );
      }
      canvas.drawCircle(Offset.zero, 0.3, _outline);
      canvas.drawCircle(Offset.zero, 0.19, _fill..color = Colors.white);
    } else {
      canvas.drawCircle(
        Offset.zero,
        0.87,
        _fill..color = const Color(0xFFB01E2E),
      );
      canvas.drawOval(
        const Rect.fromLTRB(-0.86, -0.87, 0.86, 0.66),
        _fill..color = const Color(0xFFF23D3D),
      );
      _outlined(canvas, _flame, const Color(0xFFFFB01F));
      canvas.drawPath(_flameCore, _fill..color = const Color(0xFFFFF1A8));
    }
    canvas.save();
    canvas.rotate(-0.7);
    canvas.drawOval(const Rect.fromLTRB(-0.28, -0.76, 0.28, -0.52), _gloss);
    canvas.restore();
    canvas.restore();
  }

  static void _outlined(Canvas canvas, Path path, Color color) {
    canvas.drawPath(
      path,
      _line
        ..color = ink
        ..strokeWidth = 0.18,
    );
    canvas.drawPath(path, _fill..color = color);
  }

  static Path _polygon(int corners, double r, double inner, double turn) {
    final path = Path();
    final n = inner > 0 ? corners * 2 : corners;
    for (var i = 0; i < n; i++) {
      final a = turn + i * 2 * math.pi / n;
      final d = inner > 0 && i.isOdd ? inner : r;
      final p = Offset(math.cos(a) * d, math.sin(a) * d);
      i == 0 ? path.moveTo(p.dx, p.dy) : path.lineTo(p.dx, p.dy);
    }
    return path..close();
  }

  static final _star = _polygon(5, 0.62, 0.3, -math.pi / 2);
  static final _flame = Path()
    ..moveTo(0.05, -0.68)
    ..cubicTo(0.15, -0.3, 0.55, -0.15, 0.5, 0.25)
    ..cubicTo(0.45, 0.72, -0.45, 0.72, -0.5, 0.25)
    ..cubicTo(-0.52, 0.0, -0.35, -0.15, -0.28, -0.32)
    ..cubicTo(-0.2, -0.15, -0.1, -0.15, -0.08, -0.2)
    ..cubicTo(0.02, -0.35, 0.0, -0.5, 0.05, -0.68)
    ..close();
  static final _flameCore = Path()
    ..moveTo(0.02, -0.08)
    ..cubicTo(0.25, 0.12, 0.28, 0.48, 0, 0.5)
    ..cubicTo(-0.28, 0.48, -0.2, 0.15, 0.02, -0.08)
    ..close();

  static final _shapes = <Path>[
    // Heart
    Path()
      ..moveTo(0, 0.42)
      ..cubicTo(-0.75, -0.05, -0.42, -0.55, 0, -0.18)
      ..cubicTo(0.42, -0.55, 0.75, -0.05, 0, 0.42)
      ..close(),
    // Drop
    Path()
      ..moveTo(0, -0.46)
      ..cubicTo(0.18, -0.12, 0.36, 0.02, 0.34, 0.2)
      ..cubicTo(0.3, 0.52, -0.3, 0.52, -0.34, 0.2)
      ..cubicTo(-0.36, 0.02, -0.18, -0.12, 0, -0.46)
      ..close(),
    // Sun
    _polygon(8, 0.46, 0.26, 0),
    // Triangle
    _polygon(3, 0.46, 0, -math.pi / 2).shift(const Offset(0, 0.06)),
    // Moon
    Path.combine(
      PathOperation.difference,
      Path()..addOval(Rect.fromCircle(center: Offset.zero, radius: 0.42)),
      Path()..addOval(
        Rect.fromCircle(center: const Offset(0.24, -0.12), radius: 0.36),
      ),
    ),
    // Square
    Path()..addRRect(
      RRect.fromRectAndRadius(
        const Rect.fromLTRB(-0.33, -0.33, 0.33, 0.33),
        const Radius.circular(0.08),
      ),
    ),
  ];
}

/// One bubble as a widget.
class BubbleIcon extends StatelessWidget {
  const BubbleIcon(this.kind, {super.key, this.size = 32});
  final int kind;
  final double size;

  @override
  Widget build(BuildContext context) =>
      CustomPaint(size: Size.square(size), painter: _IconPainter(kind));
}

class _IconPainter extends CustomPainter {
  const _IconPainter(this.kind);
  final int kind;

  @override
  void paint(Canvas canvas, Size size) => BubbleArt.paint(
    canvas,
    size.center(Offset.zero),
    size.shortestSide / 2.1,
    kind,
  );

  @override
  bool shouldRepaint(_IconPainter old) => old.kind != kind;
}

/// A hanging bunch of bubbles from [HexGrid.encode] text, scaled to fit.
class BubbleBunch extends StatelessWidget {
  const BubbleBunch(this.board, {super.key});
  final String board;

  @override
  Widget build(BuildContext context) => CustomPaint(
    size: Size.infinite,
    painter: _BunchPainter(HexGrid.decode(board), board),
  );
}

class _BunchPainter extends CustomPainter {
  _BunchPainter(this.grid, this.board);
  final HexGrid grid;
  final String board;

  @override
  void paint(Canvas canvas, Size size) {
    final used = [
      for (var i = 0; i < grid.cells.length; i++)
        if (grid.cells[i] != Kind.empty) i,
    ];
    if (used.isEmpty) return;
    final box = used
        .map(
          (i) => Rect.fromCircle(
            center: Offset(grid.x(i), grid.y(i)),
            radius: 1.05,
          ),
        )
        .reduce((a, b) => a.expandToInclude(b));
    final scale = math.min(size.width / box.width, size.height / box.height);
    final shift = size.center(Offset.zero) - box.center * scale;
    for (final i in used) {
      BubbleArt.paint(
        canvas,
        Offset(grid.x(i), grid.y(i)) * scale + shift,
        scale,
        grid.cells[i],
      );
    }
  }

  @override
  bool shouldRepaint(_BunchPainter old) => old.board != board;
}

/// Sticker text on a canvas, for score popups and banners.
class CanvasLabel {
  CanvasLabel(String text, double size, Color color)
    : _back = _painter(
        text,
        size,
        Paint()
          ..style = PaintingStyle.stroke
          ..strokeJoin = StrokeJoin.round
          ..strokeWidth = size * 0.22
          ..color = ink,
      ),
      _front = _painter(text, size, Paint()..color = color);

  final TextPainter _back;
  final TextPainter _front;
  double get width => _front.width;

  static TextPainter _painter(String text, double size, Paint paint) =>
      TextPainter(
        text: TextSpan(
          text: text,
          style: TextStyle(
            fontFamily: 'packages/mav_ui/Fredoka',
            fontVariations: const [ui.FontVariation('wght', 700)],
            fontWeight: FontWeight.w700,
            fontSize: size,
            height: 1.1,
            foreground: paint,
          ),
        ),
        textDirection: TextDirection.ltr,
      )..layout();

  /// Paints centered on [center], pushed inside 0..[maxX].
  void paint(Canvas canvas, Offset center, double scale, double maxX) {
    final half = width * scale / 2 + 6;
    final x = 2 * half >= maxX
        ? maxX / 2
        : center.dx.clamp(half, maxX - half).toDouble();
    canvas.save();
    canvas.translate(x, center.dy);
    canvas.scale(scale);
    final at = Offset(-width / 2, -_front.height / 2);
    _back.paint(canvas, at + const Offset(0, 2));
    _back.paint(canvas, at);
    _front.paint(canvas, at);
    canvas.restore();
  }

  void dispose() {
    _back.dispose();
    _front.dispose();
  }
}
