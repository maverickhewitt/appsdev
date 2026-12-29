import 'dart:math';

import 'package:material_ui/material_ui.dart';

enum Backdrop { hills, mountains, sea, dunes }

enum Prop {
  hives,
  flowers,
  sunflowers,
  roundTrees,
  pines,
  palms,
  boat,
  windmill,
  cabin,
  lavender,
}

/// Everything that makes one chapter's landscape.
class Scene {
  const Scene(
    this.name,
    this.skyTop,
    this.skyBottom,
    this.far,
    this.middle,
    this.near, {
    this.backdrop = Backdrop.hills,
    this.props = const [],
    this.night = false,
    this.snow = false,
    this.accent = const Color(0xFFFB7185),
  });

  final String name;
  final Color skyTop;
  final Color skyBottom;
  final Color far;
  final Color middle;
  final Color near;
  final Backdrop backdrop;
  final List<Prop> props;
  final bool night;
  final bool snow;

  /// Flowers and tree fruit.
  final Color accent;
}

/// One scene per chapter of 20 levels.
const scenes = [
  Scene(
    'Clover Meadow',
    Color(0xFF38BDF8),
    Color(0xFFE0F2FE),
    Color(0xFF9BD4A0),
    Color(0xFF6CC070),
    Color(0xFF3F9E4D),
    props: [Prop.hives, Prop.flowers],
  ),
  Scene(
    'Apple Orchard',
    Color(0xFF0EA5E9),
    Color(0xFFFEF3C7),
    Color(0xFFB5D99C),
    Color(0xFF86BF5F),
    Color(0xFF5A9A3C),
    props: [Prop.roundTrees, Prop.flowers],
    accent: Color(0xFFEF4444),
  ),
  Scene(
    'Sunflower Farm',
    Color(0xFF0284C7),
    Color(0xFFFDE9A9),
    Color(0xFFE8CF76),
    Color(0xFFC9B044),
    Color(0xFF7D9B34),
    props: [Prop.windmill, Prop.sunflowers],
  ),
  Scene(
    'Lavender Hills',
    Color(0xFF7C9CF0),
    Color(0xFFFCE7F3),
    Color(0xFFC4B5E8),
    Color(0xFF9F86D6),
    Color(0xFF6E9A5B),
    props: [Prop.cabin, Prop.lavender],
  ),
  Scene(
    'Pine Lake',
    Color(0xFF0E8FC9),
    Color(0xFFD9F3F5),
    Color(0xFF8FB3C9),
    Color(0xFF3FA3B8),
    Color(0xFF3B8255),
    backdrop: Backdrop.sea,
    props: [Prop.boat, Prop.pines],
  ),
  Scene(
    'Golden Dunes',
    Color(0xFF2A9BD0),
    Color(0xFFFFE8BF),
    Color(0xFFF3CB86),
    Color(0xFFE6AF5D),
    Color(0xFFCB8B3C),
    backdrop: Backdrop.dunes,
    props: [Prop.palms],
  ),
  Scene(
    'Autumn Woods',
    Color(0xFF6BA6C9),
    Color(0xFFFFEDD5),
    Color(0xFFE3B27A),
    Color(0xFFD08A45),
    Color(0xFF9C5A2C),
    props: [Prop.roundTrees, Prop.cabin],
    accent: Color(0xFFF59E0B),
  ),
  Scene(
    'Moonlit Garden',
    Color(0xFF1E2A66),
    Color(0xFF6D77C2),
    Color(0xFF4C5BA3),
    Color(0xFF35478A),
    Color(0xFF24376B),
    props: [Prop.hives, Prop.flowers],
    night: true,
    accent: Color(0xFFC4B5FD),
  ),
  Scene(
    'Silver Peaks',
    Color(0xFF3B9BD9),
    Color(0xFFEFF8FF),
    Color(0xFF8AA5C4),
    Color(0xFF7FB48A),
    Color(0xFF4C8F61),
    backdrop: Backdrop.mountains,
    props: [Prop.pines, Prop.flowers],
    snow: true,
  ),
  Scene(
    'Coral Bay',
    Color(0xFF14A5D8),
    Color(0xFFE8FBF7),
    Color(0xFF8ED1C6),
    Color(0xFF22B5C4),
    Color(0xFFE9CC8D),
    backdrop: Backdrop.sea,
    props: [Prop.boat, Prop.palms],
  ),
  Scene(
    'Blossom Valley',
    Color(0xFF6CB8EA),
    Color(0xFFFDE4EC),
    Color(0xFFB9D6B0),
    Color(0xFF93C48A),
    Color(0xFF64A562),
    backdrop: Backdrop.mountains,
    props: [Prop.roundTrees, Prop.flowers],
    snow: true,
    accent: Color(0xFFF9A8D4),
  ),
  Scene(
    'Sunset Fields',
    Color(0xFF8B5FBF),
    Color(0xFFFFC38A),
    Color(0xFFD98A72),
    Color(0xFFB8674F),
    Color(0xFF7E4A3E),
    props: [Prop.windmill, Prop.sunflowers],
  ),
  Scene(
    'Snowy Cabin',
    Color(0xFF7FB2D9),
    Color(0xFFF3F8FC),
    Color(0xFFC3D6E6),
    Color(0xFFDDE9F2),
    Color(0xFFF6FAFD),
    backdrop: Backdrop.mountains,
    props: [Prop.cabin, Prop.pines],
    snow: true,
  ),
  Scene(
    'Twilight Lake',
    Color(0xFF3B3578),
    Color(0xFFF0A08A),
    Color(0xFF73619F),
    Color(0xFF565C9E),
    Color(0xFF2F3A66),
    backdrop: Backdrop.sea,
    props: [Prop.boat, Prop.pines],
    night: true,
  ),
  Scene(
    'Lavender Dusk',
    Color(0xFF5B4B9E),
    Color(0xFFF7B9C4),
    Color(0xFF9A83C4),
    Color(0xFF7D66B0),
    Color(0xFF4F5F7D),
    props: [Prop.windmill, Prop.lavender],
  ),
  Scene(
    'Starlight Summit',
    Color(0xFF0F1B4C),
    Color(0xFF4F6FB5),
    Color(0xFF42578F),
    Color(0xFF2F4377),
    Color(0xFF1D2C57),
    backdrop: Backdrop.mountains,
    props: [Prop.cabin, Prop.pines],
    night: true,
    snow: true,
  ),
];

