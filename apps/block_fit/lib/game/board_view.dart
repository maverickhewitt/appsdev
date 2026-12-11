import 'dart:math';

import 'package:flutter/scheduler.dart';
import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';

import 'model.dart';

const blockColors = <Color>[
  Color(0xFFFF5A5F), // red
  Color(0xFFFF9F1C), // orange
  Color(0xFFFFD23F), // yellow
  Color(0xFF3DDC84), // green
  Color(0xFF2EC4F1), // cyan
  Color(0xFF4D6BFF), // blue
  Color(0xFFB26BFF), // purple
];

/// What a placement did, for the screen (score, haptics, game over).
class PlacedInfo {
  const PlacedInfo(this.result, this.settleMs);
  final PlaceResult result;
  final int settleMs;
}

class BoardView extends StatefulWidget {
  const BoardView({
    super.key,
    required this.game,
    required this.onPlaced,
    this.onPickUp,
    this.enabled = true,
  });

  final Game game;
  final bool enabled;
  final ValueChanged<PlacedInfo> onPlaced;
  final VoidCallback? onPickUp;

  @override
  State<BoardView> createState() => BoardViewState();
}

class _Layout {
  _Layout(Size size) {
    final w = size.width, h = size.height;
    // Board on top, tray in the space under it.
    final side = min(w, h * 0.72);
    cell = side / (boardSize + 0.5);
    final bw = cell * boardSize;
    board = Rect.fromLTWH((w - bw) / 2, cell * 0.3, bw, bw);
    final trayTop = board.bottom + cell * 0.5;
    final trayH = max(h - trayTop, cell * 2);
    slots = [
      for (var i = 0; i < 3; i++)
        Rect.fromLTWH(w * i / 3, trayTop, w / 3, trayH),
    ];
    trayCell = min(cell * 0.6, min(w / 3 / 5.4, trayH / 5.4));
  }

  late double cell, trayCell;
  late Rect board;
  late List<Rect> slots;

  Offset cellOrigin(int r, int c) => board.topLeft + Offset(c * cell, r * cell);

  /// Top-left of a piece drawn in tray slot [i].
  Offset trayOrigin(int i, Shape s, double size) =>
      slots[i].center - Offset(s.cols * size / 2, s.rows * size / 2);
}

class _Pop {
  _Pop(this.cell, this.color, this.start);
  final Cell cell;
  final int color;
  final double start;
}

class _Float {
  _Float(this.text, this.at, this.color, this.size, this.start);
  final String text;
  final Offset at;
  final Color color;
  final double size;
  final double start;
}

