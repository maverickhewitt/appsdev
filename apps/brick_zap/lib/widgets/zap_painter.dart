import 'dart:math';
import 'dart:typed_data';
import 'dart:ui' as ui;

import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';

import '../game/skins.dart';
import '../game/zap_game.dart';
import '../theme.dart';
import 'board_controller.dart';

/// Draws single game pieces; shared by the board, the logo and the store art.
abstract final class Pieces {
  static final _fill = Paint();

  static void brick(Canvas canvas, Rect cell, Color color, {double flash = 0}) {
    final u = cell.width;
    final box = cell.deflate(u * 0.025);
    final radius = Radius.circular(u * 0.17);
    canvas.drawRRect(
      RRect.fromRectAndRadius(box, radius),
      _fill..color = Neon.ink,
    );
    final inner = box.deflate(u * 0.045);
    final r2 = Radius.circular(u * 0.13);
    canvas.drawRRect(
      RRect.fromRectAndRadius(inner, r2),
      _fill..color = Color.lerp(color, Colors.black, 0.45)!,
    );
    // A hit brick sinks into its lip for a moment.
    final sink = u * 0.06 * flash;
    final face = Rect.fromLTRB(
      inner.left,
      inner.top + sink,
      inner.right,
      inner.bottom - u * 0.1 + sink,
    );
    canvas.drawRRect(
      RRect.fromRectAndRadius(face, r2),
      _fill..color = Color.lerp(color, Colors.white, flash * 0.65)!,
    );
    canvas.drawRRect(
      RRect.fromRectAndRadius(
        Rect.fromLTWH(
          face.left + u * 0.1,
          face.top + u * 0.06,
          face.width - u * 0.2,
          u * 0.09,
        ),
        Radius.circular(u * 0.05),
      ),
      _fill..color = const Color(0x8CFFFFFF),
    );
  }

  static void pickup(Canvas canvas, Offset c, double u, Cell kind) {
    switch (kind) {
      case Cell.plusBall:
        canvas.drawCircle(c, u * 0.3, _fill..color = Neon.ink);
        canvas.drawCircle(c, u * 0.26, _fill..color = Neon.lime);
        canvas.drawCircle(c, u * 0.2, _fill..color = Neon.well);
        _plus(canvas, c, u * 0.12, u * 0.07, const Color(0xFFBEF264));
      case Cell.gem:
        gem(canvas, c, u * 0.27);
      case Cell.laserRow || Cell.laserCol:
        canvas.drawCircle(c, u * 0.33, _fill..color = Neon.ink);
        canvas.drawCircle(c, u * 0.29, _fill..color = Neon.danger);
        canvas.drawCircle(c, u * 0.22, _fill..color = const Color(0xFF3A0B1B));
        canvas.save();
        canvas.translate(c.dx, c.dy);
        if (kind == Cell.laserCol) canvas.rotate(pi / 2);
        // A double-headed arrow shows which way the beam goes.
        final arrow = Path()
          ..moveTo(-u * 0.19, 0)
          ..lineTo(-u * 0.09, -u * 0.09)
          ..lineTo(-u * 0.09, -u * 0.03)
          ..lineTo(u * 0.09, -u * 0.03)
          ..lineTo(u * 0.09, -u * 0.09)
          ..lineTo(u * 0.19, 0)
          ..lineTo(u * 0.09, u * 0.09)
          ..lineTo(u * 0.09, u * 0.03)
          ..lineTo(-u * 0.09, u * 0.03)
          ..lineTo(-u * 0.09, u * 0.09)
          ..close();
        canvas.drawPath(arrow, _fill..color = const Color(0xFFFFD9E0));
        canvas.restore();
      case Cell.empty || Cell.brick:
        break;
    }
  }

  static void _plus(Canvas canvas, Offset c, double r, double w, Color color) {
    _fill.color = color;
    canvas.drawRect(Rect.fromCenter(center: c, width: r * 2, height: w), _fill);
    canvas.drawRect(Rect.fromCenter(center: c, width: w, height: r * 2), _fill);
  }