/// A painted landscape that fills the space behind [child].
class SceneView extends StatelessWidget {
  const SceneView({super.key, required this.scene, this.child});
  final Scene scene;
  final Widget? child;

  @override
  Widget build(BuildContext context) => Stack(
    fit: StackFit.passthrough,
    children: [
      Positioned.fill(
        child: RepaintBoundary(
          child: CustomPaint(painter: _ScenePainter(scene)),
        ),
      ),
      ?child,
    ],
  );
}

class _ScenePainter extends CustomPainter {
  _ScenePainter(this.s);
  final Scene s;

  static Paint _fill(Color c) => Paint()..color = c;
  static Color _dark(Color c, [double t = 0.18]) =>
      Color.lerp(c, const Color(0xFF1B1036), t)!;
  static Color _light(Color c, [double t = 0.25]) =>
      Color.lerp(c, Colors.white, t)!;

  @override
  void paint(Canvas canvas, Size size) {
    // Props are sized by width, so thumbnails and phones look alike.
    final w = size.width, h = size.height;
    final u = min(w, h * 0.75) / 100;
    canvas.clipRect(Offset.zero & size);
    canvas.drawRect(
      Offset.zero & size,
      Paint()
        ..shader = LinearGradient(
          begin: Alignment.topCenter,
          end: Alignment.bottomCenter,
          colors: [s.skyTop, s.skyBottom],
          stops: const [0, 0.62],
        ).createShader(Offset.zero & size),
    );
    final random = Random(s.name.length * 7 + 3);
    if (s.night) {
      for (var i = 0; i < 46; i++) {
        canvas.drawCircle(
          Offset(random.nextDouble() * w, random.nextDouble() * h * 0.5),
          (0.25 + random.nextDouble() * 0.45) * u,
          _fill(Colors.white.withValues(alpha: 0.75)),
        );
      }
    }
    _sun(canvas, Offset(w * 0.8, h * 0.17), 8.5 * u);
    if (!s.night) {
      _cloud(canvas, Offset(w * 0.2, h * 0.13), 5.5 * u);
      _cloud(canvas, Offset(w * 0.62, h * 0.28), 4 * u);
      _cloud(canvas, Offset(w * 0.05, h * 0.36), 3.6 * u);
    }
    switch (s.backdrop) {
      case Backdrop.mountains:
        _peaks(canvas, size, h * 0.36, h * 0.6, _light(s.far, 0.2), 3, 0.3);
        _peaks(canvas, size, h * 0.43, h * 0.64, s.far, 4, 1.1);
        _hill(canvas, size, h * 0.6, h * 0.03, 1.2, s.middle);
      case Backdrop.sea:
        _hill(canvas, size, h * 0.49, h * 0.05, 0.4, s.far);
        _sea(canvas, size, h * 0.54);
      case Backdrop.dunes:
        _hill(canvas, size, h * 0.5, h * 0.05, 2.2, s.far);
        _hill(canvas, size, h * 0.59, h * 0.045, 4.4, s.middle);
      case Backdrop.hills:
        _hill(canvas, size, h * 0.49, h * 0.045, 0.6, _light(s.far));
        _hill(canvas, size, h * 0.55, h * 0.04, 2.6, s.far);
        _hill(canvas, size, h * 0.62, h * 0.035, 4.6, s.middle);
    }
    for (final p in s.props) {
      if (p == Prop.boat) _boat(canvas, Offset(w * 0.24, h * 0.6), 9 * u);
      if (p == Prop.windmill) {
        _windmill(canvas, Offset(w * 0.17, h * 0.63), 13 * u);
      }
      if (p == Prop.cabin) _cabin(canvas, Offset(w * 0.8, h * 0.655), 12 * u);
      if (p == Prop.roundTrees) {
        for (final (x, y, k) in const [
          (0.08, 0.63, 1.0),
          (0.3, 0.615, 0.7),
          (0.93, 0.64, 1.05),
          (0.72, 0.61, 0.65),
        ]) {
          _tree(canvas, Offset(w * x, h * y), 11 * k * u, random);
        }
      }
      if (p == Prop.pines) {
        for (final (x, y, k) in const [
          (0.05, 0.69, 1.1),
          (0.17, 0.675, 0.8),
          (0.96, 0.69, 1.15),
          (0.86, 0.68, 0.75),
          (0.62, 0.66, 0.5),
        ]) {
          _pine(canvas, Offset(w * x, h * y), 15 * k * u);
        }
      }
    }
    _hill(canvas, size, h * 0.69, h * 0.025, 1.0, s.near);
    if (s.props.contains(Prop.palms)) {
      _palm(canvas, Offset(w * 0.1, h * 0.72), 24 * u, 1);
      _palm(canvas, Offset(w * 0.93, h * 0.71), 19 * u, -1);
    }
    if (s.props.contains(Prop.hives)) {
      _hive(canvas, Offset(w * 0.12, h * 0.715), 7.5 * u);
      _hive(canvas, Offset(w * 0.9, h * 0.725), 6 * u);
    }
    // Rows of plants, larger towards the viewer.
    for (final p in s.props) {
      if (p != Prop.flowers && p != Prop.sunflowers && p != Prop.lavender) {
        continue;
      }
      for (var row = 0; row < 6; row++) {
        final y = h * (0.73 + row * 0.05);
        final k = 0.7 + row * 0.16;
        final step = (p == Prop.flowers ? 13 : 9.5) * k * u;
        for (var x = (row.isOdd ? 0.5 : 0) * step; x < w + step; x += step) {
          final at = Offset(
            x + (random.nextDouble() - 0.5) * step * 0.4,
            y + (random.nextDouble() - 0.5) * h * 0.02,
          );
          switch (p) {
            case Prop.sunflowers:
              _sunflower(canvas, at, 3.3 * k * u);
            case Prop.lavender:
              _lavender(canvas, at, 5 * k * u);
            default:
              _flower(
                canvas,
                at,
                1.5 * k * u,
                random.nextBool() ? s.accent : Colors.white,
              );
          }
        }
      }
    }
  }

