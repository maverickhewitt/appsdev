// ignore_for_file: invalid_use_of_visible_for_testing_member
// Redraws every store picture and launcher icon from the real app widgets:
//   flutter test tool/store_test.dart
import 'dart:convert';

import 'package:crown_grid/game/boards.dart';
import 'package:crown_grid/game/crown_game.dart';
import 'package:crown_grid/game/logic.dart';
import 'package:crown_grid/game/puzzle.dart';
import 'package:crown_grid/main.dart';
import 'package:crown_grid/services/progress.dart';
import 'package:crown_grid/theme.dart';
import 'package:crown_grid/widgets/board_painter.dart';
import 'package:crown_grid/widgets/board_view.dart';
import 'package:crown_grid/widgets/pieces.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mav_store_kit/mav_store_kit.dart';
import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';
import 'package:shared_preferences/shared_preferences.dart';

final _now = DateTime(2026, 8, 19, 9);

/// A player who solved the first boards of each size and a few dailies.
Map<String, Object> _player({required int size, Map<String, Object>? more}) {
  final today = DateTime.utc(2026, 8, 19).millisecondsSinceEpoch ~/ 86400000;
  String times(int n, int count) =>
      [for (var i = 0; i < count; i++) n * 11 + i * 37 % 61].join(',');
  return {
    'seenHelp': true,
    'lastSize': size,
    'hints': 3,
    'times_5': times(5, 48),
    'times_6': times(6, 40),
    'times_7': times(7, 101),
    'times_8': times(8, 96),
    'times_9': times(9, 23),
    'best_5': 21,
    'best_6': 38,
    'best_7': 74,
    'best_8': 129,
    'best_9': 305,
    'days': [
      for (final ago in [17, 16, 15, 13, 12, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1])
        today - ago,
    ].join(','),
    ...?more,
  };
}

/// A real position: the board after following [steps] deductions.
String _save(int size, int index, int steps, int seconds) {
  final game = CrownGame(CrownPuzzle.parse(boardPacks[size]![index]));
  for (var i = 0; i < steps; i++) {
    game.applyHint(game.hint()!);
  }
  for (var i = 0; i < seconds; i++) {
    game.tick();
  }
  return jsonEncode(game.toSave());
}

/// Steps until [crowns] are placed and the next deduction is [rule].
int _stepsTo(int size, int index, int crowns, [Rule? rule]) {
  final game = CrownGame(CrownPuzzle.parse(boardPacks[size]![index]));
  for (var i = 0; ; i++) {
    final hint = game.hint()!;
    if (game.crowns.length >= crowns && (rule == null || hint.rule == rule)) {
      return i;
    }
    game.applyHint(hint);
  }
}

void main() {
  Future<void> shot(
    WidgetTester tester,
    int number,
    String title,
    String subtitle,
    Map<String, Object> data,
    Future<void> Function(WidgetTester) drive,
  ) async {
    addTearDown(tester.view.reset);
    addTearDown(() => Progress.clock = DateTime.now);
    SharedPreferences.setMockInitialValues(data);
    await Progress.load();
    Progress.clock = () => _now;
    await writeScreenshot(
      tester,
      number: number,
      theme: buildTheme(),
      title: title,
      subtitle: subtitle,
      app: const CrownGridApp(),
      drive: drive,
    );
  }

  testWidgets('icons', (tester) async {
    addTearDown(tester.view.reset);
    await writeIcons(
      tester,
      theme: buildTheme(),
      top: appStyle.backgroundTop,
      bottom: appStyle.backgroundBottom,
      emblem: const Stack(
        alignment: Alignment.center,
        children: [
          StillBoard(BoardScene(size: 2, regions: [1, 4, 2, 6])),
          CrownIcon(size: 84),
        ],
      ),
    );
  });

  testWidgets('feature graphic', (tester) async {
    addTearDown(tester.view.reset);
    final game = CrownGame(CrownPuzzle.parse(boardPacks[6]!.last));
    while (!game.isSolved) {
      game.applyHint(game.hint()!);
    }
    await writeFeatureGraphic(
      tester,
      theme: buildTheme(),
      child: GameBackground(
        child: Row(
          children: [
            const SizedBox(width: 70),
            Transform.rotate(
              angle: -0.06,
              child: SizedBox(
                width: 370,
                child: StillBoard(
                  BoardScene(
                    size: 6,
                    regions: game.puzzle.regions,
                    marks: {
                      for (var i = 0; i < 36; i++)
                        if (game[i] == Mark.crown || i % 6 < 3 && i > 5)
                          i: game[i] == Mark.crown ? Mark.crown : Mark.cross,
                    },
                  ),
                ),
              ),
            ),
            const SizedBox(width: 40),
            const Expanded(
              child: Column(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  CrownIcon(size: 96),
                  SizedBox(height: 6),
                  OutlinedText('CROWN\nGRID', size: 104, color: GameColors.sun),
                  SizedBox(height: 20),
                  OutlinedText('Pure logic. No guessing.', size: 32),
                ],
              ),
            ),
            const SizedBox(width: 60),
          ],
        ),
      ),
    );
  });

  testWidgets('screenshot 1: a board in progress', (tester) async {
    await shot(
      tester,
      1,
      'ONE CROWN EACH',
      'per row, column and color, never touching',
      _player(
        size: 8,
        more: {'game_8_96': _save(8, 96, _stepsTo(8, 96, 3), 94)},
      ),
      (tester) async {
        await tester.tap(find.text('CONTINUE'));
        await tester.pump();
        await tester.pump(const Duration(milliseconds: 700));
      },
    );
  });

  testWidgets('screenshot 2: a hint with its reason', (tester) async {
    await shot(
      tester,
      2,
      'HINTS THAT TEACH',
      'See the next step and the reason why',
      _player(
        size: 7,
        more: {
          'game_7_101': _save(7, 101, _stepsTo(7, 101, 0, Rule.blocker), 41),
        },
      ),
      (tester) async {
        await tester.tap(find.text('CONTINUE'));
        await tester.pump();
        await tester.pump(const Duration(milliseconds: 700));
        await tester.tap(find.byIcon(Icons.lightbulb_rounded));
        await tester.pump();
        await tester.pump(const Duration(seconds: 4));
      },
    );
  });

  testWidgets('screenshot 3: daily crown', (tester) async {
    await shot(
      tester,
      3,
      'A NEW CROWN DAILY',
      'Keep your streak alive',
      _player(size: 7),
      (tester) async {
        await tester.tap(find.text('DAILY CROWN'));
        await tester.pump();
        await tester.pump(const Duration(milliseconds: 700));
      },
    );
  });

  testWidgets('screenshot 4: home', (tester) async {
    await shot(
      tester,
      4,
      '750 LOGIC BOARDS',
      'Five sizes, each board with one answer',
      _player(size: 9),
      (tester) async {},
    );
  });
}
