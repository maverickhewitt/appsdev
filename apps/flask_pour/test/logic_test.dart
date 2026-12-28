import 'dart:math';

import 'package:flask_pour/game/flask_game.dart';
import 'package:flask_pour/game/level_data.dart';
import 'package:flask_pour/game/levels.dart';
import 'package:flask_pour/game/solver.dart';
import 'package:flask_pour/services/progress.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';

Level board(List<List<int>> flasks, {int number = 1}) =>
    Level(number, flasks, 5);

List<List<int>> copy(FlaskGame g) => [
  for (final f in g.flasks) [...f],
];

void main() {
  group('levels', () {
    test('all are complete, distinct and grow from 3 to 11 colors', () {
      expect(storedLevels, greaterThanOrEqualTo(500));
      expect(
        levelData.map((d) => d.split('|')[1]).toSet().length,
        storedLevels,
      );
      for (var n = 1; n <= storedLevels; n++) {
        final level = levelFor(n);
        expect(level.colors, colorsFor(n), reason: 'level $n');
        expect(level.flasks.length, level.colors + 2, reason: 'level $n');
        final counts = <int, int>{};
        for (final c in level.flasks.expand((f) => f)) {
          counts[c] = (counts[c] ?? 0) + 1;
        }
        expect(counts.keys.toSet(), {
          for (var c = 1; c <= level.colors; c++) c,
        }, reason: 'level $n');
        expect(counts.values.every((v) => v == flaskSize), isTrue);
        expect(level.flasks.any(FlaskGame.isDone), isFalse);
      }
      expect(levelFor(1).colors, 3);
      expect(levelFor(storedLevels - 1).colors, 11);
    });

    test('every level, and the endless ones after them, can be won', () {
      for (var n = 1; n <= storedLevels + 100; n++) {
        final level = levelFor(n);
        final path = Solver.search(level.flasks).path;
        expect(path, isNotNull, reason: 'level $n');
        // Played with the real rules, not only the solver's.
        final game = FlaskGame(level);
        for (final (from, to) in path!) {
          expect(game.pour(from, to), isNotNull, reason: 'level $n');
        }
        expect(game.isWon, isTrue, reason: 'level $n');
        expect(game.hidden.every((h) => h == 0), isTrue);
        expect(level.par, greaterThanOrEqualTo(Solver.breaks(level.flasks)));
      }
    });

    test('three stars are possible', () {
      for (var n = 1; n <= storedLevels; n += 23) {
        final level = levelFor(n);
        expect(Solver.shortest(level.flasks), level.par, reason: 'level $n');
        expect(level.starsFor(level.par), 3);
        expect(level.starsFor(level.twoStarMoves), 2);
        expect(level.starsFor(level.twoStarMoves + 1), 1);
      }
    });

    test('every 5th level is a mystery level, also past the stored ones', () {
      for (var n = 1; n <= storedLevels + 20; n++) {
        expect(levelFor(n).mystery, n % 5 == 0);
      }
    });
  });

  group('rules', () {
    test('a pour moves the whole run, as far as there is room', () {
      final g = FlaskGame(
        board([
          [1, 2, 2],
          [1, 1, 2],
          [2],
          [1],
        ]),
      );
      expect(g.canPour(0, 3), isFalse, reason: 'other color');
      expect(g.canPour(0, 0), isFalse);
      expect(g.pour(0, 1)!.count, 1, reason: 'room for one');
      expect(g.flasks[0], [1, 2]);
      expect(g.pour(0, 2)!.count, 1);
      expect(g.canPour(0, 1), isFalse, reason: 'full');
      expect(g.moves, 2);
    });

    test('a corked flask stays closed', () {
      final g = FlaskGame(
        board([
          [1, 1, 1, 1],
          [2, 2, 2],
          [2],
          [],
        ]),
      );
      expect(g.canLift(0), isFalse);
      expect(g.isWon, isFalse);
      g.pour(1, 2);
      expect(g.isWon, isTrue);
    });

    test('hidden layers show up at the top and stay known after undo', () {
      final g = FlaskGame(
        board([
          [1, 2, 2, 3],
          [3, 1, 1, 2],
          [],
        ], number: 5),
      );
      expect(g.hidden, [3, 3, 0]);
      g.pour(0, 2);
      // Both layers of the run show together, so it is never split.
      expect(g.hidden, [1, 3, 0]);
      final before = [
        [1, 2, 2, 3],
        [3, 1, 1, 2],
        <int>[],
      ];
      g.undo();
      expect(copy(g), before);
      expect(g.hidden, [1, 3, 0]);
      // The save remembers that, too.
      final saved = FlaskGame.fromJson(g.toJson(), g.level)!;
      expect(saved.hidden, [1, 3, 0]);
      g.restart();
      expect(g.hidden, [3, 3, 0]);
    });

    test('random play: undo is always the exact reverse', () {
      final random = Random(4);
      for (final n in [5, 40, 155, 599]) {
        final g = FlaskGame(levelFor(n))..undos = 1000;
        final states = <List<List<int>>>[];
        for (var i = 0; i < 40; i++) {
          final options = [
            for (var a = 0; a < g.flasks.length; a++)
              for (var b = 0; b < g.flasks.length; b++)
                if (g.canPour(a, b)) (a, b),
          ];
          if (options.isEmpty) break;
          states.add(copy(g));
          final (a, b) = options[random.nextInt(options.length)];
          g.pour(a, b);
          for (var f = 0; f < g.flasks.length; f++) {
            final top = g.flasks[f].length - FlaskGame.runOf(g.flasks[f]);
            expect(g.hidden[f], lessThanOrEqualTo(top));
          }
        }
        for (final s in states.reversed) {
          g.undo();
          expect(copy(g), s);
        }
        expect(g.undo(), isNull);
      }
    });

    test('undos run out and are refilled; the extra tube comes once', () {
      final g = FlaskGame(levelFor(30));
      for (var i = 0; i < 3; i++) {
        final (a, b) = Solver.search(g.flasks).path!.first;
        g.pour(a, b);
        expect(g.undo(), isNotNull);
      }
      final (a, b) = Solver.search(g.flasks).path!.first;
      g.pour(a, b);
      expect(g.undo(), isNull);
      g.refillUndos();
      expect(g.undos, 3);
      final n = g.flasks.length;
      expect(g.addTube(), isTrue);
      expect(g.addTube(), isFalse);
      expect(g.flasks.length, n + 1);
      expect(g.undo(), isNotNull);
      g.restart();
      expect(g.flasks.length, n + 1, reason: 'an earned tube stays');
    });

    test('dead ends are found, with proof', () {
      final dead = FlaskGame(
        board([
          [1, 2, 1, 2],
          [2, 1, 2, 1],
        ]),
      );
      expect(dead.isStuck, isTrue);
      dead.addTube();
      dead.addTube();
      expect(Solver.outlook(dead.flasks), isNot(Outlook.unknown));
      // Two flasks can pass a color back and forth forever: still dead.
      final loop = [
        [1, 2, 3],
        [2, 1, 3],
        [3, 1, 2, 1],
        [1, 2, 3, 2],
      ];
      expect(Solver.outlook(loop), Outlook.dead);
      for (var n = 1; n < storedLevels; n += 7) {
        expect(FlaskGame(levelFor(n)).isStuck, isFalse);
      }
    });
  });

  group('saves', () {
    test('a game comes back exactly', () {
      final g = FlaskGame(levelFor(25))..addTube();
      for (final (a, b) in Solver.search(levelFor(25).flasks).path!.take(6)) {
        g.pour(a, b);
      }
      g.undo();
      final back = FlaskGame.fromJson(g.toJson(), levelFor(25))!;
      expect(back.flasks, g.flasks);
      expect(back.hidden, g.hidden);
      expect(back.undos, g.undos);
      expect(back.moves, g.moves);
      expect(back.extraTube, isTrue);
      expect(FlaskGame.fromJson(g.toJson(), levelFor(26)), isNull);
    });

    test('broken saves are ignored', () {
      final level = levelFor(1);
      for (final json in [
        null,
        '',
        '{',
        '[]',
        '{"level":1}',
        '{"level":1,"undos":3,"hidden":[],"pours":[]}',
        '{"level":1,"undos":3,"hidden":[0,0,0,0,0],"pours":[[0,99]]}',
        '{"level":1,"undos":"x","hidden":[0,0,0,0,0],"pours":[]}',
      ]) {
        expect(FlaskGame.fromJson(json, level), isNull, reason: '$json');
      }
    });

    test('progress unlocks levels and keeps the best stars', () async {
      SharedPreferences.setMockInitialValues({'mysterySeen': 'broken'});
      await Progress.load();
      final p = Progress.instance;
      expect(p.mysterySeen, isFalse);
      expect(p.unlocked, 1);
      p.saveGame(1, 'x');
      p.completeLevel(1, 2);
      expect(p.savedGame(1), isNull);
      expect(p.savedGame(2), isNull);
      expect(p.unlocked, 2);
      p.saveGame(2, 'main');
      p.saveGame(1, 'old');
      expect(p.savedGame(2), 'main', reason: 'replays use their own slot');
      p.completeLevel(1, 1);
      expect(p.savedGame(2), 'main');
      expect(p.unlocked, 2);
      expect(p.starsOf(1), 2);
      p.completeLevel(2, 3);
      expect(p.totalStars, 5);
      expect(p.starsOf(99), 0);
    });
  });
}
