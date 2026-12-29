import 'dart:math';

import 'package:flask_pour/game/flask_game.dart';
import 'package:flask_pour/game/levels.dart';
import 'package:flask_pour/game/solver.dart';
import 'package:flask_pour/screens/game_screen.dart';
import 'package:flask_pour/screens/help_screen.dart';
import 'package:flask_pour/screens/home_screen.dart';
import 'package:flask_pour/screens/levels_screen.dart';
import 'package:flask_pour/screens/settings_screen.dart';
import 'package:flask_pour/services/progress.dart';
import 'package:flask_pour/theme.dart';
import 'package:flask_pour/widgets/flask_board.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mav_store_kit/mav_store_kit.dart';
import 'package:material_ui/material_ui.dart';
import 'package:shared_preferences/shared_preferences.dart';

Future<void> show(
  WidgetTester tester,
  Widget screen, {
  Size size = const Size(360, 640),
  double textScale = 1,
  Map<String, Object> prefs = const {},
}) async {
  // Real letter widths: the test font is much wider than Fredoka.
  await tester.runAsync(loadAppFonts);
  SharedPreferences.setMockInitialValues(prefs);
  await Progress.load();
  tester.view.physicalSize = size * 3;
  tester.view.devicePixelRatio = 3;
  tester.platformDispatcher.textScaleFactorTestValue = textScale;
  addTearDown(tester.view.reset);
  addTearDown(tester.platformDispatcher.clearTextScaleFactorTestValue);
  await tester.pumpWidget(
    // A page below, so that leaving the screen works.
    MaterialApp(theme: buildTheme(), home: const HomeScreen()),
  );
  if (screen is! HomeScreen) {
    tester
        .state<NavigatorState>(find.byType(Navigator))
        .push(MaterialPageRoute<void>(builder: (_) => screen));
  }
  await tester.pumpAndSettle();
}

GameScreenState state(WidgetTester tester) =>
    tester.state<GameScreenState>(find.byType(GameScreen));

Future<void> tapFlask(WidgetTester tester, int i) async {
  final box = tester.getRect(find.byType(FlaskBoard));
  final layout = BoardLayout.of(box.size, state(tester).game.flasks.length);
  await tester.tapAt(box.topLeft + layout.flask(i).center);
}

Future<void> pour(WidgetTester tester, int from, int to) async {
  await tapFlask(tester, from);
  await tester.pump(const Duration(milliseconds: 40));
  await tapFlask(tester, to);
  await tester.pump(const Duration(milliseconds: 40));
}

/// A saved level that a handful of pours has made unwinnable.
(int, String) deadEnd() {
  for (var n = 6; n < 60; n++) {
    if (isMystery(n)) continue;
    final g = FlaskGame(levelFor(n));
    for (var i = 0; i < 40 && !g.isStuck; i++) {
      final options = [
        for (var a = 0; a < g.flasks.length; a++)
          for (var b = 0; b < g.flasks.length; b++)
            if (g.canPour(a, b)) (a, b),
      ];
      if (options.isEmpty) break;
      final (a, b) = options[Random(n * 100 + i).nextInt(options.length)];
      g.pour(a, b);
    }
    if (!g.isWon && g.isStuck && g.moves > 1) {
      // One pour before the end, so that the test makes the last one.
      while (g.isStuck) {
        g.undos = 9;
        lastPour = g.undo();
      }
      g.undos = 1;
      return (n, g.toJson());
    }
  }
  throw StateError('no dead end found');
}

Pour? lastPour;

