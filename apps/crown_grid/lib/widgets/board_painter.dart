import 'dart:math';

import 'package:flutter/foundation.dart';
import 'package:flutter/semantics.dart';
import 'package:material_ui/material_ui.dart';

import '../game/crown_game.dart';
import '../game/logic.dart';
import '../game/puzzle.dart';
import '../theme.dart';
import 'pieces.dart';

/// Everything the board shows at one moment.
class BoardScene {
  const BoardScene({
    required this.size,
    required this.regions,
    this.marks = const {},
    this.softCrosses = const {},
    this.conflicts = const {},
    this.fixed = const {},
    this.hint,
  });

  final int size;
  final List<int> regions;

  /// Cells that are not empty.
  final Map<int, Mark> marks;
  final Set<int> softCrosses;
  final Set<int> conflicts;

  /// Cells a mistake check has just cleaned.
  final Set<int> fixed;
  final Hint? hint;
}

/// Where the grid sits inside a square widget of a given side.
class BoardGeometry {
  BoardGeometry(this.side, this.count) : pad = side * 0.03 + 3;
  final double side;
  final int count;
  final double pad;

  double get cell => (side - pad * 2) / count;
  Rect rect(int i) => Rect.fromLTWH(
    pad + i % count * cell,
    pad + i ~/ count * cell,
    cell,
    cell,
  );

  /// Cell under [p], or null outside the grid.
  int? cellAt(Offset p) {
    final c = ((p.dx - pad) / cell).floor(), r = ((p.dy - pad) / cell).floor();
    if (c < 0 || r < 0 || c >= count || r >= count) return null;
    return r * count + c;
  }
}

class BoardPainter extends CustomPainter {
  BoardPainter(
    this.scene, {
    this.time,
    this.born = const {},
    this.waveStart,
    this.onCellTap,
  }) : super(repaint: time);

  static const popTime = 0.26;

  final BoardScene scene;

  /// Seconds of board animation; null for still pictures.
  final ValueListenable<double>? time;

  /// When each mark appeared, for its pop-in.
  final Map<int, double> born;

  /// Start of the row-by-row crown hop after a win.
  final double? waveStart;
  final ValueChanged<int>? onCellTap;

  @override
  void paint(Canvas canvas, Size size) {
    final n = scene.size;
    final g = BoardGeometry(size.width, n);
    final now = time?.value ?? 1e9;
    final ink = Paint()..color = appStyle.outline;
    final outer = RRect.fromRectAndRadius(
      Offset.zero & Size.square(size.width),
      Radius.circular(size.width * 0.045 + 4),
    );
    canvas.drawRRect(outer.shift(Offset(0, size.width * 0.018)), ink);
    canvas.drawRRect(outer, ink);
    canvas.drawRRect(outer.deflate(3), Paint()..color = parchment);

    final grid = Rect.fromLTWH(g.pad, g.pad, g.cell * n, g.cell * n);
    canvas.save();
    canvas.clipRRect(
      RRect.fromRectAndRadius(grid, Radius.circular(g.cell * 0.18)),
    );
    final fill = Paint();
    final gloss = Paint()..color = Colors.white.withValues(alpha: 0.22);
    final hair = Paint()
      ..color = appStyle.outline.withValues(alpha: 0.28)
      ..strokeWidth = max(1, g.cell * 0.025);
    for (var i = 0; i < n * n; i++) {
      final r = g.rect(i);
      // A hair larger, or anti-aliasing leaves light seams.
      canvas.drawRect(
        r.inflate(0.4),
        fill..color = regionColors[scene.regions[i]],
      );
      canvas.drawRRect(
        RRect.fromRectAndRadius(
          Rect.fromLTWH(
            r.left + g.cell * 0.14,
            r.top + g.cell * 0.1,
            g.cell * 0.72,
            g.cell * 0.14,
          ),
          Radius.circular(g.cell),
        ),
        gloss,
      );
      if (i % n > 0) canvas.drawLine(r.topLeft, r.bottomLeft, hair);
      if (i >= n) canvas.drawLine(r.topLeft, r.topRight, hair);
    }
    for (final i in scene.conflicts) {
      canvas.drawRect(
        g.rect(i),
        fill..color = conflictRed.withValues(alpha: 0.45),
      );
    }
    _hintShade(canvas, g);

    final border = Paint()
      ..color = appStyle.outline
      ..strokeWidth = max(3, g.cell * 0.09)
      ..strokeCap = StrokeCap.round;
    for (var i = 0; i < n * n; i++) {
      final r = g.rect(i);
      if (i % n > 0 && scene.regions[i] != scene.regions[i - 1]) {
        canvas.drawLine(r.topLeft, r.bottomLeft, border);
      }
      if (i >= n && scene.regions[i] != scene.regions[i - n]) {
        canvas.drawLine(r.topLeft, r.topRight, border);
      }
    }
    canvas.restore();
    canvas.drawRRect(
      RRect.fromRectAndRadius(grid, Radius.circular(g.cell * 0.18)),
      Paint()
        ..color = appStyle.outline
        ..style = PaintingStyle.stroke
        ..strokeWidth = max(3, g.cell * 0.09),
    );

    for (final i in scene.softCrosses) {
      paintCross(canvas, g.rect(i).center, g.cell, soft: true);
    }
    for (final MapEntry(key: i, value: mark) in scene.marks.entries) {
      final t = ((now - (born[i] ?? -1)) / popTime).clamp(0.0, 1.0);
      final s = 0.4 + 0.6 * Curves.easeOutBack.transform(t);
      if (mark == Mark.cross) {
        paintCross(canvas, g.rect(i).center, g.cell * s);
      } else if (mark == Mark.crown) {
        var lift = 0.0;
        if (waveStart case final start?) {
          final w = (now - start - i ~/ n * 0.07) / 0.4;
          if (w > 0 && w < 1) lift = sin(w * pi) * g.cell * 0.32;
        }
        paintCrown(
          canvas,
          g.rect(i).center.translate(0, -lift),
          g.cell * 0.74 * s,
          wrong: scene.conflicts.contains(i),
        );
      }
    }
    for (final i in scene.conflicts.followedBy(scene.fixed)) {
      _ring(canvas, g, i, conflictRed);
    }
    _hintTargets(canvas, g, now);
  }

