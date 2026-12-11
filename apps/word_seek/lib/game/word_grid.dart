import 'dart:math';

import 'package:flutter/scheduler.dart';
import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';

import 'puzzle.dart';

/// Highlight colors for found words (by index in the word list).
const wordColors = <Color>[
  Color(0xFFFF6B6B),
  Color(0xFF4DABF7),
  Color(0xFF51CF66),
  Color(0xFFFFD43B),
  Color(0xFFCC5DE8),
  Color(0xFFFF922B),
  Color(0xFF22D3EE),
  Color(0xFFF783AC),
  Color(0xFF94D82D),
  Color(0xFF845EF7),
];

class WordGrid extends StatefulWidget {
  const WordGrid({
    super.key,
    required this.puzzle,
    required this.onFound,
    required this.onMiss,
    this.hint,
    this.enabled = true,
  });

  final Puzzle puzzle;
  final ValueChanged<PlacedWord> onFound;
  final VoidCallback onMiss;

  /// Cell to pulse as a hint.
  final Cell? hint;
  final bool enabled;

  @override
  State<WordGrid> createState() => _WordGridState();
}

class _WordGridState extends State<WordGrid>
    with SingleTickerProviderStateMixin {
  late final Ticker _ticker;
  final _clock = ValueNotifier<double>(0);
  Cell? _start;
  Cell? _end;
  final _foundAt = <PlacedWord, double>{};
  (List<Cell>, double)? _miss;
  double _cell = 1;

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

  Cell _cellAt(Offset p) {
    final n = widget.puzzle.size;
    return (
      (p.dy / _cell).floor().clamp(0, n - 1),
      (p.dx / _cell).floor().clamp(0, n - 1),
    );
  }

  /// Snap the drag to the nearest of the 8 directions.
  Cell _snapEnd(Cell a, Offset p) {
    final n = widget.puzzle.size;
    final center = Offset((a.$2 + 0.5) * _cell, (a.$1 + 0.5) * _cell);
    final d = p - center;
    if (d.distance < _cell * 0.4) return a;
    final ang = (atan2(d.dy, d.dx) / (pi / 4)).round();
    final dir = [
      (0, 1),
      (1, 1),
      (1, 0),
      (1, -1),
      (0, -1),
      (-1, -1),
      (-1, 0),
      (-1, 1),
    ][(ang % 8 + 8) % 8];
    final diag = dir.$1 != 0 && dir.$2 != 0;
    var len = (d.distance / (_cell * (diag ? sqrt2 : 1))).round();
    // Stay inside the grid.
    while (len > 0) {
      final r = a.$1 + dir.$1 * len, c = a.$2 + dir.$2 * len;
      if (r >= 0 && c >= 0 && r < n && c < n) break;
      len--;
    }
    return (a.$1 + dir.$1 * len, a.$2 + dir.$2 * len);
  }

  List<Cell>? get _selection {
    final a = _start, b = _end;
    if (a == null || b == null) return null;
    return Puzzle.line(a, b);
  }

  void _down(Offset p) {
    if (!widget.enabled) return;
    setState(() {
      _start = _cellAt(p);
      _end = _start;
    });
  }

  void _move(Offset p) {
    final a = _start;
    if (a == null) return;
    final e = _snapEnd(a, p);
    if (e != _end) setState(() => _end = e);
  }

  void _up() {
    final sel = _selection;
    _start = null;
    _end = null;
    if (sel != null && sel.length >= 2) {
      final w = widget.puzzle.select(sel);
      if (w != null) {
        _foundAt[w] = _clock.value;
        widget.onFound(w);
      } else {
        _miss = (sel, _clock.value);
        widget.onMiss();
      }
    }
    setState(() {});
  }

  @override
  Widget build(BuildContext context) {
    final style = GameStyle.of(context);
    return LayoutBuilder(
      builder: (context, c) {
        final side = min(c.maxWidth, c.maxHeight);
        _cell = side / widget.puzzle.size;
        return Center(
          child: SizedBox.square(
            dimension: side,
            child: GestureDetector(
              behavior: HitTestBehavior.opaque,
              onPanDown: (d) => _down(d.localPosition),
              onPanUpdate: (d) => _move(d.localPosition),
              onPanEnd: (_) => _up(),
              onPanCancel: _up,
              child: CustomPaint(painter: _Painter(this, style.outline)),
            ),
          ),
        );
      },
    );
  }
}

class _Painter extends CustomPainter {
  _Painter(this.s, this.outline) : super(repaint: s._clock);
  final _WordGridState s;
  final Color outline;

  @override
  void paint(Canvas canvas, Size size) {
    final p = s.widget.puzzle;
    final cell = s._cell;
    final now = s._clock.value;
    Offset center(Cell c) => Offset((c.$2 + 0.5) * cell, (c.$1 + 0.5) * cell);

    void capsule(
      List<Cell> cells,
      Color color,
      double alpha, [
      double grow = 1,
    ]) {
      final a = center(cells.first), b = center(cells.last);
      final w = cell * 0.78 * grow;
      canvas.drawLine(
        a,
        b,
        Paint()
          ..strokeCap = StrokeCap.round
          ..strokeWidth = w + max(3.0, cell * 0.08)
          ..color = outline.withValues(alpha: 0.8 * alpha),
      );
      canvas.drawLine(
        a,
        b,
        Paint()
          ..strokeCap = StrokeCap.round
          ..strokeWidth = w
          ..color = color.withValues(alpha: 0.85 * alpha),
      );
    }

    // Found words.
    for (var i = 0; i < p.words.length; i++) {
      final w = p.words[i];
      if (!w.found) continue;
      final t0 = s._foundAt[w];
      final t = t0 == null ? 1.0 : ((now - t0) / 260).clamp(0.0, 1.0);
      capsule(
        w.cells,
        wordColors[i % wordColors.length],
        1,
        1 + 0.18 * sin(t * pi),
      );
    }
    // Wrong guess flash.
    final miss = s._miss;
    if (miss != null) {
      final t = (now - miss.$2) / 400;
      if (t < 1) {
        capsule(miss.$1, const Color(0xFFFF4D4D), 0.7 * (1 - t));
      }
    }
    // Current drag.
    final sel = s._selection;
    if (sel != null) capsule(sel, Colors.white, 0.55);

    // Hint pulse.
    final h = s.widget.hint;
    if (h != null) {
      final k = 0.5 + 0.5 * sin(now / 160);
      canvas.drawCircle(
        center(h),
        cell * (0.42 + 0.06 * k),
        Paint()
          ..style = PaintingStyle.stroke
          ..strokeWidth = cell * 0.09
          ..color = GameColors.sun.withValues(alpha: 0.6 + 0.4 * k),
      );
    }

    final inSel = sel?.toSet() ?? const <Cell>{};
    for (var r = 0; r < p.size; r++) {
      for (var c = 0; c < p.size; c++) {
        final tp = TextPainter(
          text: TextSpan(
            text: p.grid[r][c],
            style: TextStyle(
              fontFamily: gameFont,
              fontWeight: FontWeight.w700,
              fontSize: cell * (inSel.contains((r, c)) ? 0.6 : 0.52),
              color: Colors.white,
            ),
          ),
          textDirection: TextDirection.ltr,
        )..layout();
        tp.paint(canvas, center((r, c)) - Offset(tp.width / 2, tp.height / 2));
      }
    }
  }

  @override
  bool shouldRepaint(_Painter old) => true;
}
