import 'dart:math' as math;

import 'package:flutter/gestures.dart';
import 'package:flutter/scheduler.dart';
import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';

import '../game/session.dart';
import '../theme.dart';
import 'field_layout.dart';
import 'tile_paint.dart';

/// Board and tray in one canvas, so tiles can fly and be dragged anywhere.
///
/// It only reports what the player wants; the owner changes [session] and
/// rebuilds, and the field animates from the old picture to the new one.
class PlayField extends StatefulWidget {
  const PlayField({
    super.key,
    required this.session,
    required this.enabled,
    required this.marked,
    required this.hinted,
    required this.onPlace,
    required this.onTakeBack,
    this.onPick,
  });

  final Session session;
  final bool enabled;

  /// Cells shown as mistakes after "Check".
  final Set<int> marked;

  /// Equations outlined to explain a hint.
  final Set<int> hinted;
  final void Function(int tile, int cell) onPlace;
  final void Function(int cell) onTakeBack;
  final VoidCallback? onPick;

  @override
  State<PlayField> createState() => PlayFieldState();
}

class _TileView {
  Offset at = Offset.zero;
  double size = 0;
}

class _Bit {
  _Bit(this.at, this.speed, this.color, this.size, this.spin);
  Offset at;
  Offset speed;
  final Color color;
  final double size;
  final double spin;
  double age = 0;
}

class _Frame extends ChangeNotifier {
  void tick() => notifyListeners();
}

