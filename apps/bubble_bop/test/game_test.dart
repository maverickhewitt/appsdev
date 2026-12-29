import 'dart:convert';
import 'dart:math' as math;

import 'package:bubble_bop/game/bot.dart';
import 'package:bubble_bop/game/bubble_game.dart';
import 'package:bubble_bop/game/flight.dart';
import 'package:bubble_bop/game/hex_grid.dart';
import 'package:bubble_bop/game/level.dart';
import 'package:bubble_bop/game/levels.dart';
import 'package:flutter_test/flutter_test.dart';

BubbleGame custom(String board, {Goal goal = Goal.clear, int shots = 10}) =>
    BubbleGame.level(0, Level('Test', goal, 7, shots, 5, 3, board));

Landing shoot(BubbleGame game, double degrees, [int? kind]) {
  if (kind != null) game.current = kind;
  return game.land(game.aim(degrees * math.pi / 180)..finish());
}

void main() {
  group('hex grid', () {
    test('neighbours touch, are mutual, and there are six inside', () {
      for (final short in [false, true]) {
        final g = HexGrid()..topShort = short;
        for (var c = 0; c < HexGrid.rows * HexGrid.cols; c++) {
          if (!g.isCell(HexGrid.rowOf(c), c % HexGrid.cols)) continue;
          var n = 0;
          g.neighbours(c, (o) {
            n++;
            final d = math.sqrt(
              math.pow(g.x(c) - g.x(o), 2) + math.pow(g.y(c) - g.y(o), 2),
            );
            expect(d, closeTo(2, 1e-9));
            var back = false;
            g.neighbours(o, (b) => back |= b == c);
            expect(back, isTrue);
          });
          final r = HexGrid.rowOf(c), k = c % HexGrid.cols;
          if (r > 0 && r < HexGrid.rows - 1 && k > 0 && k < 9) expect(n, 6);
        }
      }
    });

    test('a row pushed in at the top moves nothing sideways', () {
      final g = HexGrid.decode('a.........b/.c......d./e.........f');
      final before = [
        for (var c = 0; c < g.cells.length; c++)
          if (g.cells[c] != 0) (g.cells[c], g.x(c), g.y(c)),
      ];
      for (var push = 1; push <= 3; push++) {
        g.pushRow(List.filled(11, 5));
        expect(g.topShort, push.isOdd);
        final after = [
          for (var c = push * HexGrid.cols; c < g.cells.length; c++)
            if (g.cells[c] != 0)
              (g.cells[c], g.x(c), g.y(c) - push * HexGrid.rowHeight),
        ];
        expect(after.length, before.length);
        for (var i = 0; i < after.length; i++) {
          expect(after[i].$1, before[i].$1);
          expect(after[i].$2, before[i].$2);
          expect(after[i].$3, closeTo(before[i].$3, 1e-9));
        }
      }
    });

    test('text round trip, and damaged text is refused', () {
      const text = 'a.........*/.c......d.';
      expect(HexGrid.decode(text).encode(), text);
      for (final bad in ['abc', 'x..........', '$text/aa']) {
        expect(() => HexGrid.decode(bad), throwsFormatException);
      }
    });
  });

  group('flight', () {
    test('never enters a bubble, stays inside, and lands on a held cell', () {
      final grid = HexGrid.decode(levels[60].board);
      for (var d = 0.0; d <= 180; d += 0.7) {
        final f = Flight(grid, d * math.pi / 180);
        while (!f.done) {
          final x = f.x, y = f.y;
          f.step();
          expect(f.x, inInclusiveRange(1, HexGrid.width - 1));
          expect((f.y - y).abs() + (f.x - x).abs(), lessThan(0.6));
          for (var c = 0; c < grid.cells.length; c++) {
            if (grid.cells[c] == 0) continue;
            final e = math.sqrt(
              math.pow(grid.x(c) - f.x, 2) + math.pow(grid.y(c) - f.y, 2),
            );
            expect(e, greaterThan(1.7 - Flight.stepLength - 0.01));
          }
        }
        final cell = f.landing!;
        expect(grid.cells[cell], Kind.empty);
        var held = cell < HexGrid.cols;
        grid.neighbours(cell, (n) => held |= grid.cells[n] != 0);
        expect(held, isTrue);
      }
    });

    test('bounces off both walls and mirrors left and right', () {
      final grid = HexGrid();
      final left = Flight(grid, math.pi - 0.3)..finish();
      final right = Flight(grid, 0.3)..finish();
      expect(left.bounces, greaterThan(0));
      expect(left.bounces, right.bounces);
      expect(left.x, closeTo(HexGrid.width - right.x, 1e-9));
    });
  });

  group('rules', () {
    test('two stay, three pop, and what hung below falls with a bonus', () {
      final game = custom('....aa...../....bc..../....cd.....');
      expect(shoot(game, 90, 2).popped, isEmpty);
      expect(game.grid.bubbles, 7);
      final other = custom('....aa...../...bc.....');
      // Straight up beside the pair, over the right side.
      final f = [
        for (var d = 60.0; d < 120; d += 1)
          other.aim(d * math.pi / 180)..finish(),
      ].firstWhere((f) => f.landing == 6);
      other.current = 1;
      final hit = other.land(f);
      expect(hit.popped, hasLength(3));
      expect(hit.dropped, hasLength(2));
      expect(hit.popPoints, 30);
      expect(hit.dropPoints, 20 + 40);
      expect(other.status, GameStatus.won);
      expect(other.score, 90 + 9 * BubbleGame.shotLeftPoints);
    });

    test('only colors on the board are offered', () {
      final game = custom('aaaabbbbccc');
      for (var i = 0; i < 6 && game.status == GameStatus.playing; i++) {
        final present = game.grid.colorsPresent();
        expect(present, contains(game.current));
        if (game.shotsLeft > 1) expect(present, contains(game.next));
        shoot(game, 30.0 + 20 * i);
      }
      // Clearing a color replaces a waiting bubble of that color.
      final two = custom('..aa.....b.')
        ..current = 1
        ..next = 1;
      final f = [
        for (var d = 60.0; d < 150; d += 0.5)
          two.aim(d * math.pi / 180)..finish(),
      ].firstWhere((f) => f.landing == 4);
      two.land(f);
      expect((two.current, two.next), (2, 2));
    });

    test('swap, budget, and five extra shots', () {
      final game = custom('ab.......cd', shots: 2)
        ..current = 1
        ..next = 2;
      expect(game.swap(), isTrue);
      expect((game.current, game.next), (2, 1));
      shoot(game, 90, 4);
      expect(game.next, Kind.empty);
      expect(game.swap(), isFalse);
      shoot(game, 60, 3);
      expect(game.status, GameStatus.outOfShots);
      game.addShots();
      expect(game.status, GameStatus.playing);
      expect(game.shotsLeft, 5);
      expect(game.current, isNot(Kind.empty));
      game.addShots(); // Only ever once per video.
      expect(game.shotsLeft, 5);
    });

    test('stars are freed by dropping them; the rest then falls', () {
      final game = custom('....aa....b/....*.....', goal: Goal.stars);
      final f = [
        for (var d = 60.0; d < 120; d += 1)
          game.aim(d * math.pi / 180)..finish(),
      ].firstWhere((f) => f.landing == 6);
      game.current = 1;
      final hit = game.land(f);
      expect(hit.starsFreed, 1);
      expect(hit.leftovers, hasLength(1));
      expect(game.status, GameStatus.won);
    });

    test('rainbow and fireball clear around them for free', () {
      final game = custom('...bbacc..d')..togglePower(Kind.rainbow);
      final hit = shoot(game, 90);
      expect(hit.popped.length, greaterThanOrEqualTo(3));
      expect(game.shotsUsed, 0);
      expect(game.power, Kind.empty);
      final fire = custom('abcabcabcab/abcabcabca')..togglePower(Kind.fireball);
      expect(shoot(fire, 90).popped.length, greaterThanOrEqualTo(6));
      expect(fire.shotsLeft, 10);
      fire
        ..togglePower(Kind.fireball)
        ..togglePower(Kind.fireball);
      expect(fire.power, Kind.empty);
    });
  });

  group('levels', () {
    test('there are 160 sound boards', () {
      expect(levels, hasLength(160));
      expect(levels.map((l) => l.board).toSet(), hasLength(levels.length));
      expect(levels.where((l) => l.goal == Goal.stars).length, greaterThan(40));
      for (final (i, l) in levels.indexed) {
        final g = HexGrid.decode(l.board);
        expect(g.floating(), isEmpty, reason: 'level ${i + 1}');
        expect(g.lowestRow, lessThan(HexGrid.dangerRow - 2));
        expect(g.stars > 0, l.goal == Goal.stars);
        for (var c = 0; c < HexGrid.cols; c++) {
          expect(g.cells[c], isNot(Kind.star));
        }
        expect(l.threeStars, lessThan(l.twoStars));
        expect(l.twoStars, lessThan(l.shots));
      }
    });

    test('a bot wins every level inside its budget with three stars', () {
      for (final (i, l) in levels.indexed) {
        final game = BubbleGame.level(i, l);
        Bot().play(game);
        expect(game.status, GameStatus.won, reason: 'level ${i + 1}');
        expect(game.starRating, 3, reason: 'level ${i + 1}');
        expect(game.shotsUsed, greaterThan(1));
      }
    });
  });

  group('endless', () {
    test('a row comes in on schedule, faster and with more colors later', () {
      final game = BubbleGame.endless(5);
      expect(game.grid.lowestRow, BubbleGame.startRows - 1);
      expect(game.rowInterval, 8);
      expect(game.endlessColors, 4);
      final rows = <int>[];
      final bot = Bot();
      for (var i = 0; i < 24 && game.status == GameStatus.playing; i++) {
        rows.add(game.land(bot.chooseShot(game)..finish()).newRows);
      }
      expect(rows.take(7), everyElement(0));
      expect(rows[7], greaterThan(0));
      game.rowsPushed = 40;
      expect(game.rowInterval, 5);
      expect(game.endlessColors, 6);
    });

    test('ends at the line, and equal seeds give equal games', () {
      BubbleGame run() {
        final game = BubbleGame.endless(11);
        // Always shooting straight up fills the middle.
        while (game.status == GameStatus.playing) {
          shoot(game, 90);
        }
        return game;
      }

      final a = run(), b = run();
      expect(a.status, GameStatus.overflow);
      expect(a.grid.encode(), b.grid.encode());
      expect(a.score, b.score);
    });
  });

  test('a saved game goes on exactly like the original', () {
    for (final game in [
      BubbleGame.level(30, levels[30]),
      BubbleGame.endless(3),
    ]) {
      final bot = Bot();
      for (var i = 0; i < 4; i++) {
        game.land(bot.chooseShot(game)..finish());
      }
      final copy = BubbleGame.fromJson(
        jsonDecode(jsonEncode(game.toJson())),
        levels,
      )!;
      for (var i = 0; i < 9 && game.status == GameStatus.playing; i++) {
        game.land(bot.chooseShot(game)..finish());
        copy.land(bot.chooseShot(copy)..finish());
      }
      expect(copy.toJson(), game.toJson());
    }
  });

  test('damaged saves are refused', () {
    final good = BubbleGame.level(3, levels[3]).toJson();
    expect(BubbleGame.fromJson(good, levels), isNotNull);
    for (final bad in <Object?>[
      null,
      7,
      <String, Object?>{},
      {...good, 'level': 999},
      {...good, 'seed': 1},
      {...good, 'board': 'zz'},
      {...good, 'board': ''},
      {...good, 'cur': 42},
      {...good, 'shots': -1},
      {...good, 'score': 'x'},
    ]) {
      expect(BubbleGame.fromJson(bad, levels), isNull, reason: '$bad');
    }
  });
}
