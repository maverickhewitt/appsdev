import 'dart:math' as math;

import 'package:flutter/scheduler.dart';
import 'package:material_ui/material_ui.dart';

import '../game/bubble_game.dart';
import '../game/flight.dart';
import '../game/hex_grid.dart';
import '../theme.dart';
import 'bubble_art.dart';
import 'field_scene.dart';

/// The playing field: drag to aim, let go to shoot, tap the launcher to swap.
///
/// One ticker drives the [scene]; it stops as soon as nothing moves. The board
/// has its own layer, so it is not redrawn while a shot flies.
class BubbleField extends StatefulWidget {
  const BubbleField({
    super.key,
    required this.scene,
    required this.shapes,
    required this.onSwap,
    this.enabled = true,
  });

  final FieldScene scene;
  final bool shapes;
  final VoidCallback onSwap;
  final bool enabled;

  @override
  State<BubbleField> createState() => _BubbleFieldState();
}

class _BubbleFieldState extends State<BubbleField>
    with SingleTickerProviderStateMixin {
  late final Ticker _ticker = createTicker(_onTick);
  Duration _last = Duration.zero;
  int? _pointer;
  bool _onLauncher = false;

  @override
  void initState() {
    super.initState();
    widget.scene.onWake = _wake;
    _wake();
  }

  void _wake() {
    if (_ticker.isActive) return;
    _last = Duration.zero;
    _ticker.start();
  }

  void _onTick(Duration elapsed) {
    // Slow frames slow the game down instead of skipping ahead.
    final dt = math.min((elapsed - _last).inMicroseconds / 1e6, 1 / 20);
    _last = elapsed;
    if (!widget.scene.tick(dt)) _ticker.stop();
  }

  @override
  void didUpdateWidget(BubbleField old) {
    super.didUpdateWidget(old);
    if (!widget.enabled) {
      _pointer = null;
      widget.scene.cancelAim();
    }
  }

  @override
  void dispose() {
    widget.scene.onWake = null;
    _ticker.dispose();
    super.dispose();
  }

  bool _isLauncher(Offset p) =>
      (p - const Offset(Flight.launcherX, Flight.launcherY)).distance < 2.4 ||
      (p - FieldGeometry.nextSpot).distance < 2;

  @override
  Widget build(BuildContext context) => LayoutBuilder(
    builder: (context, box) {
      final geometry = FieldGeometry(box.biggest);
      return Semantics(
        label: 'Bubble field. Drag to aim and let go to shoot.',
        child: Listener(
          behavior: HitTestBehavior.opaque,
          onPointerDown: (e) {
            if (!widget.enabled || _pointer != null) return;
            _pointer = e.pointer;
            final p = geometry.toWorld(e.localPosition);
            _onLauncher = _isLauncher(p);
            if (!_onLauncher) widget.scene.aimAt(p);
          },
          onPointerMove: (e) {
            if (e.pointer != _pointer) return;
            final p = geometry.toWorld(e.localPosition);
            // A drag may also start on the launcher.
            if (_onLauncher && _isLauncher(p)) return;
            _onLauncher = false;
            widget.scene.aimAt(p);
          },
          onPointerUp: (e) {
            if (e.pointer != _pointer) return;
            _pointer = null;
            _onLauncher ? widget.onSwap() : widget.scene.fire();
          },
          onPointerCancel: (e) {
            if (e.pointer != _pointer) return;
            _pointer = null;
            widget.scene.cancelAim();
          },
          child: Stack(
            fit: StackFit.expand,
            children: [
              RepaintBoundary(
                child: CustomPaint(
                  painter: _BoardPainter(widget.scene, geometry, widget.shapes),
                ),
              ),
              RepaintBoundary(
                child: CustomPaint(
                  painter: _FxPainter(widget.scene, geometry, widget.shapes),
                ),
              ),
            ],
          ),
        ),
      );
    },
  );
}

