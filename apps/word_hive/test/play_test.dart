// ignore_for_file: invalid_use_of_visible_for_testing_member
import 'package:flutter_test/flutter_test.dart';
import 'package:mav_store_kit/mav_store_kit.dart';
import 'package:material_ui/material_ui.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:word_hive/game/hive_game.dart';
import 'package:word_hive/game/levels.dart';
import 'package:word_hive/screens/chapters_screen.dart';
import 'package:word_hive/screens/game_screen.dart';
import 'package:word_hive/screens/home_screen.dart';
import 'package:word_hive/services/progress.dart';
import 'package:word_hive/theme.dart';
import 'package:word_hive/widgets/crossword_view.dart';
import 'package:word_hive/widgets/letter_wheel.dart';

Future<void> start(
  WidgetTester tester,
  Widget home, {
  Size size = const Size(360, 640),
  double scale = 1,
  Map<String, Object> saved = const {},
}) async {
  SharedPreferences.setMockInitialValues({'helpSeen': true, ...saved});
  await Progress.load();
  await tester.runAsync(loadAppFonts);
  tester.view.physicalSize = size;
  tester.view.devicePixelRatio = 1;
  addTearDown(tester.view.reset);
  await tester.pumpWidget(
    MaterialApp(
      key: UniqueKey(),
      theme: buildTheme(),
      builder: (context, child) => MediaQuery(
        data: MediaQuery.of(context)
            .copyWith(textScaler: TextScaler.linear(scale)),
        child: child!,
      ),
      home: home,
    ),
  );
  await tester.pumpAndSettle();
}

GameScreenState stateOf(WidgetTester tester) =>
    tester.state<GameScreenState>(find.byType(GameScreen));

/// Drags across the wheel to spell [word].
Future<void> swipe(WidgetTester tester, String word) async {
  final wheel = find.byType(LetterWheel);
  final letters = tester.widget<LetterWheel>(wheel).letters;
  final centers = wheelLayout(tester.getSize(wheel), letters.length).centers;
  final used = <int>{};
  final points = [
    for (final c in word.split(''))
      () {
        final i = [for (var k = 0; k < letters.length; k++) k]
            .firstWhere((k) => letters[k] == c && !used.contains(k));
        used.add(i);
        return tester.getTopLeft(wheel) + centers[i];
      }(),
  ];
  // Go through the middle ring gap: straight lines may cross other letters.
  final gesture = await tester.startGesture(points.first);
  final mid = tester.getCenter(wheel);
  for (final p in points.skip(1)) {
    await gesture.moveTo(mid);
    await gesture.moveTo(p);
  }
  await tester.pump();
  await gesture.up();
  await tester.pump();
}

