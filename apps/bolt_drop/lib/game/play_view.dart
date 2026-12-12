import 'dart:math';

import 'package:flutter/scheduler.dart';
import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';

import 'model.dart';

/// Screw head colors (index = screw color).
const screwColors = <Color>[
  Color(0xFFFF4D5E), // red
  Color(0xFF3D8BFF), // blue
  Color(0xFFFFD23F), // yellow
  Color(0xFF3DDC84), // green
  Color(0xFFB26BFF), // purple
  Color(0xFFFF8A2B), // orange
  Color(0xFFFF7BC8), // pink
];

/// Plate colors: soft glassy tones so the bright screws stand out.
const plateTints = <Color>[
  Color(0xFF9FE3E8),
  Color(0xFFC9B8FF),
  Color(0xFFFFC9A8),
  Color(0xFFBDF0A8),
  Color(0xFFA8CBFF),
  Color(0xFFFFE9A8),
];

/// What one tap did (for haptics and the win/stuck check).
class MoveInfo {
  const MoveInfo({
    required this.plateFell,
    required this.boxesDone,
    required this.settleMs,
  });
  final bool plateFell;
  final int boxesDone;

  /// When the animations of this move are finished.
  final int settleMs;
}

class PlayView extends StatefulWidget {
  const PlayView({
    super.key,
    required this.game,
    required this.onMoved,
    required this.onBlocked,
    this.enabled = true,
    this.hint,
  });

  final GameState game;
  final bool enabled;
  final int? hint;
  final ValueChanged<MoveInfo> onMoved;
  final VoidCallback onBlocked;

  @override
  State<PlayView> createState() => _PlayViewState();
}

// ------------------------------------------------------------- animations

const _flyMs = 340.0;
const _leaveMs = 300.0;
const _enterMs = 280.0;
const _fallMs = 750.0;
const _shakeMs = 320.0;

enum _To { box, tray }

class _Flight {
  _Flight({
    required this.color,
    required this.to,
    required this.index,
    required this.slot,
    required this.start,
    this.box,
    this.from = Offset.zero,
    this.fromSlot,
  });
  final int color;

  /// Start in board units (from the board) ...
  final Offset from;

  /// ... or the tray slot it leaves from.
  final int? fromSlot;
  final _To to;

  /// Target box (identity matters: a box index gets a new box later).
  final Box? box;
  final int index; // box index (when [to] is box)
  final int slot; // slot in the box or tray
  final double start;

  bool get fromTray => fromSlot != null;
}

class _Leave {
  _Leave(this.box, this.start);
  final Box box;
  final double start;
}

class _TrayShift {
  _TrayShift(this.oldColors, this.origin, this.start);
  final List<int> oldColors;
  final List<int> origin;
  final double start;
}

class _Layout {
  _Layout(Size size, int traySlots) {
    final w = size.width, h = size.height;
    boxH = min(w * 0.2, h * 0.13);
    boxW = min(w * 0.4, boxH * 2.3);
    boxCenters = [Offset(w * 0.28, boxH * 0.62), Offset(w * 0.72, boxH * 0.62)];
    final top = boxH * 1.3;
    slot = min(w * 0.84 / 6.4, h * 0.075);
    trayRect = Rect.fromCenter(
      center: Offset(w / 2, top + slot * 0.75),
      width: slot * (traySlots + 0.5),
      height: slot * 1.3,
    );
    this.traySlots = traySlots;
    final boardTop = trayRect.bottom + slot * 0.55;
    final avail = Rect.fromLTRB(0, boardTop, w, h);
    scale = min(avail.width / (boardW + 0.8), avail.height / (boardH + 0.8));
    final bw = boardW * scale, bh = boardH * scale;
    origin = Offset(
      avail.center.dx - bw / 2,
      avail.top + (avail.height - bh) / 2,
    );
  }

  late double boxH, boxW, slot, scale;
  late List<Offset> boxCenters;
  late Rect trayRect;
  late int traySlots;
  late Offset origin;

  Offset toPx(Offset u) => origin + u * scale;
  Offset toUnits(Offset px) => (px - origin) / scale;
  double get screwPx => screwRadius * scale;

  Offset traySlot(int i) =>
      Offset(trayRect.left + slot * (0.75 + i), trayRect.center.dy);

