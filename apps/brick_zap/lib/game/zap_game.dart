import 'dart:math';
import 'dart:typed_data';

import 'stage.dart';

/// What a board cell holds.
enum Cell { empty, brick, plusBall, laserRow, laserCol, gem }

enum Phase { aiming, volley, won, lost }

enum ZapEventKind { hit, broke, plusBall, laserRow, laserCol, gem }

/// Something the screen may want to show or play. [value] is the brick number
/// before a [ZapEventKind.broke] hit.
class ZapEvent {
  const ZapEvent(this.kind, this.col, this.row, [this.value = 0]);
  final ZapEventKind kind;
  final int col, row, value;
}

abstract final class BallState {
  static const waiting = 0, flying = 1, rolling = 2, home = 3;
}

/// Rules and physics of one run. One unit = one brick; y points down.
///
/// Every step has the same length and every contact is solved exactly, so the
/// same shot on the same board always ends the same way. That is what makes
/// the aiming preview and the stage proofs trustworthy.
class ZapGame {
  ZapGame._({
    required this.stage,
    required this.seed,
    required this.balls,
    this.boosted = false,
    this.secondChanceUsed = false,
  });

  factory ZapGame.classic({required int seed, int balls = classicBalls}) {
    final g = ZapGame._(stage: null, seed: seed, balls: balls);
    for (var i = 0; i < 3; i++) {
      g._shiftDown();
      g._setRow(1, classicRow(seed, i - 1));
    }
    return g;
  }

  factory ZapGame.stage(Stage stage) {
    final g = ZapGame._(stage: stage, seed: 0, balls: stage.balls);
    final shown = min(stage.rows.length, stageRowsShown);
    g._queueLeft = stage.rows.length - shown;
    for (var r = 0; r < shown; r++) {
      g._setRow(1 + r, stage.rows[g._queueLeft + r]);
    }
    return g;
  }

  static const cols = 7, rows = 10;

  /// Bricks that reach this row end the run. Balls are fired from it.
  static const dangerRow = 9;
  static const stageRowsShown = 5;
  static const classicBalls = 3;
  static const boostBalls = 10;

  static const width = 7.0, height = 10.0;
  static const ballRadius = 0.14;
  static const floorY = height - ballRadius;
  static const pickupReach = 0.25 + ballRadius;
  static const speed = 14.0;
  static const stepSeconds = 1 / 120;
  static const _stepLength = speed * stepSeconds;

  /// Smallest vertical share of the direction; stops endless sideways bounces.
  static const minSlope = 0.12;
  static const minAim = 10 * pi / 180;

  /// Balls still out after this long are called back.
  static const maxVolleySteps = 90 * 120;

  final Stage? stage;
  final int seed;

  /// Balls fired per volley.
  int balls;
  bool boosted;
  bool secondChanceUsed;

  /// Current volley number, from 1.
  int round = 1;

  /// Classic-mode score: volleys played.
  int get score => round - 1;
  double launchX = width / 2;
  Phase phase = Phase.aiming;

  final kinds = Uint8List(cols * rows);
  final hp = Int32List(cols * rows);
  final _used = Uint8List(cols * rows);
  int _queueLeft = 0;

  // Volley state.
  Float64List x = Float64List(0), y = Float64List(0);
  Float64List prevX = Float64List(0), prevY = Float64List(0);
  Float64List vx = Float64List(0), vy = Float64List(0);
  Uint8List state = Uint8List(0);
  Int16List _inside = Int16List(0);
  double _aimX = 0, _aimY = -1;
  double _nextX = width / 2;
  bool _someoneLanded = false;
  int _fired = 0, _stepNo = 0, _homeCount = 0;
  int gainedBalls = 0;

  /// Gems picked up and not yet taken by [takeGems].
  int gems = 0;

  /// Contacts with bricks by ball 0; used by [trace].
  int _leadHits = 0;
  bool recordEvents = false;
  final events = <ZapEvent>[];

