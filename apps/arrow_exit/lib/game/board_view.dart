import 'dart:math';

import 'package:flutter/scheduler.dart';
import 'package:material_ui/material_ui.dart';

import 'model.dart';

/// Colors used for arrows (also the game's brand palette).
const arrowPalette = <Color>[
  Color(0xFFFF6B6B),
  Color(0xFFFFB84D),
  Color(0xFFFFE066),
  Color(0xFF5BE38C),
  Color(0xFF4DD4FF),
  Color(0xFF7C83FF),
  Color(0xFFD77CFF),
  Color(0xFFFF7CC8),
];

enum _AnimKind { escape, bump }

class _Anim {
  _Anim(this.arrow, this.kind, this.start, this.distance, this.duration);
  final Arrow arrow;
  final _AnimKind kind;
  final Duration start;
  final double distance; // in cells
  final Duration duration;
}

/// Interactive board: draws arrows and handles taps + animations.
class BoardView extends StatefulWidget {
  const BoardView({
    super.key,
    required this.board,
    required this.onEscaped,
    required this.onBlocked,
    required this.onCleared,
    this.hintArrowId,
    this.enabled = true,
  });

  final Board board;
  final VoidCallback onEscaped;
  final VoidCallback onBlocked;
  final VoidCallback onCleared;
  final int? hintArrowId;
  final bool enabled;

  @override
  State<BoardView> createState() => _BoardViewState();
}

class _BoardViewState extends State<BoardView>
    with SingleTickerProviderStateMixin {
  late final Ticker _ticker;
  Duration _now = Duration.zero;
  final Map<int, _Anim> _anims = {};
  bool _clearedFired = false;

  @override
  void initState() {
    super.initState();
    _ticker = createTicker((elapsed) {
      setState(() => _now = elapsed);
      _anims.removeWhere((_, a) => _now - a.start >= a.duration);
      if (!_clearedFired && widget.board.isCleared && _anims.isEmpty) {
        _clearedFired = true;
        widget.onCleared();
      }
    })..start();
  }

  @override
  void dispose() {
    _ticker.dispose();
    super.dispose();
  }

  void _handleTap(Offset local, double cell, Offset origin) {
    if (!widget.enabled) return;
    final p = (local - origin) / cell;
    final c = Cell(p.dx.floor(), p.dy.floor());
    final board = widget.board;
    if (!board.inBounds(c)) return;
    final id = board.ownerAt(c);
    if (id == null || _anims.containsKey(id)) return;
    final arrow = board.arrows[id]!;
    final result = board.tap(id);
    switch (result) {
      case Escaped():
        // Travel until the tail has left the board.
        final toEdge = switch (arrow.dir) {
          Dir.up => arrow.head.y + 1,
          Dir.down => board.rows - arrow.head.y,
          Dir.left => arrow.head.x + 1,
          Dir.right => board.cols - arrow.head.x,
        };
        final dist = (toEdge + arrow.length + 0.5).toDouble();
        final ms = (160 + dist * 32).round();
        _anims[id] = _Anim(
          arrow,
          _AnimKind.escape,
          _now,
          dist,
          Duration(milliseconds: ms),
        );
        widget.onEscaped();
      case Blocked(:final freeCells):
        _anims[id] = _Anim(
          arrow,
          _AnimKind.bump,
          _now,
          freeCells + 0.22,
          Duration(milliseconds: 260 + freeCells * 40),
        );
        widget.onBlocked();
    }
  }

  @override
  Widget build(BuildContext context) {
    return LayoutBuilder(
      builder: (context, box) {
        final b = widget.board;
        final cell = min(box.maxWidth / b.cols, box.maxHeight / b.rows);
        final origin = Offset(
          (box.maxWidth - cell * b.cols) / 2,
          (box.maxHeight - cell * b.rows) / 2,
        );
        return GestureDetector(
          behavior: HitTestBehavior.opaque,
          onTapUp: (d) => _handleTap(d.localPosition, cell, origin),
          child: CustomPaint(
            size: Size(box.maxWidth, box.maxHeight),
            painter: _BoardPainter(
              board: b,
              anims: _anims,
              now: _now,
              cell: cell,
              origin: origin,
              hintId: widget.hintArrowId,
            ),
          ),
        );
      },
    );
  }
}

class _BoardPainter extends CustomPainter {
  _BoardPainter({
    required this.board,
    required this.anims,
    required this.now,
    required this.cell,
    required this.origin,
    required this.hintId,
  });

  final Board board;
  final Map<int, _Anim> anims;
  final Duration now;
  final double cell;
  final Offset origin;
  final int? hintId;

