import 'dart:math';

import 'package:crown_grid/game/boards.dart';
import 'package:crown_grid/game/crown_game.dart';
import 'package:crown_grid/game/daily.dart';
import 'package:crown_grid/game/logic.dart';
import 'package:crown_grid/game/puzzle.dart';
import 'package:flutter_test/flutter_test.dart';

void checkBoard(String code, int size) {
  final p = CrownPuzzle.parse(code);
  expect(p.size, size);
  expect(p.regions.toSet(), {for (var i = 0; i < size; i++) i});
  expect(CrownPuzzle.connected(size, p.regions), isTrue, reason: code);
  expect(CrownPuzzle.solutions(size, p.regions).length, 1, reason: code);
  // Logic alone solves it, and every deduction agrees with the solution.
  final crowns = <int>{}, crosses = <int>{};
  while (crowns.length < size) {
    final hint = Logic.next(p, crowns, crosses);
    expect(hint, isNotNull, reason: 'needs guessing: $code');
    expect(hint!.targets, isNotEmpty);
    final crown = hint.action == HintAction.placeCrown;
    for (final t in hint.targets) {
      expect(p.isCrown(t), crown, reason: '$code: ${hint.text}');
    }
    (crown ? crowns : crosses).addAll(hint.targets);
  }
}

CrownGame solvedGame(CrownPuzzle p) {
  final g = CrownGame(p);
  for (var i = 0; i < p.cellCount; i++) {
    if (p.isCrown(i)) {
      g.tap(i);
      g.tap(i);
    }
  }
  return g;
}

