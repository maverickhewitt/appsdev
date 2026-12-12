import 'package:flutter_test/flutter_test.dart';
import 'package:word_seek/game/puzzle.dart';
import 'package:word_seek/game/themes.dart';

void main() {
  test('every theme has enough words for the biggest level', () {
    for (final t in themes) {
      expect(t.words.length, greaterThanOrEqualTo(14), reason: t.name);
      expect(t.words.toSet().length, t.words.length, reason: t.name);
      for (final w in t.words) {
        expect(RegExp(r'^[A-Z]{3,10}$').hasMatch(w), isTrue, reason: w);
      }
    }
  });

  test('levels 1..300 generate with every word readable in the grid', () {
    for (var level = 1; level <= 300; level++) {
      final p = generateLevel(level);
      final spec = LevelSpec(level);
      expect(p.words.length, spec.words);
      for (final w in p.words) {
        expect(p.read(w.cells), w.word, reason: 'level $level ${w.word}');
        expect(Puzzle.line(w.cells.first, w.cells.last), w.cells);
      }
      expect(p.words.map((w) => w.word).toSet().length, p.words.length);
    }
  });

  test('selecting a word forwards or backwards finds it', () {
    final p = generateLevel(40);
    final w = p.words.first;
    expect(p.select(w.cells.reversed.toList())?.word, w.word);
    expect(w.found, isTrue);
    expect(p.select(w.cells), isNull); // already found
    for (final other in p.words.skip(1)) {
      p.select(other.cells);
    }
    expect(p.solved, isTrue);
    expect(Puzzle.line((0, 0), (1, 2)), isNull);
  });

  test('deterministic', () {
    expect(generateLevel(12).grid, generateLevel(12).grid);
  });
}