void main() {
  test('every flask fits and can be tapped on every screen', () {
    // Board area at 320x568 with a 60 px banner, and larger ones.
    for (final size in const [Size(304, 290), Size(344, 370), Size(396, 640)]) {
      for (var n = 5; n <= 14; n++) {
        final layout = BoardLayout.of(size, n);
        expect(layout.topLefts.length, n);
        expect(layout.width, greaterThan(24), reason: '$size $n');
        for (var i = 0; i < n; i++) {
          final r = layout.flask(i);
          expect(r.left >= 0 && r.right <= size.width, isTrue);
          expect(r.top >= 0 && r.bottom <= size.height, isTrue);
          expect(layout.hit(r.center), i);
          for (var k = 0; k < i; k++) {
            expect(layout.flask(k).overlaps(r), isFalse);
          }
        }
      }
    }
  });

  for (final size in const [Size(320, 568), Size(360, 640), Size(412, 915)]) {
    testWidgets('all screens fit $size with large text', (tester) async {
      final (number, save) = deadEnd();
      final prefs = <String, Object>{
        'unlocked': 420,
        'stars': '321' * 139,
        'patterns': true,
      };
      for (final screen in [
        const HomeScreen(),
        const HelpScreen(),
        const LevelsScreen(),
        const SettingsScreen(),
        const GameScreen(level: 1),
        // Shows the introduction to mystery levels.
        const GameScreen(level: 400),
        const GameScreen(level: 419),
      ]) {
        await show(tester, screen, size: size, textScale: 1.3, prefs: prefs);
        expect(tester.takeException(), isNull, reason: '$screen');
        if (screen is GameScreen) {
          final g = state(tester);
          g.rewardTube();
          await tester.pumpAndSettle();
          expect(tester.takeException(), isNull, reason: '$screen');
        }
        if (screen is HelpScreen || screen is SettingsScreen) {
          await tester.drag(find.byType(ListView), const Offset(0, -900));
          await tester.pumpAndSettle();
          expect(tester.takeException(), isNull, reason: '$screen');
        }
      }
      // Dead end dialog with all its buttons.
      await show(
        tester,
        GameScreen(level: number),
        size: size,
        textScale: 1.3,
        prefs: {'unlocked': number, 'game': save},
      );
      await pour(tester, lastPour!.from, lastPour!.to);
      await tester.pumpAndSettle();
      expect(find.text('Start over'), findsOneWidget);
      expect(find.text('+1 tube'), findsNWidgets(2));
      expect(tester.takeException(), isNull);
    });
  }

  testWidgets('level 1 is won by tapping, and the next one follows', (
    tester,
  ) async {
    await show(
      tester,
      const GameScreen(level: 1),
      textScale: 1.3,
      size: const Size(320, 568),
    );
    expect(find.text('Tap a flask to pick it up'), findsOneWidget);
    final path = Solver.search(levelFor(1).flasks).path!;
    // Faster than the animations: taps must never get lost.
    for (final (from, to) in path) {
      await pour(tester, from, to);
    }
    expect(state(tester).game.isWon, isTrue);
    // Taps during the last animation change nothing.
    await tapFlask(tester, 0);
    await tester.pumpAndSettle();
    expect(tester.takeException(), isNull);
    expect(find.text('NEXT LEVEL'), findsOneWidget);
    expect(Progress.instance.unlocked, 2);
    expect(Progress.instance.starsOf(1), greaterThan(0));
    await tester.tap(find.text('NEXT LEVEL'));
    await tester.pumpAndSettle();
    expect(state(tester).game.level.number, 2);
    expect(state(tester).game.moves, 0);
  });

  testWidgets('a puzzle resumes where it was left', (tester) async {
    await show(tester, const HomeScreen(), prefs: {'unlocked': 12});
    await tester.tap(find.text('LEVEL 12'));
    await tester.pumpAndSettle();
    final (from, to) = Solver.search(levelFor(12).flasks).path!.first;
    await pour(tester, from, to);
    await tester.pumpAndSettle();
    final flasks = [...state(tester).game.flasks];
    await tester.tap(find.byTooltip('Back'));
    await tester.pumpAndSettle();
    expect(find.textContaining('In progress'), findsOneWidget);
    await tester.tap(find.text('LEVEL 12'));
    await tester.pumpAndSettle();
    expect(state(tester).game.moves, 1);
    expect(state(tester).game.flasks, flasks);
    await tester.tap(find.byTooltip('Start over'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Start over'));
    await tester.pumpAndSettle();
    expect(state(tester).game.moves, 0);
    expect(Progress.instance.savedGame(12), isNull);
  });

  testWidgets('a dead end offers undo, and undo gets out of it', (
    tester,
  ) async {
    final (number, save) = deadEnd();
    await show(
      tester,
      GameScreen(level: number),
      prefs: {'unlocked': number, 'game': save},
    );
    await pour(tester, lastPour!.from, lastPour!.to);
    await tester.pumpAndSettle();
    expect(find.text('Undo (1 left)'), findsOneWidget);
    await tester.tap(find.text('Undo (1 left)'));
    await tester.pumpAndSettle();
    expect(find.text('Undo (1 left)'), findsNothing);
    expect(state(tester).game.isStuck, isFalse);
    expect(state(tester).game.undos, 0);
    expect(find.text('+3 undo'), findsOneWidget);
  });

  testWidgets('videos: nothing is given without one, rewards work once', (
    tester,
  ) async {
    await show(tester, const GameScreen(level: 2), prefs: {'unlocked': 2});
    await tester.tap(find.text('+1 tube'));
    await tester.pumpAndSettle();
    expect(find.textContaining('No video available'), findsOneWidget);
    final s = state(tester);
    expect(s.game.flasks.length, 5);
    s.rewardTube();
    s.rewardTube();
    await tester.pumpAndSettle();
    expect(s.game.flasks.length, 6);
    s.rewardUndos();
    await tester.pump();
    expect(find.text('Undo 6'), findsOneWidget);
    expect(Progress.instance.savedGame(2), contains('"tube":true'));
  });

  testWidgets('screen readers get a description of every flask', (
    tester,
  ) async {
    final handle = tester.ensureSemantics();
    await show(
      tester,
      const GameScreen(level: 5),
      prefs: {'unlocked': 5, 'mysterySeen': true},
    );
    expect(
      find.semantics.byLabel(RegExp('Flask 1, from the top: .*hidden')),
      findsOneWidget,
    );
    expect(find.semantics.byLabel(RegExp('empty')), findsNWidgets(2));
    handle.dispose();
  });
}
