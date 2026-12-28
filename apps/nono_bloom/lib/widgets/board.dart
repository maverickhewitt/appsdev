import 'dart:async';
import 'dart:math';

import 'package:flutter/scheduler.dart';
import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';

import '../game/nono_game.dart';
import '../theme.dart';
import 'art.dart';

enum _Kind { pop, mistake, line, hint }

/// Short effects the game screen asks the board to play.
class BoardFx extends ChangeNotifier {
  final _events = <(_Kind, int, Duration)>[];
  Duration _now = Duration.zero;

  void _add(_Kind kind, int at) {
    _events.add((kind, at, _now));
    notifyListeners();
  }

  void pop(int cell) => _add(_Kind.pop, cell);
  void mistake(int cell) => _add(_Kind.mistake, cell);

  /// Flash of a finished row (0..size-1) or column (size..).
  void line(int line) => _add(_Kind.line, line);
  void hint(int cell) => _add(_Kind.hint, cell);

  static double _length(_Kind k) => switch (k) {
    _Kind.pop => .18,
    _Kind.mistake => .45,
    _Kind.line => .5,
    _Kind.hint => 1.4,
  };

  /// Progress 0..1 of a running effect, null if there is none.
  double? _progress(_Kind kind, int at) {
    double? best;
    for (final e in _events) {
      if (e.$1 != kind || e.$2 != at) continue;
      best = min(
        1,
        (_now - e.$3).inMicroseconds / 1e6 / _length(kind),
      ).toDouble();
    }
    return best;
  }

  void _dropFinished() => _events.removeWhere(
    (e) => (_now - e.$3).inMicroseconds / 1e6 >= _length(e.$1),
  );
}

/// Where everything of a puzzle goes in the space there is.
class BoardLayout {
  BoardLayout(this.size, NonoGame game) {
    final n = game.size;
    double widest(double f) =>
        game.rowClues.fold(0, (m, clue) => max(m, clueWidth(clue, f)));
    final tallest = game.columnClues.fold(1, (m, c) => max(m, c.length));
    for (cell = 62; cell > 6; cell -= .25) {
      font = (cell * .66).clamp(10.0, 24.0);
      left = widest(font) + font * .7;
      top = tallest * lineHeight + font * .5;
      if (left + n * cell <= size.width && top + n * cell <= size.height) break;
    }
    final w = left + n * cell, h = top + n * cell;
    grid = Rect.fromLTWH(
      (size.width - w) / 2 + left,
      (size.height - h) / 2 + top,
      n * cell,
      n * cell,
    );
  }

  final Size size;
  late double cell, font, left, top;
  late final Rect grid;

  double get lineHeight => font * 1.12;

  static double clueWidth(List<int> clue, double font) => clue.isEmpty
      ? font * .62
      : clue.fold(0.0, (w, n) => w + numberWidth(n, font)) +
            (clue.length - 1) * font * .36;
  static double numberWidth(int n, double font) =>
      font * .62 * (n > 9 ? 1.75 : 1);

  /// The square under [p]; [clamped] also finds one for points outside.
  int? hit(Offset p, int n, {bool clamped = false}) {
    if (!clamped && !grid.inflate(cell * .35).contains(p)) return null;
    final x = ((p.dx - grid.left) / cell).floor().clamp(0, n - 1);
    final y = ((p.dy - grid.top) / cell).floor().clamp(0, n - 1);
    return y * n + x;
  }
}

/// The playable board: clues, grid, painting by touch, and the reveal of the
/// finished art while [reveal] runs from 0 to 1.
///
/// A stroke stays in one row or column. On small squares the player can hold
/// still to aim: a lens shows the square, lifting the finger paints it.
class NonoBoard extends StatefulWidget {
  const NonoBoard({
    super.key,
    required this.game,
    required this.crossMode,
    required this.enabled,
    required this.fx,
    required this.reveal,
    required this.onPaint,
    required this.onStrokeEnd,
  });

  final NonoGame game;
  final bool crossMode;
  final bool enabled;
  final BoardFx fx;
  final Animation<double> reveal;

  /// Paints one square; returns false to end the stroke.
  final bool Function(int cell, Brush brush) onPaint;
  final VoidCallback onStrokeEnd;

  @override
  State<NonoBoard> createState() => _NonoBoardState();
}

