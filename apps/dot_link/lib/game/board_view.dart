import 'dart:math';

import 'package:flutter/scheduler.dart';
import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';

import '../theme.dart';
import 'puzzle.dart';

/// The puzzle board: drag from a dot to draw its line.
class BoardView extends StatefulWidget {
  const BoardView({
    super.key,
    required this.board,
    required this.onMove,
    required this.onConnect,
    this.enabled = true,
  });

  final Board board;

  /// A drag finished and changed the board.
  final VoidCallback onMove;

  /// A line was just joined (during a drag).
  final VoidCallback onConnect;
  final bool enabled;

  @override
  State<BoardView> createState() => BoardViewState();
}

class BoardViewState extends State<BoardView>
    with SingleTickerProviderStateMixin {
  late final Ticker _ticker;
  final _clock = ValueNotifier<double>(0);
  final _popAt = <int, double>{};
  double? _winAt;
  Offset? _finger;
  Rect _area = Rect.zero;

  @override
  void initState() {
    super.initState();
    _ticker = createTicker((e) => _clock.value = e.inMicroseconds / 1000.0)
      ..start();
  }

  @override
  void dispose() {
    _ticker.dispose();
    _clock.dispose();
    super.dispose();
  }

  /// Makes a color's dots pop (after a hint, say).
  void pop(int color) => _popAt[color] = _clock.value;

  /// Celebrates a solved board.
  void celebrate() => _winAt = _clock.value;

  int? _cellAt(Offset p, {bool clamp = false}) {
    final n = widget.board.size;
    final s = _area.width / n;
    var x = ((p.dx - _area.left) / s).floor();
    var y = ((p.dy - _area.top) / s).floor();
    if (clamp) {
      x = x.clamp(0, n - 1);
      y = y.clamp(0, n - 1);
    } else if (x < 0 || y < 0 || x >= n || y >= n) {
      return null;
    }
    return y * n + x;
  }

  void _down(Offset p) {
    if (!widget.enabled) return;
    final cell = _cellAt(p);
    if (cell == null) return;
    if (widget.board.begin(cell) != null) {
      setState(() => _finger = p);
    }
  }

  void _move(Offset p) {
    final b = widget.board;
    final c = b.active;
    if (c == null) return;
    _finger = p;
    final target = _cellAt(p, clamp: true)!;
    final was = b.connected(c);
    if (b.paths[c].contains(target)) {
      b.extend(target);
    } else {
      // Walk one cell at a time so fast swipes don't skip.
      final n = b.size;
      for (var guard = 0; guard < 2 * n; guard++) {
        final head = b.paths[c].last;
        if (head == target) break;
        final dx = target % n - head % n, dy = target ~/ n - head ~/ n;
        final stepX = head + dx.sign, stepY = head + dy.sign * n;
        final first = dx.abs() >= dy.abs() ? stepX : stepY;
        final second = dx.abs() >= dy.abs() ? stepY : stepX;
        if (first != head && b.extend(first)) continue;
        if (second != head && (dx != 0 && dy != 0) && b.extend(second)) {
          continue;
        }
        break;
      }
    }
    if (!was && b.connected(c)) {
      pop(c);
      widget.onConnect();
    }
    setState(() {});
  }

  void _up() {
    final changed = widget.board.end();
    setState(() => _finger = null);
    if (changed) widget.onMove();
  }

  @override
  Widget build(BuildContext context) {
    final outline = GameStyle.of(context).outline;
    final panel = GameStyle.of(context).panel;
    return LayoutBuilder(
      builder: (context, box) {
        final side = min(box.maxWidth, box.maxHeight - 8);
        _area = Rect.fromLTWH(
          (box.maxWidth - side) / 2,
          (box.maxHeight - 8 - side) / 2,
          side,
          side,
        );
        return GestureDetector(
          behavior: HitTestBehavior.opaque,
          onPanDown: (d) => _down(d.localPosition),
          onPanUpdate: (d) => _move(d.localPosition),
          onPanEnd: (_) => _up(),
          onPanCancel: _up,
          child: CustomPaint(
            size: box.biggest,
            painter: _Painter(this, outline, panel),
          ),
        );
      },
    );
  }
}

class _Painter extends CustomPainter {
  _Painter(this.s, this.outline, this.panel) : super(repaint: s._clock);
  final BoardViewState s;
  final Color outline;
  final Color panel;

