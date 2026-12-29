import 'dart:convert';

import 'package:flutter_test/flutter_test.dart';
import 'package:sum_grid/game/daily.dart';
import 'package:sum_grid/game/generator.dart';
import 'package:sum_grid/game/logic.dart';
import 'package:sum_grid/game/puzzle.dart';
import 'package:sum_grid/game/session.dart';

/// 2 + 3 = 5 across, 5 − 1 = 4 down from the 5; tiles 1 3 5.
Puzzle small() => Puzzle(
  rows: 3,
  cols: 3,
  cells: const [Cell(0, 0), Cell(0, 1), Cell(0, 2), Cell(1, 2), Cell(2, 2)],
  equations: const [
    Equation(Op.add, [0, 1, 2], across: true),
    Equation(Op.sub, [2, 3, 4], across: false),
  ],
  solution: [2, 3, 5, 1, 4],
  given: [true, false, false, false, true],
);

void check(Puzzle p, Difficulty d) {
  expect(p.isValid, isTrue);
  expect(p.solution.every((v) => v >= 1 && v <= d.max), isTrue);
  expect(p.equations.length, inInclusiveRange(d.equations.$1, d.equations.$2));
  expect(p.blanks.length, inInclusiveRange(d.blanks.$1, d.blanks.$2));
  for (final e in p.equations) {
    expect(d.ops, contains(e.op));
    expect(e.cells.any((c) => !p.given[c]), isTrue, reason: 'nothing to fill');
    final [a, b, c] = [for (final i in e.cells) p.cells[i]];
    for (final (x, y) in [(a, b), (b, c)]) {
      expect(y.row - x.row, e.across ? 0 : 1);
      expect(y.col - x.col, e.across ? 1 : 0);
    }
  }
  // Every cell belongs to at most one equation in each direction.
  for (final at in p.equationsAt) {
    expect(at, isNotEmpty);
    expect({for (final e in at) p.equations[e].across}.length, at.length);
  }
  expect(solvableByLogic(p, d.hardest), isTrue);
  expect(countSolutions(p), 1);
}