class PlayFieldState extends State<PlayField>
    with SingleTickerProviderStateMixin {
  late final Ticker _ticker = createTicker(_onTick);
  final _frame = _Frame();
  Duration _last = Duration.zero;

  FieldLayout? layout;
  late List<_TileView> _tiles;
  late List<EquationState> _states;

  /// Seconds left of the glow and shake of each equation.
  late List<double> _glow;
  late List<double> _shake;
  Set<int> _oldMarks = const {};
  double _markShake = 0;
  final List<_Bit> _bits = [];
  final _random = math.Random();

  int? _tile; // selected tile
  int? _cell; // selected blank
  int? _drag;
  Offset _dragAt = Offset.zero;

  static const _glowTime = 0.7;
  static const _shakeTime = 0.5;

  Session get _s => widget.session;

  @override
  void initState() {
    super.initState();
    _reset();
  }

  void _reset() {
    _tiles = [for (final _ in _s.puzzle.tiles) _TileView()];
    _states = _s.states;
    _glow = List.filled(_states.length, 0);
    _shake = List.filled(_states.length, 0);
    _tile = _cell = _drag = null;
    layout = null;
  }

  @override
  void didUpdateWidget(PlayField oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.session != widget.session) {
      _reset();
      return;
    }
    final now = _s.states;
    for (var e = 0; e < now.length; e++) {
      if (now[e] == EquationState.right && _states[e] != now[e]) {
        _glow[e] = _glowTime;
      }
    }
    _states = now;
    if (widget.marked.isNotEmpty && widget.marked != _oldMarks) {
      _markShake = _shakeTime;
    }
    _oldMarks = widget.marked;
    if (!widget.enabled) {
      _tile = _cell = null;
      _drag = null;
    }
    if (_cell != null && _s.at[_cell!] != null) _cell = null;
    if (_tile != null && _isLocked(_tile!)) _tile = null;
    if (_drag != null && _isLocked(_drag!)) _drag = null;
    _wake();
  }

  bool _isLocked(int tile) => _s.locked.contains(_s.cellOf(tile));

  @override
  void dispose() {
    _ticker.dispose();
    _frame.dispose();
    super.dispose();
  }

  /// Shakes full equations that just came out wrong.
  void shake(List<int> equations) {
    for (final e in equations) {
      _shake[e] = _shakeTime;
    }
    _wake();
  }

  /// Confetti and a glow over the whole grid.
  void celebrate() {
    final l = layout;
    if (l == null) return;
    for (var e = 0; e < _glow.length; e++) {
      _glow[e] = _glowTime + e * 0.07;
    }
    const colors = [
      Pal.tile,
      Pal.indigo,
      Pal.rightTile,
      GameColors.coral,
      GameColors.sky,
    ];
    for (var i = 0; i < 90; i++) {
      final angle = -math.pi * (0.12 + 0.76 * _random.nextDouble());
      final speed = 240 + _random.nextDouble() * 420;
      _bits.add(
        _Bit(
          Offset(
            l.size.width * (0.2 + 0.6 * _random.nextDouble()),
            l.size.height * 0.5,
          ),
          Offset(math.cos(angle), math.sin(angle)) * speed,
          colors[i % colors.length],
          5 + _random.nextDouble() * 6,
          (_random.nextDouble() - 0.5) * 16,
        ),
      );
    }
    _wake();
  }

  void _wake() {
    if (!_ticker.isActive) {
      _last = Duration.zero;
      _ticker.start();
    }
  }

  Rect _home(int tile) {
    final l = layout!;
    if (tile == _drag) {
      return Rect.fromCenter(
        center: _dragAt - Offset(0, l.tile * 0.7),
        width: l.unit * 1.08,
        height: l.unit * 1.08,
      );
    }
    final cell = _s.cellOf(tile);
    if (cell != null) return l.cell(cell);
    final slot = l.traySlot(tile);
    return tile == _tile
        ? slot.shift(Offset(0, -l.tile * 0.14)).inflate(l.tile * 0.06)
        : slot;
  }

  void _onTick(Duration now) {
    final dt = math.min((now - _last).inMicroseconds / 1e6, 1 / 30);
    _last = now;
    var busy = false;
    final ease = 1 - math.exp(-dt * 16);
    final dragEase = 1 - math.exp(-dt * 45);
    if (layout != null) {
      for (var i = 0; i < _tiles.length; i++) {
        final t = _tiles[i];
        final goal = _home(i);
        final k = i == _drag ? dragEase : ease;
        final move = goal.center - t.at;
        final grow = goal.width - t.size;
        if (move.distance < 0.4 && grow.abs() < 0.4) {
          t
            ..at = goal.center
            ..size = goal.width;
        } else {
          t
            ..at += move * k
            ..size += grow * k;
          busy = true;
        }
      }
    }
    double less(double v) {
      if (v <= 0) return 0;
      busy = true;
      return math.max(0, v - dt);
    }

    for (var e = 0; e < _glow.length; e++) {
      _glow[e] = less(_glow[e]);
      _shake[e] = less(_shake[e]);
    }
    _markShake = less(_markShake);
    for (final b in _bits) {
      b
        ..age += dt
        ..speed += Offset(0, 900 * dt)
        ..at += b.speed * dt;
      busy = true;
    }
    _bits.removeWhere((b) => b.age > 1.6);
    _frame.tick();
    if (!busy) _ticker.stop();
  }

  void _setLayout(Size size) {
    final old = layout;
    if (old != null && old.size == size) return;
    final l = layout = FieldLayout(_s.puzzle, size);
    for (var i = 0; i < _tiles.length; i++) {
      final home = _home(i);
      if (old == null) {
        // Tiles pour in from below the first time.
        _tiles[i]
          ..at = Offset(home.center.dx, l.size.height + l.tile * (1 + i * 0.25))
          ..size = home.width;
      } else {
        _tiles[i]
          ..at = home.center
          ..size = home.width;
      }
    }
    if (old == null) {
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (mounted) _wake();
      });
    }
  }

  // --------------------------------------------------------------- gestures

  int? _movableAt(Offset p) {
    final l = layout!;
    final cell = l.cellAt(p);
    if (cell != null) {
      return _s.locked.contains(cell) ? null : _s.at[cell];
    }
    final t = l.trayAt(p);
    return t != null && _s.cellOf(t) == null ? t : null;
  }

  void _select({int? tile, int? cell}) {
    setState(() {
      _tile = tile;
      _cell = cell;
    });
    if (tile != null || cell != null) widget.onPick?.call();
    _wake();
  }

  void _onTap(TapUpDetails d) {
    if (!widget.enabled || layout == null) return;
    final l = layout!;
    final cell = l.cellAt(d.localPosition);
    if (cell != null) {
      if (!_s.canFill(cell)) return _select();
      final tile = _tile;
      if (tile != null) {
        _select();
        widget.onPlace(tile, cell);
      } else if (_s.at[cell] != null) {
        _select();
        widget.onTakeBack(cell);
      } else {
        _select(cell: _cell == cell ? null : cell);
      }
      return;
    }
    final tile = l.trayAt(d.localPosition);
    if (tile == null || _s.cellOf(tile) != null) return _select();
    final blank = _cell;
    if (blank != null) {
      _select();
      widget.onPlace(tile, blank);
    } else {
      _select(tile: _tile == tile ? null : tile);
    }
  }

  void _onPanStart(DragStartDetails d) {
    if (!widget.enabled || layout == null) return;
    final tile = _movableAt(d.localPosition);
    if (tile == null) return;
    setState(() {
      _tile = _cell = null;
      _drag = tile;
      _dragAt = d.localPosition;
    });
    widget.onPick?.call();
    _wake();
  }

  void _onPanUpdate(DragUpdateDetails d) {
    if (_drag == null) return;
    _dragAt = d.localPosition;
    _wake();
  }

  /// Blank under the dragged tile, which floats a little above the finger.
  int? get _target {
    final tile = _drag;
    final l = layout;
    if (tile == null || l == null) return null;
    final cell = l.cellAt(_home(tile).center) ?? l.cellAt(_dragAt);
    return cell != null && _s.canFill(cell) ? cell : null;
  }

  void _onPanEnd() {
    final tile = _drag;
    if (tile == null) return;
    final target = _target;
    final from = _s.cellOf(tile);
    setState(() => _drag = null);
    _wake();
    if (target != null) {
      if (target != from) widget.onPlace(tile, target);
    } else if (from != null) {
      widget.onTakeBack(from);
    }
  }

  @override
  Widget build(BuildContext context) => LayoutBuilder(
    builder: (context, box) {
      _setLayout(box.biggest);
      return Semantics(
        label: 'Puzzle grid and number tiles',
        child: GestureDetector(
          behavior: HitTestBehavior.opaque,
          // Pick the tile under the first touch, not where the drag got going.
          dragStartBehavior: DragStartBehavior.down,
          onTapUp: _onTap,
          onPanStart: _onPanStart,
          onPanUpdate: _onPanUpdate,
          onPanEnd: (_) => _onPanEnd(),
          onPanCancel: _onPanEnd,
          child: RepaintBoundary(
            child: CustomPaint(
              size: box.biggest,
              painter: _FieldPainter(this, _frame),
            ),
          ),
        ),
      );
    },
  );
}

