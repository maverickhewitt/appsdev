import 'dart:math';

import 'package:flutter/scheduler.dart';
import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';

import '../game/board.dart';
import '../game/game.dart';
import '../theme.dart';
import 'tile_painter.dart';

/// The scrolling number board. It draws [board] as it is now; the screen calls
/// the play methods on [BoardViewState] to animate how it got there.
class BoardView extends StatefulWidget {
  const BoardView({
    super.key,
    required this.board,
    required this.onTapCell,
    this.selected,
    this.hint,
    this.colored = true,
  });

  final Board board;
  final ValueChanged<int> onTapCell;
  final int? selected;
  final (int, int)? hint;
  final bool colored;

  @override
  State<BoardView> createState() => BoardViewState();
}

/// Two tiles popping, with their connecting line, sparks and points.
class _Pop {
  _Pop(this.result, this.start);
  final MatchResult result;
  final double start;
  static const length = .8;
}

/// Everything in motion; times are seconds on [now].
class _Motion extends ChangeNotifier {
  double now = 0;
  final pops = <_Pop>[];

  /// Old row of each present row while rows slide together.
  List<int>? rowFrom;
  List<int> removed = const [];
  double slideStart = 0;
  static const slideDelay = .18;
  static const slideLength = .3;

  int? newFrom;
  double newStart = 0;
  int newCount = 0;
  double get newDelay => min(.02, .5 / max(1, newCount));
  double get newLength => newDelay * newCount + .25;

  (int, int)? shaken;
  double shakeStart = 0;
  static const shakeLength = .35;

  double hintStart = -10;
  static const hintLength = 1.6;

  bool get sliding => rowFrom != null;

  bool get busy =>
      pops.isNotEmpty ||
      sliding ||
      newFrom != null ||
      shaken != null ||
      now < hintStart + hintLength;

  /// Drops what has ended. True if rows just finished sliding.
  bool advance(double time) {
    now = time;
    pops.removeWhere((p) => now > p.start + _Pop.length);
    if (newFrom != null && now > newStart + newLength) newFrom = null;
    if (shaken != null && now > shakeStart + shakeLength) shaken = null;
    var slid = false;
    if (sliding && now > slideStart + slideDelay + slideLength) {
      rowFrom = null;
      removed = const [];
      slid = true;
    }
    notifyListeners();
    return slid;
  }

  void clear() {
    pops.clear();
    rowFrom = null;
    removed = const [];
    newFrom = null;
    shaken = null;
    hintStart = -10;
  }
}

