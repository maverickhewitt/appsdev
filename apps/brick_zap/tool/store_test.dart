// ignore_for_file: invalid_use_of_visible_for_testing_member
// Redraws every store picture and launcher icon from the real app widgets:
//   flutter test tool/store_test.dart
import 'dart:math';

import 'package:brick_zap/game/bot.dart';
import 'package:brick_zap/game/skins.dart';
import 'package:brick_zap/game/stage_data.dart';
import 'package:brick_zap/game/zap_game.dart';
import 'package:brick_zap/main.dart';
import 'package:brick_zap/services/progress.dart';
import 'package:brick_zap/theme.dart';
import 'package:brick_zap/widgets/piece_icons.dart';
import 'package:brick_zap/widgets/zap_board.dart';
import 'package:brick_zap/widgets/zap_painter.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mav_store_kit/mav_store_kit.dart';
import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';
import 'package:shared_preferences/shared_preferences.dart';

/// Pumps frames without waiting for the end of animations.
Future<void> run(WidgetTester tester, int frames) async {
  for (var i = 0; i < frames; i++) {
    await tester.pump(const Duration(milliseconds: 16));
  }
}

/// Pulls back on the board so that the balls will leave at [deg].
Future<TestGesture> aim(WidgetTester tester, num deg) async {
  final a = deg * pi / 180;
  final g = await tester.startGesture(tester.getCenter(find.byType(ZapBoard)));
  for (var i = 0; i < 5; i++) {
    await g.moveBy(Offset(-cos(a), sin(a)) * 24);
    await tester.pump(const Duration(milliseconds: 16));
  }
  return g;
}

/// A classic run the bot has played up to [round].
ZapGame played(int seed, int round) {
  final bot = Bot(tries: 4, seed: seed);
  final g = ZapGame.classic(seed: seed)..useBoost();
  while (g.phase == Phase.aiming &&
      (g.round < round || g.bricksOnBoard < 15 || g.lowestBrickRow > 6)) {
    g
      ..launch(bot.bestAngle(g) * pi / 180)
      ..finishVolley();
  }
  return g;
}