  Offset boxSlot(int box, int slotIndex, [double dy = 0]) {
    final c = boxCenters[box];
    return Offset(
      c.dx + (slotIndex - 1) * boxW * 0.28,
      c.dy + boxH * 0.08 + dy,
    );
  }
}

class _PlayViewState extends State<PlayView>
    with SingleTickerProviderStateMixin {
  late final Ticker _ticker;
  final _clock = ValueNotifier<double>(0);
  final _flights = <_Flight>[];
  final _leaves = <int, _Leave>{};
  final _falls = <int, double>{};
  _TrayShift? _shift;
  (int, double)? _shake;
  double _busyUntil = 0;
  _Layout? _layout;

  double get _now => _clock.value;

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

  void _onTap(Offset px) {
    final l = _layout;
    if (!widget.enabled || l == null || _now < _busyUntil) return;
    final g = widget.game;
    final u = l.toUnits(px);
    Screw? best;
    var bestD = double.infinity;
    var bestFree = false;
    for (final s in g.screws) {
      if (s.removed) continue;
      final d = (s.pos - u).distance;
      if (d > 0.8) continue;
      final free = g.isFree(s);
      if ((free && !bestFree) || (free == bestFree && d < bestD)) {
        best = s;
        bestD = d;
        bestFree = free;
      }
    }
    if (best == null) return;
    if (!bestFree) {
      final cover = g.coverOf(best);
      if (cover != null) _shake = (cover.id, _now);
      widget.onBlocked();
      return;
    }
    if (!g.canPlace(best)) {
      widget.onBlocked();
      return;
    }
    final oldTray = List.of(g.buffer);
    final boxesBefore = List.of(g.active);
    final (where, fell) = g.place(best.id)!;
    final now = _now;
    _flights.add(
      _Flight(
        color: best.color,
        from: best.pos,
        to: where.toBox ? _To.box : _To.tray,
        box: where.toBox ? boxesBefore[where.index] : null,
        index: where.index,
        slot: where.toBox ? where.slot : where.index,
        start: now,
      ),
    );
    if (fell != null) _falls[fell] = now;
    final (done, moves) = g.settle();
    var settle = now + _flyMs;
    if (done.isNotEmpty) {
      final leaveAt = now + _flyMs;
      for (final i in done) {
        _leaves[i] = _Leave(boxesBefore[i]!, leaveAt);
      }
      final movesAt = leaveAt + _leaveMs + _enterMs;
      settle = movesAt;
      if (moves.isNotEmpty) {
        _shift = _TrayShift(oldTray, g.lastTrayOrigin, movesAt);
        for (final m in moves) {
          _flights.add(
            _Flight(
              color: m.color,
              to: _To.box,
              box: g.active[m.boxIndex],
              index: m.boxIndex,
              slot: m.boxSlot,
              fromSlot: m.fromSlot,
              start: movesAt,
            ),
          );
        }
        settle = movesAt + _flyMs;
      }
      _busyUntil = settle;
    }
    widget.onMoved(
      MoveInfo(
        plateFell: fell != null,
        boxesDone: done.length,
        settleMs: (settle - now).round(),
      ),
    );
    setState(() {});
  }

  @override
  Widget build(BuildContext context) {
    final style = GameStyle.of(context);
    return LayoutBuilder(
      builder: (context, c) {
        final layout = _Layout(c.biggest, widget.game.bufferSize);
        _layout = layout;
        return GestureDetector(
          behavior: HitTestBehavior.opaque,
          onTapDown: (d) => _onTap(d.localPosition),
          child: CustomPaint(
            size: c.biggest,
            painter: _Painter(this, layout, style.outline, style.panel),
          ),
        );
      },
    );
  }
}

double _ease(double t) => 1 - pow(1 - t.clamp(0.0, 1.0), 3).toDouble();

class _Painter extends CustomPainter {
  _Painter(this.s, this.l, this.outline, this.panel) : super(repaint: s._clock);

  final _PlayViewState s;
  final _Layout l;
  final Color outline;
  final Color panel;

  GameState get g => s.widget.game;
  double get now => s._now;

  bool _landed(_Flight f) => now >= f.start + _flyMs;

