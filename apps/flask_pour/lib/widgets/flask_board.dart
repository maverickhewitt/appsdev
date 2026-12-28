import 'dart:math';

import 'package:flutter/scheduler.dart';
import 'package:flutter/semantics.dart';
import 'package:material_ui/material_ui.dart';

import '../game/flask_game.dart';
import '../theme.dart';
import 'flask_paint.dart';

/// Where every flask stands, for any number of flasks and any screen.
class BoardLayout {
  BoardLayout._(this.width, this.topLefts, this.rows);

  /// Tries one to three rows and keeps the one with the biggest flasks.
  factory BoardLayout.of(Size size, int count) {
    var width = 0.0;
    var rows = 1;
    for (var r = 1; r <= 3; r++) {
      final columns = (count / r).ceil();
      final w = [
        size.width / (columns * _pitch),
        size.height / (r * _rowHeight),
        66.0,
      ].reduce(min);
      if (w > width + 0.5) {
        width = w;
        rows = r;
      }
    }
    final columns = (count / rows).ceil();
    final pitch = min(size.width / columns, width * 1.75);
    // Spread rows a little on tall screens, but keep them together.
    final rowHeight = min(size.height / rows, width * (_rowHeight + 0.7));
    final top = (size.height - rowHeight * rows) / 2;
    final topLefts = <Offset>[];
    for (var row = 0; row < rows; row++) {
      // 13 flasks in two rows: 7 above, 6 below.
      final inRow = count ~/ rows + (row < count % rows ? 1 : 0);
      final left = (size.width - inRow * pitch) / 2;
      for (var i = 0; i < inRow; i++) {
        topLefts.add(
          Offset(
            left + i * pitch + (pitch - width) / 2,
            top +
                rowHeight * (row + 1) -
                width * (FlaskPaint.heightFactor + 0.4),
          ),
        );
      }
    }
    return BoardLayout._(width, topLefts, rows);
  }

  static const _pitch = 1.34;
  static const _rowHeight = FlaskPaint.heightFactor + 1.15;

  final double width;
  final List<Offset> topLefts;
  final int rows;

  Rect flask(int i) =>
      topLefts[i] & Size(width, width * FlaskPaint.heightFactor);

  /// The flask at [p], with a generous border around each one.
  int? hit(Offset p) {
    int? best;
    var distance = double.infinity;
    for (var i = 0; i < topLefts.length; i++) {
      final area = flask(i).inflate(width * 0.35);
      final d = (area.center.dx - p.dx).abs();
      if (area.contains(p) && d < distance) {
        best = i;
        distance = d;
      }
    }
    return best;
  }
}

/// A pour on its way: snapshots, because the game is already one step ahead.
class _Flight {
  _Flight(this.pour, this.source, this.target, this.hidden, this.speed);

  final Pour pour;

  /// Source before and target after the pour.
  final List<int> source, target;

  /// Hidden layers of source and target before the pour.
  final (int, int) hidden;
  final double speed;
  double time = 0;

  static const move = 0.26, back = 0.22;
  late final double flow = 0.12 + 0.12 * pour.count;

  bool get finished => time >= move + flow + back;
  bool uses(int i) => pour.from == i || pour.to == i;

  double get arrived => (time / move).clamp(0, 1);
  double get poured => ((time - move) / flow).clamp(0, 1);
  double get returned => ((time - move - flow) / back).clamp(0, 1);
}

class _Bit {
  _Bit(this.pos, this.velocity, this.color, this.size, this.spin, this.life);
  Offset pos, velocity;
  final Color color;
  final double size, spin, life;
  double age = 0;
}

/// Runs everything that moves on the board. The ticker only runs while
/// something does.
class BoardAnimator extends ChangeNotifier {
  BoardAnimator(
    TickerProvider vsync, {
    this.onPoured,
    this.onCorked,
    this.onIdle,
  }) {
    _ticker = vsync.createTicker(_onTick);
  }

  /// The liquid starts to flow.
  final VoidCallback? onPoured;
  final void Function(int flask)? onCorked;

