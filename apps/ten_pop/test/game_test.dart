import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:ten_pop/game/board.dart';
import 'package:ten_pop/game/boards.dart';
import 'package:ten_pop/game/game.dart';
import 'package:ten_pop/game/levels.dart';
import 'package:ten_pop/services/progress.dart';

const _moves = '0123456789abcdefghijklmnopqrstuvwxyz';

/// Plays a line from test/solutions.txt with the real rules.
void replay(TenPopGame game, String line) {
  for (final move in line.split('')) {
    if (move == '+') {
      expect(game.addRows(), isNotNull, reason: 'no charge left');
    } else {
      final (a, b) = game.board.pairs()[_moves.indexOf(move)];
      expect(game.tryMatch(a, b), isNotNull);
    }
  }
}

TenPopGame custom(String digits, {int charges = 0}) {
  final now = Board.fromDigits(digits).encode();
  return TenPopGame.decode(
    '{"id":1,"now":"$now,0,0,0","granted":$charges,"history":[]}',
    GameMode.stage,
    1,
  )!;
}

void main() {
  group('board rules', () {
    test('equal digits and sums of ten match, others do not', () {
      expect(Board.digitsMatch(7, 7), isTrue);
      expect(Board.digitsMatch(3, 7), isTrue);
      expect(Board.digitsMatch(5, 5), isTrue);
      expect(Board.digitsMatch(3, 6), isFalse);
      final b = Board.fromDigits('73612');
      expect(b.canMatch(0, 1), isTrue);
      expect(b.canMatch(1, 0), isTrue);
      expect(b.canMatch(1, 2), isFalse);
      expect(b.canMatch(0, 0), isFalse);
      expect(b.canMatch(0, 99), isFalse);
    });

    test('links along rows, columns and both diagonals', () {
      final b = Board.fromDigits(
        '123456789'
        '123456789'
        '123456789',
      );
      expect(b.linked(0, 1), isTrue);
      expect(b.linked(0, 9), isTrue);
      expect(b.linked(0, 10), isTrue);
      expect(b.linked(1, 9), isTrue);
      expect(b.linked(0, 18), isFalse, reason: 'blocked by the middle row');
      expect(b.linked(0, 11), isFalse, reason: 'knight move');
    });

    test('row ends connect to the next row, but diagonals do not wrap', () {
      final b = Board.fromDigits(
        '123456789'
        '123456789'
        '123456789',
      );
      expect(b.linked(8, 9), isTrue);
      expect(b.linked(8, 18), isFalse);
      expect(b.linked(0, 17), isFalse);
    });

    test('cleared cells do not block', () {
      final b = Board.fromDigits(
        '123456789'
        '123456789'
        '123456789',
      );
      b.cells[9] = -1;
      b.cells[10] = -2;
      expect(b.linked(0, 18), isTrue, reason: 'column');
      expect(b.linked(0, 20), isTrue, reason: 'diagonal');
      expect(b.linked(8, 11), isTrue, reason: 'reading order');
    });

    test('empty rows collapse, also a short last row', () {
      final b = Board.fromDigits(
        '123456789'
        '555555555'
        '46',
      );
      for (var i = 9; i < 20; i++) {
        b.cells[i] = -b.cells[i];
      }
      expect(b.collapse(), [1, 2]);
      expect(b.encode(), '123456789');
    });

    test('adding rows copies what is left to the end', () {
      final b = Board.fromDigits('1234');
      b.cells[1] = -2;
      expect(b.addRemaining(), 3);
      expect(b.encode(), '1b34134');
      expect(Board.decode(b.encode()).cells, b.cells);
      expect(() => Board.decode('12x'), throwsFormatException);
    });
  });

  group('shipped boards', () {
    final lines = File('test/solutions.txt').readAsLinesSync();

    test('every stage and daily board has a proven solution', () {
      expect(stageBoards.length, 300);
      expect(dailyBoards.length, 366);
      expect(lines.length, 666);
      expect({...stageBoards, ...dailyBoards}.length, 666);
      for (var s = 1; s <= 300; s++) {
        final game = TenPopGame.stage(s);
        replay(game, lines[s - 1]);
        expect(game.isCleared, isTrue, reason: 'stage $s');
      }
      for (var d = 0; d < 366; d++) {
        final game = TenPopGame.daily(d);
        replay(game, lines[300 + d]);
        expect(game.isCleared, isTrue, reason: 'daily $d');
      }
    });

    test('digit-swapped stages past 300 and later days stay solvable', () {
      for (var s = 301; s <= 1500; s += 7) {
        final game = TenPopGame.stage(s);
        replay(game, lines[stageBoardIndex(s)]);
        expect(game.isCleared, isTrue, reason: 'stage $s');
      }
      final start = dayNumber(DateTime(2026, 12, 28));
      for (var d = start; d < start + 366; d++) {
        final game = TenPopGame.daily(d);
        replay(game, lines[300 + d % 366]);
        expect(game.isCleared, isTrue, reason: 'day $d');
      }
      expect(levelForStage(301).digits, isNot(levelForStage(201).digits));
    });

    test('swapping digits keeps matches and mismatches', () {
      for (var seed = 0; seed < 300; seed++) {
        final map = relabel('123456789', seed);
        final v = [for (final c in map.codeUnits) c - 48];
        expect(v.toSet().length, 9);
        for (var a = 1; a <= 9; a++) {
          for (var b = 1; b <= 9; b++) {
            expect(
              Board.digitsMatch(v[a - 1], v[b - 1]),
              Board.digitsMatch(a, b),
            );
          }
        }
      }
    });

    test('later stages are bigger and give fewer charges', () {
      expect(levelForStage(1).digits.length, 18);
      expect(levelForStage(1).charges, 4);
      expect(levelForStage(159).digits.length, 36);
      expect(levelForStage(159).charges, 2);
      expect(levelForStage(299).charges, 1);
      expect([1, 9, 10, 250].map(multiplierFor), [1, 9, 10, 10]);
    });
  });

  group('game', () {
    test('scores distance, rows, combo and the clear bonus', () {
      final g = custom(
        '7354'
        '6',
        charges: 1,
      );
      final first = g.tryMatch(0, 1)!;
      expect(first.points, 10);
      expect(g.tryMatch(2, 3), isNull);
      final second = g.tryMatch(3, 4)!;
      expect(second.points, 15);
      expect(second.combo, 2);
      expect(g.needsRows, isTrue);
      expect(g.isStuck, isFalse);
      expect(g.addRows(), 5);
      expect(g.combo, 0);
      // The two fives are three cells apart; the last pair empties the board.
      final last = g.tryMatch(2, 5)!;
      expect(last.points, 20 + 50);
      expect(last.clearBonus, 200);
      expect(g.isCleared, isTrue);
      expect(g.score, 10 + 15 + 70 + 200);
    });

    test('stage number multiplies the score', () {
      final g = TenPopGame.stage(6, startScore: 100);
      final (a, b) = g.board.pairs().first;
      final r = g.tryMatch(a, b)!;
      expect(r.points % 6, 0);
      expect(g.score, 100 + r.points);
    });

    test('undo restores the board, score and charge, never an ad reward', () {
      final g = custom('7315', charges: 1);
      expect(g.canUndo, isFalse);
      g.tryMatch(0, 1);
      g.addRows();
      expect(g.charges, 0);
      g.grantCharges();
      expect(g.charges, TenPopGame.adCharges);
      g.undo();
      expect(g.charges, 1 + TenPopGame.adCharges);
      expect(g.combo, 1);
      g.undo();
      expect(g.board.encode(), '7315');
      expect(g.score, 0);
      expect(g.canUndo, isFalse);
    });

    test('game over needs no pairs and no charges', () {
      final g = custom('121', charges: 0);
      expect(g.isStuck, isTrue);
      expect(g.addRows(), isNull);
      expect(g.findHint(), isNull);
      g.grantCharges();
      expect(g.isStuck, isFalse);
      expect(g.addRows(), 3);
      expect(g.board.hasPair, isTrue);
    });

    test('the hint is a legal pair and prefers clearing rows', () {
      final g = custom(
        '733333333'
        '7373',
      );
      final (a, b) = g.findHint()!;
      expect(g.board.canMatch(a, b), isTrue);
      final h = custom(
        '123456789'
        '46',
      );
      expect(h.findHint(), (9, 10));
    });

    test('saves and restores, and rejects damaged or foreign saves', () {
      final g = TenPopGame.stage(4);
      final (a, b) = g.board.pairs().first;
      g.tryMatch(a, b);
      g.addRows();
      final copy = TenPopGame.decode(g.encode(), GameMode.stage, 4)!;
      expect(copy.encode(), g.encode());
      copy.undo();
      copy.undo();
      expect(copy.board.encode(), levelForStage(4).digits);
      expect(TenPopGame.decode(g.encode(), GameMode.stage, 5), isNull);
      for (final bad in [
        null,
        '',
        '{',
        '[]',
        '{"id":4}',
        '{"id":4,"now":"1?,0,0,0","granted":1,"history":[]}',
        '{"id":4,"now":"11,0,0,9","granted":1,"history":[]}',
        '{"id":4,"now":"aa,0,0,0","granted":1,"history":[]}',
        '{"id":4,"now":"11,0,0,0","granted":1,"history":["zz"]}',
      ]) {
        expect(TenPopGame.decode(bad, GameMode.stage, 4), isNull);
      }
    });
  });

  group('progress', () {
    late Progress p;
    setUp(() async {
      SharedPreferences.setMockInitialValues({});
      await Progress.load();
      p = Progress.instance;
    });
    final lines = File('test/solutions.txt').readAsLinesSync();

    void clearDay(int day) {
      final g = TenPopGame.daily(day);
      replay(g, lines[300 + day % 366]);
      p.record(g);
    }

    test('clearing a stage moves on and carries the run score', () {
      final g = TenPopGame.stage(1);
      p.record(g);
      expect(p.savedGame(GameMode.stage), isNotNull);
      replay(g, lines[0]);
      p.record(g);
      expect(p.stage, 2);
      expect(p.runScore, g.score);
      expect(p.bestScore, g.score);
      expect(p.savedGame(GameMode.stage), isNull);
      p.endRun();
      expect(p.runScore, 0);
      expect(p.stage, 2);
      expect(p.bestScore, g.score);
    });

    test('daily streak counts days in a row', () {
      final day = dayNumber(DateTime(2026, 12, 30));
      expect(p.streakOn(day), 0);
      clearDay(day);
      clearDay(day);
      expect(p.streakOn(day), 1);
      clearDay(day + 1);
      clearDay(day + 2);
      expect(p.streakOn(day + 2), 3);
      expect(p.streakOn(day + 3), 3, reason: 'still time to play today');
      expect(p.streakOn(day + 4), 0);
      clearDay(day + 5);
      expect(p.streakOn(day + 5), 1);
      expect(p.bestStreak, 3);
      expect(p.dailyDone(day + 1), isTrue);
      expect(p.dailyDone(day + 4), isFalse);
    });

    test('a daily save is dropped on the next day', () {
      final g = TenPopGame.daily(100);
      p.record(g);
      expect(p.savedGame(GameMode.daily, day: 100), isNotNull);
      expect(p.savedGame(GameMode.daily, day: 101), isNull);
    });

    test('day numbers follow the local calendar', () {
      final d = dayNumber(DateTime(2027, 3, 1));
      expect(dayNumber(DateTime(2027, 3, 1, 23, 59)), d);
      expect(dayNumber(DateTime(2027, 2, 28)), d - 1);
    });

    test('hints are spent and refilled by three', () {
      expect(p.hints, 3);
      p.useHint();
      expect(p.hints, 2);
      p.grantHints();
      expect(p.hints, 5);
    });

    test('wrong types in storage fall back to defaults', () async {
      SharedPreferences.setMockInitialValues({
        'stage': 'x',
        'hints': true,
        'game_stage': 5,
        'dailyDays': 3,
      });
      await Progress.load();
      final q = Progress.instance;
      expect(q.stage, 1);
      expect(q.hints, 3);
      expect(q.savedGame(GameMode.stage), isNull);
      expect(q.streakOn(5), 0);
    });
  });
}
