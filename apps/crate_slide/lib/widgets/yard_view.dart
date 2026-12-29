import 'dart:math';
import 'dart:ui' as ui;

import 'package:flutter/foundation.dart';
import 'package:flutter/gestures.dart';
import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';

import '../game/level.dart';
import '../game/slide_game.dart';
import '../game/solver.dart';
import '../services/feedback.dart';
import '../theme.dart';
import 'crate_painter.dart';
import 'yard_painter.dart';

/// The playable yard. Crates follow the finger between their neighbours and
/// snap to the nearest cell; the solved master crate rolls out of the gate.
class YardView extends StatefulWidget {
  const YardView({
    super.key,
    required this.game,
    required this.seed,
    required this.enabled,
    required this.onSlide,
    required this.onExited,
    this.hint,
  });

  final SlideGame game;

  /// Picks the look of the crates.
  final int seed;
  final bool enabled;
  final SlideMove? hint;

  /// Asks the owner to make a move in [game].
  final void Function(int crate, int to) onSlide;

  /// The master crate has left the screen.
  final VoidCallback onExited;

  @override
  State<YardView> createState() => _YardViewState();
}

class _YardViewState extends State<YardView> with TickerProviderStateMixin {
  /// Hint arrow: a few pulses, then it stands still to save battery.
  static const hintPulses = 4;

  /// How far the golden crate rolls out, in cells.
  static const _gone = boardSize + 2.2;

  late final _glide = AnimationController(
    vsync: this,
    duration: const Duration(milliseconds: 150),
  )..addListener(_onGlide);
  late final _exit =
      AnimationController(
          vsync: this,
          duration: const Duration(milliseconds: 620),
        )
        ..addListener(_onExit)
        ..addStatusListener((s) {
          if (s == AnimationStatus.completed && mounted) widget.onExited();
        });
  late final _party = AnimationController(
    vsync: this,
    duration: const Duration(milliseconds: 1700),
  );
  late final _pulse = AnimationController(
    vsync: this,
    duration: const Duration(milliseconds: 1100 * hintPulses),
  );
  final _moved = ValueNotifier(0);

  /// Drawn positions in cells; [_from] and [_target] are the ends of a glide.
  late List<double> _shown;
  late List<double> _from;
  late List<int> _target;
  double _exitFrom = 0;

  int? _pointer;
  int? _held;
  double _grabbedAt = 0;
  double _heldFrom = 0;
  double _lo = 0;
  double _hi = 0;
  bool _bumped = false;
  VelocityTracker? _speed;

  final _pictures = <ui.Picture>[];
  double _pictureCell = 0;
  double _cell = 1;

  @override
  void initState() {
    super.initState();
    _reset();
    if (widget.hint != null) _pulse.forward();
  }

  void _reset() {
    _target = widget.game.positions;
    _shown = [for (final p in _target) p.toDouble()];
    _from = [..._shown];
    _pointer = _held = null;
    _glide.stop();
    _exit.value = 0;
    _party.value = 0;
    _clearPictures();
  }

  @override
  void didUpdateWidget(YardView old) {
    super.didUpdateWidget(old);
    if (old.game != widget.game) {
      _reset();
    } else if (!listEquals(_target, widget.game.positions)) {
      // Undo or restart, maybe while another finger holds a crate.
      _pointer = _held = null;
      _startGlide();
    }
    if (widget.hint != old.hint) {
      widget.hint == null ? _pulse.reset() : _pulse.forward(from: 0);
    }
  }

  @override
  void dispose() {
    _glide.dispose();
    _exit.dispose();
    _party.dispose();
    _pulse.dispose();
    _moved.dispose();
    _clearPictures();
    super.dispose();
  }

  void _clearPictures() {
    for (final p in _pictures) {
      p.dispose();
    }
    _pictures.clear();
  }

  /// Crates are full of little lines, so each is recorded once per size.
  void _record(double cell) {
    if (_pictureCell == cell && _pictures.isNotEmpty) return;
    _clearPictures();
    _pictureCell = cell;
    for (final (i, c) in widget.game.level.crates.indexed) {
      final recorder = ui.PictureRecorder();
      paintCrate(
        Canvas(recorder),
        u: cell,
        length: c.length,
        horizontal: c.horizontal,
        look: i == 0 ? null : CrateLook.of(widget.seed, i),
      );
      _pictures.add(recorder.endRecording());
    }
  }

  // ------------------------------------------------------------ animation

  void _startGlide() {
    _target = widget.game.positions;
    _from = [..._shown];
    _glide.forward(from: 0);
  }

  void _onGlide() {
    final t = Curves.easeOutCubic.transform(_glide.value);
    for (var i = 0; i < _shown.length; i++) {
      if (i != _held) _shown[i] = ui.lerpDouble(_from[i], _target[i], t)!;
    }
    _moved.value++;
  }

  void _onExit() {
    if (_exit.value == 0) return;
    final t = Curves.easeIn.transform(_exit.value);
    _shown[0] = ui.lerpDouble(_exitFrom, _gone, t)!;
    _moved.value++;
  }

  // ------------------------------------------------------------- dragging