class BoardViewState extends State<BoardView>
    with SingleTickerProviderStateMixin {
  final _motion = _Motion();
  final _scroll = ScrollController();
  final _paintKey = GlobalKey();
  late final Ticker _ticker = createTicker(_tick);

  /// Clock time when the ticker last started; the ticker itself restarts at 0.
  double _base = 0;

  /// Rows are moving, so a tap could hit the wrong tile.
  bool get isSliding => _motion.sliding;

  void _tick(Duration elapsed) {
    final slid = _motion.advance(
      _base + elapsed.inMicroseconds / Duration.microsecondsPerSecond,
    );
    if (!_motion.busy) _ticker.stop();
    // The board can be shorter now.
    if (slid) setState(() {});
  }

  void _run() {
    if (_ticker.isActive) return;
    _base = _motion.now;
    _ticker.start();
  }

  void playMatch(MatchResult result) {
    _motion.pops.add(_Pop(result, _motion.now));
    if (result.removedRows.isNotEmpty) {
      final rows = widget.board.rows + result.removedRows.length;
      _motion
        ..rowFrom = [
          for (var r = 0; r < rows; r++)
            if (!result.removedRows.contains(r)) r,
        ]
        ..removed = result.removedRows
        ..slideStart = _motion.now;
    }
    _run();
  }

  /// Deals the tiles from cell [from] on and scrolls to them.
  void playNew(int from) {
    _motion
      ..newFrom = from
      ..newCount = widget.board.cells.length - from
      ..newStart = _motion.now;
    _run();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted || !_scroll.hasClients) return;
      _scroll.animateTo(
        from == 0 ? 0 : _scroll.position.maxScrollExtent,
        duration: const Duration(milliseconds: 450),
        curve: Curves.easeInOut,
      );
    });
  }

  void playBlocked(int a, int b) {
    _motion
      ..shaken = (a, b)
      ..shakeStart = _motion.now;
    _run();
  }

  /// Pulses the hinted pair and brings it into view.
  void playHint(int a, int b) {
    _motion.hintStart = _motion.now;
    _run();
    if (!_scroll.hasClients) return;
    final side = _side;
    final top = a ~/ Board.cols * side;
    final bottom = (b ~/ Board.cols + 1) * side;
    final position = _scroll.position;
    if (top < position.pixels ||
        bottom > position.pixels + position.viewportDimension) {
      _scroll.animateTo(
        (top - side).clamp(0.0, position.maxScrollExtent),
        duration: const Duration(milliseconds: 350),
        curve: Curves.easeInOut,
      );
    }
  }

  /// Stops everything, for undo and new boards.
  void snap() {
    _motion.clear();
    _ticker.stop();
  }

  double get _side =>
      (_paintKey.currentContext!.findRenderObject()! as RenderBox).size.width /
      Board.cols;

  /// Middle of a cell on the screen.
  @visibleForTesting
  Offset cellCenter(int i) =>
      (_paintKey.currentContext!.findRenderObject()! as RenderBox)
          .localToGlobal(
            Offset(i % Board.cols + .5, i ~/ Board.cols + .5) * _side,
          );

  void _onTap(Offset at) {
    if (_motion.sliding) return;
    final side = _side;
    final col = (at.dx ~/ side).clamp(0, Board.cols - 1);
    final i = at.dy ~/ side * Board.cols + col;
    if (widget.board.isLive(i)) widget.onTapCell(i);
  }

  @override
  void dispose() {
    _ticker.dispose();
    _scroll.dispose();
    _motion.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => LayoutBuilder(
    builder: (context, box) {
      final side = box.maxWidth / Board.cols;
      final rows = widget.board.rows + _motion.removed.length;
      return Semantics(
        label: 'Number board, ${widget.board.liveCount} numbers left',
        child: SingleChildScrollView(
          controller: _scroll,
          // The card around the board does the clipping.
          clipBehavior: Clip.none,
          child: GestureDetector(
            behavior: HitTestBehavior.opaque,
            onTapUp: (d) => _onTap(d.localPosition),
            child: RepaintBoundary(
              child: CustomPaint(
                key: _paintKey,
                size: Size(box.maxWidth, max(box.maxHeight, rows * side + 6)),
                painter: _BoardPainter(
                  motion: _motion,
                  cells: widget.board.cells,
                  selected: widget.selected,
                  hint: widget.hint,
                  colored: widget.colored,
                ),
              ),
            ),
          ),
        ),
      );
    },
  );
}

class _BoardPainter extends CustomPainter {
  _BoardPainter({
    required this.motion,
    required this.cells,
    required this.selected,
    required this.hint,
    required this.colored,
  }) : super(repaint: motion);

  final _Motion motion;
  final List<int> cells;
  final int? selected;
  final (int, int)? hint;
  final bool colored;

  late double _side;

  Offset _at(int col, double row) => Offset(col + .5, row + .5) * _side;
  Offset _oldAt(int i) => _at(i % Board.cols, (i ~/ Board.cols).toDouble());

  @override
  void paint(Canvas canvas, Size size) {
    _side = size.width / Board.cols;
    _grid(canvas, size);
    _ghostRows(canvas);
    _cells(canvas);
    for (final pop in motion.pops) {
      _pop(canvas, size, pop, min(1, (motion.now - pop.start) / _Pop.length));
    }
  }

