import 'dart:math';

enum ChooserPhase { waiting, countdown, result }

class Finger {
  Finger(this.id, this.x, this.y, this.color);
  final int id;
  final int color;
  double x, y;
  bool down = true;
}

/// Everyone holds a finger down; after a quiet countdown some are chosen.
/// Any finger added or lifted restarts the countdown. Time is passed in.
class FingerChooser {
  FingerChooser({Random? rng, this.winners = 1}) : _rng = rng ?? Random();

  static const countdown = Duration(seconds: 3);
  static const maxFingers = 10;

  final Random _rng;
  int winners;
  final List<Finger> fingers = [];
  final Set<int> chosen = {};
  ChooserPhase phase = ChooserPhase.waiting;
  Duration _started = Duration.zero;

  int get fingersNeeded => winners + 1;

  void setWinners(int n, Duration now) {
    winners = n;
    if (phase != ChooserPhase.result) _restart(now);
  }

  void down(int id, double x, double y, Duration now) {
    if (phase == ChooserPhase.result) {
      // Keep showing the result until everyone has let go.
      if (fingers.any((f) => f.down)) return;
      reset();
    }
    if (fingers.length >= maxFingers || fingers.any((f) => f.id == id)) return;
    var color = 0;
    while (fingers.any((f) => f.color == color)) {
      color++;
    }
    fingers.add(Finger(id, x, y, color));
    _restart(now);
  }

  void move(int id, double x, double y) {
    for (final f in fingers) {
      if (f.id == id && f.down) {
        f
          ..x = x
          ..y = y;
      }
    }
  }

  void up(int id, Duration now) {
    if (phase == ChooserPhase.result) {
      for (final f in fingers) {
        if (f.id == id) f.down = false;
      }
      return;
    }
    final before = fingers.length;
    fingers.removeWhere((f) => f.id == id);
    if (fingers.length != before) _restart(now);
  }

  void _restart(Duration now) {
    _started = now;
    phase = fingers.length >= fingersNeeded
        ? ChooserPhase.countdown
        : ChooserPhase.waiting;
  }

  /// 0..1 through the countdown.
  double progress(Duration now) => phase != ChooserPhase.countdown
      ? 0
      : ((now - _started).inMicroseconds / countdown.inMicroseconds).clamp(
          0,
          1,
        );

  /// 3, 2, 1 while counting down.
  int secondsLeft(Duration now) =>
      max(1, (countdown.inSeconds * (1 - progress(now))).ceil());

  /// Returns true at the moment the winners are drawn.
  bool tick(Duration now) {
    if (phase != ChooserPhase.countdown || now - _started < countdown) {
      return false;
    }
    final ids = [for (final f in fingers) f.id]..shuffle(_rng);
    chosen.addAll(ids.take(winners));
    phase = ChooserPhase.result;
    return true;
  }

  void reset() {
    fingers.clear();
    chosen.clear();
    phase = ChooserPhase.waiting;
  }
}
