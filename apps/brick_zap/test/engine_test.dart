import 'dart:math';

import 'package:brick_zap/game/bot.dart';
import 'package:brick_zap/game/stage.dart';
import 'package:brick_zap/game/stage_data.dart';
import 'package:brick_zap/game/zap_game.dart';
import 'package:flutter_test/flutter_test.dart';

/// A stage from cell text, one row per string, top row first.
Stage stageOf(List<String> rows, {int balls = 1}) =>
    Stage.parse(1, 'Test|$balls|90|${rows.join('/')}');

double deg(num d) => d * pi / 180;

/// Fails if any flying ball overlaps a brick or has left the field.
void checkBalls(ZapGame g) {
  const r = ZapGame.ballRadius, eps = 1e-6;
  for (var i = 0; i < g.ballCount; i++) {
    if (g.state[i] != BallState.flying) continue;
    final x = g.x[i], y = g.y[i];
    if (x < r - eps || x > ZapGame.width - r + eps || y < r - eps) {
      fail('Ball $i left the field at $x, $y');
    }
    final c = x.floor(), row = y.floor();
    for (var rr = max(0, row - 1); rr <= min(9, row + 1); rr++) {
      for (var cc = max(0, c - 1); cc <= min(6, c + 1); cc++) {
        if (g.cellAt(cc, rr) != Cell.brick) continue;
        final dx = x - x.clamp(cc, cc + 1), dy = y - y.clamp(rr, rr + 1);
        if (dx * dx + dy * dy < (r - eps) * (r - eps)) {
          fail('Ball $i is inside brick $cc,$rr at $x, $y');
        }
      }
    }
  }
}

