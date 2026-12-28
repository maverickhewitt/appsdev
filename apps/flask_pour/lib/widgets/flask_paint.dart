import 'dart:math';

import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';

import '../game/levels.dart';
import '../theme.dart';

/// Shared drawing code for flasks. All sizes follow from the flask width.
class FlaskPaint {
  FlaskPaint(this.w, {this.symbols = false});

  final double w;

  /// Draws a different symbol on every color.
  final bool symbols;

  static const heightFactor = 3.75;
  double get h => w * heightFactor;

  double get _wall => max(2, w * 0.07);
  double get _inner => w - 2 * _wall;
  double get _innerH => h - _wall;

  /// Height of the liquid for [layers], which may be a fraction. The bottom
  /// layer gets a bit extra because the round bottom cuts some of it off.
  double level(double layers) =>
      layers <= 0 ? 0 : layers * w * 0.81 + w * 0.12 * min(1, layers);

  /// Tilt at which [layers] of liquid just reach the lip.
  double pourAngle(double layers) {
    final v = max(level(layers), _innerH * 0.03) / _innerH;
    final slope = v >= 0.5
        ? 2 * _innerH * (1 - v) / _inner
        : _innerH / (2 * v * _inner);
    return min(atan(slope), 1.5);
  }

  Path _glass(double inset) {
    final r = Radius.circular(max(1, w * 0.48 - inset));
    return Path()..addRRect(
      RRect.fromRectAndCorners(
        Rect.fromLTRB(inset, 0, w - inset, h - inset),
        bottomLeft: r,
        bottomRight: r,
      ),
    );
  }

  static Paint _fill(Color c) => Paint()..color = c;
  static Paint _stroke(Color c, double width) => Paint()
    ..color = c
    ..style = PaintingStyle.stroke
    ..strokeWidth = width
    ..strokeJoin = StrokeJoin.round
    ..strokeCap = StrokeCap.round;

  /// Paints a flask with its top left corner at the canvas origin.
  ///
  /// [layers] may exceed [amount] while liquid is pouring in or out: only the
  /// part below [amount] shows. [tilt] is the rotation the canvas already has;
  /// the liquid stays level with the ground. [inside] draws between the liquid
  /// and the front of the glass. [reveal] fades layers from [hidden] up to
  /// [revealFrom] from "?" to their color.
  void paint(
    Canvas canvas,
    List<int> layers, {
    double? amount,
    int hidden = 0,
    int revealFrom = 0,
    double reveal = 1,
    double tilt = 0,
    double wave = 0,
    double phase = 0,
    double cork = 0,
    void Function(Canvas canvas)? inside,
  }) {
    final total = amount ?? layers.length.toDouble();
    final body = _glass(0);
    canvas
      ..drawPath(
        body.shift(Offset(0, w * 0.09)),
        _fill(ink.withValues(alpha: 0.28)),
      )
      ..drawPath(body, _fill(const Color(0xCCF3FCFF)))
      ..save()
      ..clipPath(_glass(_wall));
    for (var i = 0; i < layers.length && i < total; i++) {
      final color = liquid(layers[i]);
      final fade = i < hidden
          ? 0.0
          : i < revealFrom
          ? reveal
          : 1.0;
      final top = min(total, i + 1.0);
      // Same-colored neighbors look like one body of liquid.
      final joined =
          i > 0 && layers[i - 1] == layers[i] && fade == 1 && i - 1 >= hidden;
      final shown = Color.lerp(_mystery, color, fade)!;
      if (tilt == 0) {
        _layer(
          canvas,
          shown,
          level(i.toDouble()),
          level(top),
          surface: top == total,
          line: i > 0 && !joined,
          wave: top == total ? wave : 0,
          phase: phase,
        );
        if (top == i + 1.0) {
          final center = Offset(
            w / 2,
            h - _wall - (level(i.toDouble()) + level(top)) / 2 - w * 0.02,
          );
          if (fade < 1) _question(canvas, center, 1 - fade);
          if (symbols && fade > 0) {
            _symbol(canvas, layers[i], center, w * 0.21, fade);
          }
        }
      } else {
        _tilted(
          canvas,
          shown,
          level(i.toDouble()),
          level(top),
          tilt,
          line: i > 0 && !joined,
        );
      }
    }
    inside?.call(canvas);
    canvas.restore();
    // Shine on the glass.
    final shine = _stroke(Colors.white.withValues(alpha: 0.6), w * 0.085);
    canvas
      ..drawLine(
        Offset(w * 0.24, w * 0.55),
        Offset(w * 0.24, h - w * 0.75),
        shine,
      )
      ..drawLine(Offset(w * 0.24, w * 0.3), Offset(w * 0.24, w * 0.33), shine)
      ..drawPath(body, _stroke(ink, max(2, w * 0.075)));
    if (cork > 0) _cork(canvas, cork);
    final rim = RRect.fromRectAndRadius(
      Rect.fromLTRB(-w * 0.09, -w * 0.09, w * 1.09, w * 0.13),
      Radius.circular(w * 0.11),
    );
    canvas
      ..drawRRect(rim, _fill(const Color(0xFFBDEBFF)))
      ..drawRRect(rim, _stroke(ink, max(2, w * 0.07)));
  }

