import 'generator.dart';
import 'puzzle.dart';
import 'rng.dart';

/// Today, replaceable in tests.
DateTime Function() clock = DateTime.now;

/// First day with a Daily Challenge.
final firstDaily = DateTime(2026);

/// Midnight of [d]; stepping by calendar day survives clock changes.
DateTime dayOf(DateTime d, [int plusDays = 0]) =>
    DateTime(d.year, d.month, d.day + plusDays);

String dayKey(DateTime d) =>
    '${d.year}-${'${d.month}'.padLeft(2, '0')}-${'${d.day}'.padLeft(2, '0')}';

/// The week starts gently and ends with an Expert grid on Sunday.
Difficulty dailyDifficulty(DateTime d) => switch (d.weekday) {
  DateTime.monday => Difficulty.easy,
  DateTime.tuesday || DateTime.wednesday => Difficulty.medium,
  DateTime.sunday => Difficulty.expert,
  DateTime.friday => Difficulty.medium,
  _ => Difficulty.hard,
};

/// The same grid for everyone on that date.
Puzzle dailyPuzzle(DateTime d) =>
    generate(dailyDifficulty(d), Rng.of([202, d.year, d.month, d.day]));

/// Days in a row solved on their own date, up to [today]. Today still open
/// does not break the streak.
int currentStreak(Set<String> onTime, DateTime today) {
  var day = dayOf(today);
  if (!onTime.contains(dayKey(day))) day = dayOf(day, -1);
  var n = 0;
  while (onTime.contains(dayKey(day))) {
    n++;
    day = dayOf(day, -1);
  }
  return n;
}
