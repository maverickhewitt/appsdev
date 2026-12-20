import 'package:flutter_test/flutter_test.dart';
import 'package:puff_orbit/game/puzzle.dart';

void main() {
  test('hubs turn clockwise and leave five cells untouched', () {
    expect(spin('012345678', 0), '302415678');
    for (var hub = 0; hub < 4; hub++) {
      const start = '012345678';
      expect(spin(spin(start, hub), hub, reverse: true), start);
    }
  });

  test('the tutorial is solved by the highlighted hub', () {
    final tutorial = Puzzle(1);
    expect(spin(tutorial.start, 0), tutorial.goal);
  });

  test('levels have reproducible solutions at par and hints after detours', () {
    for (var i = 1; i <= 40; i++) {
      final puzzle = Puzzle(i);
      expect(Puzzle(i).start, puzzle.start);
      expect(puzzle.hints.length, 1679);
      var board = puzzle.start;
      for (var move = 0; move < puzzle.par; move++) {
        board = spin(board, puzzle.hints[board]!);
      }
      expect(board, puzzle.goal);
      for (final state in puzzle.hints.keys) {
        var current = state;
        for (var j = 0; j < 14 && current != puzzle.goal; j++) {
          current = spin(current, puzzle.hints[current]!);
        }
        expect(current, puzzle.goal);
      }
    }
  });
}