class _NonoBoardState extends State<NonoBoard>
    with SingleTickerProviderStateMixin {
  late final Ticker _ticker = createTicker(_tick);
  final _repaint = ValueNotifier(0);
  final _texts = <(int, bool, double), TextPainter>{};
  late BoardLayout _layout;

  int? _pointer;
  int? _cell; // square under the finger
  Brush? _brush; // set once the stroke paints
  bool _aiming = false;
  bool? _horizontal;
  int _strokeStart = 0;
  Timer? _hold;

  @override
  void initState() {
    super.initState();
    widget.fx.addListener(_wake);
  }

  @override
  void didUpdateWidget(NonoBoard old) {
    super.didUpdateWidget(old);
    if (old.fx != widget.fx) {
      old.fx.removeListener(_wake);
      widget.fx.addListener(_wake);
    }
    if (!widget.enabled) _endTouch();
  }

  @override
  void dispose() {
    _hold?.cancel();
    widget.fx.removeListener(_wake);
    _ticker.dispose();
    _repaint.dispose();
    for (final t in _texts.values) {
      t.dispose();
    }
    super.dispose();
  }

  void _wake() {
    if (!_ticker.isActive) {
      // Ticker time restarts at zero: shift the waiting events with it.
      final fx = widget.fx;
      for (var i = 0; i < fx._events.length; i++) {
        final e = fx._events[i];
        fx._events[i] = (e.$1, e.$2, Duration.zero);
      }
      fx._now = Duration.zero;
      _ticker.start();
    }
    _repaint.value++;
  }

  void _tick(Duration elapsed) {
    widget.fx
      .._now = elapsed
      .._dropFinished();
    if (widget.fx._events.isEmpty) _ticker.stop();
    _repaint.value++;
  }

  // ---------------------------------------------------------------- touch

  void _endTouch() {
    _pointer = null;
    _cell = null;
    _brush = null;
    _aiming = false;
    _horizontal = null;
    _hold?.cancel();
  }

  void _down(PointerDownEvent e) {
    if (!widget.enabled || _pointer != null) return;
    final cell = _layout.hit(e.localPosition, widget.game.size);
    if (cell == null) return;
    _pointer = e.pointer;
    _cell = _strokeStart = cell;
    _hold = Timer(const Duration(milliseconds: 280), () {
      if (_brush != null) return;
      _aiming = true;
      _repaint.value++;
    });
    _repaint.value++;
  }

  void _move(PointerMoveEvent e) {
    if (e.pointer != _pointer) return;
    final n = widget.game.size;
    final hit = _layout.hit(e.localPosition, n, clamped: true)!;
    if (hit == _cell) return;
    if (_aiming) {
      _cell = hit;
      _repaint.value++;
      return;
    }
    if (_brush == null) {
      _brush = widget.game.brushFor(_strokeStart, crossMode: widget.crossMode);
      if (!_paint(_strokeStart)) return;
    }
    final dx = hit % n - _strokeStart % n, dy = hit ~/ n - _strokeStart ~/ n;
    _horizontal ??= dx.abs() >= dy.abs();
    final target = _horizontal!
        ? _strokeStart ~/ n * n + hit % n
        : hit ~/ n * n + _strokeStart % n;
    // Fast fingers skip squares: paint all of them on the way.
    final step = _horizontal! ? 1 : n;
    while (_cell != null && _cell != target) {
      _cell = _cell! + (target > _cell! ? step : -step);
      if (!_paint(_cell!)) return;
    }
    _repaint.value++;
  }

  bool _paint(int cell) {
    if (widget.onPaint(cell, _brush!)) return _pointer != null;
    _endTouch();
    widget.onStrokeEnd();
    _repaint.value++;
    return false;
  }

  void _up(PointerUpEvent e) {
    if (e.pointer != _pointer) return;
    if (_brush == null) {
      _brush = widget.game.brushFor(_cell!, crossMode: widget.crossMode);
      if (!_paint(_cell!)) return;
    }
    _endTouch();
    widget.onStrokeEnd();
    _repaint.value++;
  }

  void _cancel(PointerCancelEvent e) {
    if (e.pointer != _pointer) return;
    final painted = _brush != null;
    _endTouch();
    if (painted) widget.onStrokeEnd();
    _repaint.value++;
  }

  TextPainter _text(int n, bool done, double font) =>
      _texts[(n, done, font)] ??= TextPainter(
        text: TextSpan(
          text: '$n',
          style: TextStyle(
            fontFamily: gameFont,
            fontWeight: FontWeight.w700,
            fontSize: font,
            height: 1,
            letterSpacing: n > 9 ? -font * .04 : 0,
            color: done ? Bloom.doneInk : Bloom.ink,
          ),
        ),
        textDirection: TextDirection.ltr,
      )..layout();

  @override
  Widget build(BuildContext context) => LayoutBuilder(
    builder: (context, box) {
      final size = box.biggest;
      _layout = BoardLayout(size, widget.game);
      return Semantics(
        label:
            '${widget.game.size} by ${widget.game.size} picture puzzle board',
        child: Listener(
          behavior: HitTestBehavior.opaque,
          onPointerDown: _down,
          onPointerMove: _move,
          onPointerUp: _up,
          onPointerCancel: _cancel,
          child: CustomPaint(size: size, painter: _BoardPainter(this, _layout)),
        ),
      );
    },
  );
}

