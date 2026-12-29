import 'dart:math';

import 'package:brick_zap/game/skins.dart';
import 'package:brick_zap/game/stage_data.dart';
import 'package:brick_zap/game/zap_game.dart';
import 'package:brick_zap/screens/game_screen.dart';
import 'package:brick_zap/screens/home_screen.dart';
import 'package:brick_zap/screens/skins_screen.dart';
import 'package:brick_zap/screens/stages_screen.dart';
import 'package:brick_zap/services/progress.dart';
import 'package:brick_zap/theme.dart';
import 'package:brick_zap/widgets/zap_board.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:mav_store_kit/mav_store_kit.dart';
import 'package:shared_preferences/shared_preferences.dart';

Future<void> show(
  WidgetTester tester,
  Widget home, {
  Size size = const Size(360, 640),
  double textScale = 1,
}) async {
  // Real letters: the test font is much wider than Fredoka.
  await tester.runAsync(loadAppFonts);
  tester.view.physicalSize = size * 2;
  tester.view.devicePixelRatio = 2;
  addTearDown(tester.view.reset);
  await tester.pumpWidget(
    MaterialApp(
      theme: buildTheme(),
      builder: (context, child) => MediaQuery(
        data: MediaQuery.of(context)
            .copyWith(textScaler: TextScaler.linear(textScale)),
        child: child!,
      ),
      home: home,
    ),
  );
  await tester.pump(const Duration(milliseconds: 400));
}

/// Pulls back from the middle of the board so that the balls leave at [deg].
Future<void> shoot(WidgetTester tester, num deg) async {
  final a = deg * pi / 180;
  final g = await tester.startGesture(tester.getCenter(find.byType(ZapBoard)));
  for (var i = 1; i <= 5; i++) {
    await g.moveBy(Offset(-cos(a), sin(a)) * 24);
    await tester.pump(const Duration(milliseconds: 16));
  }
  await g.up();
  await tester.pump();
}

Future<void> volley(WidgetTester tester, num deg) async {
  await shoot(tester, deg);
  final state = tester.state<GameScreenState>(find.byType(GameScreen));
  expect(state.game.phase, Phase.volley);
  while (state.game.phase == Phase.volley) {
    await tester.pump(const Duration(milliseconds: 50));
  }
  await tester.pumpAndSettle();
}

/// A classic run one wasted volley before its end.
ZapGame nearlyLost() {
  final g = ZapGame.classic(seed: 5, balls: 1);
  while (g.lowestBrickRow < ZapGame.dangerRow - 1) {
    g
      ..launch(pi / 2)
      ..recall()
      ..finishVolley();
  }
  return g;
}

Future<void> prefs([Map<String, Object> values = const {}]) async {
  SharedPreferences.setMockInitialValues({'helpSeen': true, ...values});
  await Progress.load();
}

