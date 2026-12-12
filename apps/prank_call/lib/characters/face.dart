import 'dart:math';

import 'package:flutter/scheduler.dart';
import 'package:material_ui/material_ui.dart';

import 'character.dart';

const _ink = Color(0xFF0B0D1A);

/// Animated cartoon character: idle bob, blinking, talking mouth and an
/// optional jump-scare zoom. Everything is drawn in code (no image assets).
class CharacterFace extends StatefulWidget {
  const CharacterFace({
    super.key,
    required this.look,
    this.speaking = false,
    this.animate = true,
    this.scare = 0,
    this.background = true,
  });

  final Look look;
  final bool speaking;
  final bool animate;

  /// 0..1 jump-scare amount (zooms the face and tints the screen red).
  final double scare;
  final bool background;

  @override
  State<CharacterFace> createState() => _CharacterFaceState();
}

class _CharacterFaceState extends State<CharacterFace>
    with SingleTickerProviderStateMixin {
  late final Ticker _ticker;
  double _t = 0;

  @override
  void initState() {
    super.initState();
    _ticker = createTicker((e) => setState(() => _t = e.inMicroseconds / 1e6));
    if (widget.animate) _ticker.start();
  }

  @override
  void didUpdateWidget(CharacterFace old) {
    super.didUpdateWidget(old);
    if (widget.animate && !_ticker.isActive) _ticker.start();
    if (!widget.animate && _ticker.isActive) _ticker.stop();
  }

  @override
  void dispose() {
    _ticker.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return CustomPaint(
      painter: FacePainter(
        look: widget.look,
        t: _t,
        speaking: widget.speaking,
        scare: widget.scare,
        background: widget.background,
      ),
      size: Size.infinite,
    );
  }
}

class FacePainter extends CustomPainter {
  FacePainter({
    required this.look,
    required this.t,
    required this.speaking,
    required this.scare,
    required this.background,
  });

  final Look look;
  final double t;
  final bool speaking;
  final double scare;
  final bool background;

  late double R;
  late Offset c;

  Paint _fill(Color col) => Paint()..color = col;
  Paint get _stroke => Paint()
    ..style = PaintingStyle.stroke
    ..strokeWidth = R * 0.06
    ..strokeJoin = StrokeJoin.round
    ..strokeCap = StrokeCap.round
    ..color = _ink;

  void _shape(Canvas canvas, Path p, Color col) {
    canvas.drawPath(p, _fill(col));
    canvas.drawPath(p, _stroke);
  }

  Path _oval(Offset center, double w, double h) =>
      Path()..addOval(Rect.fromCenter(center: center, width: w, height: h));

  @override
  void paint(Canvas canvas, Size size) {
    if (background) {
      canvas.drawRect(
        Offset.zero & size,
        Paint()
          ..shader = LinearGradient(
            begin: Alignment.topCenter,
            end: Alignment.bottomCenter,
            colors: [look.bgTop, look.bgBottom],
          ).createShader(Offset.zero & size),
      );
    }
    R = min(size.width, size.height * 0.8) * 0.3;
    final bob = sin(t * 2.1) * R * 0.03;
    c = Offset(size.width / 2, size.height * 0.47 + bob);

    canvas.save();
    if (scare > 0) {
      final z = 1 + scare * 0.9;
      canvas.translate(c.dx, c.dy);
      canvas.scale(z);
      canvas.translate(-c.dx, -c.dy);
      canvas.translate(sin(t * 90) * R * 0.05 * scare, 0);
    }
    final tilt = speaking ? sin(t * 2.7) * 0.03 : sin(t * 1.3) * 0.015;
    canvas.translate(c.dx, c.dy);
    canvas.rotate(tilt);
    canvas.translate(-c.dx, -c.dy);

    _body(canvas, size);
    _behindHead(canvas);
    _head(canvas);
    _face(canvas);
    _hats(canvas);
    canvas.restore();

    if (scare > 0) {
      canvas.drawRect(
        Offset.zero & size,
        _fill(const Color(0xFFFF0000).withValues(alpha: 0.25 * scare)),
      );
    }
  }

  // ------------------------------------------------------------------ body