  bool get isClassic => stage == null;
  int get ballCount => x.length;
  int get waitingBalls => phase == Phase.volley ? x.length - _fired : balls;
  int get volleySteps => _stepNo;
  bool get canBoost => !boosted && round == 1 && phase == Phase.aiming;
  bool get canSecondChance => phase == Phase.lost && !secondChanceUsed;

  /// Rows of a stage that have not entered the board yet.
  int get rowsToCome => _queueLeft;

  /// Where the balls of this volley gather, and the next one starts.
  double get homeX => _nextX;
  bool get aimsRight => _aimX > 0;
  bool get someoneLanded => _someoneLanded;

  Cell cellAt(int col, int row) => Cell.values[kinds[row * cols + col]];
  int hpAt(int col, int row) => hp[row * cols + col];

  int get bricksOnBoard {
    var n = 0;
    for (final k in kinds) {
      if (k == Cell.brick.index) n++;
    }
    return n;
  }

  int get bricksLeft {
    var n = bricksOnBoard;
    for (var r = 0; r < _queueLeft; r++) {
      n += stage!.rows[r].where((v) => v > 0).length;
    }
    return n;
  }

  /// Lowest row with a brick, or 0.
  int get lowestBrickRow {
    for (var i = kinds.length - 1; i >= 0; i--) {
      if (kinds[i] == Cell.brick.index) return i ~/ cols;
    }
    return 0;
  }

  int takeGems() {
    final g = gems;
    gems = 0;
    return g;
  }

  // ---------------------------------------------------------------- rows

  /// Rows use the [Stage] cell code: a positive number is a brick.
  void _setRow(int row, List<int> cells) {
    for (var c = 0; c < cols; c++) {
      final i = row * cols + c, v = cells[c];
      kinds[i] = v > 0 ? Cell.brick.index : -v;
      hp[i] = v > 0 ? v : 0;
    }
  }

  void _shiftDown() {
    kinds.setRange(cols, kinds.length, Uint8List.fromList(kinds));
    hp.setRange(cols, hp.length, Int32List.fromList(hp));
    kinds.fillRange(0, cols, 0);
    hp.fillRange(0, cols, 0);
  }

  /// The row that enters in classic mode when volley [round] ends. Depends
  /// only on the run's seed, so a resumed run continues the same way.
  static List<int> classicRow(int seed, int round) {
    final rng = Random(seed * 7919 + round * 104729);
    final n = max(1, round + 1);
    final order = [for (var c = 0; c < cols; c++) c]..shuffle(rng);
    final row = List.filled(cols, 0);
    row[order[0]] = -Cell.plusBall.index;
    // Balls keep pace with the numbers, so fuller rows and more double
    // bricks are what ends a run sooner or later.
    final bricks = min(
      6,
      2 + rng.nextInt(3) + rng.nextInt(1 + min(3, n ~/ 12)),
    );
    final doubles = min(40, 10 + n ~/ 2);
    for (var i = 1; i <= bricks; i++) {
      final roll = rng.nextInt(100);
      row[order[i]] = roll < doubles
          ? n * 2
          : roll < doubles + 30
          ? (n + 1) ~/ 2
          : n;
    }
    final extra = rng.nextInt(100);
    if (bricks == 6) return row;
    if (extra < 30) {
      row[order[6]] = -Cell.gem.index;
    } else if (extra < 48 && n > 4) {
      row[order[6]] = -(rng.nextBool() ? Cell.laserRow : Cell.laserCol).index;
    }
    return row;
  }

  // -------------------------------------------------------------- volley

  /// Clamps an angle (0 = right, pi/2 = straight up) to what may be fired.
  static double clampAim(double angle) => angle.clamp(minAim, pi - minAim);

  void launch(double angle) => _launch(angle, balls);