  static const _mystery = Color(0xFF3C4F66);

  void _layer(
    Canvas canvas,
    Color color,
    double from,
    double to, {
    required bool surface,
    required bool line,
    required double wave,
    required double phase,
  }) {
    final base = h - _wall;
    final top = base - to;
    final path = Path()..moveTo(0, base - from + 1);
    if (wave > 0) {
      for (var i = 0; i <= 10; i++) {
        path.lineTo(
          w * i / 10,
          top + sin(phase * 14 + i * 0.75) * wave * w * 0.05,
        );
      }
    } else {
      path
        ..lineTo(0, top)
        ..lineTo(w, top);
    }
    path
      ..lineTo(w, base - from + 1)
      ..close();
    canvas.drawPath(path, _fill(color));
    // Darker right side for volume.
    canvas.drawRect(
      Rect.fromLTRB(w * 0.72, top + (surface ? w * 0.06 : 0), w, base - from),
      _fill(Colors.black.withValues(alpha: 0.09)),
    );
    if (surface) {
      canvas.drawOval(
        Rect.fromCenter(
          center: Offset(w / 2, top + w * 0.03),
          width: _inner * 0.98,
          height: w * 0.17,
        ),
        _fill(Color.lerp(color, Colors.white, 0.45)!),
      );
    }
    if (line) {
      canvas.drawLine(
        Offset(0, base - from),
        Offset(w, base - from),
        _stroke(ink.withValues(alpha: 0.35), max(1, w * 0.035)),
      );
    }
  }

  void _tilted(
    Canvas canvas,
    Color color,
    double from,
    double to,
    double a, {
    required bool line,
  }) {
    // Mirrored so that the lip is always on the right.
    final slope = tan(a.abs());
    final flip = a < 0;
    final base = h - _wall;
    Offset at(double x, double y) =>
        Offset(flip ? w - _wall - x : _wall + x, base - y);
    final c0 = _offset(from, slope), c1 = _offset(to, slope);
    final far = _inner * slope;
    canvas.drawPath(
      Path()..addPolygon([
        at(0, c0 - 1),
        at(0, c1),
        at(_inner, c1 + far),
        at(_inner, c0 + far - 1),
      ], true),
      _fill(color),
    );
    if (line) {
      canvas.drawLine(
        at(0, c0),
        at(_inner, c0 + far),
        _stroke(ink.withValues(alpha: 0.35), max(1, w * 0.035)),
      );
    }
  }

  /// Height at the low side of a surface with [slope] that keeps the same
  /// volume as an upright level of [height].
  double _offset(double height, double slope) {
    if (height <= 0) return -_inner * slope;
    double volume(double c) {
      // Integral of clamp(c + slope * x, 0, _innerH) over the width.
      double part(double y) => y <= 0
          ? 0
          : y <= _innerH
          ? y * y / 2
          : _innerH * _innerH / 2 + (y - _innerH) * _innerH;
      return (part(c + slope * _inner) - part(c)) / slope;
    }

    var low = -_inner * slope, high = _innerH;
    for (var i = 0; i < 24; i++) {
      final mid = (low + high) / 2;
      volume(mid) < height * _inner ? low = mid : high = mid;
    }
    return low;
  }