  void _sun(Canvas canvas, Offset c, double r) {
    final color = s.night ? const Color(0xFFFFF7D6) : const Color(0xFFFFE08A);
    for (final (k, a) in const [(1.9, 0.12), (1.45, 0.2)]) {
      canvas.drawCircle(c, r * k, _fill(color.withValues(alpha: a)));
    }
    canvas.drawCircle(c, r, _fill(color));
    if (s.night) {
      final crater = _fill(const Color(0xFFE9DDB0));
      canvas.drawCircle(c + Offset(-r * 0.3, -r * 0.2), r * 0.2, crater);
      canvas.drawCircle(c + Offset(r * 0.3, r * 0.25), r * 0.26, crater);
      canvas.drawCircle(c + Offset(r * 0.2, -r * 0.45), r * 0.13, crater);
    }
  }

  void _cloud(Canvas canvas, Offset c, double r) {
    final p = Path()
      ..addOval(Rect.fromCircle(center: c, radius: r))
      ..addOval(
        Rect.fromCircle(center: c + Offset(r * 1.1, r * 0.3), radius: r * 0.75),
      )
      ..addOval(
        Rect.fromCircle(
          center: c + Offset(-r * 1.1, r * 0.35),
          radius: r * 0.7,
        ),
      )
      ..addRRect(
        RRect.fromLTRBR(
          c.dx - r * 1.8,
          c.dy + r * 0.2,
          c.dx + r * 1.85,
          c.dy + r * 1.05,
          Radius.circular(r * 0.45),
        ),
      );
    // One layer, or the overlapping puffs would show through each other.
    canvas.drawPath(p, _fill(Color.lerp(s.skyTop, Colors.white, 0.82)!));
  }