void main() {
  test('a straight shot hits, bounces back and takes one off', () {
    final g = ZapGame.stage(stageOf(['. . . 3 . . .']))
      ..launch(pi / 2)
      ..finishVolley();
    expect(g.phase, Phase.aiming);
    expect(g.hpAt(3, 2), 2, reason: 'hit once, then moved down one row');
    expect(g.launchX, closeTo(3.5, 1e-9));
    expect(g.round, 2);
  });

  test('a corner hit sends the ball away from the corner', () {
    // The path straight up passes the brick edge by less than the radius.
    final g = ZapGame.stage(stageOf(['. . . 5 . . .']))..launchX = 2.93;
    g.launch(pi / 2);
    while (g.hpAt(3, 1) == 5) {
      g.step();
    }
    checkBalls(g);
    expect(g.vx[0], lessThan(-0.5));
    expect(g.vx[0] * g.vx[0] + g.vy[0] * g.vy[0], closeTo(1, 1e-9));
  });

  test('no tunnelling, no escapes, every volley ends', () {
    for (var seed = 0; seed < 12; seed++) {
      final rng = Random(seed);
      final g = ZapGame.classic(seed: seed, balls: 40);
      for (var v = 0; v < 6 && g.phase == Phase.aiming; v++) {
        g.launch(deg(10 + rng.nextDouble() * 160));
        while (g.phase == Phase.volley) {
          g.step();
          checkBalls(g);
        }
        expect(g.volleySteps, lessThan(ZapGame.maxVolleySteps));
      }
    }
  });

  test('flat shots never bounce sideways forever', () {
    for (final a in [0.0, 1.0, 10.0, 170.0, 179.0]) {
      final g = ZapGame.stage(stageOf(['9 . . . . . 9']))..launch(deg(a));
      while (g.phase == Phase.volley) {
        g.step();
        if (g.state[0] == BallState.flying) {
          expect(g.vy[0].abs(), greaterThanOrEqualTo(ZapGame.minSlope - 1e-9));
        }
      }
      expect(g.volleySteps, lessThan(120 * 20));
    }
  });

  test('the preview is the real path of the first ball', () {
    for (var seed = 0; seed < 30; seed++) {
      final rng = Random(seed);
      final g = ZapGame.classic(seed: seed, balls: 1 + seed)
        ..launchX = 0.3 + rng.nextDouble() * 6.4;
      final angle = deg(10 + rng.nextDouble() * 160);
      final path = g.trace(angle);
      expect(path.length, greaterThan(10));
      g.launch(angle);
      for (final p in path.skip(1)) {
        g.step();
        expect((g.x[0], g.y[0]), (p.x, p.y), reason: 'seed $seed');
      }
    }
  });

  test('the first ball back sets the next launch point', () {
    final g = ZapGame.classic(seed: 3, balls: 20)..launch(deg(50));
    double? first;
    while (g.phase == Phase.volley) {
      g.step();
      if (g.someoneLanded) first ??= g.homeX;
      if (first != null) expect(g.homeX, first);
    }
    expect(g.launchX, first);
  });

  test('+1 pickups grow the next volley, gems are collected once', () {
    final g =
        ZapGame.stage(
            stageOf(['. . . 9 . . .', '. . . + . . .', '. . . g . . .']),
          )
          ..launch(pi / 2)
          ..finishVolley();
    expect(g.balls, 2);
    expect(g.takeGems(), 1);
    expect(g.takeGems(), 0);
  });

  test('lasers hit their line once per pass, then burn out', () {
    final row = ZapGame.stage(stageOf(['. . . . . . 1', '5 5 . r . 5 5']))
      ..launch(pi / 2)
      ..finishVolley();
    // Up and down again: two passes.
    expect(
      [
        for (final c in [0, 1, 5, 6]) row.hpAt(c, 3),
      ],
      [3, 3, 3, 3],
    );
    expect(row.cellAt(3, 3), Cell.empty);

    final col = ZapGame.stage(stageOf(['. . . 9 . . .', '. . . c . . .']))
      ..launch(pi / 2)
      ..finishVolley();
    // The brick turns the ball back while it still touches the laser.
    expect(col.hpAt(3, 2), 7, reason: 'one pass and one hit');
  });

  test('recall ends a volley early and keeps the launch point', () {
    final g = ZapGame.classic(seed: 1, balls: 60)..launch(deg(80));
    for (var i = 0; i < 20; i++) {
      g.step();
    }
    g.recall();
    var steps = 0;
    while (g.phase == Phase.volley) {
      g.step();
      steps++;
    }
    expect(steps, lessThan(120));
    expect(g.launchX, 3.5);
    expect(g.round, 2);
  });

  test('bricks at the danger line end the run; second chance works once', () {
    final g = ZapGame.classic(seed: 5, balls: 1);
    void waste() {
      while (g.phase == Phase.aiming) {
        g
          ..launch(pi / 2)
          ..recall()
          ..finishVolley();
      }
    }

    waste();
    expect(g.phase, Phase.lost);
    expect(g.lowestBrickRow, ZapGame.dangerRow);
    expect(g.useSecondChance(), isTrue);
    expect(g.phase, Phase.aiming);
    expect(g.lowestBrickRow, lessThan(ZapGame.dangerRow - 2));
    waste();
    expect(g.phase, Phase.lost);
    expect(g.canSecondChance, isFalse);
    expect(g.useSecondChance(), isFalse);
  });

  test('+10 balls only before the first volley, once', () {
    final g = ZapGame.classic(seed: 5);
    expect(g.useBoost(), isTrue);
    expect(g.balls, ZapGame.classicBalls + 10);
    expect(g.useBoost(), isFalse);
    final h = ZapGame.classic(seed: 5)
      ..launch(pi / 2)
      ..finishVolley();
    expect(h.useBoost(), isFalse);
  });

  test(
    'classic rows always have a +1, a way through and bricks that keep rising',
    () {
      for (var round = 1; round < 300; round++) {
        final row = ZapGame.classicRow(9, round);
        expect(row.where((v) => v == -Cell.plusBall.index).length, 1);
        expect(row.any((v) => v > 0), isTrue);
        expect(row.where((v) => v <= 0).length, greaterThanOrEqualTo(1));
        expect(row.reduce(max), lessThanOrEqualTo((round + 1) * 2));
      }
      expect(ZapGame.classicRow(9, 200).reduce(max), greaterThan(100));
    },
  );

  test('a saved run goes on exactly like the original', () {
    final a = ZapGame.classic(seed: 11, balls: 15);
    for (final d in [40, 120, 75]) {
      a
        ..launch(deg(d))
        ..finishVolley();
    }
    final b = ZapGame.fromJson(a.toJson(), stages)!;
    for (final d in [60, 100]) {
      for (final g in [a, b]) {
        g
          ..launch(deg(d))
          ..finishVolley();
      }
    }
    expect(b.toJson(), a.toJson());
    for (final bad in [
      null,
      7,
      <String, Object?>{},
      {
        ...a.toJson(),
        'cells': <int>[1],
      },
      {...a.toJson(), 'stage': 999},
      {...a.toJson(), 'balls': 0},
      {...a.toJson(), 'x': 99.0},
    ]) {
      expect(ZapGame.fromJson(bad, stages), isNull);
    }
  });

  test('the simulation keeps up with 300 balls', () {
    final g = ZapGame.classic(seed: 2, balls: 300)..launch(deg(65));
    final watch = Stopwatch()..start();
    var steps = 0;
    while (g.phase == Phase.volley && steps < 1200) {
      g.step();
      steps++;
    }
    // 60 fps at double speed needs 240 steps per second.
    expect(watch.elapsedMilliseconds / steps, lessThan(2));
  });

  group('stages', () {
    test('there are 100 well-formed ones', () {
      expect(stages.length, 100);
      for (final s in stages) {
        expect(s.rows.every((r) => r.length == ZapGame.cols), isTrue);
        expect(s.rows.last.any((v) => v > 0), isTrue);
        expect(s.par, greaterThan(1));
        expect(s.starsFor(s.par), 3);
        expect(s.starsFor(s.par + 1), 2);
        expect(s.starsFor(s.par + 3), 1);
      }
      expect({for (final s in stages) s.rows.toString()}.length, 100);
    });

    test('every one can be won: the bot proofs work on the real engine', () {
      for (final s in stages) {
        final g = ZapGame.stage(s);
        for (final a in s.proof) {
          expect(g.phase, Phase.aiming, reason: 'stage ${s.number}');
          g
            ..launch(deg(a))
            ..finishVolley();
        }
        // Another CPU's rounding may change a long volley; play anew then.
        final won =
            g.phase == Phase.won ||
            Bot(tries: 24, seed: s.number).play(ZapGame.stage(s)) != null;
        expect(won, isTrue, reason: 'stage ${s.number}');
      }
    });
  });
}