  void _body(Canvas canvas, Size size) {
    final outfit = look.outfit;
    if (outfit == null) return;
    // neck
    _shape(
      canvas,
      Path()..addRect(
        Rect.fromCenter(
          center: c + Offset(0, R * 1.15),
          width: R * 0.7,
          height: R * 0.6,
        ),
      ),
      look.skin,
    );
    if (look.extra == Extra.vampire) {
      // tall cape collar with red lining
      final collar = Path()
        ..moveTo(c.dx - R * 1.6, c.dy + R * 1.55)
        ..lineTo(c.dx - R * 1.35, c.dy - R * 0.2)
        ..lineTo(c.dx - R * 0.4, c.dy + R * 1.2)
        ..lineTo(c.dx + R * 0.4, c.dy + R * 1.2)
        ..lineTo(c.dx + R * 1.35, c.dy - R * 0.2)
        ..lineTo(c.dx + R * 1.6, c.dy + R * 1.55)
        ..close();
      _shape(canvas, collar, const Color(0xFFB3132E));
    }
    final body = Path()
      ..addRRect(
        RRect.fromRectAndRadius(
          Rect.fromCenter(
            center: c + Offset(0, R * 2.35),
            width: R * 3.2,
            height: R * 2.4,
          ),
          Radius.circular(R * 0.9),
        ),
      );
    _shape(canvas, body, outfit);
    switch (look.extra) {
      case Extra.santa:
        // white fur trim down the middle and at the collar
        _shape(
          canvas,
          Path()..addRRect(
            RRect.fromRectAndRadius(
              Rect.fromCenter(
                center: c + Offset(0, R * 2.3),
                width: R * 0.45,
                height: R * 2.2,
              ),
              Radius.circular(R * 0.2),
            ),
          ),
          Colors.white,
        );
      case Extra.police:
        // badge + collar
        final badge = Path();
        for (var i = 0; i < 12; i++) {
          final a = -pi / 2 + i * pi / 6;
          final r = i.isEven ? R * 0.22 : R * 0.13;
          final p = c + Offset(R * 0.75, R * 1.85) + Offset(cos(a), sin(a)) * r;
          i == 0 ? badge.moveTo(p.dx, p.dy) : badge.lineTo(p.dx, p.dy);
        }
        badge.close();
        _shape(canvas, badge, const Color(0xFFFFC83D));
        final collar = Path()
          ..moveTo(c.dx - R * 0.45, c.dy + R * 1.3)
          ..lineTo(c.dx, c.dy + R * 1.75)
          ..lineTo(c.dx + R * 0.45, c.dy + R * 1.3)
          ..lineTo(c.dx + R * 0.7, c.dy + R * 1.45)
          ..lineTo(c.dx, c.dy + R * 2.05)
          ..lineTo(c.dx - R * 0.7, c.dy + R * 1.45)
          ..close();
        _shape(canvas, collar, const Color(0xFF173A73));
      case Extra.clown:
        // ruffled collar
        for (var i = -3; i <= 3; i++) {
          _shape(
            canvas,
            _oval(c + Offset(i * R * 0.42, R * 1.4), R * 0.55, R * 0.4),
            i.isEven ? const Color(0xFFFFD23F) : const Color(0xFF2EC4F2),
          );
        }
      default:
        break;
    }
  }

  void _behindHead(Canvas canvas) {
    if (look.extra == Extra.clown) {
      final colors = [const Color(0xFFFF7A1A), const Color(0xFF34C759)];
      for (final side in [-1.0, 1.0]) {
        for (var k = 0; k < 3; k++) {
          _shape(
            canvas,
            Path()..addOval(
              Rect.fromCircle(
                center:
                    c +
                    Offset(
                      side * R * (1.0 + 0.12 * (k % 2)),
                      -R * 0.55 + k * R * 0.38,
                    ),
                radius: R * 0.34,
              ),
            ),
            colors[k % 2],
          );
        }
      }
    }
  }

  // ------------------------------------------------------------------ head

