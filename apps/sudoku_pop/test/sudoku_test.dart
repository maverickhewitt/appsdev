import 'dart:math';

import 'package:flutter_test/flutter_test.dart';
import 'package:sudoku_pop/game/sudoku.dart';

bool validSolution(List<int> s) {
  for (var i = 0; i < 81; i++) {
    if (s[i] < 1 || s[i] > 9) return false;
    for (final p in peers[i]) {
      if (s[p] == s[i]) return false;
    }
  }
  return true;
}

void main() {
  test('peers', () {
    expect(peers.every((p) => p.length == 20), isTrue);
  });

  test('puzzles are valid, unique and match their difficulty', () {
    final rnd = Random(1);
    for (final d in Difficulty.values) {
      for (var k = 0; k < 6; k++) {
        final (puzzle, solution) = generatePuzzle(d, rnd);
        expect(validSolution(solution), isTrue);
        for (var i = 0; i < 81; i++) {
          if (puzzle[i] != 0) expect(puzzle[i], solution[i]);
        }
        expect(countSolutions(puzzle), 1);
        final clues = puzzle.where((v) => v != 0).length;
        expect(
          clues,
          lessThanOrEqualTo(d.clues + 6),
          reason: '${d.label} $clues',
        );
        // ignore: avoid_print
        if (k == 0) print('${d.label}: $clues clues');
      }
    }
  });

  test('play rules: mistakes, notes, undo, hints, win, save', () {
    final (puzzle, solution) = generatePuzzle(Difficulty.easy, Random(5));
    final g = SudokuGame(
      difficulty: Difficulty.easy,
      solution: solution,
      puzzle: puzzle,
    );
    final empty = puzzle.indexOf(0);
    final wrong = solution[empty] % 9 + 1;
    expect(g.enter(empty, wrong), isFalse);
    expect(g.mistakes, 1);
    expect(g.isWrong(empty), isTrue);
    g.undo();
    expect(g.values[empty], 0);
    g.toggleNote(empty, 3);
    expect(g.notes[empty], 1 << 3);
    expect(g.enter(empty, solution[empty]), isTrue);
    expect(g.notes[empty], 0);
    // Given cells cannot change.
    final givenCell = puzzle.indexWhere((v) => v != 0);
    g.erase(givenCell);
    expect(g.values[givenCell], solution[givenCell]);

    final back = SudokuGame.fromJson(g.toJson())!;
    expect(back.values, g.values);
    expect(back.mistakes, 1);

    while (g.hint(null) != null) {}
    expect(g.won, isTrue);
    expect(g.placed(5), 9);
  });
}
