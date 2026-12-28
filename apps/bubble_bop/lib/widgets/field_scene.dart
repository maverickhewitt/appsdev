import 'dart:math' as math;

import 'package:material_ui/material_ui.dart';

import '../game/bubble_game.dart';
import '../game/flight.dart';
import '../game/hex_grid.dart';
import '../services/feedback.dart';
import '../theme.dart';
import 'bubble_art.dart';

/// Repaint signal for a painter.
class Pulse extends ChangeNotifier {
  void beat() => notifyListeners();
}

enum Exit { pop, fall, rise }

/// A bubble on its way out.
class ExitBubble {
  ExitBubble(this.kind, this.x, this.y, this.exit, this.delay);
  final int kind;
  double x;
  double y;
  final Exit exit;
  double delay;
  double vx = 0;
  double vy = 0;
  double age = 0;
  bool bounced = false;

  double get scale => switch (exit) {
    Exit.pop => 1 + 3 * age,
    Exit.fall => 1,
    Exit.rise => 1 + 0.9 * math.sin(math.min(1, age / 0.9) * math.pi),
  };
}

class Particle {
  Particle(this.x, this.y, this.vx, this.vy, this.life, this.size, this.color)
    : left = life;
  double x;
  double y;
  double vx;
  double vy;
  final double life;
  double left;
  final double size;
  final Color color;
}

class Popup {
  Popup(this.label, this.x, this.y, this.life, {this.rise = 2.5});
  final CanvasLabel label;
  final double x;
  final double y;
  final double life;
  final double rise;
  double age = 0;
}

/// Moves everything on the playing field: the shot, leaving bubbles, particles
/// and popups. Lengths are in bubble radii, like in [HexGrid].
///
/// The rules live in [BubbleGame]; this only plays the shot step by step and
/// shows what it did.
class FieldScene {
  FieldScene(this.game, {required this.onLanded, required this.onSettled}) {
    enter();
  }

  /// World height; wider spare space goes to the water below.
  static const height = 29.2;
  static const waterY = 28.4;
  static const dangerY = 23.2;

  static const _stepsPerSecond = 52 / Flight.stepLength;

  BubbleGame game;
  final void Function(Landing) onLanded;

  /// Called once after the last animation of a game that has ended.
  final VoidCallback onSettled;

  /// Wakes the ticker; set by the field widget.
  VoidCallback? onWake;

  final boardPulse = Pulse();
  final fxPulse = Pulse();
  final _random = math.Random();

  // Aiming
  double? aimAngle;
  final dots = <Offset>[];
  Offset? ghost;

  // The shot in the air
  Flight? flight;
  int flightKind = Kind.empty;
  double _steps = 0;

  // Board movement
  double slide = 0;
  double _slideSpeed = 1;
  Offset bumpAt = Offset.zero;
  Offset bumpFrom = Offset.zero;
  double bump = 0;

  // Launcher movement, 0 to 1
  double reload = 1;
  double swapped = 1;

  final exits = <ExitBubble>[];
  final particles = <Particle>[];
  final popups = <Popup>[];
  double _endWait = 0;
  bool _ending = false;

  /// Nothing is happening that a tap could disturb.
  bool get canFire =>
      flight == null && slide == 0 && game.status == GameStatus.playing;

  bool get isMoving =>
      flight != null ||
      slide > 0 ||
      bump > 0 ||
      reload < 1 ||
      swapped < 1 ||
      _ending ||
      exits.isNotEmpty ||
      particles.isNotEmpty ||
      popups.isNotEmpty;

  /// Shows a new or restored game.
  void start(BubbleGame next) {
    game = next;
    flight = null;
    _ending = false;
    exits.clear();
    particles.clear();
    _clearPopups();
    cancelAim();
    enter();
  }

  /// The board slides in from above.
  void enter() {
    slide = 14 * HexGrid.rowHeight;
    _slideSpeed = slide / 0.5;
    reload = 0;
    if (game.status != GameStatus.playing) _end();
    boardPulse.beat();
    _wake();
  }

  void announce(String text) =>
      _say(text, 11, 14, 2, const Color(0xFFFFE27A), 1.6);

  void _wake() {
    fxPulse.beat();
    onWake?.call();
  }

  // ----------------------------------------------------------------- Input