  Path _headPath() {
    switch (look.head) {
      case HeadShape.round:
        return _oval(c, R * 2.0, R * 2.25);
      case HeadShape.square:
        return Path()..addRRect(
          RRect.fromRectAndRadius(
            Rect.fromCenter(center: c, width: R * 2.15, height: R * 2.25),
            Radius.circular(R * 0.55),
          ),
        );
      case HeadShape.alien:
        return Path()
          ..moveTo(c.dx, c.dy - R * 1.25)
          ..cubicTo(
            c.dx + R * 1.55,
            c.dy - R * 1.25,
            c.dx + R * 1.1,
            c.dy + R * 0.55,
            c.dx,
            c.dy + R * 1.15,
          )
          ..cubicTo(
            c.dx - R * 1.1,
            c.dy + R * 0.55,
            c.dx - R * 1.55,
            c.dy - R * 1.25,
            c.dx,
            c.dy - R * 1.25,
          );
      case HeadShape.ghost:
        final p = Path()
          ..moveTo(c.dx - R * 1.15, c.dy + R * 1.9)
          ..lineTo(c.dx - R * 1.15, c.dy - R * 0.1)
          ..arcToPoint(
            Offset(c.dx + R * 1.15, c.dy - R * 0.1),
            radius: Radius.circular(R * 1.15),
          )
          ..lineTo(c.dx + R * 1.15, c.dy + R * 1.9);
        // wavy hem
        const waves = 4;
        final w = R * 2.3 / waves;
        for (var i = 0; i < waves; i++) {
          final x0 = c.dx + R * 1.15 - i * w;
          final dip = sin(t * 3 + i) * R * 0.08;
          p.quadraticBezierTo(
            x0 - w / 2,
            c.dy + R * 2.25 + dip,
            x0 - w,
            c.dy + R * 1.9,
          );
        }
        return p..close();
    }
  }

  void _head(Canvas canvas) {
    if (look.head == HeadShape.ghost) {
      // soft glow
      canvas.drawPath(
        _headPath(),
        Paint()
          ..color = Colors.white.withValues(alpha: 0.25 + 0.1 * sin(t * 2))
          ..maskFilter = MaskFilter.blur(BlurStyle.normal, R * 0.3),
      );
    }
    _shape(canvas, _headPath(), look.skin);
  }

  // ------------------------------------------------------------------ face

  double get _blink {
    final phase = t % 3.7;
    return phase < 0.14 ? (1 - sin(phase / 0.14 * pi)).clamp(0.1, 1.0) : 1.0;
  }

  double get _mouthOpen {
    if (!speaking) return 0;
    final v = 0.35 + 0.65 * (sin(t * 13).abs()) * (0.6 + 0.4 * sin(t * 5.3));
    return v.clamp(0.0, 1.0);
  }

