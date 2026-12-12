import 'dart:math';

import 'package:flutter/scheduler.dart';
import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';

import 'cards.dart';
import 'klondike.dart';

class TableView extends StatefulWidget {
  const TableView({
    super.key,
    required this.game,
    required this.onChanged,
    required this.onInvalid,
    required this.backColor,
    this.hint,
    this.enabled = true,
  });

  final Klondike game;

  /// Something moved (or the stock was drawn).
  final VoidCallback onChanged;
  final VoidCallback onInvalid;
  final Color backColor;

  /// Hinted move, or a stock-only hint (from = stock).
  final Move? hint;
  final bool enabled;

  @override
  State<TableView> createState() => TableViewState();
}

class _Layout {
  _Layout(Size size, Klondike g) {
    final w = size.width, h = size.height;
    gap = w * 0.012;
    cw = (w - gap * 8) / 7;
    ch = cw * 1.42;
    top = gap;
    tabTop = top + ch + gap * 2.2;
    final avail = h - tabTop - gap;
    // Shrink fan offsets for tall columns.
    for (var t = 0; t < 7; t++) {
      final p = g.tableau[t];
      var down = ch * 0.13, up = ch * 0.27;
      final hidden = p.where((c) => !g.faceUp[c]).length;
      final shown = max(0, p.length - hidden - 1);
      final need = hidden * down + shown * up + ch;
      if (need > avail) {
        final k = (avail - ch) / (hidden * down + shown * up);
        down *= k;
        up *= k;
      }
      downOff.add(down);
      upOff.add(up);
    }
  }

  late double gap, cw, ch, top, tabTop;
  final downOff = <double>[];
  final upOff = <double>[];

  double colX(int i) => gap + i * (cw + gap);
  Rect slot(int col, double y) => Rect.fromLTWH(colX(col), y, cw, ch);

  Rect pileRect(Pile p) => switch (p.$1) {
    PileKind.stock => slot(0, top),
    PileKind.waste => slot(1, top),
    PileKind.foundation => slot(3 + p.$2, top),
    PileKind.tableau => slot(p.$2, tabTop),
  };
}

