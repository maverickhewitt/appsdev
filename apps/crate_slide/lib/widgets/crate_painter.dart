import 'dart:math';

import 'package:material_ui/material_ui.dart';

import '../theme.dart';

/// Wood colors, far enough apart to tell neighbouring crates from each other
/// and all clearly different from the golden master crate.
const _woods = [
  Color(0xFFC98B55), // oak
  Color(0xFF9A5B34), // walnut
  Color(0xFFC4623F), // cherry
  Color(0xFFB9A58C), // driftwood
  Color(0xFF3FA79B), // painted teal
  Color(0xFFE0B98A), // birch
  Color(0xFF7C8FA3), // painted slate
];

enum _Build { plain, brace, bands, frame, cross }

enum _Stencil { none, arrows, glass, ring }

/// How one crate looks; the same crate of a level always looks the same.
class CrateLook {
  const CrateLook._(this.wood, this._build, this._stencil, this._seed);

  factory CrateLook.of(int seed, int crate) {
    // Step through the woods so that no two crates in a row are alike.
    final r = Random(seed * 131 + crate * 17);
    return CrateLook._(
      _woods[(seed + crate * 3) % _woods.length],
      _Build.values[(seed + crate * 2 + crate ~/ 5) % _Build.values.length],
      _Stencil.values[r.nextInt(_Stencil.values.length)],
      r.nextInt(1 << 20),
    );
  }

  final Color wood;
  final _Build _build;
  final _Stencil _stencil;
  final int _seed;
}

Paint _fill(Color c) => Paint()..color = c;

Paint _line(Color c, double width) => Paint()
  ..color = c
  ..style = PaintingStyle.stroke
  ..strokeWidth = width
  ..strokeCap = StrokeCap.round
  ..strokeJoin = StrokeJoin.round;

Color _dark(Color c, double t) => Color.lerp(c, const Color(0xFF241003), t)!;
Color _light(Color c, double t) => Color.lerp(c, Colors.white, t)!;

/// Draws a crate of [length] cells of size [u] with its corner at the origin.
/// A null [look] draws the golden master crate.
void paintCrate(
  Canvas canvas, {
  required double u,
  required int length,
  required bool horizontal,
  CrateLook? look,
}) {
  final full = (horizontal ? Size(length * u, u) : Size(u, length * u));
  final box = (Offset.zero & full).deflate(u * 0.045);
  final lip = u * 0.09;
  final face = Rect.fromLTRB(box.left, box.top, box.right, box.bottom - lip);
  final radius = Radius.circular(u * 0.15);
  final faceShape = RRect.fromRectAndRadius(face, radius);
  final color = look?.wood ?? YardColors.gold;
  final outline = _line(YardColors.ink, u * 0.055);

  final lipShape = RRect.fromRectAndRadius(face.shift(Offset(0, lip)), radius);
  canvas
    ..drawRRect(lipShape, _fill(_dark(color, 0.45)))
    ..drawRRect(lipShape, outline)
    ..drawRRect(faceShape, _fill(color));

  canvas.save();
  canvas.clipRRect(faceShape);
  canvas.save();
  // From here on x runs along the crate, whichever way it lies.
  canvas.translate(face.center.dx, face.center.dy);
  if (!horizontal) canvas.rotate(pi / 2);
  final long = horizontal ? face.width : face.height;
  final wide = horizontal ? face.height : face.width;
  final side = Rect.fromCenter(center: Offset.zero, width: long, height: wide);
  if (look == null) {
    _paintGold(canvas, side, u);
  } else {
    _paintWood(canvas, side, u, look);
  }
  canvas.restore();
  // Light from above.
  canvas.drawRRect(
    RRect.fromRectAndRadius(
      Rect.fromLTWH(
        face.left + u * 0.14,
        face.top + u * 0.07,
        face.width - u * 0.28,
        u * 0.09,
      ),
      radius,
    ),
    _fill(Colors.white.withValues(alpha: look == null ? 0.6 : 0.28)),
  );
  if (look == null) {
    _paintStarPlate(canvas, face.center, u);
  } else if (look._build != _Build.cross) {
    _paintStencil(canvas, face.center, u, look);
  }
  canvas.restore();
  canvas.drawRRect(faceShape, outline);
}

