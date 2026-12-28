import 'dart:math' as math;

import 'package:bubble_bop/game/bot.dart';
import 'package:bubble_bop/game/bubble_game.dart';
import 'package:bubble_bop/game/flight.dart';
import 'package:bubble_bop/game/hex_grid.dart';
import 'package:bubble_bop/game/levels.dart';
import 'package:bubble_bop/screens/game_screen.dart';
import 'package:bubble_bop/screens/home_screen.dart';
import 'package:bubble_bop/screens/levels_screen.dart';
import 'package:bubble_bop/services/progress.dart';
import 'package:bubble_bop/theme.dart';
import 'package:bubble_bop/widgets/bubble_field.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:shared_preferences/shared_preferences.dart';

Future<void> show(
  WidgetTester tester,
  Widget screen, {
  Size size = const Size(360, 640),
  double textScale = 1,
  Map<String, Object> saved = const {'help_seen': true},
}) async {
  SharedPreferences.setMockInitialValues(saved);
  await Progress.load();
  tester.view.physicalSize = size;
  tester.view.devicePixelRatio = 1;
  addTearDown(tester.view.reset);
  await tester.pumpWidget(
    MaterialApp(
      theme: buildTheme(),
      home: MediaQuery(
        data: MediaQueryData(
          size: size,
          textScaler: TextScaler.linear(textScale),
        ),
        child: screen,
      ),
    ),
  );
  await tester.pumpAndSettle();
}

GameScreenState stateOf(WidgetTester tester) =>
    tester.state<GameScreenState>(find.byType(GameScreen));

/// Presses above the launcher in the direction [angle] and lets go.
Future<void> shoot(WidgetTester tester, double angle) async {
  final box = tester.getRect(find.byType(BubbleField));
  final g = FieldGeometry(box.size);
  final target = Offset(
    Flight.launcherX + 10 * math.cos(angle),
    Flight.launcherY - 10 * math.sin(angle),
  );
  final finger = await tester.startGesture(box.topLeft + g.toPixels(target));
  await tester.pump();
  await finger.up();
  await tester.pumpAndSettle();
}