/// Maps bubble-radius units to pixels. The field keeps its proportions; spare
/// width stays empty at the sides, spare height becomes an awning above and
/// deeper water below.
class FieldGeometry {
  FieldGeometry(this.size)
    : scale = math.min(
        (size.width - 2 * frame) / HexGrid.width,
        (size.height - frame) / FieldScene.height,
      );

  static const nextSpot = Offset(6.7, 27);

  final Size size;
  final double scale;

  /// Width of the drawn border, which must not cover bubbles.
  static const frame = 3.5;

  /// Pixel position of the world's top left corner.
  Offset get origin {
    final spare = size.height - frame - FieldScene.height * scale;
    return Offset(
      (size.width - HexGrid.width * scale) / 2,
      frame + math.max(0, spare) * 0.4,
    );
  }

  double get width => HexGrid.width * scale;
  double get worldBottom => (size.height - origin.dy) / scale;
  Rect get box => Rect.fromLTRB(
    origin.dx - frame,
    0,
    origin.dx + width + frame,
    size.height,
  );

  Offset toWorld(Offset p) => (p - origin) / scale;
  Offset toPixels(Offset p) => p * scale + origin;

  @override
  bool operator ==(Object other) =>
      other is FieldGeometry && other.size == size;
  @override
  int get hashCode => size.hashCode;
}

class _BoardPainter extends CustomPainter {
  _BoardPainter(this.scene, this.geometry, this.shapes)
    : super(repaint: scene.boardPulse);

  final FieldScene scene;
  final FieldGeometry geometry;
  final bool shapes;

  @override
  void paint(Canvas canvas, Size size) {
    final g = geometry;
    canvas.save();
    canvas.clipRect(g.box);
    canvas.translate(g.origin.dx, g.origin.dy);
    canvas.scale(g.scale);
    final bottom = g.worldBottom;

    // Faint columns of light on the cream back wall.
    canvas.drawRect(
      Rect.fromLTRB(-1, -1, HexGrid.width + 1, bottom),
      Paint()..color = cream,
    );
    final light = Paint()..color = const Color(0xFFFCE3F0);
    for (var x = 0.0; x < HexGrid.width; x += 4) {
      canvas.drawRect(Rect.fromLTWH(x, -1, 2, bottom + 1), light);
    }

    final danger = Paint()
      ..color = berry
      ..strokeWidth = 0.22
      ..strokeCap = StrokeCap.round;
    for (var x = 0.6; x < HexGrid.width; x += 1.4) {
      canvas.drawLine(
        Offset(x, FieldScene.dangerY),
        Offset(x + 0.6, FieldScene.dangerY),
        danger,
      );
    }

    // New rows come out from under the awning.
    canvas.clipRect(
      Rect.fromLTRB(-1, -0.02, HexGrid.width + 1, bottom),
      doAntiAlias: false,
    );
    canvas.translate(0, -scene.slide);
    final grid = scene.game.grid;
    final bump = scene.bump;
    for (var i = 0; i < grid.cells.length; i++) {
      final kind = grid.cells[i];
      if (kind == Kind.empty) continue;
      var at = Offset(grid.x(i), grid.y(i));
      if (bump > 0) {
        final away = at - scene.bumpAt;
        final d = away.distance;
        if (d < 0.1) {
          // The shot eases from where it touched into its cell.
          at += (scene.bumpFrom - scene.bumpAt) * bump * bump;
        } else if (d < 4.2) {
          at += away / d * 0.28 * math.sin(bump * math.pi) * (1 - d / 5);
        }
      }
      BubbleArt.paint(canvas, at, 1, kind, shapes: shapes);
    }
    canvas.restore();
    _awning(canvas);
  }