  /// Points the launcher at [target]; too low a target takes the aim away.
  void aimAt(Offset target) {
    if (!canFire || target.dy > Flight.launcherY - 0.8) {
      cancelAim();
      return;
    }
    final angle = Flight.clampAngle(
      math.atan2(Flight.launcherY - target.dy, target.dx - Flight.launcherX),
    );
    if (angle == aimAngle) return;
    aimAngle = angle;
    dots.clear();
    final path = game.aim(angle);
    for (var i = 1; !path.step(); i++) {
      if (i >= 10 && i % 5 == 0) dots.add(Offset(path.x, path.y));
    }
    ghost = Offset(game.grid.x(path.landing!), game.grid.y(path.landing!));
    fxPulse.beat();
  }

  void cancelAim() {
    if (aimAngle == null) return;
    aimAngle = null;
    dots.clear();
    ghost = null;
    fxPulse.beat();
  }

  /// Shoots along the aim line. Returns false if there is nothing to shoot.
  bool fire() {
    final angle = aimAngle;
    cancelAim();
    if (angle == null || !canFire) return false;
    flight = game.aim(angle);
    flightKind = game.loaded;
    _steps = 0;
    reload = 0;
    Fx.play(Sfx.whoosh, volume: 0.5);
    Fx.light();
    _wake();
    return true;
  }

  bool swap() {
    if (!canFire || !game.swap()) return false;
    cancelAim();
    swapped = 0;
    Fx.play(Sfx.slide, volume: 0.6);
    Fx.light();
    _wake();
    return true;
  }

  // --------------------------------------------------------------- Movement