class BoardViewState extends State<BoardView>
    with SingleTickerProviderStateMixin {
  late final Ticker _ticker;
  final _clock = ValueNotifier<double>(0);
  _Layout? _layout;

  int? _drag;
  Offset _finger = Offset.zero;
  (int, int)? _snap;

  /// Piece flying back to the tray after an invalid drop.
  (int, Offset, double)? _return;
  final _placedAt = <Cell, double>{};
  final _clears = <_Pop>[];
  final _floats = <_Float>[];
  double _dealtAt = -1e9;

  double get _now => _clock.value;

  @override
  void initState() {
    super.initState();
    _ticker = createTicker((e) => _clock.value = e.inMicroseconds / 1000.0)
      ..start();
    _dealtAt = 0;
  }

  @override
  void dispose() {
    _ticker.dispose();
    _clock.dispose();
    super.dispose();
  }

  /// Animates cells removed outside a placement (the revive).
  void animateClear(Map<Cell, int> cells) {
    final now = _now;
    for (final e in cells.entries) {
      _clears.add(_Pop(e.key, e.value, now + e.key.$2 * 25));
    }
    _dealtAt = now + 200;
    setState(() {});
  }

  double get _lift => _layout!.cell * 2.2;

  /// Top-left of the dragged piece in pixels.
  Offset _dragOrigin(Shape s) {
    final l = _layout!;
    return _finger -
        Offset(s.cols * l.cell / 2, s.rows * l.cell / 2) -
        Offset(0, _lift);
  }

  void _updateSnap() {
    final i = _drag;
    if (i == null) return;
    final p = widget.game.tray[i]!;
    final l = _layout!;
    final o = _dragOrigin(p.s) - l.board.topLeft;
    final r = (o.dy / l.cell).round(), c = (o.dx / l.cell).round();
    _snap = widget.game.canPlace(p.s, r, c) ? (r, c) : null;
  }

  void _down(Offset pos) {
    final l = _layout;
    if (!widget.enabled || l == null) return;
    for (var i = 0; i < 3; i++) {
      if (widget.game.tray[i] != null && l.slots[i].contains(pos)) {
        _drag = i;
        _finger = pos;
        _return = null;
        _updateSnap();
        widget.onPickUp?.call();
        setState(() {});
        return;
      }
    }
  }

  void _move(Offset pos) {
    if (_drag == null) return;
    _finger = pos;
    final before = _snap;
    _updateSnap();
    if (before != _snap) setState(() {});
  }

  void _up() {
    final i = _drag;
    if (i == null) return;
    final g = widget.game;
    final snap = _snap;
    final piece = g.tray[i]!;
    _drag = null;
    _snap = null;
    if (snap == null) {
      _return = (i, _dragOrigin(piece.s), _now);
      setState(() {});
      return;
    }
    final now = _now;
    final res = g.place(i, snap.$1, snap.$2)!;
    for (final (dr, dc) in piece.s.cells) {
      _placedAt[(snap.$1 + dr, snap.$2 + dc)] = now;
    }
    // Clear ripple: outward from the placed piece.
    final center = Offset(
      snap.$2 + piece.s.cols / 2,
      snap.$1 + piece.s.rows / 2,
    );
    for (final e in res.cleared.entries) {
      final d = (Offset(e.key.$2 + 0.5, e.key.$1 + 0.5) - center).distance;
      _clears.add(_Pop(e.key, e.value, now + 60 + d * 28));
    }
    final l = _layout!;
    final at =
        l.cellOrigin(snap.$1, snap.$2) +
        Offset(piece.s.cols * l.cell / 2, piece.s.rows * l.cell / 2);
    if (res.lines > 0) {
      _floats.add(
        _Float('+${res.points}', at, Colors.white, l.cell * 0.75, now),
      );
      final word = g.filled == 0
          ? 'BOARD CLEAR!'
          : res.lines >= 4
          ? 'UNBELIEVABLE!'
          : res.lines == 3
          ? 'AMAZING!'
          : res.lines == 2
          ? 'GREAT!'
          : res.combo >= 2
          ? 'NICE!'
          : null;
      if (word != null) {
        _floats.add(
          _Float(
            word,
            l.board.center,
            GameColors.sun,
            l.cell * 1.05,
            now + 120,
          ),
        );
      }
      if (res.combo >= 2) {
        _floats.add(
          _Float(
            'COMBO x${res.combo}',
            l.board.center + Offset(0, l.cell * 1.25),
            GameColors.peach,
            l.cell * 0.8,
            now + 220,
          ),
        );
      }
    }
    if (g.tray.every((p) => p != null)) _dealtAt = now + 120;
    final settle = res.cleared.isEmpty ? 160 : 520;
    widget.onPlaced(PlacedInfo(res, settle));
    setState(() {});
  }

  @override
  Widget build(BuildContext context) {
    final style = GameStyle.of(context);
    return LayoutBuilder(
      builder: (context, c) {
        _layout = _Layout(c.biggest);
        return GestureDetector(
          behavior: HitTestBehavior.opaque,
          onPanDown: (d) => _down(d.localPosition),
          onPanUpdate: (d) => _move(d.localPosition),
          onPanEnd: (_) => _up(),
          onPanCancel: _up,
          child: CustomPaint(
            size: c.biggest,
            painter: _Painter(this, _layout!, style.outline, style.panel),
          ),
        );
      },
    );
  }
}

double _ease(double t) => 1 - pow(1 - t.clamp(0.0, 1.0), 3).toDouble();

class _Painter extends CustomPainter {
  _Painter(this.s, this.l, this.outline, this.panel) : super(repaint: s._clock);
  final BoardViewState s;
  final _Layout l;
  final Color outline;
  final Color panel;

  Game get g => s.widget.game;
  double get now => s._now;

