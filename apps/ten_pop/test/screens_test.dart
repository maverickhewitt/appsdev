import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:mav_store_kit/mav_store_kit.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:ten_pop/game/game.dart';
import 'package:ten_pop/screens/game_screen.dart';
import 'package:ten_pop/screens/home_screen.dart';
import 'package:ten_pop/services/progress.dart';
import 'package:ten_pop/theme.dart';
import 'package:ten_pop/widgets/board_view.dart';

const _moves = '0123456789abcdefghijklmnopqrstuvwxyz';
final _today = DateTime(2026, 12, 28, 9);

Future<void> start(Map<String, Object> saved) async {
  SharedPreferences.setMockInitialValues({'seenHelp': true, ...saved});
  await Progress.load();
}

Future<void> show(
  WidgetTester tester,
  Widget home, {
  Size size = const Size(360, 640),
  double textScale = 1,
}) async {
  tester.view.physicalSize = size;
  tester.view.devicePixelRatio = 1;
  tester.platformDispatcher.textScaleFactorTestValue = textScale;
  addTearDown(tester.view.reset);
  // Real letter widths; the test font is far too wide.
  await tester.runAsync(loadAppFonts);
  addTearDown(tester.platformDispatcher.clearTextScaleFactorTestValue);
  await tester.pumpWidget(MaterialApp(theme: buildTheme(), home: home));
  await tester.pumpAndSettle();
}

TenPopGame gameOf(WidgetTester tester) =>
    tester.state<GameScreenState>(find.byType(GameScreen)).game;

Future<void> tapCell(WidgetTester tester, int i) async {
  await tester.tapAt(
    tester.state<BoardViewState>(find.byType(BoardView)).cellCenter(i),
  );
  await tester.pump(const Duration(milliseconds: 20));
}

/// A stage 1 save with this board.
Map<String, Object> stageSave(String cells, {int granted = 0}) => {
  'game_stage':
      '{"id":1,"now":"$cells,40,0,0","granted":$granted,'
      '"history":["$cells,40,0,0"]}',
};