  void _ring(Canvas canvas, BoardGeometry g, int i, Color color) {
    final r = RRect.fromRectAndRadius(
      g.rect(i).deflate(g.cell * 0.07),
      Radius.circular(g.cell * 0.16),
    );
    final p = Paint()..style = PaintingStyle.stroke;
    canvas.drawRRect(
      r,
      p
        ..color = appStyle.outline
        ..strokeWidth = g.cell * 0.15,
    );
    canvas.drawRRect(
      r,
      p
        ..color = color
        ..strokeWidth = g.cell * 0.08,
    );
  }

  /// Everything the hint does not talk about steps back.
  void _hintShade(Canvas canvas, BoardGeometry g) {
    final hint = scene.hint;
    if (hint == null) return;
    final lit = {...hint.targets, ...hint.because};
    final shade = Paint()..color = appStyle.outline.withValues(alpha: 0.62);
    for (var i = 0; i < scene.regions.length; i++) {
      if (!lit.contains(i)) canvas.drawRect(g.rect(i), shade);
    }
  }

  void _hintTargets(Canvas canvas, BoardGeometry g, double now) {
    final hint = scene.hint;
    if (hint == null) return;
    // Pulses while the clock runs, then rests at full strength.
    final beat = time == null ? 1.0 : 0.94 + 0.06 * cos(now * 7);
    for (final i in hint.targets) {
      final c = g.rect(i).center;
      switch (hint.action) {
        case HintAction.placeCrown:
          paintCrown(canvas, c, g.cell * 0.62 * beat);
        case HintAction.cross:
          paintCross(canvas, c, g.cell * 1.15 * beat);
        case HintAction.erase:
          break;
      }
      _ring(
        canvas,
        g,
        i,
        hint.action == HintAction.erase ? conflictRed : Colors.white,
      );
    }
  }

  @override
  bool shouldRepaint(BoardPainter old) => true;

  @override
  SemanticsBuilderCallback? get semanticsBuilder {
    final tap = onCellTap;
    if (tap == null) return null;
    return (size) {
      final g = BoardGeometry(size.width, scene.size);
      return [
        for (var i = 0; i < scene.regions.length; i++)
          CustomPainterSemantics(
            rect: g.rect(i),
            properties: SemanticsProperties(
              button: true,
              textDirection: TextDirection.ltr,
              label:
                  'Row ${i ~/ scene.size + 1}, column ${i % scene.size + 1}, '
                  '${regionNames[scene.regions[i]]}, '
                  '${switch (scene.marks[i]) {
                    Mark.crown => 'crown',
                    Mark.cross => 'crossed out',
                    _ => scene.softCrosses.contains(i) ? 'ruled out' : 'empty',
                  }}',
              onTap: () => tap(i),
            ),
          ),
      ];
    };
  }

  @override
  bool shouldRebuildSemantics(BoardPainter oldDelegate) => true;
}