class _BoardPainter extends CustomPainter {
  _BoardPainter(this.state, this.layout)
    : super(repaint: Listenable.merge([state._repaint, state.widget.reveal]));

  final _NonoBoardState state;
  final BoardLayout layout;

  static double _part(double t, double from, double to) =>
      ((t - from) / (to - from)).clamp(0.0, 1.0);

  @override
  void paint(Canvas canvas, Size size) {
    final game = state.widget.game;
    final t = state.widget.reveal.value;
    // The grid grows over the clue strips into a framed picture.
    final grow = Curves.easeInOutCubic.transform(_part(t, 0, .35));
    final side = min(size.width, size.height) - 26;
    final grid = Rect.lerp(
      layout.grid,
      Rect.fromCenter(
        center: size.center(Offset.zero),
        width: side,
        height: side,
      ),
      grow,
    )!;
    if (grow < 1) {
      if (grow > 0) {
        canvas.saveLayer(
          Offset.zero & size,
          Paint()..color = Color.fromRGBO(0, 0, 0, 1 - _part(t, 0, .15)),
        );
      }
      _paintClues(canvas, game);
      if (grow > 0) canvas.restore();
    }
    _paintGrid(canvas, game, grid, t);
    if (t > .3 && t < 1) _paintPetals(canvas, size, _part(t, .3, 1));
    if (state._cell != null && t == 0) _paintLens(canvas, size, game);
  }

  // ------------------------------------------------------------------ clues

  void _paintClues(Canvas canvas, NonoGame game) {
    final n = game.size, c = layout.cell, g = layout.grid, f = layout.font;
    final touched = state._cell;
    for (var line = 0; line < n * 2; line++) {
      final row = line < n, i = line % n;
      final clue = game.clueOfLine(line), done = game.clueDone(line);
      final active =
          touched != null && (row ? touched ~/ n == i : touched % n == i);
      final strip = row
          ? Rect.fromLTRB(
              g.left - layout.left,
              g.top + i * c,
              g.left - 3,
              g.top + (i + 1) * c,
            )
          : Rect.fromLTRB(
              g.left + i * c,
              g.top - layout.top,
              g.left + (i + 1) * c,
              g.top - 3,
            );
      canvas.drawRRect(
        RRect.fromRectAndRadius(
          strip.deflate(min(1, c * .05)),
          Radius.circular(c * .22),
        ),
        Paint()
          ..color = active
              ? const Color(0xFFFFD3A6)
              : i.isEven
              ? Bloom.strip
              : Bloom.stripAlt,
      );
      final numbers = clue.isEmpty ? const [0] : clue;
      if (row) {
        var x = strip.right - f * .3;
        for (var k = numbers.length - 1; k >= 0; k--) {
          final w = BoardLayout.numberWidth(numbers[k], f);
          _number(
            canvas,
            numbers[k],
            clue.isEmpty || done[k],
            Offset(x - w / 2, strip.center.dy),
          );
          x -= w + f * .36;
        }
      } else {
        var y = strip.bottom - f * .2 - layout.lineHeight / 2;
        for (var k = numbers.length - 1; k >= 0; k--) {
          _number(
            canvas,
            numbers[k],
            clue.isEmpty || done[k],
            Offset(strip.center.dx, y),
          );
          y -= layout.lineHeight;
        }
      }
    }
  }