  @override
  void paint(Canvas canvas, Size size) {
    s._clears.removeWhere((p) => now > p.start + 400);
    s._floats.removeWhere((f) => now > f.start + 900);
    s._placedAt.removeWhere((_, t) => now > t + 200);
    if (s._return != null && now > s._return!.$3 + 180) s._return = null;

    _paintBoard(canvas);
    _paintTray(canvas);
    final i = s._drag;
    if (i != null) {
      final p = g.tray[i]!;
      _piece(canvas, p, s._dragOrigin(p.s), l.cell, 1);
    }
    for (final f in s._floats) {
      final t = (now - f.start) / 900;
      if (t < 0) continue;
      final pop = t < 0.15 ? 0.6 + 0.4 * _ease(t / 0.15) * 1.1 : 1.0;
      final alpha = t < 0.7 ? 1.0 : 1 - (t - 0.7) / 0.3;
      _text(
        canvas,
        f.text,
        f.at - Offset(0, t * l.cell * 1.2),
        f.size * pop,
        f.color,
        alpha,
      );
    }
  }

  void _paintBoard(Canvas canvas) {
    final b = l.board.inflate(l.cell * 0.18);
    final rr = RRect.fromRectAndRadius(b, Radius.circular(l.cell * 0.4));
    final stroke = max(3.0, l.cell * 0.08);
    canvas.drawRRect(
      rr.shift(Offset(0, stroke * 1.8)),
      Paint()..color = outline,
    );
    canvas.drawRRect(rr, Paint()..color = panel);
    canvas.drawRRect(
      rr,
      Paint()
        ..style = PaintingStyle.stroke
        ..strokeWidth = stroke
        ..color = outline,
    );
    // Empty cell wells.
    final well = Paint()..color = Colors.black.withValues(alpha: 0.22);
    for (var r = 0; r < boardSize; r++) {
      for (var c = 0; c < boardSize; c++) {
        final o = l.cellOrigin(r, c);
        canvas.drawRRect(
          RRect.fromRectAndRadius(
            Rect.fromLTWH(o.dx, o.dy, l.cell, l.cell).deflate(l.cell * 0.05),
            Radius.circular(l.cell * 0.18),
          ),
          well,
        );
      }
    }

    // Preview of the drop + lines it would clear.
    final snap = s._snap;
    final drag = s._drag;
    Set<Cell> glow = {};
    int? glowColor;
    if (snap != null && drag != null) {
      final p = g.tray[drag]!;
      final (rows, cols) = g.linesIf(p.s, snap.$1, snap.$2);
      glow = {
        for (final i in rows)
          for (var j = 0; j < boardSize; j++) (i, j),
        for (final j in cols)
          for (var i = 0; i < boardSize; i++) (i, j),
      };
      glowColor = p.color;
      for (final (dr, dc) in p.s.cells) {
        _block(
          canvas,
          l.cellOrigin(snap.$1 + dr, snap.$2 + dc),
          l.cell,
          blockColors[p.color],
          0.42,
        );
      }
    }

    for (var r = 0; r < boardSize; r++) {
      for (var c = 0; c < boardSize; c++) {
        final v = g.grid[r][c];
        if (v < 0) continue;
        var size = l.cell;
        var o = l.cellOrigin(r, c);
        final t0 = s._placedAt[(r, c)];
        if (t0 != null) {
          final t = (now - t0) / 200;
          final k = 1 + 0.14 * sin(t.clamp(0, 1) * pi);
          o -= Offset(size * (k - 1) / 2, size * (k - 1) / 2);
          size *= k;
        }
        final color = glow.contains((r, c)) ? glowColor! : v;
        _block(canvas, o, size, blockColors[color], 1);
      }
    }

    for (final p in s._clears) {
      final t = (now - p.start) / 340;
      final o = l.cellOrigin(p.cell.$1, p.cell.$2);
      if (t < 0) {
        _block(canvas, o, l.cell, blockColors[p.color], 1);
        continue;
      }
      final k = 1 - _ease(t);
      final grow = 1 + 0.25 * sin(min(t * 2, 1) * pi);
      final sz = l.cell * k * grow;
      final c = o + Offset(l.cell / 2, l.cell / 2);
      _block(
        canvas,
        c - Offset(sz / 2, sz / 2),
        sz,
        Color.lerp(blockColors[p.color], Colors.white, 0.4 * (1 - k))!,
        k,
      );
    }
  }

