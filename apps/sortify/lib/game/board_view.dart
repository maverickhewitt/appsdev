import 'dart:math';

import 'package:material_ui/material_ui.dart';

import 'model.dart';

/// 12 easy-to-tell-apart ball colors.
const ballColors = <Color>[
  Color(0xFFFF4D4D), // red
  Color(0xFF3D8BFF), // blue
  Color(0xFFFFD23F), // yellow
  Color(0xFF3DDC84), // green
  Color(0xFFB45CFF), // purple
  Color(0xFFFF8C1A), // orange
  Color(0xFF2EE6E6), // cyan
  Color(0xFFFF6EC7), // pink
  Color(0xFF8B5A2B), // brown
  Color(0xFFF2F2F2), // white
  Color(0xFF1E7F4F), // dark green
  Color(0xFF6B7280), // gray
];

class _Flight {
  _Flight(
    this.color,
    this.from,
    this.to,
    this.count,
    this.fromSlot,
    this.toSlot,
  );
  final int color;
  final int from;
  final int to;
  final int count;
  final int fromSlot; // index of the lowest moving ball in the source tube
  final int toSlot; // index of the lowest moving ball in the target tube
}

/// Draws the tubes and handles tap-to-select / tap-to-pour.
class BoardView extends StatefulWidget {
  const BoardView({
    super.key,
    required this.puzzle,
    required this.onMoved,
    required this.onInvalid,
    this.hint,
    this.enabled = true,
  });

  final Puzzle puzzle;

  /// Called after a move finished animating, with (from, to, count).
  final void Function(int from, int to, int count) onMoved;
  final VoidCallback onInvalid;
  final (int, int)? hint;
  final bool enabled;

  @override
  State<BoardView> createState() => _BoardViewState();
}

class _BoardViewState extends State<BoardView>
    with SingleTickerProviderStateMixin {
  int? _selected;
  _Flight? _flight;
  int? _shake;
  late final AnimationController _anim = AnimationController(
    vsync: this,
    duration: const Duration(milliseconds: 300),
  );

  @override
  void dispose() {
    _anim.dispose();
    super.dispose();
  }

  Future<void> _tapTube(int i) async {
    if (!widget.enabled || _flight != null) return;
    final p = widget.puzzle;
    final sel = _selected;
    if (sel == null) {
      if (p.tubes[i].isEmpty || p.isTubeDone(i)) return;
      setState(() => _selected = i);
      return;
    }
    if (sel == i) {
      setState(() => _selected = null);
      return;
    }
    final n = p.moveCount(sel, i);
    if (n == 0) {
      // Switch selection if tapping another non-empty tube, else shake.
      if (p.tubes[i].isNotEmpty &&
          !p.isTubeDone(i) &&
          p.tubes[i].last != p.tubes[sel].last) {
        setState(() => _selected = i);
      } else {
        setState(() => _shake = sel);
        widget.onInvalid();
        await Future<void>.delayed(const Duration(milliseconds: 250));
        if (mounted) setState(() => _shake = null);
      }
      return;
    }
    final color = p.tubes[sel].last;
    final fromSlot = p.tubes[sel].length - n;
    final toSlot = p.tubes[i].length;
    p.move(sel, i);
    setState(() {
      _selected = null;
      _flight = _Flight(color, sel, i, n, fromSlot, toSlot);
    });
    await _anim.forward(from: 0);
    if (!mounted) return;
    setState(() => _flight = null);
    widget.onMoved(sel, i, n);
  }

  @override
  Widget build(BuildContext context) {
    return LayoutBuilder(
      builder: (context, box) {
        final layout = _Layout(widget.puzzle, box.biggest);
        return GestureDetector(
          behavior: HitTestBehavior.opaque,
          onTapUp: (d) {
            final i = layout.tubeAt(d.localPosition);
            if (i != null) _tapTube(i);
          },
          child: AnimatedBuilder(
            animation: _anim,
            builder: (context, _) => CustomPaint(
              size: box.biggest,
              painter: _BoardPainter(
                puzzle: widget.puzzle,
                layout: layout,
                selected: _selected,
                flight: _flight,
                t: _anim.value,
                shake: _shake,
                hint: widget.hint,
              ),
            ),
          ),
        );
      },
    );
  }
}

/// Positions tubes in one or two rows, sized to fit.
class _Layout {
  _Layout(Puzzle p, Size size) : capacity = p.capacity {
    final n = p.tubes.length;
    rows = n <= 6 ? 1 : 2;
    perRow = (n / rows).ceil();
    final cellW = size.width / perRow;
    final rowH = size.height / rows;
    ball = min(cellW * 0.62, rowH / (capacity + 1.9));
    tubeW = ball * 1.3;
    tubeH = ball * capacity + ball * 0.55;
    final usedH = rows * (tubeH + ball * 1.4);
    final top = (size.height - usedH) / 2 + ball * 1.3;
    for (var i = 0; i < n; i++) {
      final r = i ~/ perRow;
      final inRow = r == rows - 1 ? n - perRow * (rows - 1) : perRow;
      final c = i % perRow;
      final rowW = inRow * cellW;
      final x0 = (size.width - rowW) / 2;
      final cx = x0 + cellW * (c + 0.5);
      final y = top + r * (tubeH + ball * 1.4);
      rects.add(Rect.fromLTWH(cx - tubeW / 2, y, tubeW, tubeH));
    }
  }