void main() {
  for (final (size, scale) in [
    (const Size(320, 568), 1.3),
    (const Size(360, 640), 1.3),
    (const Size(412, 915), 1.0),
  ]) {
    testWidgets('all screens and dialogs fit $size', (tester) async {
      final saved = {'finished': 299, 'coins': 98765, 'honey': jarSize};
      await start(
        tester,
        const HomeScreen(),
        size: size,
        scale: scale,
        saved: saved,
      );
      expect(tester.takeException(), isNull);
      await tester.tap(find.byTooltip('How to play'));
      await tester.pumpAndSettle();
      expect(find.text('GOT IT'), findsOneWidget);
      expect(tester.takeException(), isNull);
      await tester.tap(find.text('GOT IT'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('CHAPTERS'));
      await tester.pumpAndSettle();
      expect(tester.takeException(), isNull);
      await start(
        tester,
        const LevelsScreen(chapter: 14),
        size: size,
        scale: scale,
        saved: saved,
      );
      expect(tester.takeException(), isNull);
      await tester.tap(find.byKey(const ValueKey('level 300')));
      await tester.pumpAndSettle();
      expect(tester.takeException(), isNull);
      for (final open in [
        find.byTooltip('Open a square you pick'),
        find.byTooltip('Open $rocketLetters letters'),
        find.byKey(const ValueKey('jar')),
      ]) {
        await tester.tap(open);
        await tester.pumpAndSettle();
        expect(tester.takeException(), isNull);
        await tester.tapAt(const Offset(4, 4));
        await tester.pumpAndSettle();
      }
      stateOf(tester)._finish();
      await tester.pumpAndSettle();
      expect(find.text('CHAPTER DONE!'), findsWidgets);
      expect(tester.takeException(), isNull);
    });
  }

  testWidgets('swiping every word wins and opens the next level', (
    tester,
  ) async {
    await start(tester, const HomeScreen());
    await tester.tap(find.text('LEVEL 1'));
    await tester.pumpAndSettle();
    final level = loadLevel(0);
    await swipe(tester, level.words.first.text);
    await tester.pumpAndSettle();
    // Only a partly solved level is saved.
    expect(Progress.instance.loadGame(0).foundCount, greaterThan(0));
    for (final w in level.words.skip(1)) {
      if (stateOf(tester).game.isFound(w)) continue;
      await swipe(tester, w.text);
      await tester.pumpAndSettle();
    }
    expect(find.text('SWEET!'), findsWidgets);
    expect(Progress.instance.finished, 1);
    expect(Progress.instance.coins, startCoins + levelCoins);
    await tester.tap(find.text('NEXT LEVEL'));
    await tester.pumpAndSettle();
    expect(find.text('Level 2'), findsOneWidget);
    expect(stateOf(tester).game.open, isEmpty);
    await tester.tap(find.byTooltip('Back'));
    await tester.pumpAndSettle();
    expect(find.text('LEVEL 2'), findsOneWidget);
  });

  testWidgets('hints cost coins, videos are free, state survives no ad', (
    tester,
  ) async {
    await start(
      tester,
      const GameScreen(level: 60),
      saved: {'finished': 60, 'coins': letterCost + pickCost},
    );
    final p = Progress.instance;
    await tester.tap(find.byTooltip('Open a random letter'));
    await tester.pumpAndSettle();
    expect(stateOf(tester).game.open.length, 1);
    expect(p.coins, pickCost);

    // Pay for a pick, and tap the square.
    await tester.tap(find.byTooltip('Open a square you pick'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('USE $pickCost COINS'));
    await tester.pumpAndSettle();
    final grid = find.byType(CrosswordView);
    Future<Cell> tapClosed() async {
      final game = stateOf(tester).game;
      final cell = game.closed.last;
      final rect = GridLayout(tester.getSize(grid), game.level).rect(cell);
      await tester.tapAt(tester.getTopLeft(grid) + rect.center);
      await tester.pumpAndSettle();
      return cell;
    }

    final cell = await tapClosed();
    expect(stateOf(tester).game.open, contains(cell));
    expect(p.coins, 0);

    // No coins and no video: nothing changes.
    await tester.tap(find.byTooltip('Open $rocketLetters letters'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('FREE WITH VIDEO'));
    await tester.pumpAndSettle();
    expect(find.text('No video available. Try again soon.'), findsOneWidget);
    expect(stateOf(tester).game.open.length, 2);

    // Rewards.
    stateOf(tester).fireRocket();
    await tester.pumpAndSettle();
    expect(stateOf(tester).game.open.length, 2 + rocketLetters);
    stateOf(tester).grantPick();
    await tester.pumpAndSettle();
    expect(p.loadGame(60).freePicks, 1);
    await tapClosed();
    expect(stateOf(tester).game.freePicks, 0);
    expect(stateOf(tester).game.open.length, 3 + rocketLetters);
    expect(p.coins, 0);
    p.honey = jarSize;
    stateOf(tester).collectJar(doubled: true);
    await tester.pump();
    expect(p.coins, jarCoins * 2);
    await tester.pumpAndSettle(const Duration(seconds: 5));
  });

  testWidgets('bonus words fill the jar, but not in old levels', (
    tester,
  ) async {
    final level = loadLevel(50);
    final extra = dictionary.firstWhere(
      (w) => canSpell(level.letters, w) && !level.words.any((a) => a.text == w),
    );
    await start(tester, const GameScreen(level: 50), saved: {'finished': 50});
    await swipe(tester, extra);
    expect(Progress.instance.honey, 1);
    await swipe(tester, extra);
    expect(Progress.instance.honey, 1);
    await tester.pumpAndSettle();
    await tester.pumpWidget(const SizedBox());
    await start(tester, const GameScreen(level: 50), saved: {'finished': 90});
    await swipe(tester, extra);
    expect(Progress.instance.honey, 0);
    await tester.pumpAndSettle();
  });

  testWidgets('the middle of the wheel shuffles; first run shows help', (
    tester,
  ) async {
    await start(tester, const GameScreen(level: 0), saved: {'helpSeen': false});
    expect(find.text('HOW TO PLAY'), findsWidgets);
    await tester.tap(find.text('GOT IT'));
    await tester.pumpAndSettle();
    final before = stateOf(tester).game.letters.join();
    await tester.tapAt(tester.getCenter(find.byType(LetterWheel)));
    await tester.pumpAndSettle();
    expect(stateOf(tester).game.letters.join(), isNot(before));
  });
}

extension on GameScreenState {
  /// Rockets until the level is full.
  void _finish() {
    while (!game.isDone) {
      fireRocket();
    }
  }
}