  /// Nothing moves any more.
  final VoidCallback? onIdle;

  late final Ticker _ticker;
  Duration _last = Duration.zero;
  BoardLayout? _layout;
  final _random = Random();

  final _flights = <_Flight>[];
  final _lift = <int, double>{};
  final _corks = <int, double>{};
  final _shakes = <int, double>{};
  final _reveals = <int, (int, double)>{};
  final _bits = <_Bit>[];
  double _pop = 1;
  int? _selected;

  bool get idle => !_ticker.isActive;
  bool get pouring => _flights.isNotEmpty;

  set selected(int? i) {
    _selected = i;
    if (i != null) _lift.putIfAbsent(i, () => 0);
    _wake();
  }

  void _wake() {
    if (!_ticker.isActive) {
      _last = Duration.zero;
      _ticker.start();
    }
    notifyListeners();
  }

  /// Shows [pour], which [game] has already made (or taken back).
  void fly(
    FlaskGame game,
    Pour pour, {
    required int hiddenBefore,
    bool undo = false,
  }) {
    final p = undo ? Pour(pour.to, pour.from, pour.count, pour.color) : pour;
    finish(p.from);
    finish(p.to);
    _corks.remove(p.from);
    _reveals.remove(p.from);
    _flights.add(
      _Flight(
        p,
        [...game.flasks[p.from], ...List.filled(p.count, p.color)],
        [...game.flasks[p.to]],
        (hiddenBefore, game.hidden[p.to]),
        undo ? 1.7 : 1,
      ),
    );
    _wake();
  }

  /// Completes the pours that use flask [i] at once, so quick players never
  /// have to wait.
  void finish(int i) {
    for (final f in [..._flights.where((f) => f.uses(i))]) {
      _land(f);
    }
  }

  void shake(int i) {
    _shakes[i] = 0;
    _wake();
  }

  /// A new flask appears at the end.
  void popIn() {
    _pop = 0;
    _wake();
  }

  /// Forgets everything, for a new level.
  void reset() {
    _flights.clear();
    _lift.clear();
    _corks.clear();
    _shakes.clear();
    _reveals.clear();
    _bits.clear();
    _pop = 1;
    _selected = null;
    _ticker.stop();
    notifyListeners();
  }

  void _land(_Flight f) {
    _flights.remove(f);
    if (f.time < _Flight.move) onPoured?.call();
    _lift[f.pour.from] = 0;
    final from = f.source.length - f.pour.count;
    final now = from - FlaskGame.runOf(f.source.sublist(0, from));
    if (now < f.hidden.$1) _reveals[f.pour.from] = (f.hidden.$1, 0);
    if (FlaskGame.isDone(f.target)) {
      _corks[f.pour.to] = 0;
      onCorked?.call(f.pour.to);
      _confetti(f.pour.to, f.pour.color);
    }
  }

  void _confetti(int flask, int color) {
    final layout = _layout;
    if (layout == null || flask >= layout.topLefts.length) return;
    final rect = layout.flask(flask);
    final w = layout.width;
    for (var i = 0; i < 26 && _bits.length < 180; i++) {
      final angle = -pi / 2 + (_random.nextDouble() - 0.5) * 1.9;
      _bits.add(
        _Bit(
          rect.topCenter,
          Offset.fromDirection(angle, w * (4 + 7 * _random.nextDouble())),
          i.isEven ? liquid(color) : liquids[_random.nextInt(8)],
          w * (0.09 + 0.1 * _random.nextDouble()),
          (_random.nextDouble() - 0.5) * 14,
          0.8 + 0.5 * _random.nextDouble(),
        ),
      );
    }
  }

