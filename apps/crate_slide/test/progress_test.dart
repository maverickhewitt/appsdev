import 'package:crate_slide/game/packs.dart';
import 'package:crate_slide/services/progress.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';

Future<Progress> fresh([Map<String, Object> saved = const {}]) async {
  SharedPreferences.setMockInitialValues(saved);
  await Progress.load();
  return Progress.instance;
}

void main() {
  final beginner = packs[0], intermediate = packs[1];

  test('best moves and stars only improve', () async {
    final p = await fresh();
    final par = beginner.levels[0].par;
    expect(p.recordWin(beginner, 0, par + 20), isFalse);
    expect(p.starsOf(beginner, 0), 1);
    expect(p.recordWin(beginner, 0, par), isTrue);
    expect(p.recordWin(beginner, 0, par + 1), isFalse);
    expect(p.bestMoves(beginner, 0), par);
    expect(p.totalStars, 3);
    await Progress.load();
    expect(Progress.instance.bestMoves(beginner, 0), par);
  });

  test('three unsolved levels are open; stars open packs', () async {
    final p = await fresh();
    expect(p.isLevelOpen(beginner, 2), isTrue);
    expect(p.isLevelOpen(beginner, 3), isFalse);
    p.recordWin(beginner, 1, beginner.levels[1].par);
    expect(p.isLevelOpen(beginner, 3), isTrue);
    expect(p.isLevelOpen(beginner, 4), isFalse);
    expect(p.isPackOpen(intermediate), isFalse);
    expect(p.isLevelOpen(intermediate, 0), isFalse);
    for (var i = 0; i < 15; i++) {
      p.recordWin(beginner, i, beginner.levels[i].par);
    }
    expect(p.totalStars, 45);
    expect(p.isPackOpen(intermediate), isTrue);
    expect(p.isLevelOpen(intermediate, 0), isTrue);
  });

  test('every pack can be opened with two stars a level', () {
    var stars = 0;
    for (final pack in packs) {
      expect(stars, greaterThanOrEqualTo(pack.starsNeeded));
      stars += pack.levels.length * 2;
    }
  });

  test('Play continues where the player left', () async {
    final p = await fresh();
    expect(p.nextUp, (beginner, 0));
    p.recordWin(beginner, 0, beginner.levels[0].par);
    p.setLastPlayed(beginner, 0);
    expect(p.nextUp, (beginner, 1));
    p.setLastPlayed(beginner, 2);
    expect(p.nextUp, (beginner, 2));
    expect(p.after(beginner, 0), (beginner, 1));
    expect(p.after(beginner, 69), isNull);
    for (final pack in packs) {
      for (var i = 0; i < pack.levels.length; i++) {
        p.recordWin(pack, i, pack.levels[i].par);
      }
    }
    expect(p.totalStars, 840);
    expect(p.after(beginner, 69), (intermediate, 0));
    expect(p.after(packs.last, 69), isNull);
    expect(p.nextUp, isNotNull);
  });

  test('a video adds three hints', () async {
    final p = await fresh();
    expect(p.hints, 3);
    p.hints = 0;
    p.addVideoHints();
    expect(p.hints, 3);
  });

  test('damaged saves are tolerated', () async {
    final p = await fresh({
      'sound': 'yes',
      'hints': -4,
      'best_b': '1,x,,9999,${'5,' * 100}',
      'best_i': 7,
      'lastPack': 'zz',
      'lastLevel': 'q',
    });
    expect(p.sound, isTrue);
    expect(p.hints, 0);
    expect(p.bestMoves(beginner, 0), 0);
    expect(p.starsOf(beginner, 3), 1);
    expect(p.solvedIn(intermediate), 0);
    expect(p.nextUp, (beginner, 0));
  });
}