class _FieldPainter extends CustomPainter {
  _FieldPainter(this.f, Listenable frame) : super(repaint: frame);
  final PlayFieldState f;

  Color _stripColor(int e) => switch (f._states[e]) {
    EquationState.open => Pal.indigo,
    EquationState.right => Pal.right,
    EquationState.wrong => Pal.wrong,
  };

  @override
  void paint(Canvas canvas, Size size) {
    final l = f.layout!;
    final s = f._s;
    final p = s.puzzle;
    final u = l.unit;

    double shakeOf(double left) => left <= 0
        ? 0
        : math.sin(left * 42) * u * 0.09 * left / PlayFieldState._shakeTime;
    final cellShift = List.filled(p.cells.length, 0.0);
    final cellPop = List.filled(p.cells.length, 0.0);
    for (var e = 0; e < p.equations.length; e++) {
      final shift = shakeOf(f._shake[e]);
      final cells = p.equations[e].cells;
      for (var i = 0; i < 3; i++) {
        if (shift != 0) cellShift[cells[i]] = shift;
        // The glow runs along the equation, one number after the other.
        final t = 1 - f._glow[e] / PlayFieldState._glowTime;
        final local = (t * 2 - i * 0.4).clamp(0.0, 1.0);
        if (f._glow[e] > 0) {
          cellPop[cells[i]] = math.max(
            cellPop[cells[i]],
            math.sin(local * math.pi) * 0.14,
          );
        }
      }
    }
    for (final c in f.widget.marked) {
      cellShift[c] += shakeOf(f._markShake);
    }

    // Finished strips go on top, so their color is not cut by open ones.
    final order = [for (var e = 0; e < p.equations.length; e++) e]
      ..sort((a, b) => f._states[a].index - f._states[b].index);
    paintStrips(canvas, [
      for (final e in order)
        (
          RRect.fromRectAndRadius(
            l.strip(p.equations[e]).shift(Offset(shakeOf(f._shake[e]), 0)),
            Radius.circular(u * 0.3),
          ),
          _stripColor(e),
        ),
    ], u);
    for (final e in order) {
      final glow = f._glow[e];
      if (glow > 0) {
        final a = math.min(1.0, glow / PlayFieldState._glowTime);
        canvas.drawRRect(
          RRect.fromRectAndRadius(
            l.strip(p.equations[e]).inflate(u * 0.22 * (1 - a)),
            Radius.circular(u * 0.4),
          ),
          Paint()
            ..style = PaintingStyle.stroke
            ..strokeWidth = u * 0.14
            ..color = Pal.rightTile.withValues(alpha: a),
        );
      }
      if (f.widget.hinted.contains(e)) {
        canvas.drawRRect(
          RRect.fromRectAndRadius(
            l.strip(p.equations[e]).inflate(u * 0.02),
            Radius.circular(u * 0.32),
          ),
          Paint()
            ..style = PaintingStyle.stroke
            ..strokeWidth = u * 0.1
            ..color = GameColors.sun,
        );
      }
      final eq = p.equations[e];
      final shift = Offset(shakeOf(f._shake[e]), 0);
      final signs = [eq.op.sign, '='];
      for (var i = 0; i < 2; i++) {
        paintSign(
          canvas,
          l.sign(eq, i) + shift,
          u * 0.42,
          signs[i],
          Colors.white,
        );
      }
    }

    bool solved(int cell) =>
        p.equationsAt[cell].every((e) => f._states[e] == EquationState.right);
    final target = f._target;
    for (var c = 0; c < p.cells.length; c++) {
      final r = l.cell(c).shift(Offset(cellShift[c], 0));
      if (p.given[c]) {
        paintTile(
          canvas,
          r.deflate(u * 0.05).inflate(u * cellPop[c]),
          '${p.solution[c]}',
          solved(c) ? const Color(0xFFDDFBE6) : Pal.paper,
        );
      } else {
        paintBlank(canvas, r, active: c == f._cell || c == target);
      }
    }

    final tray = RRect.fromRectAndRadius(
      l.trayRect,
      Radius.circular(l.tile * 0.34),
    );
    canvas
      ..drawRRect(tray.shift(const Offset(0, 4)), Paint()..color = Pal.dark)
      ..drawRRect(tray, Paint()..color = Pal.dark)
      ..drawRRect(tray.deflate(3), Paint()..color = Pal.indigoDeep);
    for (var i = 0; i < p.tiles.length; i++) {
      canvas.drawRRect(
        RRect.fromRectAndRadius(
          l.traySlot(i).deflate(l.tile * 0.04),
          Radius.circular(l.tile * 0.24),
        ),
        Paint()..color = const Color(0xFF2B2676),
      );
    }

    // Resting tiles first, then flying ones, then the one in hand.
    void tile(int i) {
      final t = f._tiles[i];
      final cell = s.cellOf(i);
      var face = Pal.tile;
      var shift = 0.0;
      var pop = 0.0;
      if (i == f._drag || i == f._tile) {
        face = const Color(0xFFFFD66B);
      } else if (cell != null) {
        shift = cellShift[cell];
        pop = cellPop[cell];
        face = f.widget.marked.contains(cell)
            ? Pal.wrongTile
            : s.locked.contains(cell)
            ? Pal.hintTile
            : solved(cell)
            ? Pal.rightTile
            : Pal.tile;
      }
      final side = t.size * (cell != null && i != f._drag ? 0.9 : 1);
      paintTile(
        canvas,
        Rect.fromCenter(
          center: t.at + Offset(shift, 0),
          width: side,
          height: side,
        ).inflate(u * pop),
        '${p.tiles[i]}',
        face,
        lift: i == f._drag ? t.size * 0.12 : 0,
      );
    }

    final flying = <int>[];
    for (var i = 0; i < p.tiles.length; i++) {
      if (i == f._drag) continue;
      if ((f._home(i).center - f._tiles[i].at).distance > 1) {
        flying.add(i);
      } else {
        tile(i);
      }
    }
    flying.forEach(tile);
    if (f._drag != null) tile(f._drag!);

    for (final b in f._bits) {
      canvas
        ..save()
        ..translate(b.at.dx, b.at.dy)
        ..rotate(b.spin * b.age)
        ..scale(1, 0.4 + 0.6 * math.sin(b.age * 12).abs())
        ..drawRect(
          Rect.fromCenter(
            center: Offset.zero,
            width: b.size,
            height: b.size * 1.4,
          ),
          Paint()
            ..color = b.color.withValues(alpha: (1.6 - b.age).clamp(0.0, 1.0)),
        )
        ..restore();
    }
  }

  @override
  bool shouldRepaint(_FieldPainter old) => true;
}