  void _paintTray(Canvas canvas) {
    final dealT = _ease((now - s._dealtAt) / 260);
    for (var i = 0; i < 3; i++) {
      final p = g.tray[i];
      if (p == null || s._drag == i) continue;
      final ret = s._return;
      if (ret != null && ret.$1 == i) {
        final t = _ease((now - ret.$3) / 180);
        final size = l.cell + (l.trayCell - l.cell) * t;
        final to = l.trayOrigin(i, p.s, l.trayCell);
        _piece(canvas, p, Offset.lerp(ret.$2, to, t)!, size, 1);
        continue;
      }
      final fits = g.fitsAnywhere(p.s);
      final size = l.trayCell * (0.3 + 0.7 * dealT);
      _piece(canvas, p, l.trayOrigin(i, p.s, size), size, fits ? 1 : 0.35);
    }
  }

  void _piece(
    Canvas canvas,
    Piece p,
    Offset origin,
    double size,
    double alpha,
  ) {
    for (final (r, c) in p.s.cells) {
      _block(
        canvas,
        origin + Offset(c * size, r * size),
        size,
        blockColors[p.color],
        alpha,
      );
    }
  }

  /// One chunky block: dark outline, drop lip, bevel and gloss.
  void _block(Canvas canvas, Offset o, double size, Color color, double alpha) {
    if (alpha <= 0.01 || size < 1) return;
    final inset = size * 0.04;
    final rect = Rect.fromLTWH(
      o.dx + inset,
      o.dy + inset,
      size - inset * 2,
      size - inset * 2,
    );
    final rad = Radius.circular(size * 0.2);
    final rr = RRect.fromRectAndRadius(rect, rad);
    final stroke = max(1.5, size * 0.07);
    final a = alpha;
    canvas.drawRRect(
      rr.shift(Offset(0, size * 0.09)),
      Paint()..color = outline.withValues(alpha: a),
    );
    canvas.drawRRect(
      rr,
      Paint()
        ..color = Color.lerp(color, Colors.black, 0.25)!.withValues(alpha: a),
    );
    final face = RRect.fromRectAndRadius(
      Rect.fromLTRB(rect.left, rect.top, rect.right, rect.bottom - size * 0.12),
      rad,
    );
    canvas.drawRRect(face, Paint()..color = color.withValues(alpha: a));
    canvas.drawRRect(
      RRect.fromRectAndRadius(
        Rect.fromLTWH(
          rect.left + size * 0.14,
          rect.top + size * 0.1,
          rect.width - size * 0.28,
          size * 0.16,
        ),
        Radius.circular(size * 0.08),
      ),
      Paint()..color = Colors.white.withValues(alpha: 0.38 * a),
    );
    canvas.drawRRect(
      rr,
      Paint()
        ..style = PaintingStyle.stroke
        ..strokeWidth = stroke
        ..color = outline.withValues(alpha: a),
    );
  }

  void _text(
    Canvas canvas,
    String text,
    Offset center,
    double size,
    Color color,
    double alpha,
  ) {
    TextPainter tp(Paint? stroke, Color? fill) => TextPainter(
      text: TextSpan(
        text: text,
        style: TextStyle(
          fontFamily: gameFont,
          fontWeight: FontWeight.w700,
          fontSize: size,
          foreground: stroke,
          color: fill,
        ),
      ),
      textDirection: TextDirection.ltr,
    )..layout();
    final back = tp(
      Paint()
        ..style = PaintingStyle.stroke
        ..strokeWidth = size * 0.2
        ..strokeJoin = StrokeJoin.round
        ..color = outline.withValues(alpha: alpha),
      null,
    );
    final front = tp(null, color.withValues(alpha: alpha));
    final o = center - Offset(back.width / 2, back.height / 2);
    back.paint(canvas, o + Offset(0, size * 0.1));
    back.paint(canvas, o);
    front.paint(canvas, o);
  }

  @override
  bool shouldRepaint(_Painter old) => true;
}