  void _face(Canvas canvas) {
    final ex = R * 0.42;
    final ey = c.dy - R * 0.12;
    final blink = _blink;
    final gaze = Offset(sin(t * 0.7) * R * 0.04, cos(t * 0.5) * R * 0.02);

    // cheeks
    if (look.extra == Extra.santa || look.extra == Extra.clown) {
      final col = look.extra == Extra.clown
          ? const Color(0xFFFF4D6D)
          : const Color(0xFFFF8FA3);
      for (final s in [-1.0, 1.0]) {
        canvas.drawCircle(
          Offset(c.dx + s * R * 0.65, c.dy + R * 0.22),
          R * 0.18,
          _fill(col.withValues(alpha: 0.7)),
        );
      }
    }

    // zombie stitches
    if (look.extra == Extra.zombie) {
      final y = c.dy - R * 0.62;
      final st = _stroke..strokeWidth = R * 0.04;
      canvas.drawLine(
        Offset(c.dx - R * 0.6, y),
        Offset(c.dx + R * 0.3, y - R * 0.12),
        st,
      );
      for (var i = 0; i < 5; i++) {
        final x = c.dx - R * 0.5 + i * R * 0.18;
        final yy = y - i * R * 0.026;
        canvas.drawLine(Offset(x, yy - R * 0.08), Offset(x, yy + R * 0.08), st);
      }
      canvas.drawCircle(
        Offset(c.dx + R * 0.55, c.dy + R * 0.25),
        R * 0.14,
        _fill(const Color(0xFF6E9A5C)),
      );
    }

    // eyes
    if (look.extra == Extra.monster) {
      _eye(canvas, Offset(c.dx, ey), R * 0.42, R * 0.45, blink, gaze * 2);
    } else if (look.head == HeadShape.alien) {
      for (final s in [-1.0, 1.0]) {
        canvas.save();
        canvas.translate(c.dx + s * R * 0.48, ey + R * 0.05);
        canvas.rotate(s * 0.45);
        final p = _oval(Offset.zero, R * 0.62, R * 0.36 * blink);
        _shape(canvas, p, _ink);
        canvas.drawCircle(
          Offset(-R * 0.1, -R * 0.06 * blink),
          R * 0.06,
          _fill(Colors.white.withValues(alpha: 0.8)),
        );
        canvas.restore();
      }
    } else if (look.eyeGlow != null) {
      for (final s in [-1.0, 1.0]) {
        _shape(
          canvas,
          _oval(Offset(c.dx + s * ex * 0.85, ey), R * 0.34, R * 0.5 * blink),
          look.eyeGlow!,
        );
      }
    } else {
      final small = look.extra == Extra.zombie;
      _eye(canvas, Offset(c.dx - ex, ey), R * 0.21, R * 0.25, blink, gaze);
      _eye(
        canvas,
        Offset(c.dx + ex, ey),
        small ? R * 0.16 : R * 0.21,
        small ? R * 0.18 : R * 0.25,
        blink,
        small ? gaze + Offset(R * 0.04, R * 0.03) : gaze,
      );
    }

    // brows
    if (look.head != HeadShape.ghost &&
        look.head != HeadShape.alien &&
        look.extra != Extra.monster) {
      final santa = look.extra == Extra.santa;
      final brow = _stroke
        ..strokeWidth = santa ? R * 0.14 : R * 0.08
        ..color = santa ? Colors.white : _ink;
      final lift = speaking ? sin(t * 4).abs() * R * 0.04 : 0.0;
      for (final s in [-1.0, 1.0]) {
        final inner = Offset(
          c.dx + s * R * 0.2,
          ey - R * (look.angryBrows ? 0.26 : 0.36) - lift,
        );
        final outer = Offset(c.dx + s * R * 0.62, ey - R * 0.38 - lift);
        canvas.drawLine(inner, outer, brow);
      }
    }

    // santa beard (under the mouth)
    if (look.extra == Extra.santa) {
      final beard = Path();
      for (var i = 0; i <= 8; i++) {
        final a = pi * (0.05 + 0.9 * i / 8);
        beard.addOval(
          Rect.fromCircle(
            center: Offset(
              c.dx + cos(a) * R * 0.85,
              c.dy + R * 0.35 + sin(a) * R * 0.85,
            ),
            radius: R * 0.36,
          ),
        );
      }
      canvas.drawPath(beard, _stroke..strokeWidth = R * 0.08);
      canvas.drawPath(beard, _fill(Colors.white));
    }

    // nose
    switch (look.extra) {
      case Extra.clown:
        _shape(
          canvas,
          _oval(Offset(c.dx, c.dy + R * 0.15), R * 0.34, R * 0.32),
          const Color(0xFFFF2D3D),
        );
      case Extra.santa:
        _shape(
          canvas,
          _oval(Offset(c.dx, c.dy + R * 0.15), R * 0.24, R * 0.2),
          const Color(0xFFFFA9A0),
        );
      case Extra.alien || Extra.monster:
        break;
      default:
        if (look.head != HeadShape.ghost) {
          _shape(
            canvas,
            _oval(Offset(c.dx, c.dy + R * 0.15), R * 0.18, R * 0.15),
            Color.lerp(look.skin, Colors.brown, 0.25)!,
          );
        }
    }

    _mouth(canvas);

    if (look.extra == Extra.santa) {
      // mustache on top of the mouth
      for (final s in [-1.0, 1.0]) {
        _shape(
          canvas,
          _oval(
            Offset(c.dx + s * R * 0.25, c.dy + R * 0.35),
            R * 0.5,
            R * 0.24,
          ),
          Colors.white,
        );
      }
    }
  }

  void _eye(
    Canvas canvas,
    Offset at,
    double rx,
    double ry,
    double blink,
    Offset gaze,
  ) {
    _shape(canvas, _oval(at, rx * 2, ry * 2 * blink), Colors.white);
    if (blink > 0.4) {
      canvas.drawCircle(at + gaze, rx * 0.5, _fill(_ink));
      canvas.drawCircle(
        at + gaze + Offset(-rx * 0.18, -rx * 0.2),
        rx * 0.16,
        _fill(Colors.white),
      );
    }
  }