void _paintWood(Canvas canvas, Rect r, double u, CrateLook look) {
  final random = Random(look._seed);
  final wood = look.wood;
  const planks = 3;
  final h = r.height / planks;
  final grain = _line(_dark(wood, 0.28).withValues(alpha: 0.55), u * 0.018);
  for (var i = 0; i < planks; i++) {
    final top = r.top + i * h;
    final tone = random.nextDouble() * 0.16 - 0.05;
    final plank = Rect.fromLTWH(r.left, top, r.width, h);
    canvas.drawRect(
      plank,
      _fill(tone > 0 ? _light(wood, tone) : _dark(wood, -tone)),
    );
    // Two wavy grain lines and sometimes a knot.
    for (final at in const [0.32, 0.68]) {
      final y = top + h * at;
      final path = Path()..moveTo(r.left, y);
      for (var x = r.left; x < r.right; x += u * 0.5) {
        final bend = (random.nextDouble() - 0.5) * h * 0.4;
        path.quadraticBezierTo(x + u * 0.25, y + bend, x + u * 0.5, y);
      }
      canvas.drawPath(path, grain);
    }
    if (random.nextInt(3) == 0) {
      final x = r.left + u * 0.5 + random.nextDouble() * (r.width - u);
      final knot = Rect.fromCenter(
        center: Offset(x, plank.center.dy),
        width: u * 0.16,
        height: h * 0.42,
      );
      canvas
        ..drawOval(knot, _fill(_dark(wood, 0.35)))
        ..drawOval(knot.deflate(u * 0.03), _fill(_dark(wood, 0.55)));
    }
    if (i > 0) {
      canvas.drawLine(
        plank.topLeft,
        plank.topRight,
        _line(_dark(wood, 0.6), u * 0.03),
      );
    }
  }

  final board = _light(wood, 0.16);
  final edge = _line(_dark(wood, 0.6), u * 0.03);
  void beam(Rect b) => canvas
    ..drawRect(b, _fill(board))
    ..drawRect(b, edge);
  void nail(double x, double y) =>
      canvas.drawCircle(Offset(x, y), u * 0.032, _fill(_dark(wood, 0.75)));
  final beamWidth = u * 0.2;

  void ends() {
    for (final x in [r.left, r.right - beamWidth]) {
      beam(Rect.fromLTWH(x, r.top, beamWidth, r.height));
      for (var i = 0; i < planks; i++) {
        nail(x + beamWidth / 2, r.top + h * (i + 0.5));
      }
    }
  }

  void diagonal(Offset a, Offset b) => canvas
    ..drawLine(a, b, _line(_dark(wood, 0.6), beamWidth * 0.95))
    ..drawLine(a, b, _line(board, beamWidth * 0.65));

  switch (look._build) {
    case _Build.plain:
      for (final x in [r.left + u * 0.15, r.right - u * 0.15]) {
        for (var i = 0; i < planks; i++) {
          nail(x, r.top + h * (i + 0.5));
        }
      }
    case _Build.brace:
      ends();
    case _Build.bands:
      for (final x in [r.left + u * 0.26, r.right - u * 0.26 - u * 0.15]) {
        final band = Rect.fromLTWH(x, r.top, u * 0.15, r.height);
        canvas
          ..drawRect(band, _fill(const Color(0xFF59616B)))
          ..drawRect(
            Rect.fromLTWH(x, r.top, u * 0.045, r.height),
            _fill(const Color(0xFF9AA5B1)),
          )
          ..drawRect(band, _line(YardColors.ink, u * 0.028));
      }
    case _Build.frame:
      final t = u * 0.13;
      beam(Rect.fromLTWH(r.left, r.top, r.width, t));
      beam(Rect.fromLTWH(r.left, r.bottom - t, r.width, t));
      ends();
    case _Build.cross:
      final inner = Rect.fromLTRB(
        r.left + beamWidth,
        r.top,
        r.right - beamWidth,
        r.bottom,
      );
      canvas.save();
      canvas.clipRect(inner);
      final cells = (r.width / u).round() - 1;
      for (var i = 0; i < cells; i++) {
        final x = inner.left + inner.width * i / cells;
        final next = inner.left + inner.width * (i + 1) / cells;
        diagonal(Offset(x, inner.top), Offset(next, inner.bottom));
        diagonal(Offset(x, inner.bottom), Offset(next, inner.top));
      }
      canvas.restore();
      ends();
  }
}

