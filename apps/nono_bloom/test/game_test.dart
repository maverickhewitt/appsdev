import 'dart:convert';

import 'package:flutter_test/flutter_test.dart';
import 'package:nono_bloom/game/nono_game.dart';
import 'package:nono_bloom/game/picture.dart';
import 'package:nono_bloom/services/progress.dart';
import 'package:shared_preferences/shared_preferences.dart';

// Clues: rows [2] [1 1] [3], columns [3] [1 1] [2].
const pic = Picture('Test', 3, 0, 'rr.r.rrrr');

void main() {
  test('filling, mistakes, hearts and the restore reward', () {
    final g = NonoGame(pic, autoCross: false);
    expect(g.paint(0, Brush.fill), PaintResult.changed);
    expect(g.paint(0, Brush.fill), PaintResult.none);
    expect(g.paint(2, Brush.fill), PaintResult.mistake);
    expect(g.marks[2], Mark.mistake);
    expect(g.hearts, 2);
    expect(g.paint(2, Brush.fill), PaintResult.none, reason: 'charged once');
    g.paint(4, Brush.fill);
    expect(g.isOut, isFalse);
    g.hearts = 0;
    expect(g.isOut, isTrue);
    expect(g.paint(1, Brush.fill), PaintResult.none);
    expect(g.hint(), isNull);
    g.restoreHearts();
    expect(g.hearts, 3);
    expect(g.paint(1, Brush.fill), PaintResult.changed);
    expect(g.stars, 1);
  });

  test('the first square decides what a stroke does', () {
    final g = NonoGame(pic, autoCross: false);
    expect(g.brushFor(1, crossMode: false), Brush.fill);
    expect(g.brushFor(1, crossMode: true), Brush.cross);
    g.paint(1, Brush.cross);
    expect(g.brushFor(1, crossMode: true), Brush.erase);
    expect(g.brushFor(1, crossMode: false), Brush.erase);
    expect(g.paint(1, Brush.fill), PaintResult.none, reason: 'protected');
    expect(g.paint(0, Brush.erase), PaintResult.none);
    g.paint(1, Brush.erase);
    expect(g.marks[1], Mark.empty);
  });

  test('finished lines are crossed and their clues done', () {
    final g = NonoGame(pic);
    g.paint(0, Brush.fill);
    expect(g.lineDone(0), isFalse);
    g.paint(1, Brush.fill);
    expect(g.lineDone(0), isTrue);
    expect(g.marks[2], Mark.cross);
    expect(g.clueDone(0), [true]);
    expect(g.clueDone(1), [false, false]);
    g.paint(3, Brush.fill);
    expect(g.clueDone(1), [false, false], reason: 'group not closed off');
    g.paint(4, Brush.cross);
    expect(g.clueDone(1), [true, false]);
    for (final i in [5, 6, 7, 8]) {
      g.paint(i, Brush.fill);
    }
    expect(g.isWon, isTrue);
    expect(g.stars, 3);
  });

  test('hints solve any picture and fix wrong crosses', () {
    for (final pack in packs) {
      final g = NonoGame(pack.pictures.last);
      for (var i = 0; i < g.marks.length; i++) {
        g.paint(i, Brush.cross);
      }
      var guard = 0;
      while (!g.isWon && guard++ < 300) {
        expect(g.hint(), isNotNull);
      }
      expect(g.isWon, isTrue);
      expect(g.mistakes, 0);
    }
  });

  test('saves round-trip and damaged ones are refused', () {
    final g = NonoGame(pic)
      ..paint(0, Brush.fill)
      ..paint(2, Brush.fill)
      ..paint(4, Brush.cross);
    final json = jsonDecode(jsonEncode(g.toJson())) as Map;
    final back = NonoGame.fromJson(pic, json)!;
    expect(back.marks, g.marks);
    expect([back.hearts, back.mistakes], [2, 1]);
    for (final bad in [
      null,
      [],
      {...json, 'm': '1'},
      {...json, 'm': '001000000'},
      {...json, 'm': '9' * 9},
      {...json, 'h': 7},
      {...json, 'x': 'a'},
    ]) {
      expect(NonoGame.fromJson(pic, bad), isNull, reason: '$bad');
    }
  });

  group('progress', () {
    Future<Progress> load([Map<String, Object> values = const {}]) async {
      SharedPreferences.setMockInitialValues(values);
      await Progress.load();
      return Progress.instance;
    }

    test('packs and pictures open step by step', () async {
      final p = await load();
      final five = packs[0].pictures;
      expect(five.first.name, 'Heart');
      expect(five.where(p.isOpen).length, 3);
      expect(p.isPackOpen(packs[1]), isFalse);
      expect(p.nextPicture(), five.first);
      for (var i = 0; i < 6; i++) {
        p.recordWin(Puzzle.gallery(five[i]), 2);
      }
      expect(p.isPackOpen(packs[1]), isTrue);
      expect(p.missingFor(packs[2]), 8);
      expect(p.nextPicture(), five[6]);
      expect(p.isOpen(five[8]), isTrue);
      expect(p.isOpen(five[9]), isFalse);
      p.recordWin(Puzzle.gallery(five[0]), 1);
      expect(p.stars(five[0]), 2, reason: 'best result stays');
      await Progress.load();
      expect(Progress.instance.solvedIn(packs[0]), 6);
    });

    test('everything solved leaves nothing to play', () async {
      final p = await load();
      for (final k in packs) {
        for (final q in k.pictures) {
          p.recordWin(Puzzle.gallery(q), 3);
        }
      }
      expect(p.nextPicture(), isNull);
    });

    test('unfinished games resume first; old daily saves go', () async {
      final p = await load();
      final second = Puzzle.gallery(packs[0].pictures[1]);
      final g = NonoGame(second.picture);
      p.saveGame(second, g);
      expect(p.hasSave(second), isFalse, reason: 'nothing done yet');
      g.hint();
      p.saveGame(second, g);
      expect(p.nextPicture(), second.picture);
      expect(p.savedGame(second)!.marks, g.marks);
      final day = Puzzle.daily(DateTime(2027, 1, 5));
      p.saveGame(day, NonoGame(day.picture)..hint());
      p.dropOldDailySaves(DateTime(2027, 1, 5));
      expect(p.hasSave(day), isTrue);
      p.dropOldDailySaves(DateTime(2027, 1, 6));
      expect(p.hasSave(day), isFalse);
      expect(p.hasSave(second), isTrue);
    });

    test('a first daily win brings one free hint', () async {
      final p = await load();
      final day = Puzzle.daily(DateTime(2027, 1, 5));
      p.recordWin(day, 3);
      p.recordWin(day, 3);
      expect(p.hints, Progress.freeHints + 1);
      expect(p.streak(DateTime(2027, 1, 6)), 1);
    });

    test('damaged data starts fresh instead of crashing', () async {
      final p = await load({
        'solved': '{broken',
        'days': '[1,2]',
        'save.Heart': 'nope',
      });
      expect(p.solvedIn(packs[0]), 0);
      expect(p.daysSolved, 0);
      expect(p.savedGame(Puzzle.gallery(packs[0].pictures.first)), isNull);
    });
  });
}