  double _along(int crate, Offset p) =>
      widget.game.level.crates[crate].horizontal ? p.dx : p.dy;

  void _down(PointerDownEvent e) {
    if (!widget.enabled || widget.game.solved || _pointer != null) return;
    final g = YardGeometry(context.size!.width);
    final cell = (e.localPosition - g.origin) / g.cell;
    final col = cell.dx.floor(), row = cell.dy.floor();
    if (col < 0 || row < 0 || col >= boardSize || row >= boardSize) return;
    final bit = 1 << (row * boardSize + col);
    final pos = widget.game.positions;
    final crates = widget.game.level.crates;
    for (var i = 0; i < crates.length; i++) {
      if (crates[i].maskAt(pos[i]) & bit == 0) continue;
      final (lo, hi) = widget.game.range(i);
      if (_glide.isAnimating) {
        _glide.stop();
        _shown = [for (final p in pos) p.toDouble()];
      }
      _pointer = e.pointer;
      _held = i;
      _grabbedAt = _along(i, e.localPosition);
      _heldFrom = pos[i].toDouble();
      _lo = lo.toDouble();
      // The master crate may be pulled on into the gate.
      _hi = hi + (i == 0 && hi == exitColumn ? 1.0 : 0.0);
      _bumped = false;
      _speed = VelocityTracker.withKind(e.kind)
        ..addPosition(e.timeStamp, e.localPosition);
      Fx.light();
      _moved.value++;
      return;
    }
  }

  void _move(PointerMoveEvent e) {
    final held = _held;
    if (e.pointer != _pointer || held == null) return;
    _speed?.addPosition(e.timeStamp, e.localPosition);
    final wish =
        _heldFrom + (_along(held, e.localPosition) - _grabbedAt) / _cell;
    final at = wish.clamp(_lo, _hi).toDouble();
    final blocked = wish != at && _lo != _hi;
    if (blocked && !_bumped) Fx.light();
    _bumped = blocked;
    if (at != _shown[held]) {
      _shown[held] = at;
      _moved.value++;
    }
    if (held == 0 && at > exitColumn + 0.4) _release(held, exitColumn);
  }

  void _up(PointerEvent e) {
    final held = _held;
    if (e.pointer != _pointer || held == null) return;
    var to = _heldFrom.round();
    if (e is PointerUpEvent && widget.enabled) {
      // A quick flick carries the crate a little further.
      final v = _speed?.getVelocity().pixelsPerSecond ?? Offset.zero;
      final carry = (_along(held, v) / _cell * 0.07).clamp(-0.9, 0.9);
      to = (_shown[held] + carry).clamp(_lo, _hi).round();
    }
    _release(held, min(to, widget.game.level.crates[held].maxPos));
  }

  void _release(int crate, int to) {
    _pointer = _held = null;
    if (to != widget.game.positions[crate]) widget.onSlide(crate, to);
    if (widget.game.solved) {
      _target = widget.game.positions;
      _exitFrom = _shown[0];
      _exit.forward(from: 0);
      _party.forward(from: 0);
    } else {
      _startGlide();
    }
  }

  @override
  Widget build(BuildContext context) => Semantics(
    label:
        'Yard with ${widget.game.level.crates.length} crates. '
        'Drag crates to free the golden one.',
    child: LayoutBuilder(
      builder: (context, box) {
        final width = min(box.maxWidth, box.maxHeight / YardGeometry.aspect);
        final g = YardGeometry(width);
        _cell = g.cell;
        _record(g.cell);
        return Center(
          child: SizedBox(
            width: width,
            height: g.height,
            child: _YardListener(
              onDown: _down,
              onMove: _move,
              onUp: _up,
              child: Stack(
                clipBehavior: Clip.none,
                children: [
                  const Positioned.fill(
                    child: RepaintBoundary(
                      child: CustomPaint(painter: YardPainter()),
                    ),
                  ),
                  Positioned.fill(
                    child: RepaintBoundary(
                      child: CustomPaint(painter: _CratesPainter(this)),
                    ),
                  ),
                ],
              ),
            ),
          ),
        );
      },
    ),
  );
}

/// Raw pointers instead of a drag recognizer: crates follow at once, without
/// the usual touch slop, and a second finger cannot make them jump.
class _YardListener extends StatelessWidget {
  const _YardListener({
    required this.onDown,
    required this.onMove,
    required this.onUp,
    required this.child,
  });

  final PointerDownEventListener onDown;
  final PointerMoveEventListener onMove;
  final void Function(PointerEvent) onUp;
  final Widget child;

  @override
  Widget build(BuildContext context) => Listener(
    behavior: HitTestBehavior.opaque,
    onPointerDown: onDown,
    onPointerMove: onMove,
    onPointerUp: onUp,
    onPointerCancel: onUp,
    child: child,
  );
}

class _CratesPainter extends CustomPainter {
  _CratesPainter(this.view)
    : hint = view.widget.hint,
      game = view.widget.game,
      super(repaint: Listenable.merge([view._moved, view._pulse, view._party]));

  final _YardViewState view;
  final SlideMove? hint;
  final SlideGame game;

