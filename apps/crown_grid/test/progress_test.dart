import 'package:crown_grid/services/progress.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';

Future<Progress> load([Map<String, Object> data = const {}]) async {
  SharedPreferences.setMockInitialValues(data);
  await Progress.load();
  return Progress.instance;
}

void main() {
  tearDown(() => Progress.clock = DateTime.now);

  test('solving opens boards and skips solved ones', () async {
    final p = await load();
    expect(p.nextBoard(5), 0);
    expect(p.isOpen(5, 2), isTrue);
    expect(p.isOpen(5, 3), isFalse);
    p.recordSolve(5, 0, 40, assisted: false);
    expect(p.isOpen(5, 3), isTrue);
    expect(p.nextBoard(5, from: 0), 1);
    expect(p.nextBoard(5, from: 3), 1, reason: 'wraps around');
    expect(p.solvedCount(5), 1);
    expect(p.solvedCount(6), 0);
    for (var i = 0; i < 150; i++) {
      p.recordSolve(5, i, 9, assisted: true);
    }
    expect(p.nextBoard(5, from: 149), isNull);
  });

  test('best times: only unaided solves count', () async {
    final p = await load();
    expect(p.recordSolve(6, 0, 10, assisted: true), (
      newBest: false,
      best: null,
    ));
    expect(p.recordSolve(6, 1, 50, assisted: false).newBest, isTrue);
    expect(p.recordSolve(6, 2, 60, assisted: false), (
      newBest: false,
      best: 50,
    ));
    expect(p.recordSolve(6, 1, 0, assisted: false).best, 1);
    expect(p.times(6).take(3), [-1, 1, 60]);
    p.recordSolve(6, 2, 5, assisted: true);
    expect(p.times(6)[2], 60);
  });

  test('daily streak grows by day, pays one hint, and breaks', () async {
    final p = await load();
    var now = DateTime(2026, 3, 28, 22);
    Progress.clock = () => now;
    final hints = p.hints;
    p.recordDaily(p.today, 30, assisted: false);
    expect(p.recordDaily(p.today, 20, assisted: false), isNull);
    expect(p.hints, hints + 1);
    expect(p.dailyDone, isTrue);
    now = DateTime(2026, 3, 29, 7);
    expect(p.dailyDone, isFalse);
    expect(p.streak, 1);
    p.recordDaily(p.today, 30, assisted: true);
    expect(p.streak, 2);
    now = DateTime(2026, 4, 2);
    expect(p.streak, 0);
    expect(p.bestStreak, 2);
  });

  test('damaged saves fall back to defaults', () async {
    final p = await load({
      'sound': 'yes',
      'lastSize': 77,
      'times_5': '3,abc,,-1',
      'days': 'x,,20000',
      'game_daily': '{oops',
      'hints': -4,
    });
    expect(p.sound, isTrue);
    expect(p.lastSize, 6);
    expect(p.times(5).take(4), [3, 0, 0, -1]);
    expect(p.solvedDays, {20000});
    expect(p.savedGame(Progress.dailyKey), isNull);
    expect(p.hints, 0);
  });

  test('time format', () {
    expect(formatTime(5), '0:05');
    expect(formatTime(754), '12:34');
    expect(formatTime(3661), '1:01:01');
  });
}