  void _cork(Canvas canvas, double t) {
    // Drops in from above and bounces.
    final y = -w * 1.1 * (1 - Curves.bounceOut.transform(min(1, t)));
    canvas
      ..save()
      ..translate(0, y);
    final path = Path()
      ..addPolygon([
        Offset(w * 0.08, -w * 0.38),
        Offset(w * 0.92, -w * 0.38),
        Offset(w * 0.82, w * 0.3),
        Offset(w * 0.18, w * 0.3),
      ], true);
    canvas
      ..drawPath(path, _fill(const Color(0xFFD9994F)))
      ..drawRect(
        Rect.fromLTRB(w * 0.14, -w * 0.38, w * 0.86, -w * 0.25),
        _fill(const Color(0xFFF2C283)),
      )
      ..drawPath(path, _stroke(ink, max(2, w * 0.07)))
      ..drawCircle(
        Offset(w * 0.38, -w * 0.15),
        w * 0.04,
        _fill(const Color(0xFF9C6428)),
      )
      ..drawCircle(
        Offset(w * 0.66, -w * 0.17),
        w * 0.03,
        _fill(const Color(0xFF9C6428)),
      )
      ..restore();
  }

  void _question(Canvas canvas, Offset center, double opacity) {
    final text = TextPainter(
      text: TextSpan(
        text: '?',
        style: TextStyle(
          fontFamily: gameFont,
          fontWeight: FontWeight.w700,
          fontSize: w * 0.62,
          height: 1,
          color: const Color(0xFFBFE9FF).withValues(alpha: opacity),
        ),
      ),
      textDirection: TextDirection.ltr,
    )..layout();
    text.paint(canvas, center - Offset(text.width / 2, text.height / 2));
    text.dispose();
  }

  /// Eleven clearly different shapes, one per color.
  static Path symbolPath(int color, double r) {
    Path polygon(int n, double turn, [double inner = 1]) => Path()
      ..addPolygon([
        for (var i = 0; i < n; i++)
          Offset.fromDirection(turn + 2 * pi * i / n, i.isOdd ? r * inner : r),
      ], true);
    Path bars(List<Rect> rects) => rects.fold(
      Path(),
      (p, rect) => Path.combine(PathOperation.union, p, Path()..addRect(rect)),
    );
    Rect box(double x, double y, double w, double h) => Rect.fromCenter(
      center: Offset(x * r, y * r),
      width: w * r,
      height: h * r,
    );
    return switch (color) {
      1 => Path()..addOval(Rect.fromCircle(center: Offset.zero, radius: r)),
      2 => polygon(3, -pi / 2),
      3 => polygon(10, -pi / 2, 0.45), // star
      4 => bars([box(0, 0, 1.7, 1.7)]),
      5 => polygon(4, -pi / 2), // diamond
      6 => bars([box(0, 0, 2, 0.7), box(0, 0, 0.7, 2)]), // plus
      7 => // heart
        Path()
          ..moveTo(0, r)
          ..cubicTo(-r * 1.6, -r * 0.1, -r * 0.8, -r * 1.5, 0, -r * 0.45)
          ..cubicTo(r * 0.8, -r * 1.5, r * 1.6, -r * 0.1, 0, r),
      8 =>
        Path() // ring
          ..fillType = PathFillType.evenOdd
          ..addOval(Rect.fromCircle(center: Offset.zero, radius: r))
          ..addOval(Rect.fromCircle(center: Offset.zero, radius: r * 0.45)),
      9 => bars([box(0, -0.6, 2, 0.6), box(0, 0.6, 2, 0.6)]), // two bars
      10 => polygon(3, pi / 2), // triangle pointing down
      _ => Path.combine(
        // moon
        PathOperation.difference,
        Path()..addOval(Rect.fromCircle(center: Offset.zero, radius: r)),
        Path()..addOval(
          Rect.fromCircle(center: Offset(r * 0.55, -r * 0.2), radius: r * 0.8),
        ),
      ),
    };
  }

  static void _symbol(
    Canvas canvas,
    int color,
    Offset center,
    double r,
    double opacity,
  ) {
    final path = symbolPath(color, r).shift(center);
    canvas
      ..drawPath(path, _stroke(ink.withValues(alpha: opacity), r * 0.55))
      ..drawPath(path, _fill(Colors.white.withValues(alpha: opacity)));
  }

