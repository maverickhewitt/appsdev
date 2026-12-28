import 'dart:convert';
import 'dart:math';

import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:word_hive/game/hive_game.dart';
import 'package:word_hive/game/levels.dart';
import 'package:word_hive/services/progress.dart';

String bonusWord(Level level) => dictionary.firstWhere(
  (w) => canSpell(level.letters, w) && !level.words.any((a) => a.text == w),
);

void main() {
  setUp(() async {
    SharedPreferences.setMockInitialValues({});
    await Progress.load();
  });

  test('guesses', () {
    final level = loadLevel(30);
    final game = HiveGame(level);
    final word = level.words.first.text;
    expect(game.submit('ab').kind, GuessKind.tooShort);
    expect(game.submit('zzzz').kind, GuessKind.unknown);
    expect(game.submit(word).kind, GuessKind.found);
    expect(game.submit(word).kind, GuessKind.already);
    final extra = bonusWord(level);
    expect(game.submit(extra).kind, GuessKind.bonus);
    expect(game.submit(extra).kind, GuessKind.bonusAgain);
  });

  test('a word opened by its crossings or hints counts as found', () {
    final level = loadLevel(0);
    final game = HiveGame(level);
    for (final c in level.words.last.cells) {
      expect(game.reveal(c), isTrue);
      expect(game.reveal(c), isFalse);
    }
    expect(game.isFound(level.words.last), isTrue);
    expect(game.reveal(const Cell(9, 9)), isFalse);
  });

  test('random hints never open more than is left', () {
    final game = HiveGame(loadLevel(5));
    final all = game.level.grid.length;
    expect(game.revealRandom(rocketLetters, Random(1)).length, rocketLetters);
    expect(game.open.length, rocketLetters);
    expect(game.revealRandom(99, Random(1)).length, all - rocketLetters);
    expect(game.isDone, isTrue);
    expect(game.revealRandom(3, Random(1)), isEmpty);
  });

  test('shuffle keeps the letters and changes the order', () {
    final game = HiveGame(loadLevel(100));
    for (var i = 0; i < 30; i++) {
      final before = game.letters.join();
      game.shuffle(Random(i));
      expect(game.letters.join(), isNot(before));
      expect(canSpell(game.level.letters, game.letters.join()), isTrue);
    }
  });

  test('a half-finished level comes back', () {
    final p = Progress.instance;
    final game = p.loadGame(40)..shuffle(Random(2));
    game
      ..submit(game.level.words[1].text)
      ..submit(bonusWord(game.level))
      ..freePicks = 1;
    p.saveGame(40, game);
    final back = p.loadGame(40);
    expect(back.open, game.open);
    expect(back.bonus, game.bonus);
    expect(back.letters, game.letters);
    expect(back.freePicks, 1);
    expect(p.loadGame(41).open, isEmpty);
  });

  test('damaged saves start the level over', () async {
    final level = loadLevel(3);
    final good = HiveGame(level)..submit(level.words.first.text);
    for (final bad in [
      'nonsense',
      '[]',
      jsonEncode({...good.toJson(), 'open': 'x'}),
      jsonEncode({
        ...good.toJson(),
        'open': [99],
      }),
      jsonEncode({...good.toJson(), 'letters': 'zzzz'}),
      jsonEncode({...good.toJson(), 'level': 'old'}),
    ]) {
      SharedPreferences.setMockInitialValues({
        'game_3': bad,
        'coins': 'many',
        'finished': 99999,
        'sound': 3,
      });
      await Progress.load();
      final p = Progress.instance;
      expect(p.loadGame(3).open, isEmpty, reason: bad);
      expect(p.coins, startCoins);
      expect(p.finished, levelCount);
      expect(p.sound, isTrue);
    }
  });

  test('coins: levels pay once, chapters pay extra', () {
    final p = Progress.instance;
    expect(p.completeLevel(0), levelCoins);
    expect(p.completeLevel(0), 0);
    expect(p.finished, 1);
    for (var i = 1; i < levelsPerChapter - 1; i++) {
      p.completeLevel(i);
    }
    expect(p.completeLevel(levelsPerChapter - 1), levelCoins + chapterCoins);
    expect(p.coins, startCoins + 20 * levelCoins + chapterCoins);
    expect(p.spend(100000), isFalse);
    expect(p.spend(letterCost), isTrue);
  });

  test('the Honey Jar pays when full, double with a video', () {
    final p = Progress.instance..honey = jarSize - 1;
    expect(p.collectJar(), 0);
    p.honey = jarSize + 2;
    expect(p.collectJar(), jarCoins);
    expect(p.honey, 2);
    p.honey = jarSize;
    expect(p.collectJar(doubled: true), jarCoins * 2);
    expect(p.coins, startCoins + jarCoins * 3);
  });
}