/// Upright cargo marks: this side up, fragile, or a plain ring.
void _paintStencil(Canvas canvas, Offset c, double u, CrateLook look) {
  final ink = _dark(look.wood, 0.78).withValues(alpha: 0.85);
  final pen = _line(ink, u * 0.055);
  switch (look._stencil) {
    case _Stencil.none:
      break;
    case _Stencil.arrows:
      for (final dx in [-0.13, 0.13]) {
        final x = c.dx + dx * u;
        canvas.drawPath(
          Path()
            ..moveTo(x, c.dy + u * 0.16)
            ..lineTo(x, c.dy - u * 0.14)
            ..moveTo(x - u * 0.08, c.dy - u * 0.05)
            ..lineTo(x, c.dy - u * 0.15)
            ..lineTo(x + u * 0.08, c.dy - u * 0.05),
          pen,
        );
      }
    case _Stencil.glass:
      canvas.drawPath(
        Path()
          ..moveTo(c.dx - u * 0.11, c.dy - u * 0.18)
          ..lineTo(c.dx + u * 0.11, c.dy - u * 0.18)
          ..quadraticBezierTo(c.dx + u * 0.12, c.dy, c.dx, c.dy + u * 0.02)
          ..quadraticBezierTo(
            c.dx - u * 0.12,
            c.dy,
            c.dx - u * 0.11,
            c.dy - u * 0.18,
          )
          ..close(),
        _fill(ink),
      );
      canvas
        ..drawLine(c, c.translate(0, u * 0.16), pen)
        ..drawLine(
          c.translate(-u * 0.09, u * 0.17),
          c.translate(u * 0.09, u * 0.17),
          pen,
        );
    case _Stencil.ring:
      canvas
        ..drawCircle(c, u * 0.16, pen)
        ..drawCircle(c, u * 0.05, _fill(ink));
  }
}

void _paintGold(Canvas canvas, Rect r, double u) {
  canvas.drawRect(
    r,
    Paint()
      ..shader = const LinearGradient(
        begin: Alignment.topLeft,
        end: Alignment.bottomRight,
        colors: [
          Color(0xFFFFE680),
          Color(0xFFFFC628),
          Color(0xFFFFD95A),
          Color(0xFFF2A313),
        ],
        stops: [0, 0.42, 0.58, 1],
      ).createShader(r),
  );
  // Two slanted glints.
  final glint = _fill(Colors.white.withValues(alpha: 0.35));
  for (final (x, w) in [(0.42, 0.12), (0.6, 0.05)]) {
    final left = r.left + x * u;
    canvas.drawPath(
      Path()
        ..moveTo(left + u * 0.2, r.top)
        ..lineTo(left + u * (0.2 + w), r.top)
        ..lineTo(left + u * w, r.bottom)
        ..lineTo(left, r.bottom)
        ..close(),
      glint,
    );
  }
  // Riveted end plates.
  const plate = Color(0xFFD97F0B);
  for (final x in [r.left, r.right - u * 0.24]) {
    final p = Rect.fromLTWH(x, r.top, u * 0.24, r.height);
    canvas
      ..drawRect(p, _fill(plate))
      ..drawRect(p, _line(YardColors.ink, u * 0.032));
    for (final y in const [0.24, 0.5, 0.76]) {
      final at = Offset(p.center.dx, r.top + r.height * y);
      canvas
        ..drawCircle(at, u * 0.05, _fill(YardColors.ink))
        ..drawCircle(at, u * 0.032, _fill(const Color(0xFFFFE680)));
    }
  }
}

void _paintStarPlate(Canvas canvas, Offset c, double u) {
  canvas
    ..drawCircle(c, u * 0.31, _fill(YardColors.ink))
    ..drawCircle(c, u * 0.265, _fill(YardColors.teal));
  paintStar(canvas, c, u * 0.2, const Color(0xFFFFF3B8));
}

/// Five-pointed star with softly rounded corners.
void paintStar(Canvas canvas, Offset c, double radius, Color color) {
  final path = Path();
  for (var i = 0; i < 10; i++) {
    final a = -pi / 2 + i * pi / 5;
    final r = i.isEven ? radius : radius * 0.5;
    final p = c + Offset(cos(a), sin(a)) * r;
    i == 0 ? path.moveTo(p.dx, p.dy) : path.lineTo(p.dx, p.dy);
  }
  path.close();
  canvas
    ..drawPath(path, _line(color, radius * 0.18))
    ..drawPath(path, _fill(color));
}