  void _awning(Canvas canvas) {
    final g = geometry;
    final height = g.origin.dy;
    if (height < 8) return;
    final stripe = g.box.width / 11;
    for (var i = 0; i < 11; i++) {
      canvas.drawRect(
        Rect.fromLTWH(g.box.left + i * stripe, 0, stripe + 0.5, height),
        Paint()..color = i.isEven ? berry : const Color(0xFFFFD3E6),
      );
    }
    canvas.drawRect(
      Rect.fromLTRB(g.box.left, height * 0.72, g.box.right, height),
      Paint()..color = ink.withValues(alpha: 0.18),
    );
    canvas.drawRect(
      Rect.fromLTRB(
        g.box.left,
        height - FieldGeometry.frame,
        g.box.right,
        height,
      ),
      Paint()..color = ink,
    );
  }

  @override
  bool shouldRepaint(_BoardPainter old) =>
      old.scene != scene || old.geometry != geometry || old.shapes != shapes;
}

class _FxPainter extends CustomPainter {
  _FxPainter(this.scene, this.geometry, this.shapes)
    : super(repaint: scene.fxPulse);

  final FieldScene scene;
  final FieldGeometry geometry;
  final bool shapes;

  static const _launcher = Offset(Flight.launcherX, Flight.launcherY);

  void _bubble(Canvas canvas, Offset at, int kind, [double radius = 1]) {
    if (kind == Kind.empty || radius <= 0) return;
    BubbleArt.paint(canvas, at, radius, kind, shapes: shapes);
  }

  @override
  void paint(Canvas canvas, Size size) {
    final g = geometry;
    canvas.save();
    canvas.clipRect(g.box);
    canvas.save();
    canvas.translate(g.origin.dx, g.origin.dy);
    canvas.scale(g.scale);

    _aim(canvas);
    _launch(canvas);
    for (final e in scene.exits) {
      if (e.y < FieldScene.waterY + 1) {
        _bubble(canvas, Offset(e.x, e.y), e.kind, e.scale);
      }
    }
    final flight = scene.flight;
    if (flight != null) {
      _bubble(canvas, Offset(flight.x, flight.y), scene.flightKind);
    }
    final paint = Paint();
    for (final p in scene.particles) {
      final r = p.size * (0.4 + 0.6 * p.left / p.life);
      canvas.drawCircle(Offset(p.x, p.y), r + 0.07, paint..color = ink);
      canvas.drawCircle(Offset(p.x, p.y), r, paint..color = p.color);
    }
    _water(canvas, g.worldBottom);
    canvas.restore();

    canvas.translate(g.origin.dx, g.origin.dy);
    for (final p in scene.popups) {
      final t = p.age / p.life;
      final grow = Curves.easeOutBack.transform(math.min(1, p.age / 0.18));
      final fade = t > 0.8 ? (1 - t) / 0.2 : 1.0;
      p.label.paint(
        canvas,
        Offset(p.x, p.y - p.rise * t) * g.scale,
        g.scale / 16 * grow * (0.4 + 0.6 * fade),
        g.width,
      );
    }
    canvas.restore();

    canvas.drawRect(
      g.box.deflate(FieldGeometry.frame / 2),
      Paint()
        ..style = PaintingStyle.stroke
        ..strokeWidth = FieldGeometry.frame
        ..color = ink,
    );
  }

  void _aim(Canvas canvas) {
    final ghost = scene.ghost;
    if (ghost == null) return;
    final color = BubbleArt.colorOf(scene.game.loaded);
    final dark = Paint()..color = ink;
    final fill = Paint()..color = color;
    for (final d in scene.dots) {
      canvas.drawCircle(d, 0.3, dark);
      canvas.drawCircle(d, 0.18, fill);
    }
    canvas.drawCircle(ghost, 0.9, fill..color = color.withValues(alpha: 0.35));
    canvas.drawCircle(
      ghost,
      0.88,
      Paint()
        ..style = PaintingStyle.stroke
        ..strokeWidth = 0.18
        ..color = ink,
    );
  }