void main() {
  for (final size in const [Size(320, 568), Size(360, 640), Size(412, 915)]) {
    for (final scale in [1.0, 1.3]) {
      testWidgets('screens and dialogs fit $size at $scale', (tester) async {
        await show(tester, const HomeScreen(), size: size, textScale: scale);
        expect(find.text('LEVEL 1'), findsOneWidget);
        await show(tester, const LevelsScreen(), size: size, textScale: scale);
        expect(find.text('Berry Beach'), findsWidgets);
        await show(
          tester,
          const GameScreen(),
          size: size,
          textScale: scale,
          saved: {'help_seen': true, 'rainbows': 0},
        );
        await tester.tap(find.byTooltip('How to play'));
        await tester.pumpAndSettle();
        await tester.ensureVisible(find.text('GOT IT'));
        await tester.pumpAndSettle();
        await tester.tap(find.text('GOT IT'));
        await tester.pumpAndSettle();
        await tester.tap(find.byKey(const ValueKey('power-${Kind.rainbow}')));
        await tester.pumpAndSettle();
        await tester.tap(find.text('CHARGE ONE'));
        await tester.pumpAndSettle();
        expect(find.textContaining('No video available'), findsOneWidget);
        expect(Progress.instance.powers(Kind.rainbow), 0);
        await tester.tap(find.text('NOT NOW'));
        await tester.pumpAndSettle();
        expect(tester.takeException(), isNull);
      });
    }
  }

  testWidgets('first start explains the game once', (tester) async {
    await show(tester, const GameScreen(level: 0), saved: {});
    expect(find.text('HOW TO PLAY'), findsWidgets);
    await tester.ensureVisible(find.text('GOT IT'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('GOT IT'));
    await tester.pumpAndSettle();
    expect(Progress.instance.helpSeen, isTrue);
    expect(find.text('GOT IT'), findsNothing);
  });

  testWidgets('aiming shows the exact landing spot; swap by tapping', (
    tester,
  ) async {
    await show(tester, const GameScreen(level: 4));
    final scene = stateOf(tester).scene;
    final box = tester.getRect(find.byType(BubbleField));
    final g = FieldGeometry(box.size);
    Offset at(double x, double y) => box.topLeft + g.toPixels(Offset(x, y));

    final (current, next) = (scene.game.current, scene.game.next);
    await tester.tapAt(at(Flight.launcherX, Flight.launcherY));
    await tester.pumpAndSettle();
    expect((scene.game.current, scene.game.next), (next, current));
    expect(scene.game.shotsUsed, 0);

    // Dragging back below the launcher takes the aim away.
    final cancelled = await tester.startGesture(at(4, 18));
    expect(scene.dots, isNotEmpty);
    await cancelled.moveTo(at(4, 28));
    await cancelled.up();
    await tester.pumpAndSettle();
    expect(scene.game.shotsUsed, 0);

    final finger = await tester.startGesture(at(2, 18));
    await finger.moveTo(at(1, 20));
    final ghost = scene.ghost!;
    await finger.up();
    // Uneven frames must not change where it goes.
    for (final ms in [3, 41, 7, 16, 29, 11]) {
      await tester.pump(Duration(milliseconds: ms));
    }
    if (scene.flight != null) {
      final f = scene.flight!..finish();
      expect(Offset(f.grid.x(f.landing!), f.grid.y(f.landing!)), ghost);
    }
    await tester.pumpAndSettle();
    expect(scene.game.shotsUsed, 1);
  });

  testWidgets('winning level 1 by hand opens level 2', (tester) async {
    await show(tester, const GameScreen(level: 0));
    final bot = Bot();
    for (var i = 0; i < 40; i++) {
      final game = stateOf(tester).game;
      if (game.status != GameStatus.playing) break;
      await shoot(tester, bot.chooseShot(game).angle);
    }
    final done = stateOf(tester).game;
    expect(done.status, GameStatus.won, reason: '${done.toJson()}');
    expect(find.text('LEVEL CLEAR!'), findsWidgets);
    expect(Progress.instance.starsOf(0), greaterThan(0));
    expect(Progress.instance.isUnlocked(1), isTrue);
    expect(Progress.instance.savedGame(endless: false), isNull);
    await tester.tap(find.text('NEXT LEVEL'));
    await tester.pumpAndSettle();
    expect(find.text('LEVEL 2'), findsWidgets);
    expect(stateOf(tester).game.levelIndex, 1);
    expect(stateOf(tester).game.status, GameStatus.playing);
  });

  testWidgets('out of shots: dialog, video reward, and resume after a kill', (
    tester,
  ) async {
    await show(
      tester,
      const GameScreen(level: 6),
      size: const Size(320, 568),
      textScale: 1.3,
    );
    // Shots into the lowest corners rarely clear anything.
    for (var i = 0; i < 60; i++) {
      final game = stateOf(tester).game;
      if (game.status != GameStatus.playing) break;
      // Pick the shot that pops least.
      final angle = [for (var d = 12; d <= 168; d += 6) d * math.pi / 180]
          .firstWhere((a) {
            final f = game.aim(a)..finish();
            final grid = game.grid.copy()..cells[f.landing!] = game.current;
            return grid.cluster(f.landing!).length < 3 &&
                HexGrid.rowOf(f.landing!) < 11;
          }, orElse: () => math.pi / 2);
      await shoot(tester, angle);
    }
    final game = stateOf(tester).game;
    expect(game.status, GameStatus.outOfShots);
    expect(find.text('OUT OF SHOTS'), findsWidgets);
    await tester.tap(find.text('+5 SHOTS'));
    await tester.pumpAndSettle();
    expect(find.textContaining('No video available'), findsOneWidget);
    expect(game.shotsLeft, 0);
    expect(tester.takeException(), isNull);

    // Same state after the app was closed here.
    final saved = Progress.instance.savedGame(endless: false)!;
    expect(saved.status, GameStatus.outOfShots);

    // What the reward does.
    Navigator.of(tester.element(find.text('TRY AGAIN'))).pop();
    await tester.pumpAndSettle();
    stateOf(tester).continueWithShots();
    await tester.pumpAndSettle();
    expect(stateOf(tester).game.shotsLeft, 5);
    expect(stateOf(tester).scene.canFire, isTrue);
  });

  testWidgets('endless: power bubble, best score, game over', (tester) async {
    await show(
      tester,
      const GameScreen(),
      size: const Size(320, 568),
      textScale: 1.3,
    );
    await tester.tap(find.byKey(const ValueKey('power-${Kind.fireball}')));
    await tester.pumpAndSettle();
    expect(stateOf(tester).game.loaded, Kind.fireball);
    expect(Progress.instance.powers(Kind.fireball), 1);
    await shoot(tester, math.pi / 2);
    expect(Progress.instance.powers(Kind.fireball), 0);
    expect(Progress.instance.bestScore, greaterThan(0));
    for (var i = 0; i < 80; i++) {
      if (stateOf(tester).game.status != GameStatus.playing) break;
      await shoot(tester, math.pi / 2);
    }
    expect(find.text('NEW BEST!'), findsWidgets);
    expect(Progress.instance.savedGame(endless: true), isNull);
    expect(tester.takeException(), isNull);
    await tester.tap(find.text('PLAY AGAIN'));
    await tester.pumpAndSettle();
    expect(stateOf(tester).game.score, 0);
  });

  testWidgets('home resumes; levels open in order', (tester) async {
    await show(
      tester,
      const HomeScreen(),
      saved: {'help_seen': true, 'level_stars': '3213'},
    );
    expect(Progress.instance.totalStars, 9);
    expect(find.text('LEVEL 5'), findsOneWidget);
    final game = BubbleGame.level(2, levels[2]);
    game.land(Bot().chooseShot(game)..finish());
    Progress.instance.saveGame(game);
    await tester.tap(find.text('ALL LEVELS'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('6')); // Locked.
    await tester.pumpAndSettle();
    expect(find.byType(GameScreen), findsNothing);
    await tester.tap(find.text('3').first);
    await tester.pumpAndSettle();
    expect(stateOf(tester).game.shotsUsed, 1);
  });

  test('progress survives damaged data and keeps the best result', () async {
    SharedPreferences.setMockInitialValues({
      'level_stars': '39x',
      'level_game': '{broken',
      'endless_game': '[]',
    });
    await Progress.load();
    final p = Progress.instance;
    expect([p.starsOf(0), p.starsOf(1), p.starsOf(2)], [3, 3, 0]);
    expect(p.savedGame(endless: false), isNull);
    expect(p.savedGame(endless: true), isNull);
    p.recordLevel(2, 2);
    p.recordLevel(2, 1);
    expect(p.starsOf(2), 2);
    expect(p.recordScore(50), isTrue);
    expect(p.recordScore(40), isFalse);
    p.addPower(Kind.rainbow, 1);
    expect(p.powers(Kind.rainbow), 2);
  });
}