  void _number(Canvas canvas, int value, bool done, Offset center) {
    final t = state._text(value, done, layout.font);
    t.paint(canvas, center - Offset(t.width / 2, t.height / 2));
  }

  // ------------------------------------------------------------------- grid

  void _paintGrid(Canvas canvas, NonoGame game, Rect g, double t) {
    final n = game.size, c = g.width / n, fx = state.widget.fx;
    final frame = _part(t, .05, .35) * 7;
    final outer = RRect.fromRectAndRadius(
      g.inflate(2.5 + frame),
      Radius.circular(4 + frame),
    );
    final ink = Paint()..color = Bloom.ink;
    canvas.drawRRect(outer.shift(const Offset(0, 4)), ink);
    canvas.drawRRect(outer, ink);
    canvas.drawRRect(outer.deflate(2.5), Paint()..color = Bloom.cream);
    canvas.save();
    canvas.clipRect(g);
    final backdrop = Color.lerp(
      Bloom.cream,
      Color(game.picture.backdrop),
      _part(t, .2, .55),
    )!;
    canvas.drawRect(g, Paint()..color = backdrop);

    final touched = state._cell;
    if (touched != null) {
      final glow = Paint()..color = const Color(0x3DFF9457);
      canvas.drawRect(
        Rect.fromLTWH(g.left, g.top + touched ~/ n * c, g.width, c),
        glow,
      );
      canvas.drawRect(
        Rect.fromLTWH(g.left + touched % n * c, g.top, c, g.height),
        glow,
      );
    }

    // Lines between the squares, stronger every five; gone in finished art.
    final lines = 1 - _part(t, .1, .35);
    if (lines > 0) {
      for (var i = 1; i < n; i++) {
        final strong = i % 5 == 0;
        final p = Paint()
          ..color = (strong ? const Color(0xFF4E7A55) : const Color(0xFFBCD6A4))
              .withValues(alpha: lines)
          ..strokeWidth = strong ? 2 : 1;
        canvas
          ..drawLine(
            g.topLeft + Offset(i * c, 0),
            g.bottomLeft + Offset(i * c, 0),
            p,
          )
          ..drawLine(
            g.topLeft + Offset(0, i * c),
            g.topRight + Offset(0, i * c),
            p,
          );
      }
    }
    for (var i = 0; i < game.marks.length; i++) {
      final r = Rect.fromLTWH(g.left + i % n * c, g.top + i ~/ n * c, c, c);
      _paintSquare(canvas, game, i, r, t);
    }
    for (var line = 0; line < n * 2; line++) {
      final p = fx._progress(_Kind.line, line);
      if (p == null) continue;
      final along = Curves.easeOut.transform(p);
      final paint = Paint()
        ..color = Colors.white.withValues(alpha: .65 * (1 - p));
      canvas.drawRect(
        line < n
            ? Rect.fromLTWH(g.left, g.top + line * c, g.width * along, c)
            : Rect.fromLTWH(
                g.left + (line - n) * c,
                g.top,
                c,
                g.height * along,
              ),
        paint,
      );
    }
    canvas.restore();
    for (var i = 0; i < game.marks.length; i++) {
      final p = fx._progress(_Kind.hint, i);
      if (p == null || t > 0) continue;
      final r = Rect.fromLTWH(g.left + i % n * c, g.top + i ~/ n * c, c, c);
      for (final late in [0.0, .3]) {
        final q = _part(p, late, late + .7);
        if (q <= 0 || q >= 1) continue;
        canvas.drawRRect(
          RRect.fromRectAndRadius(
            r.inflate(q * 26),
            Radius.circular(8 + q * 20),
          ),
          Paint()
            ..style = PaintingStyle.stroke
            ..strokeWidth = 5 * (1 - q) + 1
            ..color = Bloom.clay.withValues(alpha: 1 - q),
        );
      }
    }
  }