  void _launch(double angle, int count) {
    if (phase != Phase.aiming) return;
    final a = clampAim(angle);
    _aimX = cos(a);
    _aimY = -sin(a);
    x = Float64List(count)..fillRange(0, count, launchX);
    y = Float64List(count)..fillRange(0, count, floorY);
    prevX = Float64List.fromList(x);
    prevY = Float64List.fromList(y);
    vx = Float64List(count);
    vy = Float64List(count);
    state = Uint8List(count);
    _inside = Int16List(count)..fillRange(0, count, -1);
    _nextX = launchX;
    _someoneLanded = false;
    _fired = _stepNo = _homeCount = gainedBalls = _leadHits = 0;
    phase = Phase.volley;
  }

  /// Steps between two balls; big volleys leave faster.
  int get _fireGap => x.length > 80
      ? 4
      : x.length > 40
      ? 5
      : 8;

  /// Advances the volley by [stepSeconds].
  void step() {
    if (phase != Phase.volley) return;
    if (_fired < x.length && _stepNo % _fireGap == 0) {
      final i = _fired++;
      vx[i] = _aimX;
      vy[i] = _aimY;
      state[i] = BallState.flying;
    }
    _stepNo++;
    for (var i = 0; i < _fired; i++) {
      final s = state[i];
      if (s == BallState.home) continue;
      prevX[i] = x[i];
      prevY[i] = y[i];
      if (s == BallState.flying) {
        _fly(i);
      } else {
        _roll(i);
      }
    }
    if (_stepNo >= maxVolleySteps || (!isClassic && bricksLeft == 0)) recall();
    if (_homeCount == x.length) _endVolley();
  }

  /// Calls every ball back; balls not fired yet stay home.
  void recall() {
    if (phase != Phase.volley) return;
    for (var i = _fired; i < x.length; i++) {
      state[i] = BallState.home;
      _homeCount++;
    }
    _fired = x.length;
    for (var i = 0; i < x.length; i++) {
      if (state[i] == BallState.flying) state[i] = BallState.rolling;
    }
  }

  /// Runs the whole volley at once (bot and tests).
  void finishVolley() {
    while (phase == Phase.volley) {
      step();
    }
  }

  void _roll(int i) {
    final dx = _nextX - x[i], dy = floorY - y[i];
    final d = sqrt(dx * dx + dy * dy);
    const reach = _stepLength * 1.8;
    if (d <= reach) {
      x[i] = _nextX;
      y[i] = floorY;
      state[i] = BallState.home;
      _homeCount++;
    } else {
      x[i] += dx / d * reach;
      y[i] += dy / d * reach;
    }
  }

  // Result of the last _sweepCell/_findContact call.
  double _t = 0, _nx = 0, _ny = 0;
  int _hitCell = -1;

  void _fly(int i) {
    var left = _stepLength;
    // More than a few contacts in one step only happens deep in a corner; the
    // rest of the step is dropped there and the ball leaves on the next one.
    for (var n = 0; n < 6 && left > 1e-12; n++) {
      final px = x[i], py = y[i];
      final dx = vx[i], dy = vy[i];
      _findContact(px, py, dx, dy, left);
      final t = _t;
      x[i] = px + dx * t;
      y[i] = py + dy * t;
      _touchPickups(i, px, py);
      left -= t;
      if (_hitCell == -1) return;
      if (_hitCell == -3) {
        y[i] = floorY;
        if (!_someoneLanded) {
          _someoneLanded = true;
          _nextX = x[i].clamp(0.3, width - 0.3);
        }
        state[i] = BallState.rolling;
        return;
      }
      _bounce(i, _nx, _ny);
      if (_hitCell >= 0) {
        if (i == 0) _leadHits++;
        _damage(_hitCell);
      }
    }
  }