  void _hill(
    Canvas canvas,
    Size size,
    double top,
    double wave,
    double phase,
    Color c,
  ) {
    final p = Path()..moveTo(0, size.height);
    for (var i = 0; i <= 40; i++) {
      final t = i / 40;
      p.lineTo(
        t * size.width,
        top + sin(t * 5 + phase) * wave + sin(t * 11 + phase * 2) * wave * 0.2,
      );
    }
    p
      ..lineTo(size.width, size.height)
      ..close();
    canvas.drawPath(
      p,
      Paint()
        ..shader = LinearGradient(
          begin: Alignment.topCenter,
          end: Alignment.bottomCenter,
          colors: [_light(c, 0.16), c, _dark(c)],
          stops: const [0, 0.35, 1],
        ).createShader(Rect.fromLTRB(0, top - wave, size.width, size.height)),
    );
  }

  void _peaks(
    Canvas canvas,
    Size size,
    double top,
    double base,
    Color c,
    int n,
    double seed,
  ) {
    final step = size.width / (n - 1);
    for (var i = 0; i < n; i++) {
      final peak = Offset(
        i * step + sin(i * 2.3 + seed) * step * 0.25,
        top + (sin(i * 1.7 + seed * 3) + 1) * (base - top) * 0.22,
      );
      final half = step * 0.95;
      canvas
        ..drawPath(
          Path()
            ..moveTo(peak.dx - half, base)
            ..lineTo(peak.dx, peak.dy)
            ..lineTo(peak.dx + half, base)
            ..close(),
          _fill(c),
        )
        ..drawPath(
          Path()
            ..moveTo(peak.dx, peak.dy)
            ..lineTo(peak.dx + half, base)
            ..lineTo(peak.dx + half * 0.12, base)
            ..close(),
          _fill(_dark(c, 0.14)),
        );
      if (!s.snow) continue;
      final d = (base - peak.dy) * 0.3;
      final e = half * 0.3;
      canvas.drawPath(
        Path()
          ..moveTo(peak.dx, peak.dy)
          ..lineTo(peak.dx + e, peak.dy + d)
          ..lineTo(peak.dx + e * 0.45, peak.dy + d * 0.75)
          ..lineTo(peak.dx + e * 0.05, peak.dy + d * 1.15)
          ..lineTo(peak.dx - e * 0.4, peak.dy + d * 0.75)
          ..lineTo(peak.dx - e, peak.dy + d)
          ..close(),
        _fill(_light(c, 0.8)),
      );
    }
  }

  void _sea(Canvas canvas, Size size, double top) {
    final rect = Rect.fromLTRB(0, top, size.width, size.height);
    canvas.drawRect(
      rect,
      Paint()
        ..shader = LinearGradient(
          begin: Alignment.topCenter,
          end: Alignment.bottomCenter,
          colors: [_light(s.middle, 0.35), s.middle, _dark(s.middle)],
          stops: const [0, 0.3, 1],
        ).createShader(rect),
    );
    final r = Random(5);
    final line = Paint()
      ..color = Colors.white.withValues(alpha: 0.4)
      ..strokeCap = StrokeCap.round
      ..strokeWidth = size.width * 0.006;
    for (var i = 0; i < 16; i++) {
      final p = Offset(
        r.nextDouble() * size.width,
        top + size.height * (0.015 + r.nextDouble() * 0.13),
      );
      canvas.drawLine(p, p + Offset(size.width * 0.07, 0), line);
    }
  }

