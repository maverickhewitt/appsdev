import 'dart:math';

import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';

import '../theme.dart';
import 'pipe_puzzle.dart';

/// Interactive square pipe grid with springy 90° tile rotations and live water flow.
class PipeBoard extends StatelessWidget {
  const PipeBoard({
    super.key,
    required this.puzzle,
    required this.enabled,
    required this.onTapTile,
    this.highlightedTile,
  });

  final PipePuzzle puzzle;
  final bool enabled;
  final void Function(int row, int col) onTapTile;
  final PipeTile? highlightedTile;

  @override
  Widget build(BuildContext context) {
    final style = GameStyle.of(context);
    return LayoutBuilder(
      builder: (_, constraints) {
        final side = min(constraints.maxWidth, constraints.maxHeight);
        return SizedBox(
          width: side,
          height: side,
          child: Column(
            children: [
              for (var r = 0; r < puzzle.size; r++)
                Expanded(
                  child: Row(
                    children: [
                      for (var c = 0; c < puzzle.size; c++)
                        Expanded(
                          child: _PipeCell(
                            tile: puzzle.tiles[r][c],
                            outline: style.outline,
                            panelColor: style.panel,
                            highlighted: identical(
                              highlightedTile,
                              puzzle.tiles[r][c],
                            ),
                            onTap: enabled && !puzzle.tiles[r][c].locked
                                ? () => onTapTile(r, c)
                                : null,
                          ),
                        ),
                    ],
                  ),
                ),
            ],
          ),
        );
      },
    );
  }
}

class _PipeCell extends StatelessWidget {
  const _PipeCell({
    required this.tile,
    required this.outline,
    required this.panelColor,
    required this.highlighted,
    required this.onTap,
  });

  final PipeTile tile;
  final Color outline;
  final Color panelColor;
  final bool highlighted;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    final bg = tile.isSource
        ? Color.lerp(panelColor, waterGlow, 0.22)!
        : tile.hintLocked
        ? Color.lerp(panelColor, lockGold, 0.16)!
        : Color.lerp(panelColor, Colors.black, 0.22)!;
    final borderCol = highlighted
        ? lockGold
        : tile.hintLocked
        ? lockGold.withValues(alpha: 0.75)
        : outline.withValues(alpha: 0.55);

    return GestureDetector(
      behavior: HitTestBehavior.opaque,
      onTap: onTap,
      child: Container(
        margin: const EdgeInsets.all(1.5),
        decoration: BoxDecoration(
          color: bg,
          borderRadius: BorderRadius.circular(10),
          border: Border.all(
            color: borderCol,
            width: highlighted || tile.hintLocked ? 2.5 : 1.5,
          ),
        ),
        child: ClipRRect(
          borderRadius: BorderRadius.circular(8),
          child: AnimatedRotation(
            turns: tile.turns / 4.0,
            duration: const Duration(milliseconds: 145),
            curve: Curves.easeOutBack,
            child: CustomPaint(
              painter: _PipeTilePainter(
                mask: tile.solvedMask,
                powered: tile.powered,
                isSource: tile.isSource,
                isEnd: tile.isEnd,
                hintLocked: tile.hintLocked,
                outline: outline,
              ),
              child: const SizedBox.expand(),
            ),
          ),
        ),
      ),
    );
  }
}

class _PipeTilePainter extends CustomPainter {
  const _PipeTilePainter({
    required this.mask,
    required this.powered,
    required this.isSource,
    required this.isEnd,
    required this.hintLocked,
    required this.outline,
  });

  final int mask;
  final bool powered;
  final bool isSource;
  final bool isEnd;
  final bool hintLocked;
  final Color outline;

