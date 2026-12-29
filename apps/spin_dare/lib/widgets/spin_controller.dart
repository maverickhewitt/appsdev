import 'dart:math';

import 'package:flutter/foundation.dart';
import 'package:flutter/scheduler.dart';

import '../game/spin_physics.dart';

/// Drives a wheel or bottle with [SpinMotion]. Notifies on every frame while
/// turning, so painters can use it as `repaint:`; silent at rest.
class SpinController extends ChangeNotifier {
  SpinController(TickerProvider vsync) {
    _ticker = vsync.createTicker(_onTick);
  }

  late final Ticker _ticker;
  SpinMotion? _motion;
  double _rotation = 0;
  int _pegs = 0;
  VoidCallback? _onStop;

  /// Called when at least one peg passed the pointer since the last frame.
  VoidCallback? onPeg;

  double get rotation => _rotation;
  bool get isSpinning => _motion != null;

  /// 0..1, for motion-dependent drawing.
  double speed = 0;

  /// Which way it turns (or was last turned).
  int direction = 1;

  /// Turns to [target] after [turns] full turns. Ignored while spinning.
  void spinTo(
    double target, {
    required int turns,
    int direction = 1,
    int pegs = 0,
    required VoidCallback onStop,
  }) {
    if (isSpinning) return;
    this.direction = direction;
    _pegs = pegs;
    _onStop = onStop;
    _rotation = wrap(_rotation);
    _motion = SpinMotion(
      _rotation,
      spinDistance(_rotation, target, turns, direction),
    );
    _ticker.start();
    notifyListeners();
  }

  /// Turned by a finger.
  void dragBy(double angle, {int pegs = 0}) {
    if (isSpinning || angle == 0) return;
    _pegs = pegs;
    direction = angle < 0 ? -1 : 1;
    _moveTo(_rotation + angle);
    notifyListeners();
  }

  void _moveTo(double next) {
    if (_pegs > 0) {
      final gap = tau / _pegs;
      if ((next / gap).floor() != (_rotation / gap).floor()) onPeg?.call();
    }
    _rotation = next;
  }

  void _onTick(Duration elapsed) {
    final m = _motion!;
    final t = elapsed.inMicroseconds / Duration.microsecondsPerSecond;
    _moveTo(m.angleAt(t));
    speed = min(1, m.speedAt(t) / 12);
    if (m.isDone(t)) {
      _ticker.stop();
      _motion = null;
      speed = 0;
      notifyListeners();
      final done = _onStop;
      _onStop = null;
      done?.call();
    } else {
      notifyListeners();
    }
  }

  @override
  void dispose() {
    _ticker.dispose();
    super.dispose();
  }
}