  void _bounce(int i, double nx, double ny) {
    final dot = vx[i] * nx + vy[i] * ny;
    var dx = vx[i] - 2 * dot * nx, dy = vy[i] - 2 * dot * ny;
    final len = sqrt(dx * dx + dy * dy);
    dx /= len;
    dy /= len;
    if (dy.abs() < minSlope) {
      // Tilt flat paths, downwards when in doubt, so balls always come home;
      // but never back into the surface that was just hit.
      final flat = (dx < 0 ? -1 : 1) * sqrt(1 - minSlope * minSlope);
      final tilt = dy < -1e-9 ? -minSlope : minSlope;
      if (flat * nx + tilt * ny >= 0) {
        dx = flat;
        dy = tilt;
      } else if (flat * nx - tilt * ny >= 0) {
        dx = flat;
        dy = -tilt;
      }
    }
    vx[i] = dx;
    vy[i] = dy;
  }

  /// First contact of a ball moving from (px,py) along (dx,dy) within [reach].
  /// Sets _t, the normal and _hitCell (-1 none, -2 wall, -3 floor).
  void _findContact(double px, double py, double dx, double dy, double reach) {
    const r = ballRadius;
    _t = reach;
    _hitCell = -1;
    final ex = px + dx * reach, ey = py + dy * reach;
    if (ex < r && dx < 0) _wall((r - px) / dx, 1, 0, -2);
    if (ex > width - r && dx > 0) _wall((width - r - px) / dx, -1, 0, -2);
    if (ey < r && dy < 0) _wall((r - py) / dy, 0, 1, -2);
    if (ey > floorY && dy > 0) _wall((floorY - py) / dy, 0, -1, -3);
    final c0 = max(0, (min(px, ex) - r - 1e-6).floor());
    final c1 = min(cols - 1, (max(px, ex) + r + 1e-6).floor());
    final r0 = max(0, (min(py, ey) - r - 1e-6).floor());
    final r1 = min(rows - 1, (max(py, ey) + r + 1e-6).floor());
    for (var row = r0; row <= r1; row++) {
      for (var c = c0; c <= c1; c++) {
        final i = row * cols + c;
        if (kinds[i] == 1) _sweepCell(i, c, row, px, py, dx, dy);
      }
    }
  }

  void _wall(double t, double nx, double ny, int code) {
    final at = t < 0 ? 0.0 : t;
    if (at < _t) {
      _t = at;
      _nx = nx;
      _ny = ny;
      _hitCell = code;
    }
  }

  /// Swept circle against the unit box at ([c],[row]): faces, then corners.
  void _sweepCell(
    int cell,
    int c,
    int row,
    double px,
    double py,
    double dx,
    double dy,
  ) {
    const r = ballRadius, eps = -1e-7;
    final x0 = c.toDouble(), y0 = row.toDouble();
    final x1 = x0 + 1, y1 = y0 + 1;
    if (dx != 0) {
      final t = ((dx > 0 ? x0 - r : x1 + r) - px) / dx;
      if (t >= eps && t < _t) {
        final at = py + dy * t;
        if (at >= y0 && at <= y1) _wall(t, dx > 0 ? -1 : 1, 0, cell);
      }
    }
    if (dy != 0) {
      final t = ((dy > 0 ? y0 - r : y1 + r) - py) / dy;
      if (t >= eps && t < _t) {
        final at = px + dx * t;
        if (at >= x0 && at <= x1) _wall(t, 0, dy > 0 ? -1 : 1, cell);
      }
    }
    for (var k = 0; k < 4; k++) {
      final cx = k & 1 == 0 ? x0 : x1, cy = k & 2 == 0 ? y0 : y1;
      final ox = px - cx, oy = py - cy;
      final b = ox * dx + oy * dy;
      if (b >= 0) continue; // Moving away.
      final disc = b * b - (ox * ox + oy * oy - r * r);
      if (disc <= 0) continue;
      final t = -b - sqrt(disc);
      if (t < eps || t >= _t) continue;
      final nx = (ox + dx * t) / r, ny = (oy + dy * t) / r;
      // Only the outside quarter of the circle belongs to the corner; a hit
      // elsewhere is a face hit (also on a seam between two bricks).
      if ((k & 1 == 0 ? nx < 0 : nx > 0) && (k & 2 == 0 ? ny < 0 : ny > 0)) {
        _wall(t, nx, ny, cell);
      }
    }
  }