  void _onTick(Duration elapsed) {
    final dt = (elapsed - _last).inMicroseconds / 1e6;
    _last = elapsed;
    for (final f in [..._flights]) {
      final before = f.time;
      f.time += dt * f.speed;
      if (before < _Flight.move && f.time >= _Flight.move) onPoured?.call();
      if (f.finished) _land(f);
    }
    for (final i in [..._lift.keys]) {
      final goal = i == _selected ? 1.0 : 0.0;
      final next = goal + (_lift[i]! - goal) * exp(-dt * 22);
      if ((next - goal).abs() > 0.01) {
        _lift[i] = next;
      } else if (goal == 1) {
        _lift[i] = 1;
      } else {
        _lift.remove(i);
      }
    }
    void advance(Map<int, double> times, double length) {
      for (final i in [...times.keys]) {
        final t = times[i]! + dt / length;
        t >= 1 ? times.remove(i) : times[i] = t;
      }
    }

    advance(_corks, 0.55);
    advance(_shakes, 0.35);
    _reveals.updateAll((_, r) => (r.$1, r.$2 + dt / 0.35));
    _reveals.removeWhere((_, r) => r.$2 >= 1);
    _pop = min(1, _pop + dt / 0.4);
    final gravity = Offset(0, (_layout?.width ?? 40) * 22);
    for (final b in _bits) {
      b
        ..age += dt
        ..velocity += gravity * dt
        ..pos += b.velocity * dt;
    }
    _bits.removeWhere((b) => b.age >= b.life);

    final busy =
        _flights.isNotEmpty ||
        _lift.entries.any((e) => e.key != _selected || e.value < 1) ||
        _corks.isNotEmpty ||
        _shakes.isNotEmpty ||
        _reveals.isNotEmpty ||
        _bits.isNotEmpty ||
        _pop < 1;
    notifyListeners();
    if (!busy) {
      _ticker.stop();
      onIdle?.call();
    }
  }

  @override
  void dispose() {
    _ticker.dispose();
    super.dispose();
  }
}

/// Draws the flasks and reports taps on them.
class FlaskBoard extends StatelessWidget {
  const FlaskBoard({
    super.key,
    required this.game,
    required this.animator,
    required this.symbols,
    required this.onTap,
  });

  final FlaskGame game;
  final BoardAnimator animator;
  final bool symbols;
  final ValueChanged<int> onTap;

  @override
  Widget build(BuildContext context) => LayoutBuilder(
    builder: (context, box) {
      final layout = BoardLayout.of(box.biggest, game.flasks.length);
      animator._layout = layout;
      return GestureDetector(
        behavior: HitTestBehavior.opaque,
        // On touch down: it feels faster.
        onTapDown: (d) {
          final i = layout.hit(d.localPosition);
          if (i != null) onTap(i);
        },
        excludeFromSemantics: true,
        child: RepaintBoundary(
          child: CustomPaint(
            size: box.biggest,
            painter: _BoardPainter(game, animator, layout, symbols, onTap),
          ),
        ),
      );
    },
  );
}

class _BoardPainter extends CustomPainter {
  _BoardPainter(this.game, this.fx, this.layout, this.symbols, this.onTap)
    : super(repaint: fx);

  final FlaskGame game;
  final BoardAnimator fx;
  final BoardLayout layout;
  final bool symbols;
  final ValueChanged<int> onTap;

  @override
  void paint(Canvas canvas, Size size) {
    final w = layout.width;
    final flask = FlaskPaint(w, symbols: symbols);
    _shelves(canvas, flask);

    final busy = <int>{
      for (final f in fx._flights) ...[f.pour.from, f.pour.to],
    };
    for (var i = 0; i < game.flasks.length; i++) {
      if (busy.contains(i)) continue;
      var at = layout.topLefts[i] - Offset(0, w * 0.42 * (fx._lift[i] ?? 0));
      final shake = fx._shakes[i];
      if (shake != null) {
        at += Offset(sin(shake * pi * 6) * w * 0.1 * (1 - shake), 0);
      }
      final reveal = fx._reveals[i];
      canvas
        ..save()
        ..translate(at.dx, at.dy);
      if (i == game.flasks.length - 1 && game.extraTube && fx._pop < 1) {
        canvas
          ..translate(w / 2, flask.h)
          ..scale(Curves.easeOutBack.transform(fx._pop))
          ..translate(-w / 2, -flask.h);
      }
      flask.paint(
        canvas,
        game.flasks[i],
        hidden: game.hidden[i],
        revealFrom: reveal?.$1 ?? 0,
        reveal: reveal?.$2.clamp(0, 1) ?? 1,
        cork: game.done(i) ? fx._corks[i] ?? 1 : 0,
      );
      canvas.restore();
    }
    for (final f in fx._flights) {
      _target(canvas, flask, f);
    }
    for (final f in fx._flights) {
      _source(canvas, flask, f, size);
    }
    for (final b in fx._bits) {
      canvas
        ..save()
        ..translate(b.pos.dx, b.pos.dy)
        ..rotate(b.spin * b.age)
        ..drawRect(
          Rect.fromCenter(
            center: Offset.zero,
            width: b.size * 1.5,
            // Flutters by turning its thin side to the viewer.
            height: b.size * (0.3 + 0.7 * cos(b.spin * b.age).abs()),
          ),
          Paint()
            ..color = b.color.withValues(
              alpha: ((b.life - b.age) * 3).clamp(0, 1),
            ),
        )
        ..restore();
    }
  }

