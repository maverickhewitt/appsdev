import 'dart:math';

import 'package:flutter/foundation.dart';

import '../game/zap_game.dart';
import '../services/feedback.dart';

/// A laser beam that is fading out.
class Beam {
  Beam(this.isRow, this.index);
  final bool isRow;
  final int index;
  double life = 1;
}

/// "+1" or a gem floating up from a pickup.
class Popup {
  Popup(this.x, this.y, {required this.isGem});
  final double x, y;
  final bool isGem;
  double life = 1;
}

/// Runs a [ZapGame] in real time and keeps the short-lived effects around it.
/// Notifies once per frame, which repaints the board without rebuilding it.
class BoardController extends ChangeNotifier {
  BoardController(this._game) {
    _game.recordEvents = true;
  }

  ZapGame _game;
  ZapGame get game => _game;
  set game(ZapGame g) {
    _game = g..recordEvents = true;
    _acc = 0;
    _after = slide = 0;
    aim = null;
    path = const [];
    _game.events.clear();
    beams.clear();
    popups.clear();
    flash.fillRange(0, flash.length, 0);
    sparkLife.fillRange(0, sparkLife.length, 0);
    wake();
  }

  bool fast = false;

  bool _paused = false;
  set paused(bool v) {
    _paused = v;
    if (!v) wake();
  }

  /// Called when a volley is over and the board is final (time to save).
  VoidCallback? onVolleyEnd;

  /// Called after the closing animation (time for dialogs).
  VoidCallback? onSettled;

  /// Set by the board widget: starts its ticker.
  VoidCallback? onWake;

  /// Current aim angle while the player drags, and its preview.
  double? aim;
  List<Point<double>> path = const [];

  /// 1 to 0 while the rows move down after a volley.
  double slide = 0;
  double _after = 0;
  double _acc = 0;

  /// Part of a physics step that has passed, for smooth drawing.
  double get blend => _acc / ZapGame.stepSeconds;

  /// How strongly each cell still flashes from its last hit.
  final flash = Float32List(ZapGame.cols * ZapGame.rows);
  final beams = <Beam>[];
  final popups = <Popup>[];

  static const sparkCount = 260;
  final sparkX = Float32List(sparkCount), sparkY = Float32List(sparkCount);
  final sparkVx = Float32List(sparkCount), sparkVy = Float32List(sparkCount);
  final sparkLife = Float32List(sparkCount);

  /// Brick number the spark came from; picks its color.
  final sparkHp = Int32List(sparkCount);
  int _nextSpark = 0;
  final _rng = Random(7);
  double _clock = 0, _lastTick = -1, _lastPop = -1;
  bool _disposed = false;

  bool get canAim => _game.phase == Phase.aiming && _after <= 0 && !_paused;

  void wake() {
    onWake?.call();
    notifyListeners();
  }

  void aimAt(double? angle) {
    if (!canAim) return;
    if (angle == null) {
      aim = null;
      path = const [];
    } else {
      final a = ZapGame.clampAim(angle);
      if (a == aim) return;
      aim = a;
      path = _game.trace(a);
    }
    notifyListeners();
  }

  /// Fires at the current aim. Returns false if there is none.
  bool fire() {
    final a = aim;
    if (a == null || !canAim) return false;
    aim = null;
    path = const [];
    _game.launch(a);
    _acc = 0;
    Fx.play(Sfx.whoosh, volume: 0.5);
    Fx.light();
    wake();
    return true;
  }

  void recall() {
    if (_game.phase != Phase.volley) return;
    _game.recall();
    Fx.play(Sfx.slide, volume: 0.5);
    wake();
  }

  /// Shows the effects of a second chance that was just used.
  void showCleared() {
    _drain();
    Fx.play(Sfx.clear);
    Fx.heavy();
    wake();
  }

