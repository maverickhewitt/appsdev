import 'package:flutter_test/flutter_test.dart';
import 'package:nono_bloom/game/daily.dart';
import 'package:nono_bloom/game/picture.dart';
import 'package:nono_bloom/game/pictures.dart';
import 'package:nono_bloom/game/solver.dart';

void main() {
  test('clues and line logic', () {
    expect(clueOf([true, true, false, true]), [2, 1]);
    expect(clueOf([false, false]), isEmpty);
    expect(deduceLine([3], List.filled(5, null)), [
      null,
      null,
      true,
      null,
      null,
    ]);
    expect(deduceLine([], [null, null]), [false, false]);
    expect(deduceLine([2], [true, false]), isNull);
  });

  test('the solver sees when a puzzle is ambiguous', () {
    const two = Picture('Two', 2, 0, 'r..r');
    expect(NonoSolver.of(two).lineSolvable, isFalse);
    expect(NonoSolver.of(two).countSolutions(), 2);
  });

  test('every curated picture is well formed, unique and guess-free', () {
    for (final p in curatedPictures) {
      expect(p.cells.length, p.length, reason: p.name);
      expect(
        p.cells.split('').every((c) => c == '.' || palette.containsKey(c)),
        isTrue,
        reason: p.name,
      );
      final solver = NonoSolver.of(p);
      expect(solver.lineSolve(), [
        for (var i = 0; i < p.length; i++) p.filled(i),
      ], reason: p.name);
      expect(solver.countSolutions(), 1, reason: p.name);
      // Multi-color art, not just silhouettes.
      if (p.size > 5) {
        expect(
          p.cells.replaceAll('.', '').split('').toSet().length,
          greaterThan(1),
          reason: p.name,
        );
      }
    }
    expect(curatedPictures.map((p) => p.name).toSet().length, 108);
    expect(curatedPictures.map((p) => p.cells).toSet().length, 108);
    int count(int n) => curatedPictures.where((p) => p.size == n).length;
    expect([count(5), count(10), count(15)], [34, 49, 25]);
  });

  test('three years of Daily Pictures are unique puzzles', () {
    final shapes = <String>{};
    for (var i = 0; i < 1100; i++) {
      final day = DateTime(2026, 12, 20 + i);
      final p = dailyPicture(day);
      expect(p.size, day.weekday >= 6 ? 15 : 10);
      expect(NonoSolver.of(p).lineSolvable, isTrue, reason: '$day');
      shapes.add(p.cells);
    }
    expect(shapes.length, greaterThan(1000));
  });

  test('the Daily Picture never changes for a date', () {
    // Pinned: another result here would give players different pictures.
    final p = dailyPicture(DateTime(2027, 1, 2, 23, 59));
    expect(p, same(dailyPicture(DateTime(2027, 1, 2))));
    expect(p.name, 'Violet Primrose');
    expect(p.size, 15);
    expect(p.filledCount, 135);
  });

  test('streak counts consecutive days', () {
    final today = DateTime(2027, 3, 1);
    expect(dailyStreak({}, today), 0);
    expect(dailyStreak({20270301, 20270228, 20270227, 20270225}, today), 3);
    expect(dailyStreak({20270228}, today), 1, reason: 'today is still open');
    expect(dailyStreak({20270227}, today), 0);
  });
}