  void _mouth(Canvas canvas) {
    final o = _mouthOpen;
    final m = Offset(c.dx, c.dy + R * (look.extra == Extra.santa ? 0.55 : 0.5));
    final w = R * (look.extra == Extra.clown ? 0.75 : 0.55);
    if (o < 0.05 && look.head != HeadShape.ghost) {
      // closed: a smile (or frown for angry characters)
      final frown = look.angryBrows && look.extra != Extra.clown;
      final p = Path()
        ..moveTo(m.dx - w / 2, m.dy)
        ..quadraticBezierTo(
          m.dx,
          m.dy + (frown ? -1 : 1) * R * 0.18,
          m.dx + w / 2,
          m.dy,
        );
      if (look.extra == Extra.clown) {
        canvas.drawPath(
          p,
          _stroke
            ..strokeWidth = R * 0.2
            ..color = const Color(0xFFE0162B),
        );
      }
      canvas.drawPath(p, _stroke..strokeWidth = R * 0.07);
      if (look.fangs) _fangs(canvas, Offset(m.dx, m.dy + R * 0.02), w);
      return;
    }
    final h = R * (0.08 + 0.34 * o);
    final rect = Rect.fromCenter(
      center: m + Offset(0, h * 0.3),
      width: w,
      height: h,
    );
    final mouth = Path()
      ..addRRect(RRect.fromRectAndRadius(rect, Radius.circular(h / 2)));
    if (look.extra == Extra.clown) {
      canvas.drawPath(
        mouth,
        _stroke
          ..strokeWidth = R * 0.18
          ..color = const Color(0xFFE0162B),
      );
    }
    _shape(
      canvas,
      mouth,
      look.head == HeadShape.ghost ? _ink : const Color(0xFF5A0F1E),
    );
    if (look.head != HeadShape.ghost) {
      canvas.save();
      canvas.clipPath(mouth);
      canvas.drawRect(
        Rect.fromLTWH(rect.left, rect.top, rect.width, h * 0.22),
        _fill(Colors.white),
      );
      canvas.drawOval(
        Rect.fromCenter(
          center: Offset(m.dx, rect.bottom),
          width: w * 0.6,
          height: h * 0.6,
        ),
        _fill(const Color(0xFFFF6B81)),
      );
      canvas.restore();
      canvas.drawPath(mouth, _stroke);
      if (look.fangs) _fangs(canvas, Offset(m.dx, rect.top), w);
    }
  }

  void _fangs(Canvas canvas, Offset top, double w) {
    for (final s in [-1.0, 1.0]) {
      final x = top.dx + s * w * 0.28;
      final p = Path()
        ..moveTo(x - R * 0.07, top.dy)
        ..lineTo(x + R * 0.07, top.dy)
        ..lineTo(x, top.dy + R * 0.2)
        ..close();
      _shape(canvas, p, Colors.white);
    }
  }

  // ------------------------------------------------------------------ hats