  /// Moves time on by [dt] seconds. Returns false when nothing moves anymore.
  bool advance(double dt) {
    if (_paused) return false;
    dt = min(dt, 0.05);
    _clock += dt;
    if (_game.phase == Phase.volley) {
      _acc += dt * (fast ? 2 : 1);
      while (_acc >= ZapGame.stepSeconds && _game.phase == Phase.volley) {
        _acc -= ZapGame.stepSeconds;
        _game.step();
      }
      if (_game.events.isNotEmpty) _drain();
      if (_game.phase != Phase.volley) {
        _acc = 0;
        flash.fillRange(0, flash.length, 0);
        final won = _game.phase == Phase.won;
        slide = won ? 0 : 1;
        _after = won ? 0.7 : 0.28;
        onVolleyEnd?.call();
      }
    } else if (_after > 0) {
      _after -= dt;
      slide = _game.phase == Phase.won ? 0 : max(0, _after / 0.28);
      if (_after <= 0) {
        slide = 0;
        onSettled?.call();
        // The callback may have closed the screen or started a new run.
        if (_disposed) return false;
      }
    }
    final busy = _fade(dt) || _after > 0 || _game.phase == Phase.volley;
    notifyListeners();
    return busy;
  }

  bool _fade(double dt) {
    var busy = false;
    for (var i = 0; i < flash.length; i++) {
      if (flash[i] <= 0) continue;
      flash[i] = max(0, flash[i] - dt * 9);
      busy = true;
    }
    for (final b in beams) {
      b.life -= dt * 4;
    }
    beams.removeWhere((b) => b.life <= 0);
    for (final p in popups) {
      p.life -= dt * 1.6;
    }
    popups.removeWhere((p) => p.life <= 0);
    for (var i = 0; i < sparkCount; i++) {
      if (sparkLife[i] <= 0) continue;
      sparkLife[i] = max(0, sparkLife[i] - dt * 2.2);
      sparkVy[i] += dt * 14;
      sparkX[i] += sparkVx[i] * dt;
      sparkY[i] += sparkVy[i] * dt;
      busy = true;
    }
    return busy || beams.isNotEmpty || popups.isNotEmpty;
  }

  void _drain() {
    var hits = false, breaks = false, pickups = false, laser = false;
    for (final e in _game.events) {
      final cell = e.row * ZapGame.cols + e.col;
      switch (e.kind) {
        case ZapEventKind.hit:
          flash[cell] = 1;
          hits = true;
        case ZapEventKind.broke:
          breaks = true;
          _burst(e.col + 0.5, e.row + 0.5, e.value);
        case ZapEventKind.plusBall || ZapEventKind.gem:
          pickups = true;
          popups.add(
            Popup(e.col + 0.5, e.row + 0.5, isGem: e.kind == ZapEventKind.gem),
          );
        case ZapEventKind.laserRow || ZapEventKind.laserCol:
          laser = true;
          final isRow = e.kind == ZapEventKind.laserRow;
          final index = isRow ? e.row : e.col;
          final old = beams
              .where((b) => b.isRow == isRow && b.index == index)
              .firstOrNull;
          if (old == null) {
            beams.add(Beam(isRow, index));
          } else {
            old.life = 1;
          }
      }
    }
    _game.events.clear();
    // Hundreds of hits per second would turn into noise.
    if (pickups) {
      Fx.play(Sfx.bonus, volume: 0.6);
      Fx.light();
    }
    if ((breaks || laser) && _clock - _lastPop > 0.09) {
      _lastPop = _clock;
      Fx.play(Sfx.pop, volume: 0.6);
      if (breaks) Fx.light();
    } else if (hits && _clock - _lastTick > 0.07) {
      _lastTick = _clock;
      Fx.play(Sfx.tick, volume: 0.35);
    }
  }

  void _burst(double x, double y, int hp) {
    for (var n = 0; n < 9; n++) {
      final i = _nextSpark;
      _nextSpark = (_nextSpark + 1) % sparkCount;
      final a = _rng.nextDouble() * 2 * pi, v = 1.5 + _rng.nextDouble() * 4;
      sparkX[i] = x + cos(a) * 0.25;
      sparkY[i] = y + sin(a) * 0.25;
      sparkVx[i] = cos(a) * v;
      sparkVy[i] = sin(a) * v - 2;
      sparkLife[i] = 0.7 + _rng.nextDouble() * 0.3;
      sparkHp[i] = hp;
    }
  }

  @override
  void dispose() {
    _disposed = true;
    super.dispose();
  }
}