  /// The rack a row of flasks stands on.
  static void shelf(Canvas canvas, Rect rect) {
    final shape = RRect.fromRectAndRadius(
      rect,
      Radius.circular(rect.height * 0.45),
    );
    canvas
      ..drawRRect(shape.shift(Offset(0, rect.height * 0.3)), _fill(ink))
      ..drawRRect(shape, _fill(const Color(0xFF35B8F0)))
      ..drawRRect(
        RRect.fromLTRBR(
          rect.left + rect.height * 0.5,
          rect.top + rect.height * 0.2,
          rect.right - rect.height * 0.5,
          rect.top + rect.height * 0.42,
          Radius.circular(rect.height),
        ),
        _fill(Colors.white.withValues(alpha: 0.45)),
      )
      ..drawRRect(shape, _stroke(ink, max(2, rect.height * 0.2)));
  }
}

/// A still picture of a few flasks on a rack, for menus and help.
class FlaskArt extends StatelessWidget {
  const FlaskArt({
    super.key,
    required this.flasks,
    this.flaskWidth = 48,
    this.gap = 0.55,
    this.hidden = 0,
    this.lifted = -1,
    this.symbols = false,
    this.shelf = true,
  });

  final List<List<int>> flasks;
  final double flaskWidth;

  /// Space between flasks, in flask widths.
  final double gap;
  final int hidden;
  final int lifted;
  final bool symbols;
  final bool shelf;

  @override
  Widget build(BuildContext context) => CustomPaint(
    size: Size(
      flaskWidth * (flasks.length * (1 + gap) + 0.2),
      flaskWidth * (FlaskPaint.heightFactor + 0.95),
    ),
    painter: _ArtPainter(this),
  );
}

class _ArtPainter extends CustomPainter {
  _ArtPainter(this.art);
  final FlaskArt art;

  @override
  void paint(Canvas canvas, Size size) {
    final w = art.flaskWidth;
    final flask = FlaskPaint(w, symbols: art.symbols);
    final top = w * 0.55;
    if (art.shelf) {
      FlaskPaint.shelf(
        canvas,
        Rect.fromLTWH(0, top + flask.h - w * 0.06, size.width, w * 0.24),
      );
    }
    for (var i = 0; i < art.flasks.length; i++) {
      final layers = art.flasks[i];
      final done =
          layers.length == flaskSize && layers.every((c) => c == layers[0]);
      canvas
        ..save()
        ..translate(
          w * (0.1 + art.gap / 2 + i * (1 + art.gap)),
          i == art.lifted ? top - w * 0.4 : top,
        );
      flask.paint(
        canvas,
        layers,
        hidden: min(art.hidden, max(0, layers.length - 1)),
        cork: done ? 1 : 0,
      );
      canvas.restore();
    }
  }

  @override
  bool shouldRepaint(_ArtPainter old) => old.art != art;
}

/// The app background with a faint wall pattern, so it feels like a room.
class LabBackground extends StatelessWidget {
  const LabBackground({super.key, required this.child});
  final Widget child;

  @override
  Widget build(BuildContext context) => GameBackground(
    child: CustomPaint(
      painter: const _BubblesPainter(),
      child: SizedBox.expand(child: child),
    ),
  );
}

class _BubblesPainter extends CustomPainter {
  const _BubblesPainter();

  @override
  void paint(Canvas canvas, Size size) {
    final random = Random(11);
    final fill = Paint()..color = Colors.white.withValues(alpha: 0.28);
    final line = Paint()
      ..color = lab.withValues(alpha: 0.13)
      ..style = PaintingStyle.stroke
      ..strokeWidth = 2;
    for (var i = 0; i < 22; i++) {
      final center = Offset(
        random.nextDouble() * size.width,
        random.nextDouble() * size.height,
      );
      final r = size.shortestSide * (0.02 + random.nextDouble() * 0.06);
      canvas
        ..drawCircle(center, r, fill)
        ..drawCircle(center, r, line)
        ..drawCircle(center - Offset(r * 0.35, r * 0.35), r * 0.18, fill);
    }
  }

  @override
  bool shouldRepaint(_BubblesPainter old) => false;
}
