import 'dart:math';

import 'package:flutter/scheduler.dart';
import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';

import 'model.dart';
import 'tile_art.dart';

const _flyMs = 260.0;
const _popMs = 240.0;

class PlayView extends StatefulWidget {
  const PlayView({
    super.key,
    required this.game,
    required this.onPicked,
    required this.onBlocked,
    this.enabled = true,
  });

  final Game game;
  final bool enabled;

  /// Called after a tile was picked, with how long its animation runs.
  final void Function(PickResult result, int settleMs) onPicked;
  final VoidCallback onBlocked;

  @override
  State<PlayView> createState() => PlayViewState();
}

class _Layout {
  _Layout(Size size, Game g, int cap) {
    final w = size.width, h = size.height;
    var minX = 99, minY = 99, maxX = 0, maxY = 0;
    for (final t in g.tiles) {
      minX = min(minX, t.x);
      minY = min(minY, t.y);
      maxX = max(maxX, t.x + 2);
      maxY = max(maxY, t.y + 2);
    }
    final spanX = (maxX - minX) / 2, spanY = (maxY - minY) / 2;
    slot = min(w * 0.94 / (cap + 0.4), 64.0);
    final trayH = slot * 1.45;
    final boardH = h - trayH - 16;
    tile = min(w / (spanX + 0.4), boardH / (spanY + 0.5));
    tile = min(tile, 76);
    final bw = spanX * tile, bh = spanY * tile;
    origin = Offset(
      (w - bw) / 2 - minX * tile / 2,
      (boardH - bh) / 2 - minY * tile / 2 + 4,
    );
    tray = Rect.fromCenter(
      center: Offset(w / 2, h - trayH / 2 - 4),
      width: slot * (cap + 0.4),
      height: trayH,
    );
    this.cap = cap;
  }

  late double tile, slot;
  late Offset origin;
  late Rect tray;
  late int cap;

  Rect tileRect(Tile t) => Rect.fromLTWH(
    origin.dx + t.x * tile / 2,
    origin.dy + t.y * tile / 2,
    tile,
    tile,
  );

  Rect slotRect(int i) => Rect.fromLTWH(
    tray.left + slot * (0.2 + i),
    tray.center.dy - slot / 2 - slot * 0.04,
    slot,
    slot,
  );
}

class _Flight {
  _Flight(this.id, this.from, this.start);
  final int id;
  final Rect from;
  final double start;
}

class _Pop {
  _Pop(this.type, this.rect, this.start);
  final int type;
  final Rect rect;
  final double start;
}