  void _shelves(Canvas canvas, FlaskPaint flask) {
    final w = layout.width;
    final rows = <double, (double, double)>{};
    for (final p in layout.topLefts) {
      final r = rows[p.dy];
      rows[p.dy] = (min(r?.$1 ?? p.dx, p.dx), max(r?.$2 ?? p.dx, p.dx));
    }
    for (final MapEntry(key: y, value: (left, right)) in rows.entries) {
      FlaskPaint.shelf(
        canvas,
        Rect.fromLTRB(
          left - w * 0.14,
          y + flask.h - w * 0.05,
          right + w * 1.14,
          y + flask.h + w * 0.17,
        ),
      );
    }
  }

  /// The top color lands from the lip of the other flask, with some ripples.
  void _target(Canvas canvas, FlaskPaint flask, _Flight f) {
    final w = layout.width;
    final count = f.pour.count;
    // The first drops need a moment to reach the surface.
    final filled = ((f.poured - 0.12) / 0.88).clamp(0.0, 1.0);
    final amount = f.target.length - count + count * filled;
    final flowing = f.poured > 0 && f.poured < 1;
    canvas
      ..save()
      ..translate(layout.topLefts[f.pour.to].dx, layout.topLefts[f.pour.to].dy);
    flask.paint(
      canvas,
      f.target,
      amount: amount,
      hidden: f.hidden.$2,
      wave: flowing ? 1 : 1 - f.returned,
      phase: f.time,
      inside: !flowing
          ? null
          : (canvas) {
              _stream(canvas, flask, f, amount);
              final surface = flask.h - flask.level(amount);
              for (var i = 0; i < 5; i++) {
                // Bubbles rise from the bottom and pop at the surface.
                final t = (f.time * 1.6 + i * 0.37) % 1;
                final y = flask.h - w * 0.1 - t * flask.level(amount);
                if (y < surface + w * 0.1) continue;
                canvas.drawCircle(
                  Offset(w * (0.25 + 0.13 * i), y),
                  w * (0.03 + 0.012 * (i % 3)),
                  Paint()..color = Colors.white.withValues(alpha: 0.65),
                );
              }
            },
    );
    if (flowing) {
      // The part of the stream above the glass.
      canvas
        ..save()
        ..clipRect(Rect.fromLTRB(-w * 2, -w * 2, w * 3, -w * 0.05));
      _stream(canvas, flask, f, amount);
      canvas.restore();
    }
    canvas.restore();
  }