class TableViewState extends State<TableView>
    with SingleTickerProviderStateMixin {
  late final Ticker _ticker;
  final _clock = ValueNotifier<double>(0);
  _Layout? _layout;
  final _pos = <int, Rect>{};
  final _dealAt = <int, double>{};
  double _last = 0;

  // Dragging.
  Pile? _dragFrom;
  int _dragCount = 0;
  Offset _dragStart = Offset.zero;
  Offset _dragNow = Offset.zero;
  bool _dragMoved = false;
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

  /// Animates a fresh deal from the stock.
  void animateDeal() {
    _pos.clear();
    _dealAt.clear();
    final g = widget.game;
    var k = 0;
    for (var row = 0; row < 7; row++) {
      for (var col = row; col < 7; col++) {
        if (row < g.tableau[col].length) {
          _dealAt[g.tableau[col][row]] = _clock.value + 120 + k++ * 32;
        }
      }
    }
    setState(() {});
  }

  /// Target rect of every card, in draw order.
  List<(int, Rect)> _targets(_Layout l) {
    final g = widget.game;
    final out = <(int, Rect)>[];
    final stockR = l.pileRect(stockPile);
    final stockShow = g.stock.length > 2
        ? g.stock.sublist(g.stock.length - 2)
        : g.stock;
    for (final c in g.stock) {
      if (stockShow.contains(c) || _pos.containsKey(c) && _pos[c] != stockR) {
        out.add((c, stockR));
      } else {
        _pos[c] = stockR;
      }
    }
    final wasteR = l.pileRect(wastePile);
    final fan = g.draw3 ? min(3, g.waste.length) : 1;
    for (var i = 0; i < g.waste.length; i++) {
      final fromTop = g.waste.length - 1 - i;
      final shift = fromTop < fan ? (fan - 1 - fromTop) * l.cw * 0.4 : 0.0;
      out.add((g.waste[i], wasteR.shift(Offset(shift, 0))));
    }
    for (var f = 0; f < 4; f++) {
      final r = l.pileRect((PileKind.foundation, f));
      for (final c in g.foundations[f]) {
        out.add((c, r));
      }
    }
    for (var t = 0; t < 7; t++) {
      var y = l.tabTop;
      for (final c in g.tableau[t]) {
        out.add((c, l.slot(t, y)));
        y += g.faceUp[c] ? l.upOff[t] : l.downOff[t];
      }
    }
    return out;
  }

  // ---------------------------------------------------------------- input

  /// The pile and lift count under [p], if a liftable card is there.
  (Pile, int)? _hit(Offset p) {
    final l = _layout!;
    final g = widget.game;
    // Tableau, top card first.
    for (var t = 0; t < 7; t++) {
      final col = g.tableau[t];
      for (var i = col.length - 1; i >= 0; i--) {
        final r = _pos[col[i]] ?? l.pileRect((PileKind.tableau, t));
        final isTop = i == col.length - 1;
        final hitRect = isTop
            ? r
            : Rect.fromLTWH(
                r.left,
                r.top,
                r.width,
                (g.faceUp[col[i]] ? l.upOff[t] : l.downOff[t]),
              );
        if (hitRect.contains(p)) {
          if (!g.faceUp[col[i]]) return null;
          return ((PileKind.tableau, t), col.length - i);
        }
      }
    }
    if (g.waste.isNotEmpty) {
      final r = _pos[g.waste.last];
      if (r != null && r.contains(p)) return (wastePile, 1);
    }
    for (var f = 0; f < 4; f++) {
      if (g.foundations[f].isNotEmpty &&
          l.pileRect((PileKind.foundation, f)).contains(p)) {
        return ((PileKind.foundation, f), 1);
      }
    }
    return null;
  }

  void _down(Offset p) {
    if (!widget.enabled || _layout == null) return;
    final l = _layout!;
    if (l.pileRect(stockPile).inflate(l.gap).contains(p)) {
      if (widget.game.drawStock()) widget.onChanged();
      setState(() {});
      return;
    }
    final hit = _hit(p);
    if (hit == null) return;
    if (!widget.game.canLift(hit.$1, hit.$2)) {
      widget.onInvalid();
      return;
    }
    _dragFrom = hit.$1;
    _dragCount = hit.$2;
    _dragStart = p;
    _dragNow = p;
    _dragMoved = false;
  }

  void _move(Offset p) {
    if (_dragFrom == null) return;
    _dragNow = p;
    if ((p - _dragStart).distance > 8) _dragMoved = true;
    setState(() {});
  }

  void _up() {
    final from = _dragFrom;
    if (from == null) return;
    _dragFrom = null;
    final g = widget.game;
    final count = _dragCount;
    if (!_dragMoved) {
      // Tap: move to the best place.
      final to = g.autoTarget(from, count);
      if (to != null && g.apply((from, count, to))) {
        widget.onChanged();
      } else {
        final p = g.pile(from);
        _shake = (p[p.length - count], _clock.value);
        widget.onInvalid();
      }
      setState(() {});
      return;
    }
    // Drop on the pile the dragged card overlaps most.
    final l = _layout!;
    final p = g.pile(from);
    final first = p[p.length - count];
    final start = _pos[first] ?? l.pileRect(from);
    final dropped = start.shift(_dragNow - _dragStart);
    Pile? best;
    var bestArea = 0.0;
    final targets = <Pile>[
      for (var f = 0; f < 4; f++) (PileKind.foundation, f),
      for (var t = 0; t < 7; t++) (PileKind.tableau, t),
    ];
    for (final to in targets) {
      var r = l.pileRect(to);
      if (to.$1 == PileKind.tableau && g.tableau[to.$2].isNotEmpty) {
        r = _pos[g.tableau[to.$2].last] ?? r;
      }
      final i = r.intersect(dropped);
      final area = i.width > 0 && i.height > 0 ? i.width * i.height : 0.0;
      if (area > bestArea && g.isLegal((from, count, to))) {
        best = to;
        bestArea = area;
      }
    }
    // Cards stay where they were dropped and glide from there.
    for (var k = p.length - count; k < p.length; k++) {
      final c = p[k];
      final r = _pos[c];
      if (r != null) _pos[c] = r.shift(_dragNow - _dragStart);
    }
    if (best != null && g.apply((from, count, best))) {
      widget.onChanged();
    } else {
      widget.onInvalid();
    }
    setState(() {});
  }

  @override
  Widget build(BuildContext context) {
    final style = GameStyle.of(context);
    return LayoutBuilder(
      builder: (context, c) {
        _layout = _Layout(c.biggest, widget.game);
        return GestureDetector(
          behavior: HitTestBehavior.opaque,
          onPanDown: (d) => _down(d.localPosition),
          onPanUpdate: (d) => _move(d.localPosition),
          onPanEnd: (_) => _up(),
          onPanCancel: _up,
          child: CustomPaint(
            size: c.biggest,
            painter: _Painter(this, _layout!, style.outline),
          ),
        );
      },
    );
  }
}