  void _grid(Canvas canvas, Size size) {
    canvas.drawRect(Offset.zero & size, Paint()..color = AppColors.card);
    final line = Paint()
      ..color = AppColors.grid
      ..strokeWidth = 1.5;
    for (var x = 1; x < Board.cols; x++) {
      canvas.drawLine(
        Offset(x * _side, 0),
        Offset(x * _side, size.height),
        line,
      );
    }
    for (var y = _side; y < size.height; y += _side) {
      canvas.drawLine(Offset(0, y), Offset(size.width, y), line);
    }
  }

  /// A cleared row fades out before the rows below move up.
  void _ghostRows(Canvas canvas) {
    if (motion.removed.isEmpty) return;
    final t = ((motion.now - motion.slideStart) / _Motion.slideDelay).clamp(
      0.0,
      1.0,
    );
    for (final r in motion.removed) {
      final glow = Paint()
        ..color = AppColors.coral.withValues(alpha: .45 * (1 - t));
      canvas.drawRect(
        Rect.fromLTWH(0, r * _side, _side * Board.cols, _side),
        glow,
      );
    }
  }

  void _cells(Canvas canvas) {
    final slide = Curves.easeInOutCubic.transform(
      ((motion.now - motion.slideStart - _Motion.slideDelay) /
              _Motion.slideLength)
          .clamp(0.0, 1.0),
    );
    int? raised;
    for (var i = 0; i < cells.length; i++) {
      final row = i ~/ Board.cols;
      final from = motion.rowFrom?[row] ?? row;
      final center = _at(i % Board.cols, from + (row - from) * slide);
      if (cells[i] < 0) {
        paintDigit(
          canvas,
          center,
          -cells[i],
          _side * .46,
          const Color(0xFFA9DDC2),
        );
      } else if (i == selected) {
        raised = i;
      } else {
        _tile(canvas, i, center);
      }
    }
    // Last, so the bigger tile covers its neighbours.
    if (raised != null) _tile(canvas, raised, _oldAt(raised));
  }

  void _tile(Canvas canvas, int i, Offset center) {
    var scale = i == selected ? 1.12 : 1.0;
    final from = motion.newFrom;
    if (from != null && i >= from) {
      final t =
          (motion.now - motion.newStart - (i - from) * motion.newDelay) / .25;
      scale *= Curves.easeOutBack.transform(t.clamp(0.0, 1.0));
    }
    final shaken = motion.shaken;
    if (shaken != null && (i == shaken.$1 || i == shaken.$2)) {
      final t = (motion.now - motion.shakeStart) / _Motion.shakeLength;
      center += Offset(sin(t * pi * 6) * (1 - t) * _side * .14, 0);
    }
    final hinted = hint != null && (i == hint!.$1 || i == hint!.$2);
    if (hinted) {
      final t = (motion.now - motion.hintStart) / _Motion.hintLength;
      if (t < 1) scale *= 1 + .12 * sin(t * pi * 6).abs();
    }
    paintTile(
      canvas,
      center,
      _side,
      cells[i],
      colored: colored,
      selected: i == selected,
      scale: scale,
    );
    if (hinted) {
      canvas.drawRRect(
        RRect.fromRectAndRadius(
          Rect.fromCenter(
            center: center,
            width: _side * .92 * scale,
            height: _side * .92 * scale,
          ),
          Radius.circular(_side * .24),
        ),
        Paint()
          ..style = PaintingStyle.stroke
          ..strokeWidth = _side * .11
          ..color = const Color(0xFFE11D48),
      );
    }
  }

  void _pop(Canvas canvas, Size size, _Pop pop, double t) {
    final r = pop.result;
    final a = _oldAt(r.a);
    final b = _oldAt(r.b);
    final early = (t / .45).clamp(0.0, 1.0);
    if (early < 1) {
      _link(canvas, r.a, r.b, 1 - early);
      final scale = early < .3
          ? 1 + early * .8
          : 1.24 * (1 - Curves.easeIn.transform(min(1, (early - .3) / .7)));
      paintTile(canvas, a, _side, r.digitA, colored: colored, scale: scale);
      paintTile(canvas, b, _side, r.digitB, colored: colored, scale: scale);
    }
    _sparks(canvas, a, r.digitA, t);
    _sparks(canvas, b, r.digitB, t);
    _points(canvas, size, Offset.lerp(a, b, .5)!, r, t);
  }

