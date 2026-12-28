import 'dart:math';

import 'package:flutter/scheduler.dart';
import 'package:material_ui/material_ui.dart';

import '../game/skins.dart';
import '../game/zap_game.dart';
import '../theme.dart';
import 'board_controller.dart';
import 'zap_painter.dart';

/// The playing field: drag down to aim, let go to fire.
class ZapBoard extends StatefulWidget {
  const ZapBoard({
    super.key,
    required this.controller,
    required this.skin,
    required this.onFire,
  });

  final BoardController controller;
  final BallSkin skin;

  /// Called right after a volley has left.
  final VoidCallback onFire;

  @override
  State<ZapBoard> createState() => _ZapBoardState();
}

class _ZapBoardState extends State<ZapBoard>
    with SingleTickerProviderStateMixin {
  late final Ticker _ticker = createTicker(_tick);
  final _cache = LabelCache();
  Duration _last = Duration.zero;
  Offset? _from;

  @override
  void initState() {
    super.initState();
    widget.controller.onWake = _wake;
  }

  void _wake() {
    if (_ticker.isActive) return;
    _last = Duration.zero;
    _ticker.start();
  }

  void _tick(Duration now) {
    final dt = (now - _last).inMicroseconds / 1e6;
    _last = now;
    final busy = widget.controller.advance(dt);
    // Nothing moves while the player thinks, so nothing should draw.
    if (!busy && mounted) _ticker.stop();
  }

  void _drag(Offset at) {
    final from = _from;
    if (from == null) return;
    final d = at - from;
    // Like a slingshot: pull back, balls go the other way.
    final far = d.dy > 10 && d.distance > 18;
    widget.controller.aimAt(far ? atan2(d.dy, -d.dx) : null);
  }

  void _release() {
    _from = null;
    if (widget.controller.fire()) widget.onFire();
  }

  void _cancel() {
    _from = null;
    widget.controller.aimAt(null);
  }

  @override
  void dispose() {
    widget.controller.onWake = null;
    _ticker.dispose();
    _cache.clear();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Center(
      child: AspectRatio(
        aspectRatio: ZapGame.width / ZapGame.height,
        child: GestureDetector(
          behavior: HitTestBehavior.opaque,
          onPanDown: (d) => _from = d.localPosition,
          onPanUpdate: (d) => _drag(d.localPosition),
          onPanEnd: (_) => _release(),
          onPanCancel: _cancel,
          child: DecoratedBox(
            position: DecorationPosition.foreground,
            decoration: BoxDecoration(
              borderRadius: BorderRadius.circular(14),
              border: Border.all(
                color: Neon.indigo,
                width: 3,
                strokeAlign: BorderSide.strokeAlignOutside,
              ),
            ),
            child: ClipRRect(
              borderRadius: BorderRadius.circular(14),
              child: RepaintBoundary(
                child: CustomPaint(
                  painter: const WellPainter(),
                  child: RepaintBoundary(
                    child: CustomPaint(
                      size: Size.infinite,
                      painter: ZapPainter(
                        widget.controller,
                        widget.skin,
                        _cache,
                      ),
                    ),
                  ),
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}