  @override
  void paint(Canvas canvas, Size size) {
    s._flights.removeWhere((f) => now > f.start + _flyMs + 50);
    s._falls.removeWhere((_, t) => now > t + _fallMs);
    if (s._shift != null && now > s._shift!.start + _flyMs) s._shift = null;
    s._leaves.removeWhere((_, lv) => now > lv.start + _leaveMs + _enterMs);

    _paintBoxes(canvas);
    _paintTray(canvas);
    _paintBoard(canvas);
    for (final f in s._flights) {
      if (now < f.start || _landed(f)) continue;
      final t = _ease((now - f.start) / _flyMs);
      final from = f.fromTray ? l.traySlot(f.fromSlot!) : l.toPx(f.from);
      final to = _target(f);
      final mid = Offset.lerp(from, to, 0.5)! - Offset(0, l.slot * 1.2);
      final p = Offset.lerp(
        Offset.lerp(from, mid, t)!,
        Offset.lerp(mid, to, t)!,
        t,
      )!;
      final r = lerpDouble(
        f.fromTray ? l.slot * 0.34 : l.screwPx,
        l.slot * 0.34,
        t,
      );
      _screw(canvas, p, r, screwColors[f.color], 1 + sin(t * pi) * 0.25);
    }
  }

  double lerpDouble(double a, double b, double t) => a + (b - a) * t;

  Offset _target(_Flight f) =>
      f.to == _To.tray ? l.traySlot(f.slot) : l.boxSlot(f.index, f.slot);

  bool _hiddenBox(Box b, int slot) => s._flights.any(
    (f) =>
        f.to == _To.box && identical(f.box, b) && f.slot == slot && !_landed(f),
  );

  // ----------------------------------------------------------------- boxes

  void _paintBoxes(Canvas canvas) {
    for (var i = 0; i < 2; i++) {
      final lv = s._leaves[i];
      final cur = i < g.active.length ? g.active[i] : null;
      if (lv == null) {
        if (cur != null) _box(canvas, i, cur, 0, 1);
        continue;
      }
      final t = now - lv.start;
      if (t < 0) {
        _box(canvas, i, lv.box, 0, 1);
      } else if (t < _leaveMs) {
        final k = _ease(t / _leaveMs);
        _box(canvas, i, lv.box, -k * l.boxH * 1.6, 1 - k);
      } else if (cur != null) {
        final k = _ease((t - _leaveMs) / _enterMs);
        _box(canvas, i, cur, (1 - k) * -l.boxH * 1.6, k);
      }
    }
  }

  void _box(Canvas canvas, int i, Box b, double dy, double opacity) {
    if (opacity <= 0.01) return;
    final c = l.boxCenters[i] + Offset(0, dy);
    final rect = Rect.fromCenter(
      center: c,
      width: l.boxW,
      height: l.boxH * 0.82,
    );
    final color = screwColors[b.color];
    final dark = Color.lerp(color, Colors.black, 0.35)!;
    final faded = opacity < 0.99;
    if (faded) {
      canvas.saveLayer(
        null,
        Paint()..color = Colors.white.withValues(alpha: opacity),
      );
    }
    final rr = RRect.fromRectAndRadius(rect, Radius.circular(l.boxH * 0.18));
    final stroke = max(2.5, l.boxH * 0.045);
    canvas.drawRRect(
      rr.shift(Offset(0, stroke * 1.6)),
      Paint()..color = outline,
    );
    canvas.drawRRect(rr, Paint()..color = color);
    // Lid band.
    canvas.save();
    canvas.clipRRect(rr);
    canvas.drawRect(
      Rect.fromLTRB(
        rect.left,
        rect.top,
        rect.right,
        rect.top + rect.height * 0.26,
      ),
      Paint()..color = dark,
    );
    canvas.drawRect(
      Rect.fromLTRB(
        rect.left,
        rect.top + rect.height * 0.26,
        rect.right,
        rect.top + rect.height * 0.34,
      ),
      Paint()..color = Colors.white.withValues(alpha: 0.25),
    );
    canvas.restore();
    canvas.drawRRect(
      rr,
      Paint()
        ..style = PaintingStyle.stroke
        ..strokeWidth = stroke
        ..color = outline,
    );
    for (var k = 0; k < screwsPerBox; k++) {
      final p = l.boxSlot(i, k, dy);
      _hole(canvas, p, l.slot * 0.38);
      if (k < b.filled && !_hiddenBox(b, k)) {
        _screw(canvas, p, l.slot * 0.34, color, 1);
      }
    }
    if (faded) canvas.restore();
  }