void main() {
  setUp(() => clock = () => _today);
  tearDown(() => clock = DateTime.now);

  for (final size in const [Size(320, 568), Size(360, 640), Size(412, 915)]) {
    testWidgets('screens and dialogs fit $size with large text', (
      tester,
    ) async {
      await start({'bestScore': 1234567, 'stage': 188, 'runScore': 987654});
      await show(tester, const HomeScreen(), size: size, textScale: 1.3);
      await tester.tap(find.byTooltip('How to play'));
      await tester.pumpAndSettle();
      expect(find.text('Got it'), findsOneWidget);
      await tester.tap(find.text('Got it'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Play stage 188'));
      await tester.pumpAndSettle();
      expect(find.byType(BoardView), findsOneWidget);
      await tester.tap(find.byTooltip('Start over'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Keep playing'));
      await tester.pumpAndSettle();
      await tester.tap(find.byTooltip('Back'));
      await tester.pumpAndSettle();
      await tester.ensureVisible(find.text('Daily board'));
      await tester.tap(find.text('Daily board'));
      await tester.pumpAndSettle();
      expect(find.text('Daily'), findsOneWidget);
      expect(gameOf(tester).mode, GameMode.daily);
      expect(tester.takeException(), isNull);

      // The tallest dialog.
      await start(stageSave('12'));
      await tester.pumpWidget(const SizedBox());
      await show(
        tester,
        const GameScreen(mode: GameMode.stage),
        size: size,
        textScale: 1.3,
      );
      await tester.pump(const Duration(milliseconds: 1100));
      await tester.pumpAndSettle();
      expect(find.text('No moves left'), findsWidgets);
      expect(tester.takeException(), isNull);
    });
  }

  testWidgets('first game opens the rules once', (tester) async {
    SharedPreferences.setMockInitialValues({});
    await Progress.load();
    await show(tester, const GameScreen(mode: GameMode.stage));
    expect(find.text('How to play'), findsWidgets);
    await tester.tap(find.text('Got it'));
    await tester.pumpAndSettle();
    expect(find.text('How to play'), findsNothing);
    expect(Progress.instance.seenHelp, isTrue);
  });

  for (final mode in GameMode.values) {
    testWidgets('a whole ${mode.name} board can be cleared by tapping', (
      tester,
    ) async {
      await start({});
      await show(tester, const HomeScreen());
      final button = mode == GameMode.stage ? 'Play stage 1' : 'Daily board';
      await tester.ensureVisible(find.text(button));
      await tester.tap(find.text(button));
      await tester.pumpAndSettle();
      final lines = File('test/solutions.txt').readAsLinesSync();
      final line = mode == GameMode.stage ? lines[0] : lines[300 + today % 366];
      for (final move in line.split('')) {
        if (move == '+') {
          await tester.tap(find.text('Add rows'));
        } else {
          final (a, b) = gameOf(tester).board.pairs()[_moves.indexOf(move)];
          final view = tester.state<BoardViewState>(find.byType(BoardView));
          final box = tester.getRect(find.byType(BoardView));
          for (final i in [a, b]) {
            // Long boards scroll.
            final off = view.cellCenter(i).dy;
            if (off > box.bottom - 5 || off < box.top + 5) {
              await tester.drag(
                find.byType(BoardView),
                Offset(0, box.center.dy - off),
                touchSlopY: 0,
              );
              await tester.pumpAndSettle();
            }
            await tapCell(tester, i);
          }
        }
        if (!gameOf(tester).isCleared) await tester.pumpAndSettle();
      }
      expect(gameOf(tester).isCleared, isTrue);
      final score = gameOf(tester).score;
      await tester.pump(const Duration(milliseconds: 800));
      await tester.pumpAndSettle();
      if (mode == GameMode.stage) {
        expect(find.text('Stage 1 clear!'), findsWidgets);
        expect(Progress.instance.stage, 2);
        expect(Progress.instance.bestScore, score);
        await tester.tap(find.text('Next stage'));
        await tester.pumpAndSettle();
        expect(gameOf(tester).id, 2);
        expect(gameOf(tester).score, score);
      } else {
        expect(find.text('Daily cleared!'), findsWidgets);
        expect(Progress.instance.streakOn(today), 1);
        await tester.tap(find.text('Home'));
        await tester.pumpAndSettle();
        expect(find.text('Daily board cleared'), findsOneWidget);
        expect(find.text('Daily streak: 1'), findsOneWidget);
      }
      expect(tester.takeException(), isNull);
    });
  }

  testWidgets('a blocked or wrong pair clears nothing; undo steps back', (
    tester,
  ) async {
    await start(stageSave('773512', granted: 2));
    await show(tester, const GameScreen(mode: GameMode.stage));
    await tapCell(tester, 0);
    await tapCell(tester, 2); // 7 and 3 with a 7 between
    await tester.pumpAndSettle();
    expect(gameOf(tester).board.encode(), '773512');
    await tapCell(tester, 3); // 5, then 1: moves the selection
    await tapCell(tester, 4);
    expect(gameOf(tester).board.encode(), '773512');
    await tapCell(tester, 4);
    await tapCell(tester, 0);
    await tapCell(tester, 1);
    await tester.pumpAndSettle();
    expect(gameOf(tester).board.encode(), 'gg3512');
    expect(find.text('No pairs left. Tap Add rows!'), findsOneWidget);
    await tester.tap(find.byTooltip('Undo'));
    await tester.pumpAndSettle();
    expect(gameOf(tester).board.encode(), '773512');
  });

  testWidgets('hints and + rows run out, and videos refill them', (
    tester,
  ) async {
    await start({...stageSave('773512'), 'hints': 1});
    await show(tester, const GameScreen(mode: GameMode.stage));
    await tester.tap(find.byTooltip('Hint'));
    await tester.pumpAndSettle();
    expect(Progress.instance.hints, 0);
    // The same hint again is free.
    await tester.tap(find.byTooltip('Hint'));
    await tester.pumpAndSettle();
    expect(find.text('More hints?'), findsNothing);
    await tapCell(tester, 0);
    await tapCell(tester, 1);
    await tester.pump(const Duration(milliseconds: 1100));
    await tester.pumpAndSettle();
    expect(find.text('No moves left'), findsWidgets);
    // No ad in tests: nothing is granted and the board stays.
    await tester.tap(find.text('Get 2 + charges'));
    await tester.pumpAndSettle();
    expect(find.text('No video available. Try again soon.'), findsOneWidget);
    expect(gameOf(tester).charges, 0);
    final state = tester.state<GameScreenState>(find.byType(GameScreen));
    state
      ..grantCharges()
      ..grantHints();
    await tester.pumpAndSettle(const Duration(seconds: 3));
    expect(gameOf(tester).charges, 2);
    expect(Progress.instance.hints, 3);
    await tester.tap(find.text('Add rows'));
    await tester.pumpAndSettle();
    expect(gameOf(tester).board.encode(), 'gg35123512');
    expect(gameOf(tester).charges, 1);
  });

  testWidgets('play again after game over ends the run', (tester) async {
    await start({...stageSave('12'), 'runScore': 40});
    await show(tester, const GameScreen(mode: GameMode.stage));
    await tester.pump(const Duration(milliseconds: 1100));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Play again'));
    await tester.pumpAndSettle();
    expect(gameOf(tester).score, 0);
    expect(gameOf(tester).id, 1);
    expect(gameOf(tester).board.liveCount, 18);
    expect(Progress.instance.runScore, 0);
  });

  testWidgets('a started board is resumed', (tester) async {
    await start(stageSave('773512', granted: 1));
    await show(tester, const HomeScreen());
    await tester.tap(find.text('Continue stage 1'));
    await tester.pumpAndSettle();
    expect(gameOf(tester).board.encode(), '773512');
  });
}