class _Painter extends CustomPainter {
  _Painter(this.s, this.l, this.outline) : super(repaint: s._clock);
  final TableViewState s;
  final _Layout l;
  final Color outline;

  @override
  void paint(Canvas canvas, Size size) {
    final g = s.widget.game;
    final now = s._clock.value;
    final dt = (now - s._last).clamp(0.0, 50.0);
    s._last = now;
    final k = min(1.0, dt * 0.017);

    // Empty slots.
    paintSlot(
      canvas,
      l.pileRect(stockPile),
      label: g.stock.isEmpty && g.waste.isNotEmpty ? '↻' : null,
    );
    paintSlot(canvas, l.pileRect(wastePile));
    for (var f = 0; f < 4; f++) {
      paintSlot(canvas, l.pileRect((PileKind.foundation, f)), label: 'A');
    }
    for (var t = 0; t < 7; t++) {
      paintSlot(canvas, l.pileRect((PileKind.tableau, t)), label: 'K');
    }

    // Dragged cards.
    final drag = <int>{};
    final from = s._dragFrom;
    if (from != null && s._dragMoved) {
      final p = g.pile(from);
      drag.addAll(p.sublist(p.length - s._dragCount));
    }
    final hint = s.widget.hint;
    final hinted = <int>{};
    if (hint != null) {
      final p = g.pile(hint.$1);
      if (p.length >= hint.$2) hinted.addAll(p.sublist(p.length - hint.$2));
      if (hint.$1 != stockPile) {
        final to = g.pile(hint.$3);
        if (to.isNotEmpty) {
          hinted.add(to.last);
        } else {
          final r = RRect.fromRectAndRadius(
            l.pileRect(hint.$3),
            Radius.circular(l.cw * 0.12),
          );
          canvas.drawRRect(
            r,
            Paint()
              ..style = PaintingStyle.stroke
              ..strokeWidth = l.cw * 0.07
              ..color = GameColors.sun,
          );
        }
      }
    }

    final stockR = l.pileRect(stockPile);
    final moving = <(int, Rect)>[];
    final dragged = <(int, Rect)>[];
    for (final (c, target) in s._targets(l)) {
      final dealAt = s._dealAt[c];
      Rect r;
      if (dealAt != null && now < dealAt) {
        r = stockR;
        s._pos[c] = r;
      } else {
        final cur = s._pos[c] ?? target;
        r = Rect.lerp(cur, target, k)!;
        if ((r.topLeft - target.topLeft).distance < 0.5) r = target;
        s._pos[c] = r;
      }
      if (drag.contains(c)) {
        dragged.add((c, r.shift(s._dragNow - s._dragStart)));
        continue;
      }
      final sh = s._shake;
      if (sh != null && sh.$1 == c && now - sh.$2 < 300) {
        final t = (now - sh.$2) / 300;
        r = r.shift(Offset(sin(t * pi * 6) * (1 - t) * l.cw * 0.08, 0));
      }
      final face = g.faceUp[c] && !(dealAt != null && now < dealAt);
      final isMoving = (r.topLeft - target.topLeft).distance > 2;
      if (isMoving) {
        moving.add((c, r));
      } else {
        paintCard(
          canvas,
          r,
          c,
          faceUp: face,
          outline: outline,
          back: s.widget.backColor,
          highlight: hinted.contains(c),
        );
      }
    }
    for (final (c, r) in [...moving, ...dragged]) {
      paintCard(
        canvas,
        r,
        c,
        faceUp: g.faceUp[c],
        outline: outline,
        back: s.widget.backColor,
      );
    }
  }

  @override
  bool shouldRepaint(_Painter old) => true;
}