  void _damage(int cell) {
    if (kinds[cell] != 1) return;
    final before = hp[cell]--;
    final broke = before <= 1;
    if (broke) {
      kinds[cell] = 0;
      hp[cell] = 0;
    }
    if (recordEvents) {
      _emit(broke ? ZapEventKind.broke : ZapEventKind.hit, cell, before);
    }
  }

  void _emit(ZapEventKind kind, int cell, [int value = 0]) {
    if (recordEvents) {
      events.add(ZapEvent(kind, cell % cols, cell ~/ cols, value));
    }
  }

  /// Pickups reach less than half a cell, so only the cells of the two ends of
  /// this short move can matter.
  void _touchPickups(int i, double fromX, double fromY) {
    final a = _cellOf(fromX, fromY), b = _cellOf(x[i], y[i]);
    final near = kinds[b] > 1 && _passes(b, fromX, fromY, x[i], y[i]);
    if (near) _touch(i, b);
    if (a != b && kinds[a] > 1 && _passes(a, fromX, fromY, x[i], y[i])) {
      _touch(i, a);
    }
    final inside = _inside[i];
    if (inside >= 0 && !_passes(inside, x[i], y[i], x[i], y[i])) {
      _inside[i] = -1;
    }
  }

  static int _cellOf(double px, double py) =>
      py.floor().clamp(0, rows - 1) * cols + px.floor().clamp(0, cols - 1);

  static bool _passes(int cell, double ax, double ay, double bx, double by) {
    final cx = cell % cols + 0.5, cy = cell ~/ cols + 0.5;
    final dx = bx - ax, dy = by - ay;
    final len2 = dx * dx + dy * dy;
    var t = len2 == 0 ? 0.0 : ((cx - ax) * dx + (cy - ay) * dy) / len2;
    t = t.clamp(0.0, 1.0);
    final ox = ax + dx * t - cx, oy = ay + dy * t - cy;
    return ox * ox + oy * oy < pickupReach * pickupReach;
  }

  void _touch(int i, int cell) {
    if (_inside[i] == cell) return;
    _inside[i] = cell;
    switch (Cell.values[kinds[cell]]) {
      case Cell.plusBall:
        gainedBalls++;
        kinds[cell] = 0;
        _emit(ZapEventKind.plusBall, cell);
      case Cell.gem:
        gems++;
        kinds[cell] = 0;
        _emit(ZapEventKind.gem, cell);
      case Cell.laserRow:
        _used[cell] = 1;
        _emit(ZapEventKind.laserRow, cell);
        final start = cell - cell % cols;
        for (var c = 0; c < cols; c++) {
          _damage(start + c);
        }
      case Cell.laserCol:
        _used[cell] = 1;
        _emit(ZapEventKind.laserCol, cell);
        for (var c = cell % cols; c < kinds.length; c += cols) {
          _damage(c);
        }
      case Cell.empty || Cell.brick:
        break;
    }
  }

  void _endVolley() {
    launchX = _nextX;
    balls += gainedBalls;
    for (var i = 0; i < _used.length; i++) {
      // Lasers fire for every ball of a volley, then burn out.
      if (_used[i] == 1) kinds[i] = 0;
      _used[i] = 0;
    }
    if (!isClassic && bricksLeft == 0) {
      phase = Phase.won;
      return;
    }
    _shiftDown();
    if (isClassic) {
      _setRow(1, classicRow(seed, round + 1));
    } else if (_queueLeft > 0) {
      _setRow(1, stage!.rows[--_queueLeft]);
    }
    round++;
    const last = dangerRow * cols;
    final lost = kinds.indexOf(Cell.brick.index, last) >= 0;
    if (!lost) kinds.fillRange(last, kinds.length, 0);
    phase = lost ? Phase.lost : Phase.aiming;
  }

  // ------------------------------------------------------------ rewards