  /// Moves everything by [dt] seconds. Returns false once all is still.
  bool tick(double dt) {
    var boardMoved = false;
    if (slide > 0) {
      slide = math.max(0, slide - _slideSpeed * dt);
      boardMoved = true;
    }
    if (bump > 0) {
      bump = math.max(0, bump - dt / 0.22);
      boardMoved = true;
    }
    reload = math.min(1, reload + dt / 0.18);
    swapped = math.min(1, swapped + dt / 0.18);
    if (flight != null) {
      _steps += dt * _stepsPerSecond;
      _fly();
    }
    _moveExits(dt);
    for (final p in particles) {
      p.left -= dt;
      p.vy += 26 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
    particles.removeWhere((p) => p.left <= 0);
    for (final p in popups) {
      p.age += dt;
    }
    popups.removeWhere((p) {
      if (p.age < p.life) return false;
      p.label.dispose();
      return true;
    });
    if (_ending) {
      _endWait -= dt;
      if (_endWait <= 0 && exits.isEmpty) {
        _ending = false;
        onSettled();
      }
    }
    if (boardMoved) boardPulse.beat();
    fxPulse.beat();
    return isMoving;
  }

  void _fly() {
    final shot = flight!;
    while (_steps >= 1 && !shot.done) {
      _steps--;
      shot.step();
    }
    if (!shot.done) return;
    flight = null;
    _land(shot);
  }

  void _land(Flight shot) {
    final result = game.land(shot);
    if (result.stayed) {
      // New rows have already pushed the board down by now.
      final down = Offset(0, result.newRows * HexGrid.rowHeight);
      bumpAt = Offset(result.x, result.y) + down;
      bumpFrom = Offset(shot.x, shot.y) + down;
      bump = 1;
      Fx.play(Sfx.place, volume: 0.6);
      Fx.light();
    }
    if (result.newRows > 0) {
      slide = result.newRows * HexGrid.rowHeight;
      _slideSpeed = slide / 0.3;
    }
    _showExits(result);
    if (game.status != GameStatus.playing) _end();
    boardPulse.beat();
    onLanded(result);
  }

  void _showExits(Landing result) {
    double reach(Gone g) =>
        math.sqrt(math.pow(g.x - result.x, 2) + math.pow(g.y - result.y, 2));

    var last = 0.0;
    for (final g in result.popped) {
      final delay = reach(g) * 0.022;
      last = math.max(last, delay);
      exits.add(
        ExitBubble(
          g.kind,
          g.x,
          g.y,
          g.kind == Kind.star ? Exit.rise : Exit.pop,
          delay,
        ),
      );
    }
    for (final g in [...result.dropped, ...result.leftovers]) {
      final rise = g.kind == Kind.star;
      exits.add(
        ExitBubble(
            g.kind,
            g.x,
            g.y,
            rise ? Exit.rise : Exit.fall,
            last + 0.06 + _random.nextDouble() * 0.12,
          )
          ..vx = (_random.nextDouble() - 0.5) * 7
          ..vy = -_random.nextDouble() * 6,
      );
    }
    if (result.kind == Kind.fireball) {
      _burst(result.x, result.y, const Color(0xFFFF8A2B), 26, 16);
      _burst(result.x, result.y, const Color(0xFFFFE27A), 14, 11);
    } else if (result.kind == Kind.rainbow) {
      for (final c in bubbleColors) {
        _burst(result.x, result.y, c, 4, 12);
      }
    }

    if (result.popped.isEmpty) return;
    Fx.play(Sfx.pop);
    result.popped.length + result.dropped.length >= 8
        ? Fx.heavy()
        : Fx.medium();
    if (result.dropped.length >= 3) Fx.play(Sfx.clear, volume: 0.6);
    if (result.starsFreed > 0) Fx.play(Sfx.bonus);
    _say(
      '+${result.points}',
      result.x,
      result.y,
      result.points >= 400 ? 1.9 : 1.4,
      Colors.white,
      1,
    );
    final praise = result.boardCleared && game.isEndless
        ? 'All clear!'
        : result.dropped.length >= 12
        ? 'Mega cascade!'
        : result.dropped.length >= 5
        ? 'Cascade!'
        : result.popped.length >= 7
        ? 'Super pop!'
        : game.combo >= 3
        ? 'Combo x${game.combo}!'
        : null;
    if (praise != null) {
      // Clear of the points shown where the shot landed.
      final y = result.y < 14 ? 19.5 : result.y - 6;
      _say(praise, 11, y, 2.3, const Color(0xFFFFE27A), 1.1);
    }
  }

  void _moveExits(double dt) {
    exits.removeWhere((e) {
      if (e.delay > 0) {
        e.delay -= dt;
        return false;
      }
      e.age += dt;
      switch (e.exit) {
        case Exit.pop:
          if (e.age < 0.09) return false;
          _burst(e.x, e.y, BubbleArt.colorOf(e.kind), 6, 9);
          return true;
        case Exit.rise:
          e.y -= 5 * dt;
          if (e.age < 0.9) return false;
          _burst(e.x, e.y, const Color(0xFFFFE27A), 12, 9);
          return true;
        case Exit.fall:
          e.vy += 62 * dt;
          e.x += e.vx * dt;
          e.y += e.vy * dt;
          if (e.x < 1 || e.x > HexGrid.width - 1) {
            e.x = e.x.clamp(1, HexGrid.width - 1).toDouble();
            e.vx = -e.vx;
          }
          if (e.y < waterY) return false;
          _burst(e.x, waterY, BubbleArt.colorOf(e.kind), 3, 8);
          _burst(e.x, waterY, Colors.white, 2, 8);
          return true;
      }
    });
  }

  void _burst(double x, double y, Color color, int count, double speed) {
    // Enough for the biggest cascade without ever flooding a slow phone.
    for (var i = 0; i < count && particles.length < 260; i++) {
      final a = _random.nextDouble() * 2 * math.pi;
      final v = speed * (0.4 + _random.nextDouble() * 0.6);
      particles.add(
        Particle(
          x,
          y,
          math.cos(a) * v,
          math.sin(a) * v - 4,
          0.35 + _random.nextDouble() * 0.3,
          0.14 + _random.nextDouble() * 0.2,
          color,
        ),
      );
    }
  }

  void _say(
    String text,
    double x,
    double y,
    double size,
    Color color,
    double life,
  ) => popups.add(Popup(CanvasLabel(text, size * 16, color), x, y, life));

  void _end() {
    _ending = true;
    _endWait = game.status == GameStatus.won ? 1.1 : 0.5;
    if (game.status != GameStatus.won) return;
    for (var i = 0; i < 12; i++) {
      final color = bubbleColors[i % bubbleColors.length];
      _burst(2 + i * 1.64, 9 + _random.nextDouble() * 6, color, 8, 15);
    }
  }

  void _clearPopups() {
    for (final p in popups) {
      p.label.dispose();
    }
    popups.clear();
  }

  void dispose() {
    onWake = null;
    _clearPopups();
    boardPulse.dispose();
    fxPulse.dispose();
  }
}