  @override
  void paint(Canvas canvas, Size size) {
    // Grid dots.
    final dot = Paint()..color = const Color(0x22FFFFFF);
    for (var y = 0; y < board.rows; y++) {
      for (var x = 0; x < board.cols; x++) {
        canvas.drawCircle(_center(Cell(x, y)), cell * 0.06, dot);
      }
    }

    final pulse = (sin(now.inMilliseconds / 160) + 1) / 2;

    // Board arrows (those still on the board).
    for (final a in board.arrows.values) {
      final anim = anims[a.id];
      var shift = 0.0;
      var hit = false;
      if (anim != null && anim.kind == _AnimKind.bump) {
        final t =
            ((now - anim.start).inMicroseconds / anim.duration.inMicroseconds)
                .clamp(0.0, 1.0);
        // Out and back: 0 -> distance -> 0.
        shift =
            anim.distance *
            (t < 0.5
                ? Curves.easeOut.transform(t * 2)
                : 1 - Curves.easeIn.transform((t - 0.5) * 2));
        hit = true;
      }
      _drawArrow(
        canvas,
        a,
        shift,
        opacity: 1,
        tint: hit ? const Color(0xFFFF3B3B) : null,
        glow: a.id == hintId ? 0.4 + 0.6 * pulse : 0,
      );
    }

    // Arrows flying off the board.
    for (final anim in anims.values) {
      if (anim.kind != _AnimKind.escape) continue;
      final t =
          ((now - anim.start).inMicroseconds / anim.duration.inMicroseconds)
              .clamp(0.0, 1.0);
      final shift = anim.distance * Curves.easeInCubic.transform(t);
      _drawArrow(canvas, anim.arrow, shift, opacity: 1 - t * 0.6);
    }
  }

  Offset _center(Cell c) =>
      origin + Offset((c.x + 0.5) * cell, (c.y + 0.5) * cell);

  void _drawArrow(
    Canvas canvas,
    Arrow a,
    double shift, {
    required double opacity,
    Color? tint,
    double glow = 0,
  }) {
    final d = Offset(a.dir.dx.toDouble(), a.dir.dy.toDouble());
    final move = d * shift * cell;
    final head = _center(a.head) + move;
    final tail = _center(a.tail) + move - d * cell * 0.32;
    final neck = head - d * cell * 0.05;
    final tip = head + d * cell * 0.36;
    final perp = Offset(-d.dy, d.dx);
    final base = (tint ?? arrowPalette[a.colorIndex % arrowPalette.length])
        .withValues(alpha: opacity);

    if (glow > 0) {
      final g = Paint()
        ..color = Colors.white.withValues(alpha: 0.55 * glow)
        ..strokeWidth = cell * 0.5
        ..strokeCap = StrokeCap.round
        ..maskFilter = MaskFilter.blur(BlurStyle.normal, cell * 0.15);
      canvas.drawLine(tail, tip, g);
    }

    final headPath = Path()
      ..moveTo(tip.dx, tip.dy)
      ..lineTo(
        (neck + perp * cell * 0.3 - d * cell * 0.08).dx,
        (neck + perp * cell * 0.3 - d * cell * 0.08).dy,
      )
      ..lineTo(
        (neck - perp * cell * 0.3 - d * cell * 0.08).dx,
        (neck - perp * cell * 0.3 - d * cell * 0.08).dy,
      )
      ..close();

    // Sticker look: dark outline + a small drop "lip" under the arrow.
    final ink = const Color(0xFF0B0D1A).withValues(alpha: opacity);
    final outlineW = cell * 0.09;
    for (final dy in [cell * 0.07, 0.0]) {
      final o = Offset(0, dy);
      canvas.drawLine(
        tail + o,
        neck + o,
        Paint()
          ..color = ink
          ..strokeWidth = cell * 0.22 + outlineW * 2
          ..strokeCap = StrokeCap.round,
      );
      canvas.drawPath(
        headPath.shift(o),
        Paint()
          ..color = ink
          ..style = PaintingStyle.stroke
          ..strokeWidth = outlineW * 2
          ..strokeJoin = StrokeJoin.round,
      );
      canvas.drawPath(headPath.shift(o), Paint()..color = ink);
    }

    final body = Paint()
      ..color = base
      ..strokeWidth = cell * 0.22
      ..strokeCap = StrokeCap.round;
    canvas.drawLine(tail, neck, body);
    canvas.drawPath(headPath, Paint()..color = base);

    // Glossy highlight along the shaft.
    canvas.drawLine(
      tail + perp * cell * 0.04,
      neck + perp * cell * 0.04 - d * cell * 0.05,
      Paint()
        ..color = Colors.white.withValues(alpha: 0.28 * opacity)
        ..strokeWidth = cell * 0.05
        ..strokeCap = StrokeCap.round,
    );
  }

  @override
  bool shouldRepaint(covariant _BoardPainter old) => true;
}