  @override
  void paint(Canvas canvas, Size size) {
    final g = YardGeometry(size.width);
    final crates = game.level.crates;
    if (view._pictures.length != crates.length) return;
    for (final (i, c) in crates.indexed) {
      final at = g.cornerOf(c, view._shown[i]);
      canvas
        ..save()
        ..translate(at.dx, at.dy)
        ..drawPicture(view._pictures[i]);
      if (i == view._held) {
        canvas.drawRRect(
          _shape(Offset.zero & g.sizeOf(c), g.cell),
          Paint()..color = Colors.white.withValues(alpha: 0.22),
        );
      }
      canvas.restore();
    }
    final h = hint;
    if (h != null && view._held == null) _paintHint(canvas, g, h);
    _paintParty(canvas, g);
  }

  RRect _shape(Rect r, double u) => RRect.fromRectAndRadius(
    Rect.fromLTRB(
      r.left + u * 0.045,
      r.top + u * 0.045,
      r.right - u * 0.045,
      r.bottom - u * 0.135,
    ),
    Radius.circular(u * 0.15),
  );

  void _paintHint(Canvas canvas, YardGeometry g, SlideMove h) {
    final u = g.cell;
    final c = game.level.crates[h.crate];
    final from = view._shown[h.crate];
    // The master's last move leads out of the gate.
    final to = h.crate == 0 && h.to == exitColumn ? h.to + 1.0 : h.to + 0.0;
    final phase = (view._pulse.value * _YardViewState.hintPulses) % 1.0;
    final beat = sin(phase * pi);
    final start = g.cornerOf(c, from) & g.sizeOf(c);
    final end = g.cornerOf(c, to) & g.sizeOf(c);
    for (final (r, alpha) in [(end, 0.55), (start, 1.0)]) {
      final shape = _shape(r, u);
      canvas
        ..drawRRect(
          shape,
          Paint()
            ..color = YardColors.ink.withValues(alpha: alpha)
            ..style = PaintingStyle.stroke
            ..strokeWidth = u * 0.15,
        )
        ..drawRRect(
          shape,
          Paint()
            ..color = Color.lerp(
              const Color(0xFF5EEAD4),
              Colors.white,
              beat,
            )!.withValues(alpha: alpha)
            ..style = PaintingStyle.stroke
            ..strokeWidth = u * 0.08,
        );
    }
    // Arrow from the crate to where it should stop, nudging that way.
    final step = end.center - start.center;
    final dir = step / step.distance;
    final across = Offset(-dir.dy, dir.dx);
    final a = start.center + dir * (u * 0.16 * beat);
    final tip = a + dir * max(step.distance, u * 1.05);
    final neck = tip - dir * (u * 0.42);
    final arrow = Path()
      ..addPolygon([
        a + across * (u * 0.12),
        neck + across * (u * 0.12),
        neck + across * (u * 0.32),
        tip,
        neck - across * (u * 0.32),
        neck - across * (u * 0.12),
        a - across * (u * 0.12),
      ], true);
    canvas
      ..drawPath(
        arrow,
        Paint()
          ..color = YardColors.ink
          ..style = PaintingStyle.stroke
          ..strokeWidth = u * 0.13
          ..strokeJoin = StrokeJoin.round,
      )
      ..drawPath(arrow, Paint()..color = Colors.white);
  }

  static final _bits = () {
    final r = Random(11);
    const colors = [
      YardColors.gold,
      Color(0xFF2DD4BF),
      Color(0xFFFB923C),
      GameColors.coral,
      Colors.white,
    ];
    return [
      for (var i = 0; i < 46; i++)
        (
          angle: pi * (0.62 + r.nextDouble() * 0.76),
          speed: 3.5 + r.nextDouble() * 6.5,
          size: 0.1 + r.nextDouble() * 0.12,
          spin: (r.nextDouble() - 0.5) * 16,
          color: colors[i % colors.length],
        ),
    ];
  }();

  /// Confetti that bursts from the gate back over the yard.
  void _paintParty(Canvas canvas, YardGeometry g) {
    final t = (view._party.value - 0.16) / 0.84;
    if (t <= 0 || t >= 1) return;
    final u = g.cell;
    final gate = g.floor.topRight + Offset(0, (exitRow + 0.5) * u);
    final fade = ((1 - t) * 3).clamp(0.0, 1.0);
    for (final b in _bits) {
      final out = b.speed * (1 - pow(1 - t, 2.2)) * u * 0.75;
      final at =
          gate +
          Offset(cos(b.angle), sin(b.angle)) * out +
          Offset(0, 4.2 * u * t * t);
      final rect = Rect.fromCenter(
        center: Offset.zero,
        width: u * b.size * 1.5,
        height: u * b.size,
      );
      canvas
        ..save()
        ..translate(at.dx, at.dy)
        ..rotate(b.spin * t)
        ..drawRect(
          rect.inflate(u * 0.022),
          Paint()..color = YardColors.ink.withValues(alpha: fade),
        )
        ..drawRect(rect, Paint()..color = b.color.withValues(alpha: fade))
        ..restore();
    }
  }

  @override
  bool shouldRepaint(_CratesPainter old) => true;
}