  /// Reward: clears the bottom 3 rows and lets a lost run go on, once.
  bool useSecondChance() {
    if (!canSecondChance) return false;
    secondChanceUsed = true;
    const from = (dangerRow - 2) * cols;
    for (var i = from; i < kinds.length; i++) {
      if (kinds[i] == 1) _emit(ZapEventKind.broke, i, hp[i]);
      kinds[i] = 0;
      hp[i] = 0;
    }
    phase = !isClassic && bricksLeft == 0 ? Phase.won : Phase.aiming;
    return true;
  }

  /// Reward: +10 balls, only before the first volley.
  bool useBoost() {
    if (!canBoost) return false;
    boosted = true;
    balls += boostBalls;
    return true;
  }

  // ------------------------------------------------------------ preview

  /// Path of the first ball for this aim, one point per step, by playing the
  /// shot on a copy of the board. Ends at the second brick contact.
  List<Point<double>> trace(double angle, {double length = 16}) {
    final g = clone().._launch(angle, 1);
    final path = [Point(g.x[0], g.y[0])];
    final steps = (length / _stepLength).ceil();
    for (var n = 0; n < steps; n++) {
      g.step();
      if (g.phase != Phase.volley || g.state[0] != BallState.flying) break;
      path.add(Point(g.x[0], g.y[0]));
      if (g._leadHits >= 2) break;
    }
    return path;
  }

  /// Copy of the board between volleys.
  ZapGame clone() {
    final g = ZapGame._(
      stage: stage,
      seed: seed,
      balls: balls,
      boosted: boosted,
      secondChanceUsed: secondChanceUsed,
    );
    g.kinds.setAll(0, kinds);
    g.hp.setAll(0, hp);
    g._queueLeft = _queueLeft;
    g.round = round;
    g.launchX = launchX;
    g.phase = phase;
    return g;
  }

  // --------------------------------------------------------------- save

  /// Only valid between volleys.
  Map<String, Object?> toJson() => {
    'stage': stage?.number ?? 0,
    'seed': seed,
    'balls': balls,
    'round': round,
    'x': launchX,
    'queue': _queueLeft,
    'boosted': boosted,
    'second': secondChanceUsed,
    'lost': phase == Phase.lost,
    'cells': [
      for (var i = 0; i < kinds.length; i++) kinds[i] == 1 ? hp[i] : -kinds[i],
    ],
  };

  /// Null when the save is damaged or belongs to another stage list.
  static ZapGame? fromJson(Object? json, List<Stage> stages) {
    try {
      final m = json! as Map<String, Object?>;
      final number = m['stage']! as int;
      final cells = (m['cells']! as List).cast<int>();
      final balls = m['balls']! as int, round = m['round']! as int;
      final x = (m['x']! as num).toDouble();
      final queue = m['queue']! as int;
      final stage = number == 0 ? null : stages[number - 1];
      if (cells.length != cols * rows ||
          cells.any((v) => v <= -Cell.values.length) ||
          balls < 1 ||
          balls > 5000 ||
          round < 1 ||
          !(x >= ballRadius && x <= width - ballRadius) ||
          queue < 0 ||
          queue > (stage?.rows.length ?? 0)) {
        return null;
      }
      final g =
          ZapGame._(
              stage: stage,
              seed: m['seed']! as int,
              balls: balls,
              boosted: m['boosted'] == true,
              secondChanceUsed: m['second'] == true,
            )
            ..round = round
            ..launchX = x
            .._queueLeft = queue;
      for (var r = 0; r < rows; r++) {
        // Cell code -1 would read as a brick without a number.
        final row = cells.sublist(r * cols, (r + 1) * cols);
        if (row.contains(-1)) return null;
        g._setRow(r, row);
      }
      final danger = g.lowestBrickRow >= dangerRow;
      if (stage != null && g.bricksLeft == 0) return null;
      g.phase = danger ? Phase.lost : Phase.aiming;
      return g;
    } catch (_) {
      return null;
    }
  }
}