  void _hats(Canvas canvas) {
    switch (look.extra) {
      case Extra.santa:
        final hat = Path()
          ..moveTo(c.dx - R * 1.05, c.dy - R * 0.72)
          ..quadraticBezierTo(
            c.dx - R * 0.6,
            c.dy - R * 1.9,
            c.dx + R * 0.4,
            c.dy - R * 1.85,
          )
          ..quadraticBezierTo(
            c.dx + R * 1.2,
            c.dy - R * 1.8,
            c.dx + R * 1.45,
            c.dy - R * 1.05,
          )
          ..lineTo(c.dx + R * 1.05, c.dy - R * 0.72)
          ..close();
        _shape(canvas, hat, const Color(0xFFD7263D));
        _shape(
          canvas,
          Path()..addRRect(
            RRect.fromRectAndRadius(
              Rect.fromCenter(
                center: c + Offset(0, -R * 0.78),
                width: R * 2.35,
                height: R * 0.42,
              ),
              Radius.circular(R * 0.21),
            ),
          ),
          Colors.white,
        );
        _shape(
          canvas,
          _oval(c + Offset(R * 1.45, -R * 1.02), R * 0.42, R * 0.42),
          Colors.white,
        );
      case Extra.police:
        final crown = Path()
          ..moveTo(c.dx - R * 1.0, c.dy - R * 0.72)
          ..lineTo(c.dx - R * 1.2, c.dy - R * 1.35)
          ..quadraticBezierTo(
            c.dx,
            c.dy - R * 1.7,
            c.dx + R * 1.2,
            c.dy - R * 1.35,
          )
          ..lineTo(c.dx + R * 1.0, c.dy - R * 0.72)
          ..close();
        _shape(canvas, crown, const Color(0xFF173A73));
        _shape(
          canvas,
          Path()..addRRect(
            RRect.fromRectAndRadius(
              Rect.fromCenter(
                center: c + Offset(0, -R * 0.75),
                width: R * 2.15,
                height: R * 0.28,
              ),
              Radius.circular(R * 0.1),
            ),
          ),
          _ink,
        );
        final badge = Path();
        for (var i = 0; i < 10; i++) {
          final a = -pi / 2 + i * pi / 5;
          final r = i.isEven ? R * 0.2 : R * 0.1;
          final p = c + Offset(0, -R * 1.15) + Offset(cos(a), sin(a)) * r;
          i == 0 ? badge.moveTo(p.dx, p.dy) : badge.lineTo(p.dx, p.dy);
        }
        _shape(canvas, badge..close(), const Color(0xFFFFC83D));
      case Extra.alien:
        for (final s in [-1.0, 1.0]) {
          final sway = sin(t * 3 + s) * R * 0.08;
          final base = c + Offset(s * R * 0.35, -R * 1.15);
          final tip = c + Offset(s * R * 0.7 + sway, -R * 1.85);
          canvas.drawLine(base, tip, _stroke..strokeWidth = R * 0.08);
          canvas.drawCircle(
            tip,
            R * 0.2,
            Paint()
              ..color = const Color(0xFFFFE066).withValues(alpha: 0.5)
              ..maskFilter = MaskFilter.blur(BlurStyle.normal, R * 0.12),
          );
          _shape(
            canvas,
            _oval(tip, R * 0.26, R * 0.26),
            const Color(0xFFFFE066),
          );
        }
      case Extra.vampire:
        final hair = Path()
          ..moveTo(c.dx - R * 1.02, c.dy - R * 0.1)
          ..quadraticBezierTo(
            c.dx - R * 1.1,
            c.dy - R * 1.25,
            c.dx,
            c.dy - R * 1.15,
          )
          ..quadraticBezierTo(
            c.dx + R * 1.1,
            c.dy - R * 1.25,
            c.dx + R * 1.02,
            c.dy - R * 0.1,
          )
          ..quadraticBezierTo(
            c.dx + R * 0.7,
            c.dy - R * 0.75,
            c.dx,
            c.dy - R * 0.45,
          )
          ..quadraticBezierTo(
            c.dx - R * 0.7,
            c.dy - R * 0.75,
            c.dx - R * 1.02,
            c.dy - R * 0.1,
          )
          ..close();
        _shape(canvas, hair, const Color(0xFF16121C));
      case Extra.zombie:
        final hair = Path()..moveTo(c.dx - R * 1.0, c.dy - R * 0.8);
        for (var i = 0; i < 7; i++) {
          final x = c.dx - R * 1.0 + (i + 0.5) * R * 2.0 / 7;
          hair
            ..lineTo(x, c.dy - R * (1.4 + 0.15 * (i % 2)))
            ..lineTo(x + R * 0.14, c.dy - R * 0.95);
        }
        hair
          ..lineTo(c.dx + R * 1.0, c.dy - R * 0.8)
          ..close();
        _shape(canvas, hair, const Color(0xFF3B2F25));
      case Extra.monster:
        for (final s in [-1.0, 1.0]) {
          final horn = Path()
            ..moveTo(c.dx + s * R * 0.45, c.dy - R * 1.0)
            ..quadraticBezierTo(
              c.dx + s * R * 1.05,
              c.dy - R * 1.3,
              c.dx + s * R * 0.95,
              c.dy - R * 1.85,
            )
            ..quadraticBezierTo(
              c.dx + s * R * 0.7,
              c.dy - R * 1.35,
              c.dx + s * R * 0.15,
              c.dy - R * 1.08,
            )
            ..close();
          _shape(canvas, horn, const Color(0xFFFFE9B0));
        }
      default:
        break;
    }
  }

  @override
  bool shouldRepaint(covariant FacePainter old) =>
      old.t != t ||
      old.speaking != speaking ||
      old.scare != scare ||
      old.look != look;
}
