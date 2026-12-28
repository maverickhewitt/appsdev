import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:word_hive/game/hive_game.dart';
import 'package:word_hive/game/levels.dart';
import 'package:word_hive/widgets/scenes.dart';

Set<String> wordFile(String name) => {
  for (final l in File('tool/words/$name').readAsLinesSync())
    if (!l.startsWith('#')) ...l.split(' ').where((w) => w.isNotEmpty),
};

void main() {
  final levels = [for (var i = 0; i < levelCount; i++) loadLevel(i)];

  test('there are 320 levels in 16 chapters with a scene each', () {
    expect(levelCount, 320);
    expect(chapterCount, scenes.length);
    expect(levelCount % levelsPerChapter, 0);
  });

  test('every level is a sound crossword of its own words', () {
    for (final (i, level) in levels.indexed) {
      final why = 'level ${i + 1}: ${level.encode()}';
      final words = [for (final w in level.words) w.text];
      expect(words.length, greaterThanOrEqualTo(3), reason: why);
      expect(words.toSet().length, words.length, reason: why);
      expect(level.letters.length, inInclusiveRange(4, 7), reason: why);
      for (final w in level.words) {
        expect(w.text, matches(r'^[a-z]{3,7}$'), reason: why);
        expect(canSpell(level.letters, w.text), isTrue, reason: why);
        expect(dictionary, contains(w.text), reason: why);
        // Crossing words agree on the shared letter.
        for (final (k, c) in w.cells.indexed) {
          expect(level.grid[c], w.text[k], reason: why);
        }
      }
      // Neighbouring letters never form anything but the level's words.
      expect(gridRuns(level)..sort(), [...words]..sort(), reason: why);
      expect(isConnected(level), isTrue, reason: why);
      expect(level.cols, lessThanOrEqualTo(9), reason: why);
      expect(level.rows, lessThanOrEqualTo(8), reason: why);
      // One answer uses the whole wheel.
      expect(words.any((w) => w.length == level.letters.length), isTrue);
    }
  });

  test('no wheel comes twice and levels get harder', () {
    final wheels = {
      for (final l in levels) (l.letters.split('')..sort()).join(),
    };
    expect(wheels.length, levelCount);
    double average(int from) =>
        levels
            .skip(from)
            .take(40)
            .fold(0, (s, l) => s + l.letters.length + l.words.length) /
        40;
    expect(levels.first.letters.length, 4);
    expect(average(120), greaterThan(average(0)));
    expect(average(280), greaterThan(average(120)));
    expect(levels.last.letters.length, 7);
  });

  test('filtered words are neither answers nor bonus words', () {
    final banned = {
      ...wordFile('too_obscure.txt'),
      for (final w in wordFile('blocked.txt')) w.replaceAll('*', ''),
    };
    expect(dictionary.intersection(banned), isEmpty);
    final answers = {
      for (final l in levels)
        for (final w in l.words) w.text,
    };
    expect(answers.intersection(wordFile('not_answers.txt')), isEmpty);
  });

  test('every level offers bonus words overall and can be solved', () {
    var bonus = 0;
    for (final level in levels) {
      final game = HiveGame(level);
      bonus += dictionary
          .where((w) => canSpell(level.letters, w))
          .where((w) => !level.words.any((a) => a.text == w))
          .length;
      for (final w in level.words) {
        expect(game.isDone, isFalse);
        expect(game.submit(w.text).kind, GuessKind.found);
      }
      expect(game.isDone, isTrue);
    }
    expect(bonus / levelCount, greaterThan(8));
  });
}