  @override
  void paint(Canvas canvas, Size size) {
    final w = size.width;
    final h = size.height;
    final cx = w / 2;
    final cy = h / 2;
    final center = Offset(cx, cy);
    final pipeW = (min(w, h) * 0.34).clamp(10.0, 26.0);
    final outlineW = pipeW + (min(w, h) * 0.12).clamp(4.5, 9.0);
    final innerW = pipeW * 0.52;

    final endpoints = <Offset>[
      if ((mask & dirNorth) != 0) Offset(cx, 0),
      if ((mask & dirEast) != 0) Offset(w, cy),
      if ((mask & dirSouth) != 0) Offset(cx, h),
      if ((mask & dirWest) != 0) Offset(0, cy),
    ];

    void strokeArms(Color color, double strokeWidth, {StrokeCap cap = StrokeCap.butt}) {
      final p = Paint()
        ..color = color
        ..style = PaintingStyle.stroke
        ..strokeWidth = strokeWidth
        ..strokeCap = cap;
      for (final end in endpoints) {
        canvas.drawLine(center, end, p);
      }
      canvas.drawCircle(center, strokeWidth / 2, Paint()..color = color);
    }

    // 1. Thick dark outline around pipes
    strokeArms(outline, outlineW);

    // 2. Main copper or glowing water pipe body
    final bodyColor = powered ? waterGlow : pipeDry;
    strokeArms(bodyColor, pipeW);

    // 3. Inner bright highlight / water core stream
    final coreColor = powered ? waterCore : pipeDryHighlight;
    strokeArms(coreColor, innerW);

    // 4. Chunky connector collars near tile edges for mechanical pipe look
    final collarPaint = Paint()..color = powered ? const Color(0xFF1CB4D4) : const Color(0xFF96562B);
    final collarBorder = Paint()
      ..color = outline
      ..style = PaintingStyle.stroke
      ..strokeWidth = (min(w, h) * 0.045).clamp(2.0, 3.5);
    final collarThick = (min(w, h) * 0.11).clamp(4.0, 8.0);
    final collarSpan = pipeW * 1.24;

    for (final dir in [dirNorth, dirEast, dirSouth, dirWest]) {
      if ((mask & dir) == 0) continue;
      Rect rect;
      if (dir == dirNorth) {
        rect = Rect.fromCenter(center: Offset(cx, collarThick * 0.65), width: collarSpan, height: collarThick);
      } else if (dir == dirSouth) {
        rect = Rect.fromCenter(center: Offset(cx, h - collarThick * 0.65), width: collarSpan, height: collarThick);
      } else if (dir == dirWest) {
        rect = Rect.fromCenter(center: Offset(collarThick * 0.65, cy), width: collarThick, height: collarSpan);
      } else {
        rect = Rect.fromCenter(center: Offset(w - collarThick * 0.65, cy), width: collarThick, height: collarSpan);
      }
      final rrect = RRect.fromRectAndRadius(rect, const Radius.circular(3));
      canvas.drawRRect(rrect, collarPaint);
      canvas.drawRRect(rrect, collarBorder);
    }

    // 5. Center node: Source Tank OR Endpoint Crystal Bulb OR Joint Hub
    if (isSource) {
      final r = (min(w, h) * 0.30).clamp(11.0, 26.0);
      canvas.drawCircle(center + const Offset(0, 2.5), r + 3, Paint()..color = outline);
      canvas.drawCircle(center, r, Paint()..color = waterGlow);
      canvas.drawCircle(
        center,
        r,
        Paint()
          ..color = outline
          ..style = PaintingStyle.stroke
          ..strokeWidth = 3.2,
      );
      canvas.drawCircle(center, r * 0.56, Paint()..color = Colors.white);
      canvas.drawCircle(center, r * 0.32, Paint()..color = const Color(0xFF0099CC));
    } else if (isEnd) {
      final r = (min(w, h) * 0.25).clamp(9.0, 22.0);
      canvas.drawCircle(center + const Offset(0, 2.5), r + 2.5, Paint()..color = outline);
      canvas.drawCircle(center, r, Paint()..color = powered ? bulbLit : bulbDry);
      canvas.drawCircle(
        center,
        r,
        Paint()
          ..color = outline
          ..style = PaintingStyle.stroke
          ..strokeWidth = 3.0,
      );
      // Gloss dot on bulb
      canvas.drawCircle(
        center + Offset(-r * 0.28, -r * 0.28),
        r * 0.26,
        Paint()..color = Colors.white.withValues(alpha: powered ? 0.85 : 0.28),
      );
    }

    // 6. Small golden rivet when locked by a Hint
    if (hintLocked) {
      final dot = Offset(w * 0.82, h * 0.18);
      final dr = (min(w, h) * 0.08).clamp(3.5, 6.0);
      canvas.drawCircle(dot, dr + 1.5, Paint()..color = outline);
      canvas.drawCircle(dot, dr, Paint()..color = lockGold);
    }
  }

  @override
  bool shouldRepaint(_PipeTilePainter old) =>
      old.mask != mask ||
      old.powered != powered ||
      old.isSource != isSource ||
      old.isEnd != isEnd ||
      old.hintLocked != hintLocked;
}