void main() {
  for (var n = 5; n <= 9; n++) {
    test('all $n×$n boards are unique and solvable by logic', () {
      expect(boardPacks[n], hasLength(150));
      for (final code in boardPacks[n]!) {
        checkBoard(code, n);
      }
    });
  }

  test('all daily boards are valid and the right size for their weekday', () {
    expect(dailyBoards, hasLength(Daily.poolWeeks * 7));
    for (var i = 0; i < dailyBoards.length; i++) {
      checkBoard(dailyBoards[i], Daily.sizes[i % 7]);
    }
  });

  test('no board is shipped twice', () {
    final all = [...boardPacks.values.expand((b) => b), ...dailyBoards];
    expect(all.toSet(), hasLength(all.length));
  });

  test('packs run from easy to hard', () {
    for (final pack in boardPacks.values) {
      final scores = [
        for (final b in pack)
          Logic.score(Logic.solvePath(CrownPuzzle.parse(b))!),
      ];
      expect(scores, [...scores]..sort());
    }
  });

  test('turned boards keep one solution', () {
    for (var kind = 0; kind < 8; kind++) {
      final p = CrownPuzzle.parse(boardPacks[7]![40]).transformed(kind);
      expect(CrownPuzzle.solutions(7, p.regions), hasLength(1));
    }
  });

  test('solver finds every solution of an open board', () {
    // Regions equal to rows add nothing: all 14 non-touching layouts count.
    final rows = List.generate(25, (i) => i ~/ 5);
    expect(CrownPuzzle.solutions(5, rows, limit: 100), hasLength(14));
  });

  test('daily: same date same board, sizes follow the weekday', () {
    final morning = Daily.dayNumber(DateTime(2026, 12, 28, 0, 1));
    expect(Daily.dayNumber(DateTime(2026, 12, 28, 23, 59)), morning);
    expect(Daily.dayNumber(DateTime(2026, 12, 29)), morning + 1);
    expect(Daily.dateOf(morning), DateTime.utc(2026, 12, 28));
    expect(Daily.sizeFor(morning), 6, reason: 'Monday');
    for (var d = morning; d < morning + 14; d++) {
      expect(Daily.puzzle(d, dailyBoards).size, Daily.sizeFor(d));
    }
    final code = Daily.puzzle(morning, dailyBoards).code;
    expect(Daily.puzzle(morning, dailyBoards).code, code);
    expect(
      Daily.puzzle(morning + dailyBoards.length, dailyBoards).code,
      isNot(code),
    );
  });

  test('streak counts consecutive days', () {
    expect(Daily.streak({}, 10), 0);
    expect(Daily.streak({8, 9}, 10), 2, reason: 'today is still open');
    expect(Daily.streak({8, 9, 10}, 10), 3);
    expect(Daily.streak({7, 8}, 10), 0);
    expect(Daily.bestStreak({1, 2, 3, 7, 8}), 3);
  });

  group('game', () {
    final p = CrownPuzzle.parse(boardPacks[6]!.first);
    final crown0 = p.solution[0];

    test('tap cycle and undo', () {
      final g = CrownGame(p);
      g.tap(3);
      expect(g[3], Mark.cross);
      g.tap(3);
      expect(g[3], Mark.crown);
      g.tap(3);
      expect(g[3], Mark.empty);
      g.undo();
      expect(g[3], Mark.crown);
      g
        ..undo()
        ..undo()
        ..undo();
      expect(g.isEmpty, isTrue);
      expect(g.canUndo, isFalse);
    });

    test('auto-× is derived, and tapping it places a crown', () {
      final g = CrownGame(p)
        ..tap(0)
        ..tap(0);
      expect(g.ruledOut, containsAll([1, 5, 6, 7, 30]));
      expect(g[1], Mark.empty);
      g.tap(1, autoCross: true);
      expect(g[1], Mark.crown);
      expect(g.conflicts, {0, 1});
      expect(g.conflictText, 'Two crowns in row 1');
    });

    test('drag paints ×, spares crowns, erases from an ×, one undo step', () {
      final g = CrownGame(p)
        ..tap(2)
        ..tap(2);
      g.beginStroke(0);
      for (final c in [1, 2, 3]) {
        g.strokeTo(c);
      }
      g.endStroke();
      expect(g.crosses, {0, 1, 3});
      expect(g.crowns, {2});
      g.beginStroke(1);
      g.strokeTo(0);
      g.endStroke();
      expect(g.crosses, {3});
      g.undo();
      expect(g.crosses, {0, 1, 3});
      g.undo();
      expect(g.crosses, isEmpty);
      // A stroke that changes nothing leaves no undo step.
      g
        ..undo()
        ..undo()
        ..beginStroke(2)
        ..undo()
        ..endStroke();
      expect(g.isEmpty, isTrue);
    });

    test('touching crowns conflict', () {
      final g = CrownGame(p);
      for (final c in [0, 0, 7, 7]) {
        g.tap(c);
      }
      expect(g.conflicts, {0, 7});
      expect(g.conflictText, isNotNull);
      expect(g.isSolved, isFalse);
    });

    test('solution wins', () => expect(solvedGame(p).isSolved, isTrue));

    test('clear can be undone', () {
      final g = CrownGame(p)
        ..tap(4)
        ..clear();
      expect(g.isEmpty, isTrue);
      g.undo();
      expect(g[4], Mark.cross);
    });

    test('check removes only wrong marks', () {
      final wrongCrown = 6 + (p.solution[1] + 1) % 6;
      final fine = 12 + (p.solution[2] + 1) % 6;
      final g = CrownGame(p)
        ..tap(crown0)
        ..tap(wrongCrown)
        ..tap(wrongCrown)
        ..tap(fine);
      expect(g.fixMistakes(), {crown0, wrongCrown});
      expect(g.crosses, {fine});
      expect(g.assisted, isTrue);
      expect(g.fixMistakes(), isEmpty);
    });

    test('hint reports mistakes before deductions', () {
      final g = CrownGame(p)..tap(crown0);
      final hint = g.hint()!;
      expect(hint.rule, Rule.mistake);
      expect(hint.targets, [crown0]);
      g.applyHint(hint);
      expect(g.mistakes, isEmpty);
      expect(g.hint()!.rule, isNot(Rule.mistake));
    });

    test('hints solve a board from any correct position', () {
      final rng = Random(5);
      for (final code in [boardPacks[8]!.last, boardPacks[9]!.last]) {
        final q = CrownPuzzle.parse(code);
        final g = CrownGame(q);
        for (var i = 0; i < q.cellCount; i++) {
          if (!q.isCrown(i) && rng.nextDouble() < 0.3) g.tap(i);
          if (q.isCrown(i) && rng.nextDouble() < 0.2) {
            g
              ..tap(i)
              ..tap(i);
          }
        }
        for (var step = 0; step < 100 && !g.isSolved; step++) {
          g.applyHint(g.hint()!);
        }
        expect(g.isSolved, isTrue);
      }
    });

    test('save round trip, damaged saves are refused', () {
      final g = CrownGame(p)
        ..tap(1)
        ..tap(crown0)
        ..tick()
        ..assisted = true;
      final back = CrownGame.fromSave(p, g.toSave())!;
      expect(back.toSave(), g.toSave());
      for (final bad in [
        null,
        3,
        {'m': '01', 't': 0},
        {'m': '9' * 36, 't': 0},
        {'m': '0' * 36, 't': 'x'},
        solvedGame(p).toSave(),
      ]) {
        expect(CrownGame.fromSave(p, bad), isNull);
      }
    });
  });

  test('hint texts name what they mean', () {
    final texts = <Rule, String>{};
    for (final code in boardPacks.values.expand((b) => b)) {
      final p = CrownPuzzle.parse(code);
      final g = CrownGame(p);
      while (!g.isSolved) {
        final h = g.hint()!;
        texts.putIfAbsent(h.rule, () => h.text);
        g.applyHint(h);
      }
    }
    expect(texts.keys, containsAll(Rule.values.skip(1).take(4)));
    for (final t in texts.values) {
      expect(t.length, lessThan(230));
    }
    texts.forEach((r, t) => printOnFailure('$r $t'));
  });
}
