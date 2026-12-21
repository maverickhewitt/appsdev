import 'dart:math';

import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';

import '../theme.dart';
import 'merge_game.dart';

/// Chunky, dark-outlined 2048 board with swipe detection and Smash tap mode.
class MergeBoard extends StatefulWidget {
  const MergeBoard({
    super.key,
    required this.game,
    required this.smashMode,
    required this.enabled,
    required this.onMove,
    required this.onTapSmash,
  });

  final MergeGame game;
  final bool smashMode;
  final bool enabled;
  final ValueChanged<MoveDir> onMove;
  final void Function(int row, int col) onTapSmash;

  @override
  State<MergeBoard> createState() => _MergeBoardState();
}

class _MergeBoardState extends State<MergeBoard> {
  Offset _dragDelta = Offset.zero;
  bool _swipeHandled = false;

  void _handleSwipe(Offset delta) {
    if (!widget.enabled || widget.smashMode || _swipeHandled) return;
    if (delta.distance < 24) return;
    _swipeHandled = true;
    if (delta.dx.abs() >= delta.dy.abs()) {
      widget.onMove(delta.dx > 0 ? MoveDir.right : MoveDir.left);
    } else {
      widget.onMove(delta.dy > 0 ? MoveDir.down : MoveDir.up);
    }
  }

  @override
  Widget build(BuildContext context) {
    final style = GameStyle.of(context);
    final n = widget.game.size;
    return GestureDetector(
      behavior: HitTestBehavior.opaque,
      onPanStart: (_) {
        _dragDelta = Offset.zero;
        _swipeHandled = false;
      },
      onPanUpdate: (d) {
        _dragDelta += d.delta;
        _handleSwipe(_dragDelta);
      },
      onPanEnd: (d) {
        if (!_swipeHandled && d.velocity.pixelsPerSecond.distance > 180) {
          _handleSwipe(d.velocity.pixelsPerSecond);
        }
      },
      child: LayoutBuilder(
        builder: (_, constraints) {
          final side = min(constraints.maxWidth, constraints.maxHeight);
          const gap = 8.0;
          final cell = (side - gap * (n - 1)) / n;
          return SizedBox(
            width: side,
            height: side,
            child: Column(
              children: [
                for (var r = 0; r < n; r++) ...[
                  if (r > 0) const SizedBox(height: gap),
                  Expanded(
                    child: Row(
                      children: [
                        for (var c = 0; c < n; c++) ...[
                          if (c > 0) const SizedBox(width: gap),
                          Expanded(
                            child: _MergeCell(
                              value: widget.game.grid[r][c],
                              merged: widget.game.mergedMask[r][c],
                              spawned: widget.game.lastSpawned == (r, c),
                              smashMode: widget.smashMode,
                              cellSize: cell,
                              outline: style.outline,
                              panelColor: style.panel,
                              onTap:
                                  widget.enabled &&
                                      widget.smashMode &&
                                      widget.game.grid[r][c] > 0
                                  ? () => widget.onTapSmash(r, c)
                                  : null,
                            ),
                          ),
                        ],
                      ],
                    ),
                  ),
                ],
              ],
            ),
          );
        },
      ),
    );
  }
}

class _MergeCell extends StatelessWidget {
  const _MergeCell({
    required this.value,
    required this.merged,
    required this.spawned,
    required this.smashMode,
    required this.cellSize,
    required this.outline,
    required this.panelColor,
    required this.onTap,
  });

  final int value;
  final bool merged;
  final bool spawned;
  final bool smashMode;
  final double cellSize;
  final Color outline;
  final Color panelColor;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    final slotBg = Color.lerp(panelColor, Colors.black, 0.30)!;
    final radius = (cellSize * 0.22).clamp(10.0, 20.0);

    if (value == 0) {
      return Container(
        decoration: BoxDecoration(
          color: slotBg,
          borderRadius: BorderRadius.circular(radius),
          border: Border.all(
            color: outline.withValues(alpha: 0.55),
            width: 2.5,
          ),
        ),
      );
    }

    final face = tileColorFor(value);
    final lip = Color.lerp(face, Colors.black, 0.32)!;
    final digits = value.toString().length;
    final fontSize = switch (digits) {
      1 => cellSize * 0.48,
      2 => cellSize * 0.42,
      3 => cellSize * 0.34,
      _ => cellSize * 0.27,
    }.clamp(14.0, 44.0);

    return GestureDetector(
      onTap: onTap,
      child: TweenAnimationBuilder<double>(
        key: ValueKey('$value-$merged-$spawned'),
        tween: Tween(
          begin: merged
              ? 1.14
              : spawned
              ? 0.55
              : 1.0,
          end: 1.0,
        ),
        duration: const Duration(milliseconds: 165),
        curve: Curves.easeOutBack,
        builder: (_, scale, child) => Transform.scale(scale: scale, child: child),
        child: Stack(
          children: [
            // 3D bottom lip matching mav_ui ChunkyButton style
            Positioned.fill(
              top: 4,
              child: DecoratedBox(
                decoration: BoxDecoration(
                  color: lip,
                  borderRadius: BorderRadius.circular(radius),
                  border: Border.all(
                    color: smashMode ? GameColors.coral : outline,
                    width: smashMode ? 3.5 : 3.0,
                  ),
                ),
              ),
            ),
            // Tile face
            Positioned.fill(
              bottom: 4,
              child: DecoratedBox(
                decoration: BoxDecoration(
                  color: face,
                  borderRadius: BorderRadius.circular(radius),
                  border: Border.all(
                    color: smashMode ? GameColors.coral : outline,
                    width: smashMode ? 3.5 : 3.0,
                  ),
                ),
                child: Stack(
                  children: [
                    // Gloss highlight strip
                    Positioned(
                      left: radius * 0.45,
                      right: radius * 0.45,
                      top: cellSize * 0.08,
                      height: (cellSize * 0.12).clamp(5.0, 12.0),
                      child: DecoratedBox(
                        decoration: BoxDecoration(
                          color: Colors.white.withValues(alpha: 0.38),
                          borderRadius: BorderRadius.circular(12),
                        ),
                      ),
                    ),
                    Center(
                      child: FittedBox(
                        fit: BoxFit.scaleDown,
                        child: Padding(
                          padding: const EdgeInsets.symmetric(horizontal: 4),
                          child: Text(
                            '$value',
                            style: TextStyle(
                              fontFamily: gameFont,
                              fontWeight: FontWeight.w700,
                              fontSize: fontSize,
                              color: tileTextColorFor(value),
                            ),
                          ),
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