  static void gem(Canvas canvas, Offset c, double r) {
    Path shape(double k) => Path()
      ..moveTo(c.dx - r * 0.55 * k, c.dy - r * 0.8 * k)
      ..lineTo(c.dx + r * 0.55 * k, c.dy - r * 0.8 * k)
      ..lineTo(c.dx + r * k, c.dy - r * 0.2 * k)
      ..lineTo(c.dx, c.dy + r * k)
      ..lineTo(c.dx - r * k, c.dy - r * 0.2 * k)
      ..close();
    canvas.drawPath(shape(1.2), _fill..color = Neon.ink);
    canvas.drawPath(shape(0.95), _fill..color = Neon.gem);
    final facet = Path()
      ..moveTo(c.dx - r * 0.95, c.dy - r * 0.19)
      ..lineTo(c.dx + r * 0.95, c.dy - r * 0.19)
      ..lineTo(c.dx, c.dy + r * 0.95)
      ..close();
    canvas.drawPath(facet, _fill..color = const Color(0xFF1FA98C));
    final shine = Path()
      ..moveTo(c.dx - r * 0.35, c.dy - r * 0.19)
      ..lineTo(c.dx + r * 0.1, c.dy - r * 0.19)
      ..lineTo(c.dx, c.dy + r * 0.95)
      ..close();
    canvas.drawPath(shine, _fill..color = const Color(0xFFB8FFEF));
  }

  static void ball(Canvas canvas, Offset c, double r, BallSkin skin) {
    final glow = Color(skin.discs[1].color);
    canvas.drawCircle(
      c,
      r * 1.9,
      Paint()
        ..shader = ui.Gradient.radial(
          c,
          r * 1.9,
          [glow.withValues(alpha: 0.55), glow.withValues(alpha: 0)],
          const [0.45, 1],
        ),
    );
    for (final d in skin.discs) {
      canvas.drawCircle(
        c + Offset(d.dx, d.dy) * r,
        d.r * r,
        _fill..color = Color(d.color),
      );
    }
  }
}

/// The still parts: well, dot grid and danger line.
class WellPainter extends CustomPainter {
  const WellPainter();

  @override
  void paint(Canvas canvas, Size size) {
    final u = size.width / ZapGame.cols;
    canvas.drawRect(
      Offset.zero & size,
      Paint()
        ..shader = ui.Gradient.linear(Offset.zero, Offset(0, size.height), [
          const Color(0xFF141A3A),
          Neon.well,
        ]),
    );
    final dots = Float32List((ZapGame.cols - 1) * (ZapGame.rows - 1) * 2);
    var n = 0;
    for (var r = 1; r < ZapGame.rows; r++) {
      for (var c = 1; c < ZapGame.cols; c++) {
        dots[n++] = c * u;
        dots[n++] = r * u;
      }
    }
    canvas.drawRawPoints(
      ui.PointMode.points,
      dots,
      Paint()
        ..color = const Color(0x4D8B8EFF)
        ..strokeWidth = u * 0.06
        ..strokeCap = StrokeCap.round,
    );
    final y = ZapGame.dangerRow * u;
    final dash = Paint()
      ..color = Neon.danger.withValues(alpha: 0.75)
      ..strokeWidth = u * 0.05
      ..strokeCap = StrokeCap.round;
    for (var x = u * 0.1; x < size.width; x += u * 0.35) {
      canvas.drawLine(Offset(x, y), Offset(x + u * 0.16, y), dash);
    }
  }

  @override
  bool shouldRepaint(WellPainter old) => false;
}

/// Everything that moves. Repaints with the controller, never rebuilds.
class ZapPainter extends CustomPainter {
  ZapPainter(this.c, this.skin, this.cache) : super(repaint: c);

  final BoardController c;
  final BallSkin skin;
  final LabelCache cache;

  @override
  void paint(Canvas canvas, Size size) {
    final g = c.game;
    final u = size.width / ZapGame.cols;
    canvas.clipRect(Offset.zero & size);
    _warning(canvas, size, u, g);
    if (c.slide > 0) {
      canvas.save();
      canvas.translate(0, -Curves.easeIn.transform(c.slide) * u);
      _cells(canvas, u, g);
      canvas.restore();
    } else {
      _cells(canvas, u, g);
    }
    _beams(canvas, size, u);
    if (c.path.isNotEmpty) _preview(canvas, u);
    _balls(canvas, u, g);
    _sparks(canvas, u);
    _popups(canvas, u);
  }

  void _warning(Canvas canvas, Size size, double u, ZapGame g) {
    if (g.lowestBrickRow < ZapGame.dangerRow - 1) return;
    final rect = Rect.fromLTWH(0, u * 7, size.width, u * 2);
    canvas.drawRect(
      rect,
      Paint()
        ..shader = ui.Gradient.linear(rect.topCenter, rect.bottomCenter, [
          Neon.danger.withValues(alpha: 0),
          Neon.danger.withValues(alpha: 0.35),
        ]),
    );
  }

