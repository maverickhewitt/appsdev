import 'dart:math';

import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';

import '../game/skins.dart';
import '../game/zap_game.dart';
import '../theme.dart';
import 'zap_painter.dart';

typedef _Draw = void Function(Canvas canvas, Size size);

class _DrawPainter extends CustomPainter {
  const _DrawPainter(this.draw, this.id);
  final _Draw draw;
  final Object id;

  @override
  void paint(Canvas canvas, Size size) => draw(canvas, size);

  @override
  bool shouldRepaint(_DrawPainter old) => old.id != id;
}

/// A pickup from the board as a small picture.
class PickupIcon extends StatelessWidget {
  const PickupIcon(this.kind, {super.key, this.size = 24});
  final Cell kind;
  final double size;

  @override
  Widget build(BuildContext context) => CustomPaint(
    size: Size.square(size),
    // Pickups fill about two thirds of their cell.
    painter: _DrawPainter(
      (c, s) => Pieces.pickup(c, s.center(Offset.zero), s.width * 1.45, kind),
      kind,
    ),
  );
}

class BallIcon extends StatelessWidget {
  const BallIcon(this.skin, {super.key, this.size = 44});
  final BallSkin skin;
  final double size;

  @override
  Widget build(BuildContext context) => CustomPaint(
    size: Size.square(size),
    painter: _DrawPainter((canvas, s) {
      final r = s.width * 0.34, c = s.center(Offset.zero);
      final trail = skin.trail;
      if (trail != null) {
        for (var k = 3; k > 0; k--) {
          canvas.drawCircle(
            c + Offset(-r, r) * 0.42 * k.toDouble(),
            r * (1 - k * 0.2),
            Paint()..color = Color(trail).withValues(alpha: 0.6 - k * 0.13),
          );
        }
      }
      Pieces.ball(canvas, c, r, skin);
    }, skin),
  );
}

/// Gem count pill.
class GemChip extends StatelessWidget {
  const GemChip(this.gems, {super.key});
  final int gems;

  @override
  Widget build(BuildContext context) => HudChip(
    child: Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        const PickupIcon(Cell.gem, size: 24),
        const SizedBox(width: 6),
        Text('$gems'),
      ],
    ),
  );
}

/// App emblem: a glowing ball smashing into a brick. Fills its box.
class ZapEmblem extends StatelessWidget {
  const ZapEmblem({super.key});

  @override
  Widget build(BuildContext context) => const CustomPaint(
    size: Size.square(100),
    painter: _DrawPainter(_emblem, 'emblem'),
  );

  static void _emblem(Canvas canvas, Size size) {
    canvas.save();
    canvas.scale(size.shortestSide / 100);
    final label = LabelCache();
    void brick(double x, double y, double u, Color color, String text) {
      final cell = Rect.fromLTWH(x, y, u, u);
      Pieces.brick(canvas, cell, color);
      label.paint(
        canvas,
        text,
        cell.center - Offset(0, u * 0.015),
        u * 1.35,
        Neon.ink,
      );
    }

    // Trail first, so the bricks and the ball sit on top of it.
    const hit = Offset(68, 67);
    for (var i = 5; i > 0; i--) {
      canvas.drawCircle(
        hit + Offset(6.2 * i, 5.4 * i),
        15.0 - i * 1.7,
        Paint()..color = Neon.lime.withValues(alpha: 0.75 - i * 0.11),
      );
    }
    brick(0, 2, 58, const Color(0xFFFF77C8), '9');
    brick(59, 0, 41, const Color(0xFF38DDF8), '4');
    brick(7, 61, 38, const Color(0xFF8B8EFF), '2');
    final star = Path();
    for (var i = 0; i < 16; i++) {
      final a = i * pi / 8 + 0.2, r = i.isEven ? 25.0 : 15.0;
      final p = hit + Offset(cos(a), sin(a)) * r;
      i == 0 ? star.moveTo(p.dx, p.dy) : star.lineTo(p.dx, p.dy);
    }
    star.close();
    canvas.drawPath(
      star,
      Paint()
        ..color = Neon.ink
        ..style = PaintingStyle.stroke
        ..strokeJoin = StrokeJoin.round
        ..strokeWidth = 6,
    );
    canvas.drawPath(star, Paint()..color = const Color(0xFFFFE27A));
    Pieces.ball(canvas, hit, 17, ballSkins.first);
    label.clear();
    canvas.restore();
  }
}