void main() {
  setUp(() async {
    SharedPreferences.setMockInitialValues({'helpSeen': true});
    await Progress.load();
  });

  testWidgets('icons', (tester) async {
    addTearDown(tester.view.reset);
    await writeIcons(
      tester,
      theme: buildTheme(),
      top: const Color(0xFF3A36A0),
      bottom: const Color(0xFF14143F),
      emblem: const ZapEmblem(),
    );
  });

  testWidgets('feature graphic', (tester) async {
    addTearDown(tester.view.reset);
    await writeFeatureGraphic(
      tester,
      theme: buildTheme(),
      child: const GameBackground(
        child: Stack(
          children: [
            Positioned.fill(child: CustomPaint(painter: _FeaturePainter())),
            Positioned(
              left: 60,
              top: 130,
              width: 530,
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  FittedBox(
                    child: OutlinedText(
                      'BRICK ZAP',
                      size: 104,
                      color: Color(0xFFBEF264),
                    ),
                  ),
                  SizedBox(height: 16),
                  OutlinedText('Aim. Bounce. Break them all!', size: 36),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  });

  testWidgets('screenshot 1: a big classic volley', (tester) async {
    addTearDown(tester.view.reset);
    final p = Progress.instance;
    p.addGems(ballSkins[7].price + 46);
    p.chooseSkin(7);
    final game = [for (var seed = 1; seed < 9; seed++) played(seed, 36)]
        .firstWhere((g) => g.phase == Phase.aiming);
    p
      ..recordScore(game.score + 9)
      ..saveRun(game);
    final angle = Bot(seed: 2, tries: 20).bestAngle(game);
    await writeScreenshot(
      tester,
      number: 1,
      theme: buildTheme(),
      title: 'UNLEASH THE BALLS!',
      subtitle: 'Collect +1s and grow your volley',
      app: const BrickZapApp(),
      drive: (t) async {
        await t.tap(find.textContaining('CONTINUE'));
        await run(t, 40);
        final g = await aim(t, angle);
        await g.up();
        await run(t, 105);
      },
    );
  });

  testWidgets('screenshot 2: aiming', (tester) async {
    addTearDown(tester.view.reset);
    final p = Progress.instance;
    for (var n = 1; n < 21; n++) {
      p.completeStage(n, 3);
    }
    await writeScreenshot(
      tester,
      number: 2,
      theme: buildTheme(),
      title: 'PLAN EVERY BOUNCE',
      subtitle: 'The dotted line shows the real path',
      app: const BrickZapApp(),
      drive: (t) async {
        await t.tap(find.textContaining('STAGES  '));
        await run(t, 40);
        await t.tap(find.text('21'));
        await run(t, 40);
        await aim(t, 34);
        await t.pump();
      },
    );
  });

  testWidgets('screenshot 3: stages', (tester) async {
    addTearDown(tester.view.reset);
    final p = Progress.instance;
    for (var n = 1; n < 17; n++) {
      p.completeStage(n, n % 5 == 3 ? 2 : 3);
    }
    await writeScreenshot(
      tester,
      number: 3,
      theme: buildTheme(),
      title: '${stages.length} STAGES',
      subtitle: 'Hearts, castles, rockets and more',
      app: const BrickZapApp(),
      drive: (t) async {
        await t.tap(find.textContaining('STAGES  '));
        await run(t, 40);
        await t.drag(find.byType(GridView), const Offset(0, 260));
        await run(t, 60);
      },
    );
  });

  testWidgets('screenshot 4: ball skins', (tester) async {
    addTearDown(tester.view.reset);
    final p = Progress.instance;
    p.addGems(1000);
    for (final i in [1, 2, 4]) {
      p.chooseSkin(i);
    }
    p.addGems(118 - p.gems);
    await writeScreenshot(
      tester,
      number: 4,
      theme: buildTheme(),
      title: '${ballSkins.length} BALL SKINS',
      subtitle: 'Earn gems while you play',
      app: const BrickZapApp(),
      drive: (t) async {
        await t.tap(find.text('BALL SKINS'));
        await run(t, 40);
      },
    );
  });
}

/// Bricks and a bouncing ball for the feature graphic.
class _FeaturePainter extends CustomPainter {
  const _FeaturePainter();

  @override
  void paint(Canvas canvas, Size size) {
    final labels = LabelCache();
    const u = 94.0;
    const left = 624.0, top = 26.0;
    // Bounce path from the floor to the wall of bricks and away.
    const points = [Offset(425, 520), Offset(760, 335), Offset(850, 385)];
    for (var i = 0; i < 1; i++) {
      final a = points[i], d = points[i + 1] - a;
      final n = (d.distance / 27).floor();
      for (var k = 0; k <= n; k++) {
        canvas.drawCircle(
          a + d * (k / n),
          6,
          Paint()..color = Colors.white.withValues(alpha: 0.75),
        );
      }
    }
    const rows = [
      [64, 28, 9, 75],
      [32, 18, 41, 6],
      [0, 12, 8, 24],
    ];
    for (final (r, row) in rows.indexed) {
      for (final (c, hp) in row.indexed) {
        if (hp == 0) continue;
        final cell = Rect.fromLTWH(left + c * u, top + r * u, u, u);
        Pieces.brick(canvas, cell, Neon.brick(hp));
        labels.paint(canvas, '$hp', cell.center, u, Neon.ink);
      }
    }
    Pieces.pickup(canvas, const Offset(956, 378), u, Cell.gem);
    Pieces.pickup(
      canvas,
      const Offset(left + u * 0.5, top + u * 2.5),
      u,
      Cell.plusBall,
    );
    for (var k = 5; k > 0; k--) {
      canvas.drawCircle(
        const Offset(850, 385) - const Offset(90, 50) * (k * 0.17),
        24.0 - k * 3,
        Paint()..color = Neon.lime.withValues(alpha: 0.6 - k * 0.1),
      );
    }
    Pieces.ball(canvas, const Offset(850, 385), 27, ballSkins.first);
    labels.clear();
  }

  @override
  bool shouldRepaint(_FeaturePainter old) => false;
}
