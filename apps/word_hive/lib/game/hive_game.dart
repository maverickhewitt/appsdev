import 'dart:math';

import 'levels.dart';

const startCoins = 100;
const letterCost = 25;
const pickCost = 50;
const rocketCost = 100;
const rocketLetters = 5;
const levelCoins = 10;
const chapterCoins = 50;

/// Bonus words that fill the Honey Jar, and what a full jar is worth.
const jarSize = 8;
const jarCoins = 40;

enum GuessKind { tooShort, unknown, found, already, bonus, bonusAgain }

class Guess {
  const Guess(this.kind, [this.word]);
  final GuessKind kind;

  /// The answer in the grid, when there is one.
  final PlacedWord? word;
}

/// One level being played: which cells are open and which words were found.
class HiveGame {
  HiveGame(this.level) : letters = level.letters.split('');

  final Level level;

  /// Wheel letters in their current order.
  final List<String> letters;

  final open = <Cell>{};
  final bonus = <String>{};

  /// Picks earned with a video and not used yet.
  int freePicks = 0;

  bool isFound(PlacedWord w) => w.cells.every(open.contains);
  int get foundCount => level.words.where(isFound).length;
  bool get isDone => open.length == level.grid.length;
  List<Cell> get closed => [
    for (final c in level.grid.keys)
      if (!open.contains(c)) c,
  ];

  Guess submit(String word) {
    if (word.length < 3) return const Guess(GuessKind.tooShort);
    for (final w in level.words) {
      if (w.text != word) continue;
      if (isFound(w)) return Guess(GuessKind.already, w);
      open.addAll(w.cells);
      return Guess(GuessKind.found, w);
    }
    if (!dictionary.contains(word)) return const Guess(GuessKind.unknown);
    return Guess(bonus.add(word) ? GuessKind.bonus : GuessKind.bonusAgain);
  }

  /// Opens [cell]; false if there is nothing to open.
  bool reveal(Cell cell) => level.grid.containsKey(cell) && open.add(cell);

  /// Opens up to [count] random cells and returns them.
  List<Cell> revealRandom(int count, Random random) {
    final cells = (closed..shuffle(random)).take(count).toList();
    open.addAll(cells);
    return cells;
  }

  /// Mixes the wheel; [letters] always ends up in a new order.
  void shuffle(Random random) {
    final before = letters.join();
    if (letters.toSet().length < 2) return;
    do {
      letters.shuffle(random);
    } while (letters.join() == before);
  }

  Map<String, Object?> toJson() => {
    'level': level.encode(),
    'letters': letters.join(),
    'open': [for (final c in open) c.y * 10 + c.x],
    'bonus': bonus.toList(),
    'freePicks': freePicks,
  };

  /// Restores a save of [level], or null if it is damaged, finished or was
  /// made for another version of the level.
  static HiveGame? fromJson(Object? json, Level level) {
    if (json is! Map || json['level'] != level.encode()) return null;
    try {
      final game = HiveGame(level);
      final order = json['letters'] as String;
      if (order.length != game.letters.length ||
          !canSpell(level.letters, order)) {
        return null;
      }
      game.letters.setAll(0, order.split(''));
      for (final n in (json['open'] as List).cast<int>()) {
        if (!game.reveal(Cell(n % 10, n ~/ 10))) return null;
      }
      game.bonus.addAll((json['bonus'] as List).cast<String>());
      game.freePicks = max(0, json['freePicks'] as int);
      return game.isDone ? null : game;
    } catch (_) {
      return null;
    }
  }
}
