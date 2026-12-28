import 'dart:math';

import 'package:material_ui/material_ui.dart';

import '../game/hive_game.dart';
import '../game/levels.dart';
import 'pieces.dart';

/// A letter on its way from the wheel (or a hint button) to its cell.
class Flight {
  const Flight(this.cell, this.letter, this.from, this.index, this.wasOpen);
  final Cell cell;
  final String letter;

  /// Start in global coordinates.
  final Offset from;
  final int index;
  final bool wasOpen;

  static const _travel = 0.42;

  /// 0 before take-off, 1 once landed, for the whole show at [t].
  double progress(double t) =>
      ((t - min(index, 7) * 0.06) / _travel).clamp(0, 1);

  /// 0 at landing, 1 when the landing bounce is over.
  double landed(double t) =>
      ((t - min(index, 7) * 0.06 - _travel) / 0.15).clamp(0, 1);
}

/// Where each cell sits in a view of a given size.
class GridLayout {
  GridLayout(Size size, Level level)
    : cell = min(46, min(size.width / level.cols, size.height / level.rows)),
      _size = size,
      _level = level;

  final double cell;
  final Size _size;
  final Level _level;

  Offset get _origin => Offset(
    (_size.width - cell * _level.cols) / 2,
    (_size.height - cell * _level.rows) / 2,
  );

  Rect rect(Cell c) =>
      (_origin + Offset(c.x * cell, c.y * cell)) & Size.square(cell);

  Cell cellAt(Offset p) {
    final q = (p - _origin) / cell;
    return Cell(q.dx.floor(), q.dy.floor());
  }
}

class CrosswordView extends StatelessWidget {
  const CrosswordView({
    super.key,
    required this.game,
    required this.flights,
    required this.show,
    required this.picking,
    required this.onTapCell,
  });

  final HiveGame game;
  final List<Flight> flights;
  final Animation<double> show;

  /// Cells can be tapped to open them.
  final bool picking;
  final ValueChanged<Cell> onTapCell;

  @override
  Widget build(BuildContext context) => LayoutBuilder(
    builder: (context, box) {
      final size = box.biggest;
      return Semantics(
        label:
            'Crossword, ${game.foundCount} of ${game.level.words.length} words found',
        child: GestureDetector(
          behavior: HitTestBehavior.opaque,
          onTapUp: picking
              ? (d) => onTapCell(
                  GridLayout(size, game.level).cellAt(d.localPosition),
                )
              : null,
          child: RepaintBoundary(
            child: CustomPaint(
              size: size,
              painter: _GridPainter(
                game.level,
                {...game.open},
                flights,
                show,
                picking,
              ),
            ),
          ),
        ),
      );
    },
  );
}

class _GridPainter extends CustomPainter {
  _GridPainter(this.level, this.open, this.flights, this.show, this.picking)
    : super(repaint: show);

  final Level level;
  final Set<Cell> open;
  final List<Flight> flights;
  final Animation<double> show;
  final bool picking;

  @override
  void paint(Canvas canvas, Size size) {
    final layout = GridLayout(size, level);
    final flying = show.isAnimating
        ? {for (final f in flights) f.cell: f}
        : const <Cell, Flight>{};
    for (final MapEntry(key: cell, value: letter) in level.grid.entries) {
      var rect = layout.rect(cell);
      final f = flying[cell];
      var visible = open.contains(cell);
      if (f != null) {
        if (f.progress(show.value) < 1) {
          visible = f.wasOpen;
        } else {
          final pop = sin(f.landed(show.value) * pi) * 0.22;
          rect = rect.inflate(rect.width * pop / 2);
        }
      }
      paintTile(canvas, rect, visible ? letter : null, marked: picking);
    }
  }

  @override
  bool shouldRepaint(_GridPainter old) =>
      old.level != level ||
      old.flights != flights ||
      old.picking != picking ||
      old.open.length != open.length;
}

/// Letters in the air and the confetti, painted over the whole screen.
class EffectsPainter extends CustomPainter {
  EffectsPainter({
    required this.flights,
    required this.show,
    required this.confetti,
    required this.targetOf,
    required this.toLocal,
    required this.colors,
  }) : super(repaint: Listenable.merge([show, confetti]));

  final List<Flight> flights;
  final Animation<double> show;
  final Animation<double> confetti;

  /// A cell's place on the screen (global).
  final Rect? Function(Cell cell) targetOf;
  final Offset Function(Offset global) toLocal;
  final List<Color> colors;

  @override
  void paint(Canvas canvas, Size size) {
    if (show.isAnimating) {
      for (final f in flights) {
        final p = f.progress(show.value);
        if (p <= 0 || p >= 1) continue;
        final target = targetOf(f.cell);
        if (target == null) continue;
        final t = Curves.easeInOut.transform(p);
        final from = toLocal(f.from), to = toLocal(target.center);
        final at = Offset.lerp(from, to, t)! - Offset(0, sin(t * pi) * 34);
        for (var i = 1; i < 4; i++) {
          final back = max(0.0, t - i * 0.06);
          canvas.drawCircle(
            Offset.lerp(from, to, back)! - Offset(0, sin(back * pi) * 34),
            target.width * (0.2 - i * 0.045),
            Paint()..color = const Color(0xCCFFE08A),
          );
        }
        paintTile(
          canvas,
          Rect.fromCircle(
            center: at,
            radius: target.width * (0.5 + 0.12 * sin(t * pi)),
          ),
          f.letter,
        );
      }
    }
    if (!confetti.isAnimating) return;
    final random = Random(4);
    final t = confetti.value;
    for (var i = 0; i < 90; i++) {
      final x = random.nextDouble() * size.width;
      final delay = random.nextDouble() * 0.3;
      final spin = random.nextDouble() * 9;
      final color = colors[random.nextInt(colors.length)];
      final p = ((t - delay) / 0.7).clamp(0.0, 1.0);
      if (p <= 0 || p >= 1) continue;
      canvas
        ..save()
        ..translate(
          x + sin(p * 6 + spin) * 16,
          -20 + p * (size.height + 40) * (0.7 + (i % 5) * 0.08),
        )
        ..rotate(p * 7 + spin)
        ..drawPath(
          hexPath(Offset.zero, 6 + (i % 4) * 1.5),
          Paint()..color = color.withValues(alpha: 1 - p * p),
        )
        ..restore();
    }
  }

  @override
  bool shouldRepaint(EffectsPainter old) => old.flights != flights;
}