  @override
  void paint(Canvas canvas, Size size) {
    final b = s.widget.board;
    final now = s._clock.value;
    final area = s._area;
    final n = b.size;
    final cs = area.width / n;
    Offset center(int c) =>
        area.topLeft + Offset((c % n + 0.5) * cs, (c ~/ n + 0.5) * cs);
    Rect cellRect(int c) => Rect.fromLTWH(
      area.left + (c % n) * cs,
      area.top + (c ~/ n) * cs,
      cs,
      cs,
    );

    // Board panel with outline + lip.
    final r = RRect.fromRectAndRadius(
      area.inflate(6),
      const Radius.circular(18),
    );
    canvas.drawRRect(r.shift(const Offset(0, 7)), Paint()..color = outline);
    canvas.drawRRect(r, Paint()..color = const Color(0xFF1A1236));
    canvas.drawRRect(
      r,
      Paint()
        ..style = PaintingStyle.stroke
        ..strokeWidth = 4
        ..color = outline,
    );

    // Filled cells get a soft tint of their line color.
    for (var c = 0; c < b.paths.length; c++) {
      final p = b.paths[c];
      if (p.length < 2) continue;
      final tint = Paint()
        ..color = dotColors[c % dotColors.length].withValues(
          alpha: b.connected(c) ? 0.24 : 0.14,
        );
      for (final cell in p) {
        canvas.drawRect(cellRect(cell).deflate(0.5), tint);
      }
    }

    // Grid lines.
    final grid = Paint()
      ..color = Colors.white.withValues(alpha: 0.1)
      ..strokeWidth = max(1.0, cs * 0.02);
    for (var i = 1; i < n; i++) {
      final x = area.left + i * cs, y = area.top + i * cs;
      canvas.drawLine(Offset(x, area.top), Offset(x, area.bottom), grid);
      canvas.drawLine(Offset(area.left, y), Offset(area.right, y), grid);
    }

    // Win wave: each cell bobs in order.
    double wave(int cell) {
      final w = s._winAt;
      if (w == null) return 1;
      final t = (now - w - (cell % n + cell ~/ n) * 45) / 380;
      if (t <= 0 || t >= 1) return 1;
      return 1 + sin(t * pi) * 0.25;
    }

    // Lines.
    for (var c = 0; c < b.paths.length; c++) {
      final p = b.paths[c];
      if (p.length < 2) continue;
      final path = Path()..moveTo(center(p[0]).dx, center(p[0]).dy);
      for (final cell in p.skip(1)) {
        path.lineTo(center(cell).dx, center(cell).dy);
      }
      Paint stroke(Color col, double w) => Paint()
        ..style = PaintingStyle.stroke
        ..strokeCap = StrokeCap.round
        ..strokeJoin = StrokeJoin.round
        ..strokeWidth = w
        ..color = col;
      canvas.drawPath(
        path.shift(Offset(0, cs * 0.07)),
        stroke(outline, cs * 0.44),
      );
      canvas.drawPath(path, stroke(outline, cs * 0.44));
      canvas.drawPath(path, stroke(dotColors[c % dotColors.length], cs * 0.3));
      canvas.drawPath(
        path.shift(Offset(0, -cs * 0.05)),
        stroke(Colors.white.withValues(alpha: 0.3), cs * 0.07),
      );
    }

    // Dots.
    for (var c = 0; c < b.puzzle.colors; c++) {
      final col = dotColors[c % dotColors.length];
      final pa = s._popAt[c];
      var pop = 1.0;
      if (pa != null && now - pa < 320) {
        pop = 1 + sin((now - pa) / 320 * pi) * 0.3;
      }
      for (final cell in [b.puzzle.ends[c].$1, b.puzzle.ends[c].$2]) {
        final o = center(cell);
        final rad = cs * 0.34 * pop * wave(cell);
        canvas.drawCircle(
          o + Offset(0, cs * 0.07),
          rad,
          Paint()..color = outline,
        );
        canvas.drawCircle(o, rad, Paint()..color = col);
        canvas.drawOval(
          Rect.fromCenter(
            center: o + Offset(-rad * 0.28, -rad * 0.38),
            width: rad * 0.8,
            height: rad * 0.45,
          ),
          Paint()..color = Colors.white.withValues(alpha: 0.45),
        );
        canvas.drawCircle(
          o,
          rad,
          Paint()
            ..style = PaintingStyle.stroke
            ..strokeWidth = max(2.0, cs * 0.06)
            ..color = outline,
        );
        if (b.connected(c)) {
          canvas.drawCircle(
            o,
            rad * 0.28,
            Paint()..color = outline.withValues(alpha: 0.35),
          );
        }
      }
    }

    // Finger glow while drawing.
    final f = s._finger;
    final a = b.active;
    if (f != null && a != null) {
      canvas.drawCircle(
        f,
        cs * 0.9,
        Paint()
          ..color = dotColors[a % dotColors.length].withValues(alpha: 0.28),
      );
    }
  }

  @override
  bool shouldRepaint(_Painter old) => true;
}