  void _cells(Canvas canvas, double u, ZapGame g) {
    for (var i = 0; i < g.kinds.length; i++) {
      final k = g.kinds[i];
      if (k == 0) continue;
      final cell = Rect.fromLTWH(
        i % ZapGame.cols * u,
        i ~/ ZapGame.cols * u,
        u,
        u,
      );
      if (k == Cell.brick.index) {
        final flash = c.flash[i];
        Pieces.brick(canvas, cell, Neon.brick(g.hp[i]), flash: flash);
        cache.paint(
          canvas,
          '${g.hp[i]}',
          cell.center + Offset(0, u * (0.06 * flash - 0.015)),
          u,
          Neon.ink,
        );
      } else {
        Pieces.pickup(canvas, cell.center, u, Cell.values[k]);
      }
    }
  }

  void _beams(Canvas canvas, Size size, double u) {
    for (final b in c.beams) {
      final at = (b.index + 0.5) * u;
      final from = b.isRow ? Offset(0, at) : Offset(at, 0);
      final to = b.isRow ? Offset(size.width, at) : Offset(at, size.height);
      for (final (w, color) in [
        (0.6, Neon.danger.withValues(alpha: 0.35 * b.life)),
        (0.28, Neon.danger.withValues(alpha: 0.9 * b.life)),
        (0.1, Colors.white.withValues(alpha: b.life)),
      ]) {
        canvas.drawLine(
          from,
          to,
          Paint()
            ..color = color
            ..strokeWidth = u * w * (0.4 + 0.6 * b.life),
        );
      }
    }
  }

  void _preview(Canvas canvas, double u) {
    final path = c.path;
    const every = 3;
    final n = (path.length - 1) ~/ every;
    if (n < 1) return;
    // Three fading groups keep this at a handful of draw calls.
    for (var part = 0; part < 3; part++) {
      final from = 1 + n * part ~/ 3, to = 1 + n * (part + 1) ~/ 3;
      if (to <= from) continue;
      final pts = Float32List((to - from) * 2);
      for (var i = from; i < to; i++) {
        pts[(i - from) * 2] = path[i * every].x * u;
        pts[(i - from) * 2 + 1] = path[i * every].y * u;
      }
      canvas.drawRawPoints(
        ui.PointMode.points,
        pts,
        Paint()
          ..color = Colors.white.withValues(alpha: 0.95 - part * 0.22)
          ..strokeWidth = u * (0.13 - part * 0.015)
          ..strokeCap = StrokeCap.round,
      );
    }
    final end = Offset(path.last.x * u, path.last.y * u);
    canvas.drawCircle(
      end,
      ZapGame.ballRadius * u,
      Paint()
        ..color = Colors.white.withValues(alpha: 0.8)
        ..style = PaintingStyle.stroke
        ..strokeWidth = u * 0.035,
    );
  }

  void _balls(Canvas canvas, double u, ZapGame g) {
    final flying = g.phase == Phase.volley;
    final t = c.blend;
    var pts = Float32List(2 + g.ballCount * 2);
    var n = 0, home = 0;
    final waiting = g.waitingBalls;
    if (!flying || waiting > 0) {
      pts[n++] = g.launchX * u;
      pts[n++] = ZapGame.floorY * u;
    }
    if (flying) {
      for (var i = 0; i < g.ballCount; i++) {
        final s = g.state[i];
        if (s == BallState.waiting) continue;
        if (s == BallState.home) {
          home++;
          if (home > 1) continue; // They all lie on one spot.
        }
        pts[n++] = (g.prevX[i] + (g.x[i] - g.prevX[i]) * t) * u;
        pts[n++] = (g.prevY[i] + (g.y[i] - g.prevY[i]) * t) * u;
      }
    }
    pts = Float32List.sublistView(pts, 0, n);
    final r = ZapGame.ballRadius * u;
    final paint = Paint()..strokeCap = StrokeCap.round;
    final trail = skin.trail;
    if (trail != null && flying) _trail(canvas, u, g, Color(trail));
    for (final (size, alpha) in const [(3.6, 0.1), (2.7, 0.2)]) {
      canvas.drawRawPoints(
        ui.PointMode.points,
        pts,
        paint
          ..color = Color(skin.discs[1].color).withValues(alpha: alpha)
          ..strokeWidth = r * size,
      );
    }
    for (final d in skin.discs) {
      canvas.save();
      canvas.translate(d.dx * r, d.dy * r);
      canvas.drawRawPoints(
        ui.PointMode.points,
        pts,
        paint
          ..color = Color(d.color)
          ..strokeWidth = d.r * r * 2,
      );
      canvas.restore();
    }
    if (waiting > 0) _count(canvas, u, g.launchX, waiting);
    if (home > 0 && waiting == 0) _count(canvas, u, g.homeX, home);
  }

