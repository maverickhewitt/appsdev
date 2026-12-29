// ignore_for_file: invalid_use_of_visible_for_testing_member
// Redraws every store picture and launcher icon from the real app widgets:
//   flutter test tool/store_test.dart
import 'package:flutter_test/flutter_test.dart';
import 'package:mav_store_kit/mav_store_kit.dart';
import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:sum_grid/game/daily.dart';
import 'package:sum_grid/game/session.dart';
import 'package:sum_grid/main.dart';
import 'package:sum_grid/screens/game_screen.dart';
import 'package:sum_grid/services/progress.dart';
import 'package:sum_grid/theme.dart';
import 'package:sum_grid/widgets/equation_art.dart';
import 'package:sum_grid/widgets/notebook.dart';
import 'package:sum_grid/widgets/play_field.dart';

Future<void> tap(WidgetTester t, Finder f) async {
  await t.tap(f);
  await settle(t);
}

Future<void> settle(WidgetTester t) async {
  for (var i = 0; i < 50; i++) {
    await t.pump(const Duration(milliseconds: 25));
  }
}

Session session(WidgetTester t) =>
    t.state<GameScreenState>(find.byType(GameScreen)).session;

/// Point inside the scaled phone frame.
Offset at(WidgetTester t, Offset inField) {
  final box = t.renderObject<RenderBox>(find.byType(PlayField));
  return box.localToGlobal(inField);
}

/// Taps right tiles onto the first [count] free blanks.
Future<void> fill(WidgetTester t, int count) async {
  final s = session(t);
  final l = t.state<PlayFieldState>(find.byType(PlayField)).layout!;
  for (var n = 0; n < count; n++) {
    final cell = s.puzzle.blanks.firstWhere((b) => s.at[b] == null);
    final tile = [for (var i = 0; i < s.puzzle.tiles.length; i++) i].firstWhere(
      (i) =>
          s.cellOf(i) == null && s.puzzle.tiles[i] == s.puzzle.solution[cell],
    );
    await t.tapAt(at(t, l.traySlot(tile).center));
    await t.pump(const Duration(milliseconds: 20));
    await t.tapAt(at(t, l.cell(cell).center));
    await settle(t);
  }
}

void main() {
  setUp(() async {
    clock = () => DateTime(2026, 12, 24, 10);
    SharedPreferences.setMockInitialValues({
      'seen_help': true,
      'number_easy': 24,
      'number_medium': 21,
      'number_hard': 9,
      'number_expert': 4,
      'best_streak': 9,
      'daily_done':
          '{"2026-12-02":true,"2026-12-03":true,"2026-12-04":true,'
          '"2026-12-05":true,"2026-12-06":true,"2026-12-07":true,'
          '"2026-12-08":true,"2026-12-09":true,"2026-12-10":true,'
          '"2026-12-12":false,"2026-12-14":false,'
          '"2026-12-19":true,"2026-12-20":true,"2026-12-21":true,'
          '"2026-12-22":true,"2026-12-23":true}',
    });
    await Progress.load();
  });
  tearDown(() => clock = DateTime.now);

  testWidgets('icons', (tester) async {
    addTearDown(tester.view.reset);
    await writeIcons(
      tester,
      theme: buildTheme(),
      top: const Color(0xFF6D66F5),
      bottom: Pal.indigoDeep,
      emblem: Center(child: EquationArt.icon()),
    );
  });

  testWidgets('feature graphic', (tester) async {
    addTearDown(tester.view.reset);
    await writeFeatureGraphic(
      tester,
      theme: buildTheme(),
      child: Notebook(
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 64, vertical: 50),
          child: Row(
            children: [
              SizedBox(width: 370, child: EquationArt.logo()),
              const SizedBox(width: 46),
              const Expanded(
                child: FittedBox(
                  child: Column(
                    children: [
                      OutlinedText('SUM GRID', size: 100, color: Pal.tile),
                      SizedBox(height: 14),
                      Text(
                        'Crossword of numbers',
                        style: TextStyle(
                          fontFamily: gameFont,
                          fontWeight: FontWeight.w700,
                          fontSize: 42,
                          color: Pal.dark,
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  });

  testWidgets('screenshot 1', (tester) async {
    addTearDown(tester.view.reset);
    await writeScreenshot(
      tester,
      number: 1,
      theme: buildTheme(),
      title: 'FILL THE GRID',
      subtitle: 'Make every equation true, across and down',
      app: const SumGridApp(),
      drive: (t) async {
        await tap(t, find.text('MEDIUM'));
        await fill(t, 4);
      },
    );
  });

  testWidgets('screenshot 2', (tester) async {
    addTearDown(tester.view.reset);
    await writeScreenshot(
      tester,
      number: 2,
      theme: buildTheme(),
      title: 'HINTS THAT EXPLAIN',
      subtitle: 'See why a number must be right',
      app: const SumGridApp(),
      drive: (t) async {
        await tap(t, find.text('EXPERT'));
        await fill(t, 6);
        await tap(t, find.byTooltip('Hint'));
      },
    );
  });

  testWidgets('screenshot 3', (tester) async {
    addTearDown(tester.view.reset);
    await writeScreenshot(
      tester,
      number: 3,
      theme: buildTheme(),
      title: 'DAILY CHALLENGE',
      subtitle: 'A new grid each day. Keep your streak!',
      app: const SumGridApp(),
      drive: (t) => tap(t, find.byTooltip('Streak calendar')),
    );
  });

  testWidgets('screenshot 4', (tester) async {
    addTearDown(tester.view.reset);
    await writeScreenshot(
      tester,
      number: 4,
      theme: buildTheme(),
      title: 'FOUR DIFFICULTIES',
      subtitle: 'Endless puzzles from Easy to Expert',
      app: const SumGridApp(),
      drive: settle,
    );
  });
}
