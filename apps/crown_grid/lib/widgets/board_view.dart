import 'package:flutter/scheduler.dart';
import 'package:material_ui/material_ui.dart';

import '../game/crown_game.dart';
import 'board_painter.dart';

/// The live board: draws [scene], animates new marks and turns touches into
/// taps and ×-painting strokes.
class BoardView extends StatefulWidget {
  const BoardView({
    super.key,
    required this.scene,
    required this.onTap,
    required this.onStrokeStart,
    required this.onStroke,
    required this.onStrokeEnd,
    this.enabled = true,
    this.solved = false,
  });

  final BoardScene scene;
  final ValueChanged<int> onTap;
  final ValueChanged<int> onStrokeStart;
  final ValueChanged<int> onStroke;
  final VoidCallback onStrokeEnd;
  final bool enabled;
  final bool solved;

  @override
  State<BoardView> createState() => _BoardViewState();
}

class _BoardViewState extends State<BoardView>
    with SingleTickerProviderStateMixin {
  late final Ticker _ticker;
  final _time = ValueNotifier<double>(0);
  final _born = <int, double>{};
  double _base = 0, _runUntil = 0;
  double? _waveStart;

  int? _pointer, _downCell, _lastCell;
  bool _painting = false;

  @override
  void initState() {
    super.initState();
    _ticker = createTicker((elapsed) {
      _time.value = _base + elapsed.inMicroseconds / 1e6;
      // Stop when nothing moves any more, to save battery.
      if (_time.value >= _runUntil) {
        _base = _time.value;
        _ticker.stop();
      }
    });
    for (final i in widget.scene.marks.keys) {
      _born[i] = -1;
    }
  }

  void _run(double seconds) {
    final until = _time.value + seconds;
    if (until > _runUntil) _runUntil = until;
    if (!_ticker.isActive) {
      _base = _time.value;
      _ticker.start();
    }
  }

  @override
  void didUpdateWidget(BoardView old) {
    super.didUpdateWidget(old);
    var changed = false;
    for (final MapEntry(key: i, value: m) in widget.scene.marks.entries) {
      if (old.scene.marks[i] != m) {
        _born[i] = _time.value;
        changed = true;
      }
    }
    if (changed) _run(BoardPainter.popTime);
    if (widget.scene.hint != null && widget.scene.hint != old.scene.hint) {
      _run(3);
    }
    if (widget.solved && !old.solved) {
      _waveStart = _time.value + 0.15;
      _run(1.4);
    }
  }

  @override
  void dispose() {
    _ticker.dispose();
    _time.dispose();
    super.dispose();
  }

  BoardGeometry get _geometry =>
      BoardGeometry(context.size!.width, widget.scene.size);

  void _down(PointerDownEvent e) {
    if (!widget.enabled || _pointer != null) return;
    _pointer = e.pointer;
    _downCell = _lastCell = _geometry.cellAt(e.localPosition);
    _painting = false;
  }

  void _move(PointerMoveEvent e) {
    if (e.pointer != _pointer || !widget.enabled) return;
    final start = _downCell;
    if (start == null) return;
    // Walk along the finger's path so quick swipes leave no gaps.
    final g = _geometry;
    final from = e.localPosition - e.localDelta;
    final steps = (e.localDelta.distance / (g.cell / 3)).ceil().clamp(1, 60);
    for (var k = 1; k <= steps; k++) {
      final cell = g.cellAt(from + e.localDelta * (k / steps));
      if (cell == null || cell == _lastCell) continue;
      if (!_painting) {
        _painting = true;
        widget.onStrokeStart(start);
      }
      _lastCell = cell;
      widget.onStroke(cell);
    }
  }

  void _up(PointerEvent e, {bool cancelled = false}) {
    if (e.pointer != _pointer) return;
    _pointer = null;
    final cell = _downCell;
    if (_painting) {
      _painting = false;
      widget.onStrokeEnd();
    } else if (!cancelled &&
        widget.enabled &&
        cell != null &&
        _geometry.cellAt(e.localPosition) == cell) {
      widget.onTap(cell);
    }
  }

  @override
  Widget build(BuildContext context) => Listener(
    behavior: HitTestBehavior.opaque,
    onPointerDown: _down,
    onPointerMove: _move,
    onPointerUp: _up,
    onPointerCancel: (e) => _up(e, cancelled: true),
    child: RepaintBoundary(
      child: CustomPaint(
        size: Size.infinite,
        painter: BoardPainter(
          widget.scene,
          time: _time,
          born: _born,
          waveStart: _waveStart,
          onCellTap: widget.enabled ? widget.onTap : null,
        ),
      ),
    ),
  );
}

/// A still board for the logo, help pages and store art.
class StillBoard extends StatelessWidget {
  const StillBoard(this.scene, {super.key});
  final BoardScene scene;

  @override
  Widget build(BuildContext context) => AspectRatio(
    aspectRatio: 1,
    child: CustomPaint(painter: BoardPainter(scene)),
  );
}

/// Marks from a small drawing: `o` crown, `x` cross, anything else empty.
Map<int, Mark> marksFrom(String drawing) => {
  for (var i = 0; i < drawing.length; i++)
    if (drawing[i] == 'o')
      i: Mark.crown
    else if (drawing[i] == 'x')
      i: Mark.cross,
};