  void _count(Canvas canvas, double u, double x, int count) {
    // Beside the ball, away from the stream if there is room.
    final left = x > ZapGame.width - 1.3 || (x > 1.3 && c.game.aimsRight);
    final at = Offset((x + (left ? -0.66 : 0.66)) * u, 9.8 * u);
    canvas.drawRRect(
      RRect.fromRectAndRadius(
        Rect.fromCenter(center: at, width: u * 0.86, height: u * 0.38),
        Radius.circular(u * 0.19),
      ),
      Paint()..color = const Color(0xE6060914),
    );
    cache.paint(canvas, 'x$count', at, u * 0.8, Colors.white);
  }

  void _trail(Canvas canvas, double u, ZapGame g, Color color) {
    for (var k = 1; k <= 3; k++) {
      final pts = Float32List(g.ballCount * 2);
      var n = 0;
      for (var i = 0; i < g.ballCount; i++) {
        if (g.state[i] != BallState.flying) continue;
        pts[n++] = (g.x[i] - g.vx[i] * 0.13 * k) * u;
        pts[n++] = (g.y[i] - g.vy[i] * 0.13 * k) * u;
      }
      canvas.drawRawPoints(
        ui.PointMode.points,
        Float32List.sublistView(pts, 0, n),
        Paint()
          ..strokeCap = StrokeCap.round
          ..color = color.withValues(alpha: 0.5 - k * 0.12)
          ..strokeWidth = ZapGame.ballRadius * 2 * u * (1 - k * 0.2),
      );
    }
  }

  void _sparks(Canvas canvas, double u) {
    final paint = Paint();
    for (var i = 0; i < BoardController.sparkCount; i++) {
      final life = c.sparkLife[i];
      if (life <= 0) continue;
      final s = u * 0.17 * min(1, life * 1.6);
      canvas.drawRect(
        Rect.fromCenter(
          center: Offset(c.sparkX[i] * u, c.sparkY[i] * u),
          width: s,
          height: s,
        ),
        paint..color = Neon.brick(c.sparkHp[i]),
      );
    }
  }

  void _popups(Canvas canvas, double u) {
    for (final p in c.popups) {
      final at = Offset(p.x * u, (p.y - (1 - p.life) * 0.9) * u);
      final grow = min(1.0, p.life * 3);
      if (p.isGem) {
        Pieces.gem(canvas, at, u * 0.24 * grow);
      } else {
        canvas.save();
        canvas.translate(at.dx, at.dy);
        canvas.scale(grow);
        cache.paint(
          canvas,
          '+1',
          Offset.zero,
          u * 1.1,
          const Color(0xFFBEF264),
        );
        canvas.restore();
      }
    }
  }

  @override
  bool shouldRepaint(ZapPainter old) => old.skin != skin || old.c != c;
}

/// Laid-out numbers; a board shows the same few again and again.
class LabelCache {
  final _painters = <(String, int, Color), TextPainter>{};

  /// Paints [text] centered on [at], sized for a brick of side [u].
  void paint(Canvas canvas, String text, Offset at, double u, Color color) {
    final key = (text, (u * 4).round(), color);
    final painter = _painters[key] ??= _layout(text, u, color);
    painter.paint(canvas, at - Offset(painter.width / 2, painter.height / 2));
  }

  TextPainter _layout(String text, double u, Color color) {
    if (_painters.length > 600) clear();
    final size =
        u *
        (text.length > 3
            ? 0.32
            : text.length > 2
            ? 0.4
            : 0.48);
    return TextPainter(
      text: TextSpan(
        text: text,
        style: TextStyle(
          fontFamily: gameFont,
          fontWeight: FontWeight.w700,
          fontSize: size,
          height: 1,
          color: color,
        ),
      ),
      textDirection: TextDirection.ltr,
    )..layout();
  }

  void clear() {
    for (final p in _painters.values) {
      p.dispose();
    }
    _painters.clear();
  }
}