void main() {
  setUp(prefs);

  group('progress', () {
    test('stages unlock in order and pay gems once', () {
      final p = Progress.instance;
      expect(p.isUnlocked(1), isTrue);
      expect(p.isUnlocked(2), isFalse);
      expect(p.completeStage(1, 2), Progress.firstClearGems);
      expect(p.completeStage(1, 3), 0);
      expect(p.completeStage(1, 1), 0);
      expect(p.starsOf(1), 3);
      expect(p.gems, Progress.firstClearGems);
      expect(p.nextStage, 2);
    });

    test('skins cost gems once', () {
      final p = Progress.instance;
      expect(p.chooseSkin(1), isFalse);
      p.addGems(ballSkins[1].price + 1);
      expect(p.chooseSkin(1), isTrue);
      expect(p.gems, 1);
      expect(p.chooseSkin(0), isTrue);
      expect(p.chooseSkin(1), isTrue);
      expect(p.gems, 1);
      expect(p.skin, 1);
    });

    test('best score only goes up', () {
      final p = Progress.instance;
      expect(p.recordScore(5), isFalse, reason: 'the first one is no record');
      expect(p.recordScore(4), isFalse);
      expect(p.recordScore(6), isTrue);
      expect(p.best, 6);
    });

    test('damaged saves are ignored', () async {
      await prefs({
        'best': 'x',
        'skin': 99,
        'ownedSkins': 'a,,3',
        'stars': '3z9',
        'classicRun': '{oops',
        'stageRun': '[1]',
      });
      final p = Progress.instance;
      expect((p.best, p.skin, p.starsOf(1), p.starsOf(2)), (0, 0, 3, 0));
      expect(p.ownsSkin(3), isTrue);
      expect(p.classicRun, isNull);
      expect(p.stageRun(1), isNull);
    });
  });

  for (final size in const [Size(320, 568), Size(360, 640), Size(412, 915)]) {
    testWidgets('everything fits ${size.width}x${size.height}', (tester) async {
      Future<void> at(Widget w) async {
        await tester.pumpWidget(const SizedBox());
        await show(tester, w, size: size, textScale: 1.3);
        expect(tester.takeException(), isNull, reason: '$w');
      }

      await at(const HomeScreen());
      await tester.tap(find.byTooltip('How to play'));
      await tester.pumpAndSettle();
      expect(find.text('GOT IT'), findsOneWidget);
      expect(tester.takeException(), isNull);
      await at(const StagesScreen());
      await at(const SkinsScreen());
      await at(const GameScreen(seed: 1));
      await tester.tap(find.byTooltip('Pause'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('RESUME'));
      await tester.pumpAndSettle();
      await shoot(tester, 70);
      expect(find.text('RECALL'), findsOneWidget);
      await at(const GameScreen(stage: 100));

      Progress.instance.saveRun(nearlyLost());
      await at(const GameScreen());
      await shoot(tester, 90);
      await tester.tap(find.text('RECALL'));
      await tester.pumpAndSettle();
      expect(find.text('CLEAR 3 ROWS'), findsOneWidget);
      expect(tester.takeException(), isNull);
    });
  }

  testWidgets('first launch explains the game', (tester) async {
    await prefs({'helpSeen': false});
    await show(tester, const GameScreen(seed: 1));
    await tester.pumpAndSettle();
    await tester.tap(find.text('GOT IT'));
    await tester.pumpAndSettle();
    expect(Progress.instance.helpSeen, isTrue);
  });

  testWidgets('stage 1 is won by dragging, then stage 2 starts', (
    tester,
  ) async {
    await show(tester, const GameScreen(stage: 1));
    for (final angle in stages.first.proof) {
      await volley(tester, angle);
    }
    expect(find.text('STAGE CLEAR!'), findsWidgets);
    expect(Progress.instance.starsOf(1), 3);
    expect(Progress.instance.gems, greaterThanOrEqualTo(3));
    expect(Progress.instance.stageRun(1), isNull);
    await tester.tap(find.text('NEXT STAGE'));
    await tester.pumpAndSettle();
    expect(find.text('Stage 2'), findsOneWidget);
    expect(tester.takeException(), isNull);
  });

  testWidgets('a drag that is too short or goes up does not fire', (
    tester,
  ) async {
    await show(tester, const GameScreen(seed: 1));
    final state = tester.state<GameScreenState>(find.byType(GameScreen));
    await tester.drag(find.byType(ZapBoard), const Offset(0, -80));
    await tester.pumpAndSettle();
    expect(state.game.phase, Phase.aiming);
    expect(state.game.round, 1);
  });

  testWidgets('a run is saved after each volley and resumed', (tester) async {
    await show(tester, const GameScreen(seed: 4));
    await volley(tester, 60);
    await volley(tester, 110);
    final before = tester
        .state<GameScreenState>(find.byType(GameScreen))
        .game
        .toJson();
    await tester.pumpWidget(const SizedBox());
    await show(tester, const HomeScreen());
    await tester.tap(find.text('CONTINUE  2'));
    await tester.pumpAndSettle();
    final state = tester.state<GameScreenState>(find.byType(GameScreen));
    expect(state.game.toJson(), before);
    expect(Progress.instance.best, 2);
  });

  testWidgets('second chance continues a lost run, once', (tester) async {
    Progress.instance.saveRun(nearlyLost());
    await show(tester, const GameScreen());
    Future<void> waste() async {
      await shoot(tester, 90);
      await tester.tap(find.text('RECALL'));
      await tester.pumpAndSettle();
    }

    await waste();
    // No ad is loaded in tests: nothing is granted, the choice stays.
    await tester.tap(find.text('CLEAR 3 ROWS'));
    await tester.pumpAndSettle();
    final state = tester.state<GameScreenState>(find.byType(GameScreen));
    expect(state.game.phase, Phase.lost);
    expect(find.text('CLEAR 3 ROWS'), findsOneWidget);

    // What the reward callback does, once the dialog is gone.
    Navigator.of(tester.element(find.text('CLEAR 3 ROWS'))).pop('second');
    state.grantSecondChance();
    expect(state.game.phase, Phase.aiming);
    await tester.pumpAndSettle();
    expect(state.game.secondChanceUsed, isTrue);
    expect(Progress.instance.classicRun!.phase, Phase.aiming);
  });

  testWidgets('a lost run reopens on its dialog; play again starts fresh', (
    tester,
  ) async {
    final g = nearlyLost()
      ..launch(pi / 2)
      ..recall()
      ..finishVolley();
    Progress.instance.saveRun(g);
    await show(tester, const GameScreen(seed: 1));
    await tester.pumpAndSettle();
    await tester.tap(find.text('PLAY AGAIN'));
    await tester.pumpAndSettle();
    final state = tester.state<GameScreenState>(find.byType(GameScreen));
    expect((state.game.round, state.game.phase), (1, Phase.aiming));
    // +10 balls is offered at the start, and gone after it was granted.
    expect(find.text('+10 BALLS'), findsOneWidget);
    state.grantBoost();
    await tester.pumpAndSettle();
    expect(find.text('+10 BALLS'), findsNothing);
    expect(state.game.balls, ZapGame.classicBalls + 10);
  });

  testWidgets('skins are bought and used', (tester) async {
    Progress.instance.addGems(20);
    await show(tester, const SkinsScreen());
    await tester.tap(find.text('30'));
    await tester.pump();
    expect(find.textContaining('10 more gems'), findsOneWidget);
    await tester.tap(find.text('15'));
    await tester.pumpAndSettle();
    expect(Progress.instance.skin, 1);
    expect(Progress.instance.gems, 5);
  });
}
