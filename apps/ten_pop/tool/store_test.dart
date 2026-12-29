// ignore_for_file: invalid_use_of_visible_for_testing_member
// Redraws every store picture and launcher icon from the real app widgets:
//   flutter test tool/store_test.dart
import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:mav_store_kit/mav_store_kit.dart';
import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:ten_pop/game/board.dart';
import 'package:ten_pop/game/game.dart';
import 'package:ten_pop/main.dart';
import 'package:ten_pop/screens/game_screen.dart';
import 'package:ten_pop/services/progress.dart';
import 'package:ten_pop/theme.dart';
import 'package:ten_pop/widgets/board_view.dart';
import 'package:ten_pop/widgets/tile_painter.dart';

const _moves = '0123456789abcdefghijklmnopqrstuvwxyz';
final _lines = File('test/solutions.txt').readAsLinesSync();
final _day = DateTime(2026, 12, 28);

/// A real game played along its solution, up to [stop] moves from the end.
TenPopGame _played(TenPopGame game, int line, {required int stop}) {
  final moves = _lines[line];
  for (final move in moves.substring(0, moves.length - stop).split('')) {
    if (move == '+') {
      game.addRows();
    } else {
      final (a, b) = game.board.pairs()[_moves.indexOf(move)];
      game.tryMatch(a, b);
    }
  }
  return game;
}

Future<void> _start(Map<String, Object> saved) async {
  SharedPreferences.setMockInitialValues({'seenHelp': true, ...saved});
  await Progress.load();
}

Future<void> _open(WidgetTester tester, String button) async {
  await tester.ensureVisible(find.textContaining(button));
  await tester.tap(find.textContaining(button));
  for (var i = 0; i < 12; i++) {
    await tester.pump(const Duration(milliseconds: 100));
  }
}

/// Taps the pair at [n] in the list of open pairs.
Future<void> _match(WidgetTester tester, int n) async {
  final game = tester.state<GameScreenState>(find.byType(GameScreen)).game;
  final view = tester.state<BoardViewState>(find.byType(BoardView));
  final (a, b) = game.board.pairs()[n];
  await tester.tapAt(view.cellCenter(a));
  await tester.pump(const Duration(milliseconds: 30));
  await tester.tapAt(view.cellCenter(b));
  await tester.pump(const Duration(milliseconds: 30));
}

void main() {
  setUp(() {
    clock = () => _day;
    return _start({});
  });

  testWidgets('icons', (tester) async {
    addTearDown(tester.view.reset);
    await writeIcons(
      tester,
      theme: buildTheme(),
      top: appStyle.backgroundTop,
      bottom: appStyle.backgroundBottom,
      emblem: const LogoArt(size: 100),
    );
  });

  testWidgets('feature graphic', (tester) async {
    addTearDown(tester.view.reset);
    await writeFeatureGraphic(
      tester,
      theme: buildTheme(),
      child: GameBackground(
        child: Row(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            const LogoArt(size: 370),
            const SizedBox(width: 36),
            Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                const OutlinedText('TEN POP', size: 112, color: GameColors.sun),
                const SizedBox(height: 10),
                const OutlinedText('Match pairs. Make ten.', size: 38),
                const SizedBox(height: 26),
                Row(
                  children: [
                    for (final d in [1, 9, 4, 6, 5, 5]) NumberTile(d, size: 76),
                  ],
                ),
              ],
            ),
          ],
        ),
      ),
    );
  });

  testWidgets('screenshot 1: a combo on a stage', (tester) async {
    addTearDown(tester.view.reset);
    // Extra rows, then a run of matches, as a player would do it.
    final game = TenPopGame.stage(168, startScore: 84320);
    for (var i = 0; i < 9; i++) {
      final (a, b) = game.board.pairs().first;
      game.tryMatch(a, b);
    }
    game.addRows();
    for (var i = 0; i < 4; i++) {
      final (a, b) = game.board.pairs().last;
      game.tryMatch(a, b);
    }
    await _start({
      'stage': 168,
      'bestScore': 96480,
      'runScore': 84320,
      'game_stage': game.encode(),
    });
    await writeScreenshot(
      tester,
      number: 1,
      theme: buildTheme(),
      title: 'MAKE TEN!',
      subtitle: 'Match equal numbers or pairs that add up to 10',
      app: const TenPopApp(),
      drive: (tester) async {
        await _open(tester, 'Continue stage');
        // A pair with cleared cells in between shows the link.
        await _match(
          tester,
          game.board.pairs().lastIndexWhere((p) => !Board.touching(p.$1, p.$2)),
        );
        await tester.pump(const Duration(milliseconds: 90));
      },
    );
  });

  testWidgets('screenshot 2: home with a daily streak', (tester) async {
    addTearDown(tester.view.reset);
    final day = today;
    await _start({
      'stage': 24,
      'bestScore': 21480,
      'streak': 5,
      'dailyDays': [for (var d = day - 5; d < day; d++) '$d'],
    });
    await writeScreenshot(
      tester,
      number: 2,
      theme: buildTheme(),
      title: 'A NEW BOARD EVERY DAY',
      subtitle: 'Keep your streak going',
      app: const TenPopApp(),
    );
  });

  testWidgets('screenshot 3: a hint on the daily board', (tester) async {
    addTearDown(tester.view.reset);
    final game = TenPopGame.daily(today);
    for (var i = 0; i < 6; i++) {
      final (a, b) = game.board.pairs().last;
      game.tryMatch(a, b);
    }
    game.addRows();
    for (var i = 0; i < 5; i++) {
      final (a, b) = game.board.pairs().first;
      game.tryMatch(a, b);
    }
    await _start({
      'dailyBest': 1240,
      'hints': 3,
      'streak': 5,
      'dailyDays': [for (var d = today - 5; d < today; d++) '$d'],
      'game_daily': game.encode(),
    });
    await writeScreenshot(
      tester,
      number: 3,
      theme: buildTheme(),
      title: 'STUCK? GET A HINT',
      subtitle: 'Hints, undo and extra rows are one tap away',
      app: const TenPopApp(),
      drive: (tester) async {
        await _open(tester, 'Daily board');
        await tester.tap(find.byTooltip('Hint'));
        await tester.pump(const Duration(milliseconds: 100));
        await tester.pump(const Duration(milliseconds: 180));
      },
    );
  });

  testWidgets('screenshot 4: a cleared stage', (tester) async {
    addTearDown(tester.view.reset);
    final game = _played(TenPopGame.stage(7, startScore: 5230), 6, stop: 1);
    await _start({
      'stage': 7,
      'runScore': 5230,
      'bestScore': 9000,
      'game_stage': game.encode(),
    });
    await writeScreenshot(
      tester,
      number: 4,
      theme: buildTheme(),
      title: 'CLEAR THE BOARD',
      subtitle: 'Every stage can be solved',
      app: const TenPopApp(),
      drive: (tester) async {
        await _open(tester, 'Continue stage');
        await _match(tester, 0);
        for (var i = 0; i < 14; i++) {
          await tester.pump(const Duration(milliseconds: 100));
        }
      },
    );
  });
}