class PlayViewState extends State<PlayView>
    with SingleTickerProviderStateMixin {
  late final Ticker _ticker;
  final _clock = ValueNotifier<double>(0);
  _Layout? _layout;

  /// Tray as currently drawn (may lag the game while animating).
  List<int> _shown = [];
  final _pos = <int, Rect>{};
  final _flights = <int, _Flight>{};
  final _pops = <_Pop>[];
  (double, List<int>, List<int>)? _pending; // time, tray after, cleared
  (int, double)? _shake;
  final _appear = <int, double>{};
  double _last = 0;

  double get _now => _clock.value;

  @override
  void initState() {
    super.initState();
    _shown = List.of(widget.game.tray);
    _ticker = createTicker((e) => _clock.value = e.inMicroseconds / 1000.0)
      ..start();
  }

  @override
  void dispose() {
    _ticker.dispose();
    _clock.dispose();
    super.dispose();
  }

  void _resolvePending() {
    final p = _pending;
    if (p == null) return;
    _pending = null;
    for (final id in p.$3) {
      final r = _pos[id];
      if (r != null) _pops.add(_Pop(widget.game.tiles[id].type, r, _now));
      _pos.remove(id);
      _flights.remove(id);
    }
    _shown = List.of(p.$2);
  }

  /// Re-syncs the tray after an undo; the tile pops back onto the board.
  void syncUndo(int id) {
    _resolvePending();
    _shown = List.of(widget.game.tray);
    _pos.remove(id);
    _flights.remove(id);
    _appear[id] = _now;
    setState(() {});
  }

  void _tap(Offset p) {
    final l = _layout;
    if (!widget.enabled || l == null) return;
    final g = widget.game;
    final order = _drawOrder(g).reversed;
    for (final t in order) {
      if (!l.tileRect(t).contains(p)) continue;
      if (!g.isFree(t)) {
        _shake = (t.id, _now);
        widget.onBlocked();
        return;
      }
      _resolvePending();
      final from = l.tileRect(t);
      final res = g.pick(t.id);
      if (res == null) return;
      _shown = List.of(res.trayBefore);
      _flights[t.id] = _Flight(t.id, from, _now);
      var settle = _flyMs;
      if (res.cleared.isNotEmpty) {
        _pending = (_now + _flyMs, List.of(g.tray), res.cleared);
        settle += _popMs;
      }
      widget.onPicked(res, settle.round());
      setState(() {});
      return;
    }
  }

  static List<Tile> _drawOrder(Game g) {
    final list = g.tiles.where((t) => !t.removed).toList()
      ..sort((a, b) {
        if (a.z != b.z) return a.z - b.z;
        if (a.y != b.y) return a.y - b.y;
        return a.x - b.x;
      });
    return list;
  }

  @override
  Widget build(BuildContext context) {
    final style = GameStyle.of(context);
    return LayoutBuilder(
      builder: (context, c) {
        _layout = _Layout(c.biggest, widget.game, widget.game.trayCap);
        return GestureDetector(
          behavior: HitTestBehavior.opaque,
          onTapDown: (d) => _tap(d.localPosition),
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
  final PlayViewState s;
  final _Layout l;
  final Color outline;
  final Color panel;

  Game get g => s.widget.game;

  @override
  void paint(Canvas canvas, Size size) {
    final now = s._now;
    final dt = (now - s._last).clamp(0.0, 50.0);
    s._last = now;
    final pending = s._pending;
    if (pending != null && now >= pending.$1) s._resolvePending();
    s._pops.removeWhere((p) => now > p.start + _popMs);
    s._appear.removeWhere((_, t) => now > t + 220);

    // Board.
    for (final t in PlayViewState._drawOrder(g)) {
      var r = l.tileRect(t);
      final sh = s._shake;
      if (sh != null && sh.$1 == t.id && now - sh.$2 < 300) {
        final k = (now - sh.$2) / 300;
        r = r.shift(Offset(sin(k * pi * 6) * (1 - k) * l.tile * 0.08, 0));
      }
      final ap = s._appear[t.id];
      if (ap != null) {
        final k = 0.6 + 0.4 * _ease((now - ap) / 220);
        r = Rect.fromCenter(
          center: r.center,
          width: r.width * k,
          height: r.height * k,
        );
      }
      _tile(canvas, r, t.type, dim: !g.isFree(t));
    }

    // Tray.
    final tr = RRect.fromRectAndRadius(l.tray, Radius.circular(l.slot * 0.35));
    final stroke = max(3.0, l.slot * 0.07);
    canvas.drawRRect(
      tr.shift(Offset(0, stroke * 1.6)),
      Paint()..color = outline,
    );
    canvas.drawRRect(tr, Paint()..color = panel);
    canvas.drawRRect(
      tr,
      Paint()
        ..style = PaintingStyle.stroke
        ..strokeWidth = stroke
        ..color = outline,
    );
    for (var i = 0; i < l.cap; i++) {
      canvas.drawRRect(
        RRect.fromRectAndRadius(
          l.slotRect(i).deflate(l.slot * 0.06),
          Radius.circular(l.slot * 0.18),
        ),
        Paint()..color = Colors.black.withValues(alpha: 0.25),
      );
    }
    final k = min(1.0, dt * 0.016);
    for (var i = 0; i < s._shown.length; i++) {
      final id = s._shown[i];
      final target = l.slotRect(i).deflate(l.slot * 0.04);
      final f = s._flights[id];
      if (f != null) {
        final t = (now - f.start) / _flyMs;
        if (t < 1) {
          final e = _ease(t);
          final rect = Rect.lerp(
            f.from,
            target,
            e,
          )!.shift(Offset(0, -sin(e * pi) * l.tile * 0.6));
          s._pos[id] = rect;
          continue; // drawn on top below
        }
        s._flights.remove(id);
      }
      final cur = s._pos[id] ?? target;
      final next = Rect.lerp(cur, target, k)!;
      s._pos[id] = next;
      _tile(canvas, next, g.tiles[id].type);
    }
    for (final p in s._pops) {
      final t = (now - p.start) / _popMs;
      final grow = 1 + 0.3 * sin(t * pi * 0.5);
      final r = Rect.fromCenter(
        center: p.rect.center - Offset(0, t * l.slot * 0.5),
        width: p.rect.width * grow,
        height: p.rect.height * grow,
      );
      _tile(canvas, r, p.type, alpha: 1 - t);
    }
    for (final f in s._flights.values) {
      final r = s._pos[f.id];
      if (r != null) _tile(canvas, r, g.tiles[f.id].type);
    }
  }

  /// A chunky tile: tan side, cream face, dark outline, colored symbol.
  void _tile(
    Canvas canvas,
    Rect r,
    int type, {
    bool dim = false,
    double alpha = 1,
  }) {
    if (alpha <= 0.01) return;
    final size = r.width;
    final rad = Radius.circular(size * 0.2);
    final depth = size * 0.1;
    final body = Rect.fromLTRB(
      r.left + size * 0.03,
      r.top + size * 0.02,
      r.right - size * 0.03,
      r.bottom - size * 0.02,
    );
    final face = Rect.fromLTRB(
      body.left,
      body.top,
      body.right,
      body.bottom - depth,
    );
    final stroke = max(1.5, size * 0.055);
    final a = alpha;
    canvas.drawRRect(
      RRect.fromRectAndRadius(body.shift(Offset(0, size * 0.04)), rad),
      Paint()..color = outline.withValues(alpha: 0.6 * a),
    );
    canvas.drawRRect(
      RRect.fromRectAndRadius(body, rad),
      Paint()..color = const Color(0xFFC9A46B).withValues(alpha: a),
    );
    canvas.drawRRect(
      RRect.fromRectAndRadius(face, rad),
      Paint()..color = const Color(0xFFFFF6E3).withValues(alpha: a),
    );
    canvas.drawRRect(
      RRect.fromRectAndRadius(
        Rect.fromLTWH(
          face.left + size * 0.12,
          face.top + size * 0.07,
          face.width - size * 0.24,
          size * 0.09,
        ),
        Radius.circular(size * 0.05),
      ),
      Paint()..color = Colors.white.withValues(alpha: 0.9 * a),
    );
    final (icon, color) = tileArt[type];
    final tp = TextPainter(
      text: TextSpan(
        text: String.fromCharCode(icon.codePoint),
        style: TextStyle(
          fontFamily: icon.fontFamily,
          package: icon.fontPackage,
          fontSize: size * 0.6,
          color: color.withValues(alpha: a),
        ),
      ),
      textDirection: TextDirection.ltr,
    )..layout();
    tp.paint(canvas, face.center - Offset(tp.width / 2, tp.height / 2));
    canvas.drawRRect(
      RRect.fromRectAndRadius(body, rad),
      Paint()
        ..style = PaintingStyle.stroke
        ..strokeWidth = stroke
        ..color = outline.withValues(alpha: a),
    );
    if (dim) {
      canvas.drawRRect(
        RRect.fromRectAndRadius(body, rad),
        Paint()..color = const Color(0xFF1A1030).withValues(alpha: 0.5),
      );
    }
  }

  @override
  bool shouldRepaint(_Painter old) => true;
}