  /// Shows why the two tiles match, also around the end of a row.
  void _link(Canvas canvas, int a, int b, double alpha) {
    final first = min(a, b);
    final last = max(a, b);
    final dc = (a % Board.cols - b % Board.cols).abs();
    final dr = (a ~/ Board.cols - b ~/ Board.cols).abs();
    final path = Path();
    void segment(Offset from, Offset to) => path
      ..moveTo(from.dx, from.dy)
      ..lineTo(to.dx, to.dy);
    if (dr == 0 || dc == 0 || dc == dr) {
      segment(_oldAt(first), _oldAt(last));
    } else {
      final width = _side * Board.cols;
      final p = _oldAt(first);
      final q = _oldAt(last);
      segment(p, Offset(width, p.dy));
      for (var y = p.dy + _side; y < q.dy - 1; y += _side) {
        segment(Offset(0, y), Offset(width, y));
      }
      segment(Offset(0, q.dy), q);
    }
    Paint line(double w, Color c) => Paint()
      ..style = PaintingStyle.stroke
      ..strokeCap = StrokeCap.round
      ..strokeWidth = w
      ..color = c.withValues(alpha: alpha);
    canvas
      ..drawPath(path, line(_side * .3, AppColors.ink))
      ..drawPath(path, line(_side * .17, AppColors.coral));
  }

  void _sparks(Canvas canvas, Offset center, int digit, double t) {
    final paint = Paint()..color = AppColors.digit(digit);
    final edge = Paint()
      ..style = PaintingStyle.stroke
      ..strokeWidth = 1.2
      ..color = AppColors.ink.withValues(alpha: 1 - t);
    for (var k = 0; k < 8; k++) {
      final reach =
          _side * (.4 + (k.isEven ? 1.0 : .7) * Curves.easeOut.transform(t));
      final p =
          center +
          Offset.fromDirection(k * pi / 4 + digit, reach) +
          Offset(0, t * t * _side * .8);
      final radius = _side * .11 * (1 - t);
      canvas
        ..drawCircle(p, radius, paint)
        ..drawCircle(p, radius, edge);
    }
  }

  void _points(Canvas canvas, Size size, Offset at, MatchResult r, double t) {
    final fade = t < .7 ? 1.0 : (1 - t) / .3;
    final label = r.combo > 1
        ? '+${r.points}  Combo ${r.combo}'
        : '+${r.points}';
    TextPainter text(Paint? stroke) => TextPainter(
      text: TextSpan(
        text: label,
        style: TextStyle(
          fontFamily: gameFont,
          fontWeight: FontWeight.w700,
          fontSize: _side * (r.combo > 4 ? .72 : .6),
          foreground:
              stroke ??
              (Paint()
                ..color = (r.combo > 1 ? GameColors.sun : Colors.white)
                    .withValues(alpha: fade)),
        ),
      ),
      textDirection: TextDirection.ltr,
    )..layout();
    final outline = text(
      Paint()
        ..style = PaintingStyle.stroke
        ..strokeWidth = _side * .16
        ..strokeJoin = StrokeJoin.round
        ..color = AppColors.ink.withValues(alpha: fade),
    );
    final fill = text(null);
    final spot = Offset(
      (at.dx - fill.width / 2).clamp(
        4.0,
        max(4.0, size.width - fill.width - 4),
      ),
      max(2, at.dy - fill.height / 2 - _side * (.3 + .7 * t)),
    );
    outline.paint(canvas, spot);
    fill.paint(canvas, spot);
    outline.dispose();
    fill.dispose();
  }

  @override
  bool shouldRepaint(_BoardPainter old) => true;
}
