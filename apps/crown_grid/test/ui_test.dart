import 'package:crown_grid/game/boards.dart';
import 'package:crown_grid/game/crown_game.dart';
import 'package:crown_grid/game/puzzle.dart';
import 'package:crown_grid/screens/boards_screen.dart';
import 'package:crown_grid/screens/daily_screen.dart';
import 'package:crown_grid/screens/game_screen.dart';
import 'package:crown_grid/screens/help_screen.dart';
import 'package:crown_grid/screens/home_screen.dart';
import 'package:crown_grid/screens/settings_screen.dart';
import 'package:crown_grid/services/progress.dart';
import 'package:crown_grid/theme.dart';
import 'package:crown_grid/widgets/board_painter.dart';
import 'package:crown_grid/widgets/board_view.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mav_store_kit/mav_store_kit.dart';
import 'package:material_ui/material_ui.dart';
import 'package:shared_preferences/shared_preferences.dart';

Offset cellCenter(WidgetTester tester, int cell) {
  final box = tester.getRect(find.byType(BoardView));
  final size = tester.widget<BoardView>(find.byType(BoardView)).scene.size;
  return box.topLeft + BoardGeometry(box.width, size).rect(cell).center;
}

Future<void> crown(WidgetTester tester, int cell) async {
  await tester.tapAt(cellCenter(tester, cell));
  await tester.pump(const Duration(milliseconds: 50));
  await tester.tapAt(cellCenter(tester, cell));
  await tester.pump(const Duration(milliseconds: 50));
}

GameScreenState state(WidgetTester tester) =>
    tester.state(find.byType(GameScreen));