  final int capacity;
  late final int rows;
  late final int perRow;
  late final double ball;
  late final double tubeW;
  late final double tubeH;
  final List<Rect> rects = [];

  /// Center of the ball at [slot] (0 = bottom) in tube [i].
  Offset slot(int i, int slot) {
    final r = rects[i];
    return Offset(r.center.dx, r.bottom - ball * 0.25 - ball * (slot + 0.5));
  }

  /// Where a selected tube's top ball floats.
  Offset lifted(int i) =>
      Offset(rects[i].center.dx, rects[i].top - ball * 0.75);

  int? tubeAt(Offset p) {
    for (var i = 0; i < rects.length; i++) {
      if (rects[i].inflate(ball * 0.5).contains(p)) return i;
    }
    return null;
  }
}

class _BoardPainter extends CustomPainter {
  _BoardPainter({
    required this.puzzle,
    required this.layout,
    required this.selected,
    required this.flight,
    required this.t,
    required this.shake,
    required this.hint,
  });

  final Puzzle puzzle;
  final _Layout layout;
  final int? selected;
  final _Flight? flight;
  final double t;
  final int? shake;
  final (int, int)? hint;

  @override
  void paint(Canvas canvas, Size size) {
    final b = layout.ball;
    for (var i = 0; i < puzzle.tubes.length; i++) {
      var rect = layout.rects[i];
      if (shake == i) rect = rect.shift(Offset(b * 0.12, 0));
      final done = puzzle.isTubeDone(i);
      final isHint = hint != null && (hint!.$1 == i || hint!.$2 == i);

      // Tube glass
      final rr = RRect.fromRectAndCorners(
        rect,
        bottomLeft: Radius.circular(rect.width / 2),
        bottomRight: Radius.circular(rect.width / 2),
        topLeft: Radius.circular(b * 0.15),
        topRight: Radius.circular(b * 0.15),
      );
      const ink = Color(0xFF0B0D1A);
      canvas.drawRRect(
        rr.shift(Offset(0, b * 0.1)),
        Paint()..color = ink,
      ); // drop lip
      canvas.drawRRect(rr, Paint()..color = const Color(0xFF2E2468));
      canvas.drawRRect(
        rr,
        Paint()
          ..style = PaintingStyle.stroke
          ..strokeWidth = b * 0.16
          ..color = ink,
      );
      canvas.drawRRect(
        rr,
        Paint()
          ..style = PaintingStyle.stroke
          ..strokeWidth = b * 0.06
          ..color = isHint
              ? const Color(0xFFFFE066)
              : done
              ? const Color(0xFF5BE38C)
              : const Color(0x44FFFFFF),
      );

      // Balls
      final tube = puzzle.tubes[i];
      for (var s = 0; s < tube.length; s++) {
        final f = flight;
        if (f != null && f.to == i && s >= f.toSlot && s < f.toSlot + f.count) {
          continue; // drawn in flight
        }
        var c = layout.slot(i, s);
        if (selected == i && s == tube.length - 1) c = layout.lifted(i);
        if (shake == i) c = c.translate(b * 0.12, 0);
        _ball(canvas, c, tube[s]);
      }
    }

    // Balls in flight: arc from source to target.
    final f = flight;
    if (f != null) {
      final e = Curves.easeInOut.transform(t);
      for (var k = 0; k < f.count; k++) {
        final start = k == 0
            ? layout.lifted(f.from) // the top ball was lifted when selected
            : layout.slot(f.from, f.fromSlot + (f.count - 1 - k));
        final end = layout.slot(f.to, f.toSlot + k);
        final lift = min(layout.lifted(f.from).dy, layout.lifted(f.to).dy) - b;
        final mid = Offset((start.dx + end.dx) / 2, lift);
        final p = _bezier(start, mid, end, e);
        _ball(canvas, p, f.color);
      }
    }
  }

  Offset _bezier(Offset a, Offset c, Offset b, double t) {
    final u = 1 - t;
    return a * (u * u) + c * (2 * u * t) + b * (t * t);
  }

  void _ball(Canvas canvas, Offset c, int color) {
    final r = layout.ball * 0.46;
    final base = ballColors[color % ballColors.length];
    final paint = Paint()
      ..shader = RadialGradient(
        center: const Alignment(-0.35, -0.4),
        radius: 0.95,
        colors: [
          Color.lerp(base, Colors.white, 0.45)!,
          base,
          Color.lerp(base, Colors.black, 0.3)!,
        ],
        stops: const [0, 0.55, 1],
      ).createShader(Rect.fromCircle(center: c, radius: r));
    canvas.drawCircle(
      c,
      r + layout.ball * 0.05,
      Paint()..color = const Color(0xFF0B0D1A),
    );
    canvas.drawCircle(c, r, paint);
  }

  @override
  bool shouldRepaint(covariant _BoardPainter old) => true;
}