void main() {
  test('operators stay whole and above zero', () {
    expect(Op.div.apply(7, 2), isNull);
    expect(Op.div.apply(8, 2), 4);
    expect(Op.sub.apply(3, 3), isNull);
    for (final op in Op.values) {
      for (var a = 1; a <= 24; a++) {
        for (var b = 1; b <= 24; b++) {
          final c = op.apply(a, b);
          if (c == null) continue;
          expect(op.solve(null, b, c), a);
          expect(op.solve(a, null, c), b);
          expect(op.solve(a, b, null), c);
        }
      }
    }
  });

  for (final d in Difficulty.values) {
    test('150 ${d.label} puzzles are true, unique and need no guessing', () {
      final layouts = <String>{};
      for (var n = 1; n <= 150; n++) {
        final p = endlessPuzzle(d, n);
        check(p, d);
        layouts.add([for (final c in p.cells) '${c.row}${c.col}'].join());
      }
      expect(layouts.length, greaterThan(10), reason: 'varied shapes');
    });
  }

  test('a year of dailies is valid, and the same every time', () {
    for (var i = 0; i < 365; i++) {
      final day = dayOf(firstDaily, i);
      check(dailyPuzzle(day), dailyDifficulty(day));
    }
    final day = DateTime(2026, 12, 28);
    expect(
      jsonEncode(dailyPuzzle(day).toJson()),
      jsonEncode(dailyPuzzle(DateTime(2026, 12, 28, 23, 59)).toJson()),
    );
    expect(
      jsonEncode(dailyPuzzle(day).toJson()),
      isNot(jsonEncode(dailyPuzzle(dayOf(day, 7)).toJson())),
    );
  });

  test('solver sees two answers and equal tiles as one', () {
    Puzzle blank(List<int> s) => Puzzle(
      rows: 1,
      cols: 3,
      cells: const [Cell(0, 0), Cell(0, 1), Cell(0, 2)],
      equations: const [
        Equation(Op.add, [0, 1, 2], across: true),
      ],
      solution: s,
      given: [false, false, true],
    );
    expect(countSolutions(blank([2, 3, 5]), limit: 9), 2);
    expect(countSolutions(blank([4, 4, 8]), limit: 9), 1);
  });

  group('session', () {
    test('place, swap, take back, undo and win', () {
      final s = Session(small());
      expect(s.puzzle.tiles, [1, 3, 5]);
      expect(s.place(0, 0), isNull, reason: 'given cells are fixed');
      s.place(0, 1);
      final r = s.place(2, 2)!;
      expect(r.newlyWrong, [0]); // 2 + 1 = 5
      expect(s.wrongCells, {1});
      s.place(1, 1); // the 1 goes back to the tray
      expect(s.cellOf(0), isNull);
      expect(s.stateOf(0), EquationState.right);
      expect(s.place(1, 2)!.newlyWrong, [0]); // swaps 3 and 5
      expect(s.cellOf(2), 1);
      s.undo();
      expect(s.stateOf(0), EquationState.right);
      s.takeBack(1);
      expect(s.stateOf(0), EquationState.open);
      s.undo();
      expect(s.isSolved, isFalse);
      s.place(0, 3);
      expect(s.isSolved, isTrue);
    });

    test('hints are right, locked and explained, even over wrong tiles', () {
      for (final d in Difficulty.values) {
        final s = Session(endlessPuzzle(d, 3));
        // Fill in everything back to front: mostly wrong.
        final blanks = s.puzzle.blanks.reversed.toList();
        for (var i = 0; i < blanks.length; i++) {
          s.place(i, blanks[i]);
        }
        for (var guard = 0; !s.isSolved; guard++) {
          expect(guard, lessThan(30));
          final hint = s.useHint()!;
          expect(s.valueAt(hint.cell), s.puzzle.solution[hint.cell]);
          expect(s.locked, contains(hint.cell));
          expect(s.canUndo, isFalse);
          expect(s.takeBack(hint.cell), isNull);
          expect(hint.text, contains('${s.valueAt(hint.cell)}'));
          final used = s.at.nonNulls.toList();
          expect(used.toSet().length, used.length);
        }
        expect(s.useHint(), isNull);
      }
    });

    test('hint names the equation that proves it', () {
      final s = Session(small())..place(1, 1);
      final h = s.useHint()!;
      expect(h.text, 'Only 5 completes 2 + 3 = ?.');
      expect(h.equations, [0]);
    });

    test('save round trip; damaged saves are refused', () {
      final s = Session(endlessPuzzle(Difficulty.hard, 5))..seconds = 42;
      s.place(2, s.puzzle.blanks[4]);
      s.useHint();
      final json = jsonEncode(s.toJson());
      final back = Session.fromJson(jsonDecode(json))!;
      expect(jsonEncode(back.toJson()), json);
      for (final bad in [
        null,
        3,
        {},
        {...jsonDecode(json) as Map<String, dynamic>, 'at': <int>[]},
        {
          ...jsonDecode(json) as Map<String, dynamic>,
          'at': List.filled(s.at.length, 0),
        },
        {
          ...jsonDecode(json) as Map<String, dynamic>,
          'locked': [999],
        },
      ]) {
        expect(Session.fromJson(bad), isNull);
      }
    });
  });

  test('streak counts back from today or yesterday', () {
    final today = DateTime(2026, 3, 2);
    Set<String> days(List<int> back) => {
      for (final b in back) dayKey(dayOf(today, -b)),
    };
    expect(currentStreak({}, today), 0);
    expect(currentStreak(days([0]), today), 1);
    expect(currentStreak(days([1, 2, 3]), today), 3);
    expect(currentStreak(days([0, 1, 2, 4]), today), 3);
    expect(currentStreak(days([2, 3]), today), 0);
  });
}