  void _boat(Canvas canvas, Offset c, double r) {
    canvas
      ..drawPath(
        Path()
          ..moveTo(c.dx, c.dy - r * 1.7)
          ..lineTo(c.dx + r * 0.95, c.dy - r * 0.25)
          ..lineTo(c.dx, c.dy - r * 0.25)
          ..close(),
        _fill(Colors.white),
      )
      ..drawPath(
        Path()
          ..moveTo(c.dx - r * 0.12, c.dy - r * 1.4)
          ..lineTo(c.dx - r * 0.75, c.dy - r * 0.25)
          ..lineTo(c.dx - r * 0.12, c.dy - r * 0.25)
          ..close(),
        _fill(const Color(0xFFFBBF24)),
      )
      ..drawPath(
        Path()
          ..moveTo(c.dx - r, c.dy - r * 0.12)
          ..lineTo(c.dx + r * 1.1, c.dy - r * 0.12)
          ..lineTo(c.dx + r * 0.75, c.dy + r * 0.35)
          ..lineTo(c.dx - r * 0.7, c.dy + r * 0.35)
          ..close(),
        _fill(const Color(0xFFB45309)),
      );
  }

  void _windmill(Canvas canvas, Offset c, double r) {
    canvas
      ..drawPath(
        Path()
          ..moveTo(c.dx - r * 0.5, c.dy)
          ..lineTo(c.dx - r * 0.3, c.dy - r * 1.6)
          ..lineTo(c.dx + r * 0.3, c.dy - r * 1.6)
          ..lineTo(c.dx + r * 0.5, c.dy)
          ..close(),
        _fill(const Color(0xFFF5E6CC)),
      )
      ..drawPath(
        Path()
          ..moveTo(c.dx - r * 0.42, c.dy - r * 1.58)
          ..lineTo(c.dx, c.dy - r * 2.05)
          ..lineTo(c.dx + r * 0.42, c.dy - r * 1.58)
          ..close(),
        _fill(const Color(0xFFB45309)),
      )
      ..drawRRect(
        RRect.fromLTRBR(
          c.dx - r * 0.14,
          c.dy - r * 0.5,
          c.dx + r * 0.14,
          c.dy,
          Radius.circular(r * 0.1),
        ),
        _fill(const Color(0xFF7C3F0A)),
      );
    final hub = c - Offset(0, r * 1.62);
    for (var i = 0; i < 4; i++) {
      canvas
        ..save()
        ..translate(hub.dx, hub.dy)
        ..rotate(0.4 + i * pi / 2)
        ..drawRect(
          Rect.fromLTWH(-r * 0.04, 0, r * 0.08, r * 1.2),
          _fill(const Color(0xFF7C3F0A)),
        )
        ..drawRect(
          Rect.fromLTWH(0, r * 0.25, r * 0.3, r * 0.92),
          _fill(Colors.white.withValues(alpha: 0.9)),
        )
        ..restore();
    }
    canvas.drawCircle(hub, r * 0.12, _fill(const Color(0xFF7C3F0A)));
  }

  void _cabin(Canvas canvas, Offset c, double r) {
    canvas
      ..drawRect(
        Rect.fromLTRB(
          c.dx + r * 0.3,
          c.dy - r * 1.35,
          c.dx + r * 0.52,
          c.dy - r * 0.7,
        ),
        _fill(const Color(0xFF8A5A44)),
      )
      ..drawRect(
        Rect.fromLTRB(
          c.dx - r * 0.75,
          c.dy - r * 0.75,
          c.dx + r * 0.75,
          c.dy + r * 0.1,
        ),
        _fill(const Color(0xFFB9743A)),
      )
      ..drawPath(
        Path()
          ..moveTo(c.dx - r, c.dy - r * 0.68)
          ..lineTo(c.dx, c.dy - r * 1.4)
          ..lineTo(c.dx + r, c.dy - r * 0.68)
          ..close(),
        _fill(s.snow ? const Color(0xFFF3F8FC) : const Color(0xFF8C3B1E)),
      )
      ..drawRect(
        Rect.fromLTRB(
          c.dx - r * 0.15,
          c.dy - r * 0.45,
          c.dx + r * 0.15,
          c.dy + r * 0.1,
        ),
        _fill(const Color(0xFF6B3410)),
      );
    for (final x in [-0.45, 0.45]) {
      canvas.drawRect(
        Rect.fromCenter(
          center: c + Offset(r * x, -r * 0.38),
          width: r * 0.27,
          height: r * 0.27,
        ),
        _fill(const Color(0xFFFFE08A)),
      );
    }
  }

