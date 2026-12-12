import 'dart:math';

import 'package:flutter/scheduler.dart';
import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';

import 'sudoku.dart';

const _face = Color(0xFFFDF8EE);
const _givenInk = Color(0xFF1B2440);
const _userInk = Color(0xFF2F6FED);
const _wrongInk = Color(0xFFE03131);
const _peerFill = Color(0xFFE6ECF7);
const _sameFill = Color(0xFFC8D7F5);
const _selFill = Color(0xFF9FC1FF);

class BoardView extends StatefulWidget {
  const BoardView({
    super.key,
    required this.game,
    required this.selected,
    required this.onSelect,
  });

  final SudokuGame game;
  final int? selected;
  final ValueChanged<int> onSelect;

  @override
  State<BoardView> createState() => BoardViewState();
}

class BoardViewState extends State<BoardView>
    with SingleTickerProviderStateMixin {
  late final Ticker _ticker;
  final _clock = ValueNotifier<double>(0);
  final _pops = <int, double>{};
  final _flashes = <(List<int>, double)>[];
  (int, double)? _shake;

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

  void pop(int cell) => _pops[cell] = _clock.value;
  void shake(int cell) => _shake = (cell, _clock.value);

  /// Ripple over finished rows/columns/boxes.
  void flash(List<List<int>> groups) {
    for (final g in groups) {
      _flashes.add((g, _clock.value));
    }
  }

  @override
  Widget build(BuildContext context) {
    final outline = GameStyle.of(context).outline;
    return LayoutBuilder(
      builder: (context, c) {
        final side = min(c.maxWidth, c.maxHeight);
        return Center(
          child: SizedBox.square(
            dimension: side,
            child: GestureDetector(
              onTapDown: (d) {
                final cell = side / 9;
                final r = (d.localPosition.dy / cell).floor().clamp(0, 8);
                final col = (d.localPosition.dx / cell).floor().clamp(0, 8);
                widget.onSelect(r * 9 + col);
              },
              child: CustomPaint(painter: _Painter(this, outline)),
            ),
          ),
        );
      },
    );
  }
}

class _Painter extends CustomPainter {
  _Painter(this.s, this.outline) : super(repaint: s._clock);
  final BoardViewState s;
  final Color outline;

  @override
  void paint(Canvas canvas, Size size) {
    final g = s.widget.game;
    final sel = s.widget.selected;
    final now = s._clock.value;
    final cell = size.width / 9;
    s._pops.removeWhere((_, t) => now > t + 220);
    s._flashes.removeWhere((f) => now > f.$2 + 900);

    final outer = RRect.fromRectAndRadius(
      Offset.zero & size,
      Radius.circular(cell * 0.3),
    );
    canvas.save();
    canvas.clipRRect(outer);
    canvas.drawRect(Offset.zero & size, Paint()..color = _face);

    final selValue = sel == null ? 0 : g.values[sel];
    for (var i = 0; i < 81; i++) {
      final rect = Rect.fromLTWH(colOf(i) * cell, rowOf(i) * cell, cell, cell);
      Color? fill;
      if (sel != null) {
        if (i == sel) {
          fill = _selFill;
        } else if (selValue != 0 && g.values[i] == selValue) {
          fill = _sameFill;
        } else if (peers[sel].contains(i)) {
          fill = _peerFill;
        }
      }
      if (g.isWrong(i)) fill = const Color(0xFFFFE0E0);
      if (fill != null) canvas.drawRect(rect, Paint()..color = fill);
    }

    // Finished-group ripple.
    for (final (cells, t0) in s._flashes) {
      for (final i in cells) {
        final idx = cells.indexOf(i);
        final t = (now - t0 - idx * 40) / 420;
        if (t < 0 || t > 1) continue;
        final rect = Rect.fromLTWH(
          colOf(i) * cell,
          rowOf(i) * cell,
          cell,
          cell,
        );
        canvas.drawRect(
          rect,
          Paint()..color = GameColors.sun.withValues(alpha: 0.75 * sin(t * pi)),
        );
      }
    }

    // Grid lines.
    final thin = Paint()
      ..color = const Color(0xFFB9C2D6)
      ..strokeWidth = max(1.0, cell * 0.025);
    final thick = Paint()
      ..color = outline
      ..strokeWidth = max(2.5, cell * 0.07);
    for (var k = 1; k < 9; k++) {
      final p = k % 3 == 0 ? thick : thin;
      canvas.drawLine(Offset(k * cell, 0), Offset(k * cell, size.height), p);
      canvas.drawLine(Offset(0, k * cell), Offset(size.width, k * cell), p);
    }

    // Digits and notes.
    for (var i = 0; i < 81; i++) {
      final center = Offset((colOf(i) + 0.5) * cell, (rowOf(i) + 0.5) * cell);
      var dx = 0.0;
      final sh = s._shake;
      if (sh != null && sh.$1 == i && now - sh.$2 < 320) {
        final t = (now - sh.$2) / 320;
        dx = sin(t * pi * 6) * (1 - t) * cell * 0.12;
      }
      final v = g.values[i];
      if (v != 0) {
        var scale = 1.0;
        final p0 = s._pops[i];
        if (p0 != null) scale = 1 + 0.35 * sin(((now - p0) / 220) * pi);
        final color = g.given[i]
            ? _givenInk
            : g.isWrong(i)
            ? _wrongInk
            : _userInk;
        _text(
          canvas,
          '$v',
          center + Offset(dx, 0),
          cell * 0.62 * scale,
          color,
          g.given[i] ? FontWeight.w600 : FontWeight.w700,
        );
      } else if (g.notes[i] != 0) {
        for (var n = 1; n <= 9; n++) {
          if (g.notes[i] & (1 << n) == 0) continue;
          final o = Offset(
            ((n - 1) % 3 - 1) * cell * 0.3,
            ((n - 1) ~/ 3 - 1) * cell * 0.3,
          );
          _text(
            canvas,
            '$n',
            center + o,
            cell * 0.24,
            selValue == n ? _userInk : const Color(0xFF7A869E),
            FontWeight.w600,
          );
        }
      }
    }
    canvas.restore();
    canvas.drawRRect(
      outer,
      Paint()
        ..style = PaintingStyle.stroke
        ..strokeWidth = max(3.0, cell * 0.09)
        ..color = outline,
    );
  }

  void _text(
    Canvas canvas,
    String t,
    Offset c,
    double size,
    Color color,
    FontWeight w,
  ) {
    final tp = TextPainter(
      text: TextSpan(
        text: t,
        style: TextStyle(
          fontFamily: gameFont,
          fontWeight: w,
          fontSize: size,
          color: color,
          height: 1,
        ),
      ),
      textDirection: TextDirection.ltr,
    )..layout();
    tp.paint(canvas, c - Offset(tp.width / 2, tp.height / 2));
  }

  @override
  bool shouldRepaint(_Painter old) => true;
}