  // ------------------------------------------------------------------ tray

  void _paintTray(Canvas canvas) {
    final r = l.trayRect;
    final rr = RRect.fromRectAndRadius(r, Radius.circular(r.height * 0.32));
    final stroke = max(2.5, l.slot * 0.06);
    canvas.drawRRect(
      rr.shift(Offset(0, stroke * 1.6)),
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
    for (var i = 0; i < l.traySlots; i++) {
      _hole(canvas, l.traySlot(i), l.slot * 0.38);
    }
    final shift = s._shift;
    if (shift != null && now < shift.start) {
      for (var i = 0; i < shift.oldColors.length; i++) {
        _screw(
          canvas,
          l.traySlot(i),
          l.slot * 0.34,
          screwColors[shift.oldColors[i]],
          1,
        );
      }
      return;
    }
    for (var i = 0; i < g.buffer.length; i++) {
      if (s._flights.any(
        (f) => f.to == _To.tray && f.slot == i && !_landed(f),
      )) {
        continue;
      }
      var p = l.traySlot(i);
      if (shift != null && i < shift.origin.length) {
        final k = _ease((now - shift.start) / _flyMs);
        p = Offset.lerp(l.traySlot(shift.origin[i]), p, k)!;
      }
      _screw(canvas, p, l.slot * 0.34, screwColors[g.buffer[i]], 1);
    }
  }

  // ----------------------------------------------------------------- board

  void _paintBoard(Canvas canvas) {
    final board = Rect.fromLTWH(
      l.origin.dx,
      l.origin.dy,
      boardW * l.scale,
      boardH * l.scale,
    ).inflate(l.scale * 0.35);
    final rr = RRect.fromRectAndRadius(board, Radius.circular(l.scale * 0.6));
    final stroke = max(2.5, l.scale * 0.09);
    canvas.drawRRect(
      rr.shift(Offset(0, stroke * 1.8)),
      Paint()..color = outline,
    );
    canvas.drawRRect(rr, Paint()..color = panel.withValues(alpha: 0.92));
    canvas.drawRRect(
      rr,
      Paint()
        ..style = PaintingStyle.stroke
        ..strokeWidth = stroke
        ..color = outline,
    );
    // Little bolt dots in the board corners.
    for (final c in [
      board.topLeft,
      board.topRight,
      board.bottomLeft,
      board.bottomRight,
    ]) {
      final d = Offset(
        c.dx < board.center.dx ? 1 : -1,
        c.dy < board.center.dy ? 1 : -1,
      );
      canvas.drawCircle(
        c + d * l.scale * 0.45,
        l.scale * 0.12,
        Paint()..color = outline.withValues(alpha: 0.6),
      );
    }

    final plates = List.of(g.plates)..sort((a, b) => a.z.compareTo(b.z));
    for (final p in plates) {
      if (p.fallen) {
        final t0 = s._falls[p.id];
        if (t0 == null) continue;
        final t = ((now - t0) / _fallMs).clamp(0.0, 1.0);
        canvas.save();
        final c = l.toPx(p.center);
        canvas.translate(c.dx, c.dy + t * t * l.scale * 9);
        canvas.rotate(t * 0.6 * (p.id.isEven ? 1 : -1));
        canvas.translate(-c.dx, -c.dy);
        _plate(canvas, p, 1 - t);
        canvas.restore();
        continue;
      }
      var dx = 0.0;
      final sh = s._shake;
      if (sh != null && sh.$1 == p.id && now - sh.$2 < _shakeMs) {
        final t = (now - sh.$2) / _shakeMs;
        dx = sin(t * pi * 6) * (1 - t) * l.scale * 0.15;
      }
      canvas.save();
      canvas.translate(dx, 0);
      _plate(canvas, p, 1);
      for (final id in p.screwIds) {
        final sc = g.screws[id];
        if (sc.removed) continue;
        _screw(canvas, l.toPx(sc.pos), l.screwPx, screwColors[sc.color], 1);
        if (s.widget.hint == id) {
          final pulse = 0.5 + 0.5 * sin(now / 150);
          canvas.drawCircle(
            l.toPx(sc.pos),
            l.screwPx * (1.5 + pulse * 0.35),
            Paint()
              ..style = PaintingStyle.stroke
              ..strokeWidth = l.screwPx * 0.3
              ..color = Colors.white.withValues(alpha: 0.6 + 0.4 * pulse),
          );
        }
      }
      canvas.restore();
    }
  }

  Path _platePath(Plate p) {
    final c = l.toPx(p.center);
    if (p.kind == PlateKind.disc) {
      return Path()
        ..addOval(Rect.fromCircle(center: c, radius: p.size * l.scale));
    }
    final w = Plate.barWidth * l.scale, len = p.size * l.scale;
    final rr = RRect.fromRectAndRadius(
      Rect.fromCenter(center: Offset.zero, width: len, height: w),
      Radius.circular(w / 2),
    );
    final m = Matrix4.identity()
      ..translateByDouble(c.dx, c.dy, 0, 1)
      ..rotateZ(p.angle);
    return (Path()..addRRect(rr)).transform(m.storage);
  }

  void _plate(Canvas canvas, Plate p, double opacity) {
    if (opacity <= 0.01) return;
    final path = _platePath(p);
    final stroke = max(2.0, l.scale * 0.075);
    final tint = plateTints[p.tint];
    canvas.drawPath(
      path.shift(Offset(0, stroke * 1.7)),
      Paint()..color = outline.withValues(alpha: 0.85 * opacity),
    );
    canvas.drawPath(
      path,
      Paint()..color = tint.withValues(alpha: 0.88 * opacity),
    );
    // Soft top shine.
    canvas.save();
    canvas.clipPath(path);
    canvas.drawPath(
      path.shift(Offset(0, -l.scale * 0.5)),
      Paint()
        ..color = Colors.white.withValues(alpha: 0.18 * opacity)
        ..maskFilter = const MaskFilter.blur(BlurStyle.normal, 2),
    );
    canvas.restore();
    canvas.drawPath(
      path,
      Paint()
        ..style = PaintingStyle.stroke
        ..strokeWidth = stroke
        ..color = outline.withValues(alpha: opacity),
    );
    for (final id in p.screwIds) {
      _hole(canvas, l.toPx(g.screws[id].pos), l.screwPx * 1.12, opacity);
    }
  }

  void _hole(Canvas canvas, Offset c, double r, [double opacity = 1]) {
    canvas.drawCircle(
      c,
      r,
      Paint()..color = outline.withValues(alpha: 0.75 * opacity),
    );
    canvas.drawCircle(
      c + Offset(0, r * 0.12),
      r * 0.86,
      Paint()..color = Colors.black.withValues(alpha: 0.35 * opacity),
    );
  }

  void _screw(Canvas canvas, Offset c, double r, Color color, double scale) {
    r *= scale;
    final stroke = max(1.8, r * 0.2);
    canvas.drawCircle(
      c + Offset(0, r * 0.28),
      r + stroke / 2,
      Paint()..color = outline,
    );
    canvas.drawCircle(c, r + stroke / 2, Paint()..color = outline);
    canvas.drawCircle(
      c,
      r,
      Paint()
        ..shader = RadialGradient(
          center: const Alignment(-0.35, -0.45),
          colors: [
            Color.lerp(color, Colors.white, 0.5)!,
            color,
            Color.lerp(color, Colors.black, 0.2)!,
          ],
          stops: const [0, 0.6, 1],
        ).createShader(Rect.fromCircle(center: c, radius: r)),
    );
    // Cross slot.
    final slot = Paint()
      ..color = Color.lerp(color, Colors.black, 0.55)!
      ..strokeWidth = r * 0.26
      ..strokeCap = StrokeCap.round;
    final d = r * 0.48;
    canvas.drawLine(c + Offset(-d, -d), c + Offset(d, d), slot);
    canvas.drawLine(c + Offset(-d, d), c + Offset(d, -d), slot);
  }

  @override
  bool shouldRepaint(_Painter old) => true;
}
