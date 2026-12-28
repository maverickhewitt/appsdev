import 'dart:math';

const tau = 2 * pi;

/// Closed-form motion of a wheel slowed by bearing friction (constant) and
/// air drag (grows with speed): `dw/dt = -(friction + drag * w)`.
///
/// Fairness: the resting place is drawn uniformly first, then the launch speed
/// that makes the physics stop exactly there is solved. A flick decides how
/// many turns and which direction, never the winner.
class SpinMotion {
  SpinMotion(this.start, double distance)
    : direction = distance < 0 ? -1 : 1,
      launchSpeed = _speedFor(distance.abs()),
      end = start + distance;

  static const drag = 0.55;
  static const friction = 0.9;

  final double start;
  final double end;
  final int direction;

  /// Radians per second at release.
  final double launchSpeed;

  /// Seconds until the wheel stands still.
  double get duration => _stopTime(launchSpeed);

  static double _stopTime(double w) => log(1 + drag * w / friction) / drag;

  static double _travel(double w, double t) =>
      (w + friction / drag) * (1 - exp(-drag * t)) / drag - friction * t / drag;

  static double _speedFor(double distance) {
    var lo = 0.0, hi = 1.0;
    while (_travel(hi, _stopTime(hi)) < distance) {
      hi *= 2;
    }
    for (var i = 0; i < 60; i++) {
      final mid = (lo + hi) / 2;
      _travel(mid, _stopTime(mid)) < distance ? lo = mid : hi = mid;
    }
    return (lo + hi) / 2;
  }

  bool isDone(double t) => t >= duration;

  double angleAt(double t) => t <= 0
      ? start
      : isDone(t)
      ? end
      : start + direction * _travel(launchSpeed, t);

  double speedAt(double t) => isDone(t)
      ? 0
      : (launchSpeed + friction / drag) * exp(-drag * max(0, t)) -
            friction / drag;
}

/// [a] wrapped to 0..tau.
double wrap(double a) {
  final r = a % tau;
  return r >= tau ? 0 : r;
}

/// Slice under a pointer at 12 o'clock when the wheel is turned clockwise by
/// [rotation]. Slice 0 starts at 12 o'clock and slices run clockwise.
int sliceUnderPointer(double rotation, int count) =>
    min(count - 1, (wrap(-rotation) / (tau / count)).floor());

/// Rest rotation that puts the pointer [fraction] (0..1) into slice [index].
double rotationForSlice(int index, double fraction, int count) =>
    wrap(-(index + fraction) * tau / count);

/// Seat a bottle points at. Seat 0 is centered at 12 o'clock.
int seatPointedAt(double rotation, int count) {
  final w = tau / count;
  return min(count - 1, (wrap(rotation + w / 2) / w).floor());
}

/// A uniformly random place inside a uniformly random slice. Keeps a small
/// margin so the wheel never rests on a dividing line.
double fairWheelTarget(int count, Random rng) =>
    rotationForSlice(rng.nextInt(count), 0.08 + 0.84 * rng.nextDouble(), count);

double fairSeatTarget(int count, Random rng) =>
    wrap((rng.nextInt(count) + (rng.nextDouble() - 0.5) * 0.7) * tau / count);

/// Signed distance from [from] to rest angle [target] after [turns] full turns.
double spinDistance(double from, double target, int turns, int direction) =>
    direction >= 0
    ? wrap(target - from) + turns * tau
    : -(wrap(from - target) + turns * tau);

/// Pegs around the rim: always on slice borders, with extra ones between when
/// there are few slices so the clicking stays lively.
int pegCount(int slices) => slices * max(1, (12 / slices).ceil());