  void _tree(Canvas canvas, Offset c, double r, Random random) {
    final leaf = s.accent.computeLuminance() > 0.35
        ? s.accent
        : Color.lerp(s.near, const Color(0xFF2F8F3E), 0.5)!;
    canvas.drawRect(
      Rect.fromLTRB(
        c.dx - r * 0.12,
        c.dy - r * 0.7,
        c.dx + r * 0.12,
        c.dy + r * 0.15,
      ),
      _fill(const Color(0xFF7A4A28)),
    );
    final top = c - Offset(0, r * 1.25);
    for (final (dx, dy, k) in const [
      (-0.45, 0.2, 0.55),
      (0.45, 0.2, 0.55),
      (0.0, -0.15, 0.7),
    ]) {
      canvas.drawCircle(
        top + Offset(r * dx, r * dy),
        r * k,
        _fill(_dark(leaf, 0.1)),
      );
    }
    canvas.drawCircle(
      top + Offset(-r * 0.12, -r * 0.25),
      r * 0.5,
      _fill(_light(leaf, 0.14)),
    );
    if (leaf != s.accent) {
      for (final (dx, dy) in const [
        (-0.5, 0.3),
        (0.1, 0.25),
        (0.5, 0.05),
        (-0.2, -0.3),
        (0.3, -0.35),
      ]) {
        canvas.drawCircle(
          top + Offset(r * dx, r * dy),
          r * 0.11,
          _fill(s.accent),
        );
      }
    }
  }

  void _pine(Canvas canvas, Offset c, double r) {
    final leaf = Color.lerp(
      s.near,
      const Color(0xFF14532D),
      s.snow && !s.night ? 0.65 : 0.4,
    )!;
    canvas.drawRect(
      Rect.fromLTRB(
        c.dx - r * 0.07,
        c.dy - r * 0.3,
        c.dx + r * 0.07,
        c.dy + r * 0.1,
      ),
      _fill(const Color(0xFF6B4226)),
    );
    for (var i = 0; i < 3; i++) {
      final y = c.dy - r * (0.15 + i * 0.36);
      final half = r * (0.42 - i * 0.1);
      final tip = Offset(c.dx, y - r * 0.6);
      canvas.drawPath(
        Path()
          ..moveTo(c.dx - half, y)
          ..lineTo(tip.dx, tip.dy)
          ..lineTo(c.dx + half, y)
          ..close(),
        _fill(_light(leaf, i * 0.07)),
      );
      if (s.snow) {
        canvas.drawPath(
          Path()
            ..moveTo(c.dx - half * 0.4, y - r * 0.36)
            ..lineTo(tip.dx, tip.dy)
            ..lineTo(c.dx + half * 0.4, y - r * 0.36)
            ..close(),
          _fill(Colors.white.withValues(alpha: 0.85)),
        );
      }
    }
  }

  void _palm(Canvas canvas, Offset c, double r, double lean) {
    final top = c + Offset(r * 0.28 * lean, -r);
    canvas.drawPath(
      Path()
        ..moveTo(c.dx, c.dy)
        ..quadraticBezierTo(c.dx, c.dy - r * 0.6, top.dx, top.dy),
      Paint()
        ..color = const Color(0xFF9A6533)
        ..style = PaintingStyle.stroke
        ..strokeCap = StrokeCap.round
        ..strokeWidth = r * 0.09,
    );
    for (var i = 0; i < 6; i++) {
      final a = pi + i * pi / 5;
      final end = top + Offset(cos(a) * r * 0.55, sin(a) * r * 0.25 + r * 0.16);
      final mid = top + Offset(cos(a) * r * 0.32, sin(a) * r * 0.42 - r * 0.02);
      canvas.drawPath(
        Path()
          ..moveTo(top.dx, top.dy)
          ..quadraticBezierTo(mid.dx, mid.dy - r * 0.08, end.dx, end.dy)
          ..quadraticBezierTo(mid.dx, mid.dy + r * 0.09, top.dx, top.dy),
        _fill(i.isEven ? const Color(0xFF2F8F4E) : const Color(0xFF46A85F)),
      );
    }
  }