void main() {
  Future<void> show(
    WidgetTester tester,
    Widget screen, {
    Size size = const Size(360, 640),
    double scale = 1,
    double banner = 0,
    Map<String, Object> data = const {'seenHelp': true},
  }) async {
    await tester.runAsync(loadAppFonts);
    SharedPreferences.setMockInitialValues(data);
    await Progress.load();
    Progress.clock = () => DateTime(2026, 12, 28, 9);
    addTearDown(() => Progress.clock = DateTime.now);
    tester.view.physicalSize = size;
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);
    await tester.pumpWidget(
      MaterialApp(
        theme: buildTheme(),
        // The banner is empty in tests, so its space is taken away here.
        builder: (context, child) => Padding(
          padding: EdgeInsets.only(bottom: banner),
          child: MediaQuery(
            data: MediaQuery.of(context)
                .copyWith(textScaler: TextScaler.linear(scale)),
            child: child!,
          ),
        ),
        home: screen,
      ),
    );
    await tester.pump(const Duration(milliseconds: 400));
  }

  final screens = <String, Widget Function()>{
    'home': () => const HomeScreen(),
    'help': () => const HelpScreen(),
    'settings': () => const SettingsScreen(),
    'boards': () => const BoardsScreen(size: 9),
    'daily': () => const DailyScreen(),
    'game 5': () => const GameScreen.board(size: 5, index: 0),
    'game 9': () => const GameScreen.board(size: 9, index: 149),
    'game daily': () => const GameScreen.daily(day: 20815),
  };
  for (final MapEntry(key: name, value: screen) in screens.entries) {
    testWidgets('$name fits small and large phones with big text', (
      tester,
    ) async {
      for (final size in const [
        Size(320, 568),
        Size(360, 640),
        Size(412, 915),
      ]) {
        for (final scale in [1.0, 1.3]) {
          await show(
            tester,
            screen(),
            size: size,
            scale: scale,
            banner: 90,
            data: {
              'seenHelp': true,
              'best_5': 3725,
              'best_9': 3725,
              'lastSize': 9,
              'times_9': '3700,59,-1',
            },
          );
          expect(tester.takeException(), isNull, reason: '$size $scale');
          await tester.pumpWidget(const SizedBox());
        }
      }
    });
  }

  testWidgets('hint panel, check and win dialogs fit the smallest phone', (
    tester,
  ) async {
    await show(
      tester,
      const GameScreen.board(size: 8, index: 149),
      size: const Size(320, 568),
      scale: 1.3,
    );
    // Every hint of the hardest board, applied one by one to the win.
    Progress.instance.hints = 99;
    for (var i = 0; i < 60 && !state(tester).game.isSolved; i++) {
      await tester.tap(find.byIcon(Icons.lightbulb_rounded));
      await tester.pump(const Duration(milliseconds: 100));
      expect(tester.takeException(), isNull);
      expect(find.text('Got it'), findsOneWidget);
      if (i == 1) {
        await tester.tap(find.text('Got it'));
        await tester.pump(const Duration(milliseconds: 100));
        await tester.tap(find.byIcon(Icons.fact_check_rounded));
        await tester.pump();
        await tester.pump(const Duration(milliseconds: 400));
        expect(find.text('CHECK BOARD?'), findsWidgets);
        expect(tester.takeException(), isNull);
        await tester.tap(find.text('KEEP PLAYING'));
        await tester.pump();
        await tester.pump(const Duration(milliseconds: 400));
        final hints = Progress.instance.hints;
        await tester.tap(find.byIcon(Icons.lightbulb_rounded));
        await tester.pump(const Duration(milliseconds: 100));
        expect(Progress.instance.hints, hints, reason: 'same hint is free');
      }
      await tester.tap(find.text('Do it'));
      await tester.pump(const Duration(milliseconds: 100));
    }
    expect(state(tester).game.isSolved, isTrue);
    await tester.pumpAndSettle(const Duration(milliseconds: 100));
    expect(find.text('BOARD SOLVED!'), findsWidgets);
    expect(tester.takeException(), isNull);
    expect(Progress.instance.bestTime(8), isNull);
    expect(Progress.instance.times(8).last, -1);
  });

  testWidgets('playing by touch: drag, crowns, win, next board', (
    tester,
  ) async {
    await show(tester, const HomeScreen(), data: {'lastSize': 5});
    await tester.tap(find.text('PLAY'));
    await tester.pumpAndSettle();
    expect(find.text('HOW TO PLAY'), findsWidgets, reason: 'first run');
    await tester.tap(find.text('GOT IT'));
    await tester.pumpAndSettle();

    final p = CrownPuzzle.parse(boardPacks[5]!.first);
    final other = p.solution[0] == 0 ? 4 : 0;
    await crown(tester, other);
    await crown(tester, p.solution[0]);
    expect(find.text('Two crowns in row 1'), findsOneWidget);
    await tester.tap(find.byIcon(Icons.cleaning_services_rounded));
    await tester.pump();

    final g = await tester.startGesture(cellCenter(tester, 0));
    await g.moveTo(cellCenter(tester, 4));
    await g.up();
    await tester.pump();
    expect(state(tester).game.crosses, {0, 1, 2, 3, 4});
    await tester.tap(find.byIcon(Icons.undo_rounded));
    await tester.pump(const Duration(seconds: 3));
    expect(state(tester).game.isEmpty, isTrue);

    for (var r = 0; r < 5; r++) {
      await crown(tester, r * 5 + p.solution[r]);
    }
    expect(Progress.instance.solvedCount(5), 1, reason: 'saved at once');
    expect(Progress.instance.hasGame(Progress.boardKey(5, 0)), isFalse);
    await tester.tapAt(cellCenter(tester, 0)); // locked after the win
    await tester.pumpAndSettle();
    expect(state(tester).game.isSolved, isTrue);
    expect(find.text('BOARD SOLVED!'), findsWidgets);
    expect(find.textContaining('New best'), findsOneWidget);
    await tester.tap(find.text('NEXT BOARD'));
    await tester.pumpAndSettle();
    expect(find.text('5×5  No. 2'), findsWidgets);
    expect(state(tester).game.isEmpty, isTrue);
  });

  testWidgets('an unfinished board resumes', (tester) async {
    await show(
      tester,
      const HomeScreen(),
      data: {'seenHelp': true, 'lastSize': 7},
    );
    await tester.tap(find.text('PLAY'));
    await tester.pumpAndSettle();
    await crown(tester, 10);
    await tester.pump(const Duration(seconds: 4));
    await tester.tap(find.byIcon(Icons.arrow_back_rounded));
    await tester.pumpAndSettle();
    await tester.tap(find.text('CONTINUE'));
    await tester.pumpAndSettle();
    expect(state(tester).game[10], Mark.crown);
    expect(state(tester).game.seconds, greaterThanOrEqualTo(4));
  });

  testWidgets('daily crown: solve, streak, bonus hint', (tester) async {
    await show(tester, const DailyScreen());
    await tester.tap(find.text('PLAY 6×6'));
    await tester.pumpAndSettle();
    final p = state(tester).game.puzzle;
    for (var r = 0; r < 6; r++) {
      await crown(tester, r * 6 + p.solution[r]);
    }
    await tester.pumpAndSettle();
    expect(find.textContaining('Streak: 1 day'), findsOneWidget);
    await tester.tap(find.text('DONE'));
    await tester.pumpAndSettle();
    expect(find.text('SOLVED TODAY'), findsOneWidget);
    expect(Progress.instance.hints, 4);
  });

  testWidgets('videos: none available, then their rewards', (tester) async {
    await show(
      tester,
      const GameScreen.board(size: 6, index: 0),
      data: {'seenHelp': true, 'hints': 0},
    );
    await tester.tap(find.byIcon(Icons.lightbulb_rounded));
    await tester.pump(const Duration(milliseconds: 500));
    expect(find.text('No video available. Try again soon.'), findsOneWidget);
    expect(state(tester).game.assisted, isFalse);

    await tester.pumpAndSettle(const Duration(seconds: 1)); // snack bar gone
    state(tester).grantHints();
    await tester.pump(const Duration(milliseconds: 500));
    expect(find.text('Do it'), findsOneWidget);
    expect(Progress.instance.hints, 1);
    await tester.tap(find.text('Got it'));
    await tester.pump(const Duration(milliseconds: 500));

    final p = state(tester).game.puzzle;
    await crown(tester, (p.solution[0] + 1) % 6);
    state(tester).checkBoard();
    await tester.pump(const Duration(milliseconds: 500));
    expect(find.text('1 mistake removed.'), findsOneWidget);
    expect(state(tester).game.crowns, isEmpty);
    expect(Progress.instance.hints, 1);
    state(tester).checkBoard();
    await tester.pump(const Duration(seconds: 3));
    expect(Progress.instance.hints, 2, reason: 'nothing wrong pays a hint');
  });

  testWidgets('auto-× shows ruled out cells', (tester) async {
    await show(
      tester,
      const GameScreen.board(size: 6, index: 0),
      data: {'seenHelp': true, 'autoCross': true},
    );
    await crown(tester, 0);
    final scene = tester.widget<BoardView>(find.byType(BoardView)).scene;
    expect(scene.softCrosses, containsAll([1, 6, 7]));
    await tester.pumpAndSettle();
  });

  testWidgets('locked boards stay closed', (tester) async {
    await show(tester, const BoardsScreen(size: 5));
    await tester.tap(find.text('10'));
    await tester.pump(const Duration(milliseconds: 500));
    expect(find.byType(GameScreen), findsNothing);
    expect(find.text('Solve the open boards first.'), findsOneWidget);
    await tester.pump(const Duration(seconds: 3));
  });
}
