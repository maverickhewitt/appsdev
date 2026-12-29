import 'dart:convert';

import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:sum_grid/game/daily.dart';
import 'package:sum_grid/game/generator.dart';
import 'package:sum_grid/game/session.dart';
import 'package:sum_grid/main.dart';
import 'package:sum_grid/screens/calendar_screen.dart';
import 'package:sum_grid/screens/game_screen.dart';
import 'package:sum_grid/screens/home_screen.dart';
import 'package:sum_grid/screens/how_to_screen.dart';
import 'package:sum_grid/services/progress.dart';
import 'package:sum_grid/theme.dart';
import 'package:sum_grid/widgets/play_field.dart';

final today = DateTime(2026, 12, 24, 10); // a Thursday

Future<void> prefs([Map<String, Object> values = const {}]) async {
  SharedPreferences.setMockInitialValues(values);
  await Progress.load();
}

void phone(WidgetTester t, Size size) {
  t.view.physicalSize = size;
  t.view.devicePixelRatio = 1;
  addTearDown(t.view.reset);
}

Future<void> show(WidgetTester t, Widget page, {double scale = 1}) async {
  await t.pumpWidget(
    MaterialApp(
      theme: buildTheme(),
      builder: (context, child) => MediaQuery(
        data: MediaQuery.of(context)
            .copyWith(textScaler: TextScaler.linear(scale)),
        child: child!,
      ),
      home: page,
    ),
  );
  await t.pumpAndSettle();
}

GameScreenState game(WidgetTester t) => t.state(find.byType(GameScreen));

Offset cellPoint(WidgetTester t, int cell) {
  final f = t.state<PlayFieldState>(find.byType(PlayField));
  return t.getTopLeft(find.byType(PlayField)) + f.layout!.cell(cell).center;
}

Offset trayPoint(WidgetTester t, int tile) {
  final f = t.state<PlayFieldState>(find.byType(PlayField));
  return t.getTopLeft(find.byType(PlayField)) + f.layout!.traySlot(tile).center;
}

/// A free tile with the right number for [cell].
int tileFor(Session s, int cell) =>
    [for (var i = 0; i < s.puzzle.tiles.length; i++) i].firstWhere(
      (i) =>
          s.puzzle.tiles[i] == s.puzzle.solution[cell] &&
          (s.cellOf(i) == null || s.wrongCells.contains(s.cellOf(i))),
    );

/// Fills the blanks by hand, taking turns between the three ways to do it.
Future<void> solve(WidgetTester t) async {
  final s = game(t).session;
  for (final (n, cell) in s.puzzle.blanks.indexed) {
    if (s.valueAt(cell) == s.puzzle.solution[cell]) continue;
    final tile = tileFor(s, cell);
    if (n % 3 == 0) {
      // The tile floats above the finger, so let go a little lower.
      final lift =
          t.state<PlayFieldState>(find.byType(PlayField)).layout!.tile * 0.7;
      final g = await t.startGesture(trayPoint(t, tile));
      await g.moveBy(const Offset(0, -30));
      await t.pump(const Duration(milliseconds: 50));
      await g.moveTo(cellPoint(t, cell) + Offset(0, lift));
      await t.pump(const Duration(milliseconds: 200));
      await g.up();
    } else if (n % 3 == 1) {
      await t.tapAt(trayPoint(t, tile));
      await t.pump();
      await t.tapAt(cellPoint(t, cell));
    } else {
      await t.tapAt(cellPoint(t, cell));
      await t.pump();
      await t.tapAt(trayPoint(t, tile));
    }
    await t.pump(const Duration(milliseconds: 100));
    expect(s.at[cell], tile, reason: 'move $n');
  }
}