  void _stream(Canvas canvas, FlaskPaint flask, _Flight f, double amount) {
    final w = layout.width;
    final dir = _direction(f);
    final start = Offset(w / 2 - dir * w * 0.14, -w * 0.3);
    final surface = flask.h - flask.level(amount);
    // Falls in at the start and runs dry at the end.
    final head = (f.poured / 0.12).clamp(0.0, 1.0);
    final tail = ((f.poured - 0.9) / 0.1).clamp(0.0, 1.0);
    final y0 = start.dy + (surface - start.dy) * tail;
    final y1 = start.dy + (surface - start.dy) * head;
    final path = Path();
    if (tail == 0) {
      path
        ..moveTo(start.dx, start.dy)
        ..quadraticBezierTo(
          w / 2,
          start.dy + w * 0.03,
          w / 2,
          min(w * 0.2, y1),
        );
    } else {
      path.moveTo(w / 2, y0);
    }
    path.lineTo(w / 2, max(y1, y0));
    Paint line(Color c, double width, [StrokeCap cap = StrokeCap.round]) =>
        Paint()
          ..color = c
          ..style = PaintingStyle.stroke
          ..strokeCap = cap
          ..strokeWidth = width;
    final color = liquid(f.pour.color);
    canvas
      ..drawPath(path, line(ink, w * 0.24, StrokeCap.butt))
      ..drawPath(path, line(color, w * 0.14))
      ..drawPath(
        path.shift(Offset(-w * 0.03, 0)),
        line(Color.lerp(color, Colors.white, 0.5)!, w * 0.03),
      );
  }

  /// 1: the flask leans to the right, so its body is left of the target,
  /// where there must be room for its full length.
  double _direction(_Flight f) {
    final target = layout.flask(f.pour.to).center.dx;
    final source = layout.flask(f.pour.from).center.dx;
    final middle =
        layout.topLefts.fold(0.0, (s, p) => s + p.dx) / layout.topLefts.length +
        layout.width / 2;
    final reach = layout.width * 3.2;
    if (source <= target && target >= reach) return 1;
    if (source > target && target <= middle * 2 - reach) return -1;
    return target >= middle ? 1 : -1;
  }

  void _source(Canvas canvas, FlaskPaint flask, _Flight f, Size size) {
    final w = layout.width;
    final dir = _direction(f);
    final lip = Offset(dir > 0 ? w : 0, 0);
    final home =
        layout.topLefts[f.pour.from] +
        lip -
        Offset(0, f.speed > 1 ? 0 : w * 0.42);
    final over =
        layout.flask(f.pour.to).topCenter + Offset(-dir * w * 0.12, -w * 0.32);
    final way = f.returned > 0
        ? 1 - Curves.easeInOut.transform(f.returned)
        : Curves.easeInOut.transform(f.arrived);
    final rest = layout.topLefts[f.pour.from] + lip;
    final at = Offset.lerp(f.returned > 0 ? rest : home, over, way)!;
    final amount = f.source.length - f.pour.count * f.poured;
    final angle = dir * way * flask.pourAngle(amount);
    canvas
      ..save()
      ..translate(at.dx, at.dy)
      ..rotate(angle)
      ..translate(-lip.dx, -lip.dy);
    flask.paint(
      canvas,
      f.source,
      amount: amount,
      hidden: f.hidden.$1,
      tilt: angle.abs() < 0.02 ? 0 : angle,
    );
    canvas.restore();
  }

  @override
  bool shouldRepaint(_BoardPainter old) => true;

  /// Lets screen reader users play too.
  @override
  SemanticsBuilderCallback get semanticsBuilder =>
      (size) => [
        for (var i = 0; i < game.flasks.length; i++)
          CustomPainterSemantics(
            rect: layout.flask(i),
            properties: SemanticsProperties(
              label: _describe(i),
              button: true,
              selected: fx._selected == i,
              textDirection: TextDirection.ltr,
              onTap: () => onTap(i),
            ),
          ),
      ];

  String _describe(int i) {
    final f = game.flasks[i];
    if (f.isEmpty) return 'Flask ${i + 1}, empty';
    if (game.done(i)) return 'Flask ${i + 1}, ${liquidNames[f[0] - 1]}, done';
    final layers = [
      for (var k = f.length - 1; k >= 0; k--)
        k < game.hidden[i] ? 'hidden' : liquidNames[f[k] - 1],
    ];
    return 'Flask ${i + 1}, from the top: ${layers.join(', ')}';
  }

  @override
  bool shouldRebuildSemantics(_BoardPainter old) => true;
}