  void _paintSquare(Canvas canvas, NonoGame game, int i, Rect r, double t) {
    final n = game.size, c = r.width, fx = state.widget.fx;
    switch (game.marks[i]) {
      case Mark.filled:
        // Colors bloom outward from the middle; each square flips over.
        final mid = (n - 1) / 2;
        final far =
            Offset(i % n - mid, i ~/ n - mid).distance / (mid * sqrt2 + .01);
        final flip = _part(t, .35 + far * .35, .5 + far * .35);
        if (flip < .5) {
          final pop = fx._progress(_Kind.pop, i);
          final grow = pop == null ? 1.0 : Curves.easeOutBack.transform(pop);
          final squash = 1 - flip * 2;
          paintBlock(
            canvas,
            Rect.fromCenter(
              center: r.center,
              width: c * max(.02, grow),
              height: c * max(.02, grow),
            ).scaleX(squash),
            Bloom.leaf,
          );
        } else {
          paintPixel(
            canvas,
            r.scaleX(flip * 2 - 1),
            Color(game.picture.colorAt(i)!),
          );
        }
      case Mark.cross:
        paintCross(
          canvas,
          r,
          const Color(0xFF9DB58B).withValues(alpha: 1 - _part(t, 0, .2)),
        );
      case Mark.mistake:
        final show = 1 - _part(t, 0, .2);
        if (show <= 0) return;
        final p = fx._progress(_Kind.mistake, i);
        final shake = p == null ? 0.0 : sin(p * pi * 6) * c * .16 * (1 - p);
        canvas.drawRect(
          r.deflate(1),
          Paint()..color = const Color(0xFFFFC2B8).withValues(alpha: show),
        );
        paintCross(
          canvas,
          r.shift(Offset(shake, 0)),
          const Color(0xFFD62F2F).withValues(alpha: show),
        );
      case Mark.empty:
    }
  }

  // ---------------------------------------------------------------- extras

  /// Magnified surroundings of the square under the finger.
  void _paintLens(Canvas canvas, Size size, NonoGame game) {
    if (!state._aiming || layout.cell > 32) return;
    const radius = 46.0;
    final n = game.size, c = layout.cell, cell = state._cell!;
    final at =
        layout.grid.topLeft + Offset((cell % n + .5) * c, (cell ~/ n + .5) * c);
    final above = at.dy > radius * 2 + 34;
    final lens = Offset(
      at.dx.clamp(radius + 3, size.width - radius - 3),
      above ? at.dy - radius - 34 : at.dy + radius + 40,
    );
    final circle = Path()
      ..addOval(Rect.fromCircle(center: lens, radius: radius));
    canvas.drawCircle(lens, radius + 4, Paint()..color = Bloom.ink);
    canvas.save();
    canvas.clipPath(circle);
    canvas.drawPaint(Paint()..color = Bloom.strip);
    final zoom = 34 / c;
    canvas
      ..translate(lens.dx, lens.dy)
      ..scale(zoom)
      ..translate(-at.dx, -at.dy);
    _paintGrid(canvas, game, layout.grid, 0);
    canvas.drawRect(
      Rect.fromCenter(center: at, width: c, height: c),
      Paint()
        ..style = PaintingStyle.stroke
        ..strokeWidth = 3 / zoom
        ..color = Bloom.clay,
    );
    canvas.restore();
  }

  void _paintPetals(Canvas canvas, Size size, double p) {
    final rnd = Random(7);
    const colors = [
      Color(0xFFFF7FA8),
      Bloom.terracotta,
      GameColors.sun,
      Color(0xFFCDADF5),
      Colors.white,
    ];
    for (var i = 0; i < 46; i++) {
      final angle = rnd.nextDouble() * 2 * pi;
      final speed = .35 + rnd.nextDouble() * .75;
      final spin = rnd.nextDouble() * 6;
      final out = Curves.easeOutCubic.transform(p) * speed;
      final at =
          size.center(Offset.zero) +
          Offset(cos(angle) * size.width * .6, sin(angle) * size.height * .5) *
              out +
          Offset(sin(spin + p * 5) * 8, p * p * 90);
      final paint = Paint()
        ..color = colors[i % colors.length].withValues(
          alpha: 1 - _part(p, .7, 1),
        );
      canvas
        ..save()
        ..translate(at.dx, at.dy)
        ..rotate(spin + p * 4);
      final petal = Rect.fromCenter(center: Offset.zero, width: 13, height: 8);
      canvas
        ..drawOval(
          petal.inflate(1.6),
          Paint()
            ..color = Bloom.ink.withValues(alpha: .8 * (1 - _part(p, .7, 1))),
        )
        ..drawOval(petal, paint)
        ..restore();
    }
  }

  @override
  bool shouldRepaint(_BoardPainter old) => true;
}

extension on Rect {
  /// Narrower by [k], for squares flipping over.
  Rect scaleX(double k) =>
      Rect.fromCenter(center: center, width: width * k, height: height);
}