  void _launch(Canvas canvas) {
    final game = scene.game;
    final dark = Paint()..color = ink;

    // Barrel, turned toward the aim.
    canvas.save();
    canvas.translate(_launcher.dx, _launcher.dy);
    canvas.rotate(math.pi / 2 - (scene.aimAngle ?? math.pi / 2));
    RRect barrel(double grow) => RRect.fromRectAndRadius(
      Rect.fromLTRB(-1 - grow, -2.7 - grow, 1 + grow, 0),
      Radius.circular(0.5 + grow),
    );
    canvas.drawRRect(barrel(0.22), dark);
    canvas.drawRRect(barrel(0), Paint()..color = lagoon);
    canvas.drawRect(
      const Rect.fromLTRB(-0.65, -2.4, -0.25, -0.5),
      Paint()..color = const Color(0xFFA5F3FC),
    );
    canvas.restore();
    canvas.drawCircle(_launcher + const Offset(0, 0.25), 1.75, dark);
    canvas.drawCircle(_launcher, 1.75, dark);
    canvas.drawCircle(_launcher, 1.53, Paint()..color = berry);
    canvas.drawCircle(_launcher, 1.25, dark);

    const spot = FieldGeometry.nextSpot;
    canvas.drawCircle(spot + const Offset(0, 0.2), 1.25, dark);
    canvas.drawCircle(spot, 1.05, Paint()..color = const Color(0xFFA5F3FC));

    // While a shot flies its replacement is already moving up.
    final flying = scene.flight != null;
    final powerShot = scene.flightKind > Kind.colors;
    final (loaded, waiting) = !flying
        ? (game.loaded, game.next)
        : powerShot
        ? (game.current, game.next)
        : (game.next, Kind.empty);
    final t = Curves.easeOut.transform(math.min(scene.reload, scene.swapped));
    if (scene.swapped < 1) {
      final arc = Offset(0, 1.6 * math.sin(t * math.pi));
      _bubble(canvas, Offset.lerp(_launcher, spot, t)! + arc, waiting, 0.92);
      _bubble(canvas, Offset.lerp(spot, _launcher, t)! - arc, loaded);
    } else {
      _bubble(canvas, spot, waiting, 0.78 * (flying ? 1 : t));
      _bubble(
        canvas,
        flying && !powerShot ? Offset.lerp(spot, _launcher, t)! : _launcher,
        loaded,
        flying && !powerShot ? 1 : 0.6 + 0.4 * t,
      );
    }
  }

  void _water(Canvas canvas, double bottom) {
    Path wave(double top, double shift) {
      final path = Path()..moveTo(-1, bottom + 1);
      for (var x = -1.0; x <= HexGrid.width + 1; x += 0.5) {
        path.lineTo(x, top + 0.22 * math.sin(x * 1.15 + shift));
      }
      return path..lineTo(HexGrid.width + 1, bottom + 1);
    }

    const top = FieldScene.waterY + 0.3;
    canvas.drawPath(wave(top - 0.2, 0), Paint()..color = ink);
    canvas.drawPath(wave(top, 0), Paint()..color = const Color(0xFF7DE3F4));
    if (bottom > top + 1) {
      canvas.drawPath(wave(top + 1.1, 2), Paint()..color = lagoon);
    }
    if (bottom > top + 3) {
      canvas.drawPath(
        wave(top + 2.8, 4),
        Paint()..color = const Color(0xFF0891B2),
      );
      final air = Paint()
        ..style = PaintingStyle.stroke
        ..strokeWidth = 0.16
        ..color = const Color(0xFF7DE3F4);
      for (final (x, y, r) in const [
        (3.2, 1.9, 0.5),
        (4.3, 3.2, 0.3),
        (12.1, 2.2, 0.35),
        (17.6, 1.7, 0.6),
        (18.9, 3.4, 0.35),
      ]) {
        canvas.drawCircle(Offset(x, top + 2.8 + y), r, air);
      }
    }
  }

  @override
  bool shouldRepaint(_FxPainter old) =>
      old.scene != scene || old.geometry != geometry || old.shapes != shapes;
}

/// Whether the field is close to losing, for a warning in the HUD.
bool nearDanger(BubbleGame game) =>
    game.grid.lowestRow >= HexGrid.dangerRow - 2;