  void _hive(Canvas canvas, Offset c, double r) => paintHive(canvas, c, r, 0);

  void _flower(Canvas canvas, Offset c, double r, Color color) {
    canvas.drawLine(
      c,
      c + Offset(0, r * 2.6),
      Paint()
        ..color = _dark(s.near, 0.35)
        ..strokeWidth = r * 0.35,
    );
    for (var i = 0; i < 5; i++) {
      final a = i * 2 * pi / 5 - pi / 2;
      canvas.drawCircle(
        c + Offset(cos(a), sin(a)) * r * 0.75,
        r * 0.6,
        _fill(color),
      );
    }
    canvas.drawCircle(c, r * 0.5, _fill(const Color(0xFFFBBF24)));
  }

  void _sunflower(Canvas canvas, Offset c, double r) {
    canvas.drawLine(
      c,
      c + Offset(0, r * 2.4),
      Paint()
        ..color = const Color(0xFF3F7A2A)
        ..strokeWidth = r * 0.28,
    );
    for (var i = 0; i < 10; i++) {
      final a = i * pi / 5;
      canvas.drawCircle(
        c + Offset(cos(a), sin(a)) * r * 0.78,
        r * 0.32,
        _fill(i.isEven ? const Color(0xFFFBBF24) : const Color(0xFFF59E0B)),
      );
    }
    canvas.drawCircle(c, r * 0.6, _fill(const Color(0xFF6B3410)));
  }

  void _lavender(Canvas canvas, Offset c, double r) {
    canvas.drawLine(
      c,
      c + Offset(0, r * 1.3),
      Paint()
        ..color = const Color(0xFF4D7A45)
        ..strokeWidth = r * 0.16,
    );
    for (var i = 0; i < 4; i++) {
      canvas.drawOval(
        Rect.fromCenter(
          center: c - Offset(0, r * (i * 0.3 - 0.1)),
          width: r * (0.62 - i * 0.12),
          height: r * 0.42,
        ),
        _fill(i.isEven ? const Color(0xFF8B5CF6) : const Color(0xFFB79AF5)),
      );
    }
  }

  @override
  bool shouldRepaint(_ScenePainter old) => old.s != s;
}

/// A rounded straw beehive standing on [base], [r] being half its width.
void paintHive(Canvas canvas, Offset base, double r, double outline) {
  const line = Color(0xFF3B1D06);
  final rings = [
    for (final (i, k) in const [0.92, 1.0, 0.92, 0.72, 0.42].indexed)
      RRect.fromRectAndRadius(
        Rect.fromCenter(
          center: base - Offset(0, r * (0.2 + i * 0.4)),
          width: r * 2 * k,
          height: r * 0.48,
        ),
        Radius.circular(r * 0.24),
      ),
  ];
  if (outline > 0) {
    final p = Paint()
      ..color = line
      ..style = PaintingStyle.stroke
      ..strokeJoin = StrokeJoin.round
      ..strokeWidth = outline * 2;
    for (final ring in rings) {
      canvas
        ..drawRRect(ring.shift(Offset(0, outline)), p)
        ..drawRRect(ring, p);
    }
  }
  for (final (i, ring) in rings.indexed) {
    canvas.drawRRect(
      ring,
      Paint()
        ..color = i.isEven ? const Color(0xFFF59E0B) : const Color(0xFFFBBF24),
    );
    canvas.drawRRect(
      RRect.fromRectAndRadius(
        Rect.fromLTWH(
          ring.left + r * 0.18,
          ring.top + r * 0.07,
          ring.width * 0.4,
          r * 0.1,
        ),
        Radius.circular(r * 0.05),
      ),
      Paint()..color = Colors.white.withValues(alpha: 0.4),
    );
  }
  canvas.drawOval(
    Rect.fromCenter(
      center: base - Offset(0, r * 0.34),
      width: r * 0.6,
      height: r * 0.62,
    ),
    Paint()..color = line,
  );
}