void main() {
  setUp(() => clock = () => today);
  tearDown(() => clock = DateTime.now);

  for (final (size, scale) in const [
    (Size(320, 568), 1.3),
    (Size(360, 640), 1.3),
    (Size(412, 915), 1.0),
  ]) {
    group('${size.width.toInt()}x${size.height.toInt()} at $scale', () {
      testWidgets('home, help and calendar fit', (t) async {
        phone(t, size);
        await prefs({
          for (final d in Difficulty.values) 'number_${d.name}': 1234,
          'save_medium': '{}',
          'daily_done': '{"2026-12-23":true,"2026-12-20":false}',
        });
        // The banner takes 60 px of a real screen.
        for (final page in const <Widget>[
          HomeScreen(),
          HowToScreen(),
          CalendarScreen(),
        ]) {
          await show(
            t,
            Column(
              children: [
                Expanded(child: page),
                const SizedBox(height: 60),
              ],
            ),
            scale: scale,
          );
          expect(t.takeException(), isNull, reason: '$page');
        }
      });

      testWidgets('every mode and dialog fits', (t) async {
        phone(t, size);
        await prefs({'checks': 99});
        for (final page in [
          for (final d in Difficulty.values)
            GameScreen.endless(d, key: ValueKey(d)),
          GameScreen.daily(dayOf(today)),
        ]) {
          await show(
            t,
            Column(
              children: [
                Expanded(child: page),
                const SizedBox(height: 60),
              ],
            ),
            scale: scale,
          );
          final field = t.state<PlayFieldState>(find.byType(PlayField));
          expect(field.layout!.unit, greaterThan(24));
          // Board and tray stay inside their box and apart.
          final l = field.layout!;
          for (var c = 0; c < l.puzzle.cells.length; c++) {
            expect((Offset.zero & l.size).contains(l.cell(c).topLeft), isTrue);
            expect(l.cell(c).bottom, lessThan(l.trayRect.top));
          }
          expect(l.trayRect.bottom, lessThanOrEqualTo(l.size.height));
          game(t).applyHint();
          await t.pumpAndSettle();
          await t.tap(find.byTooltip('Check'));
          await t.pumpAndSettle();
          expect(t.takeException(), isNull);
        }
        final s = game(t).session;
        final free = s.puzzle.blanks.firstWhere((b) => s.at[b] == null);
        await t.tapAt(trayPoint(t, tileFor(s, free)));
        await t.tapAt(cellPoint(t, free));
        await t.pumpAndSettle();
        await t.tap(find.byTooltip('Restart'));
        await t.pumpAndSettle();
        expect(find.text('START OVER?'), findsWidgets);
        await t.tap(find.text('START OVER').last);
        await t.pumpAndSettle();
        expect(s.hasLoose, isFalse);
        expect(t.takeException(), isNull);
        await solve(t);
        await t.pump(const Duration(milliseconds: 1400));
        await t.pumpAndSettle();
        expect(find.text('DONE'), findsOneWidget);
        expect(t.takeException(), isNull);
      });
    });
  }

  testWidgets('first game shows the rules, then plays to a win by hand', (
    t,
  ) async {
    phone(t, const Size(360, 640));
    await prefs();
    await t.pumpWidget(const SumGridApp());
    await t.tap(find.text('EASY'));
    await t.pumpAndSettle();
    expect(find.text('How to play'), findsWidgets);
    await t.tap(find.text('GOT IT'));
    await t.pumpAndSettle();
    await solve(t);
    // Saved at once, before the dialog.
    expect(Progress.instance.number(Difficulty.easy), 2);
    expect(Progress.instance.best(Difficulty.easy), isNotNull);
    await t.pump(const Duration(milliseconds: 1400));
    await t.pumpAndSettle();
    expect(find.text('SOLVED!'), findsWidgets);
    await t.tap(find.text('NEXT PUZZLE'));
    await t.pumpAndSettle();
    expect(find.text('Easy 2'), findsOneWidget);
    expect(game(t).session.filled, 0);
    await solve(t);
    await t.pump(const Duration(milliseconds: 1400));
    await t.pumpAndSettle();
    await t.tap(find.text('HOME'));
    await t.pumpAndSettle();
    expect(find.text('No. 3'), findsOneWidget);
    expect(find.text('EASY'), findsOneWidget);
  });

  testWidgets('a daily on its day starts a streak and marks the calendar', (
    t,
  ) async {
    phone(t, const Size(412, 915));
    await prefs({'seen_help': true, 'daily_done': '{"2026-12-23":true}'});
    await t.pumpWidget(const SumGridApp());
    await t.tap(find.text('DAILY'));
    await t.pumpAndSettle();
    await solve(t);
    await t.pump(const Duration(milliseconds: 1400));
    await t.pumpAndSettle();
    expect(find.textContaining('Streak: 2 days'), findsOneWidget);
    await t.tap(find.text('DONE'));
    await t.pumpAndSettle();
    expect(find.text('2 days'), findsOneWidget);
    await t.tap(find.text('DAILY DONE'));
    await t.pumpAndSettle();
    expect(find.text('SOLVED TODAY'), findsOneWidget);
    // An older day can be caught up on, without touching the streak.
    await t.tap(find.text('21'));
    await t.pumpAndSettle();
    await solve(t);
    await t.pump(const Duration(milliseconds: 1400));
    await t.pumpAndSettle();
    expect(find.textContaining('Streak'), findsNothing);
    await t.tap(find.text('DONE'));
    await t.pumpAndSettle();
    expect(Progress.instance.dailies['2026-12-21'], isFalse);
    expect(Progress.instance.streak, 2);
    expect(Progress.instance.bestStreak, 2);
  });

  testWidgets('a puzzle resumes with its tiles and time', (t) async {
    phone(t, const Size(360, 640));
    await prefs();
    await show(t, const GameScreen.endless(Difficulty.hard));
    final s = game(t).session;
    final cell = s.puzzle.blanks.first;
    await t.tapAt(trayPoint(t, 3));
    await t.tapAt(cellPoint(t, cell));
    await t.pump(const Duration(seconds: 5));
    await show(t, const SizedBox());
    await show(t, const GameScreen.endless(Difficulty.hard));
    final back = game(t).session;
    expect(back, isNot(same(s)));
    expect(back.at[cell], 3);
    expect(back.seconds, greaterThanOrEqualTo(5));
    // Tapping the tile returns it, and undo puts it back.
    await t.tapAt(cellPoint(t, cell));
    await t.pumpAndSettle();
    expect(back.at[cell], isNull);
    await t.tap(find.byTooltip('Undo'));
    await t.pumpAndSettle();
    expect(back.at[cell], 3);
    // Dragging it off the board returns it too.
    await t.dragFrom(cellPoint(t, cell), trayPoint(t, 0) - cellPoint(t, cell));
    await t.pumpAndSettle();
    expect(back.at[cell], isNull);
  });

  testWidgets('a damaged save starts the puzzle afresh', (t) async {
    phone(t, const Size(360, 640));
    await prefs({
      'save_easy': '{"at":[1,2',
      'hints': 'x',
      'daily_done': jsonEncode([1]),
    });
    await show(t, const GameScreen.endless(Difficulty.easy));
    expect(game(t).session.filled, 0);
    expect(Progress.instance.hints, Progress.startHints);
    expect(Progress.instance.streak, 0);
    expect(t.takeException(), isNull);
  });

  testWidgets('free helpers run out; then only a video helps', (t) async {
    phone(t, const Size(360, 640));
    await prefs({'hints': 1, 'checks': 0});
    await show(t, const GameScreen.endless(Difficulty.expert));
    final s = game(t).session;
    await t.tap(find.byTooltip('Hint'));
    await t.pumpAndSettle();
    expect(Progress.instance.hints, 0);
    expect(s.hintsUsed, 1);
    // No ad is loaded in tests: nothing is given away.
    await t.tap(find.byTooltip('Hint'));
    await t.pumpAndSettle();
    expect(find.text('No video available. Try again soon.'), findsOneWidget);
    expect(s.hintsUsed, 1);
    await t.pump(const Duration(seconds: 3));
    await t.pumpAndSettle();
    await t.tap(find.byTooltip('Check'));
    await t.pumpAndSettle();
    expect(s.checksUsed, 0);
    // The reward itself.
    game(t).applyHint();
    game(t).applyCheck();
    await t.pumpAndSettle();
    expect(s.hintsUsed, 2);
    expect(find.text('No mistakes so far. Keep going!'), findsOneWidget);
    final blank = s.puzzle.blanks.firstWhere((b) => s.at[b] == null);
    final wrong = [for (var i = 0; i < s.puzzle.tiles.length; i++) i]
        .firstWhere(
          (i) =>
              s.cellOf(i) == null &&
              s.puzzle.tiles[i] != s.puzzle.solution[blank],
        );
    s.place(wrong, blank);
    game(t).applyCheck();
    await t.pumpAndSettle();
    expect(find.text('One tile is in the wrong place.'), findsOneWidget);
  });

  testWidgets('hints alone can finish a puzzle once', (t) async {
    phone(t, const Size(360, 640));
    await prefs();
    await show(t, const GameScreen.endless(Difficulty.easy));
    for (var i = 0; i < 12; i++) {
      game(t).applyHint();
    }
    await t.pump(const Duration(milliseconds: 1400));
    await t.pumpAndSettle();
    expect(find.text('SOLVED!'), findsWidgets);
    expect(Progress.instance.number(Difficulty.easy), 2);
  });
}
