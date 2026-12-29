import 'puzzle.dart';

/// Daily Crown: the same board for everyone on a calendar date.
abstract final class Daily {
  static const poolWeeks = 53;

  /// Board size by `day % 7`. Day 0 (1 Jan 1970) was a Thursday, so Monday
  /// is the small warm-up and the weekend is big.
  static const sizes = [7, 8, 9, 9, 6, 7, 8];

  /// Days since 1970 of the *local* calendar date; unaffected by DST.
  static int dayNumber(DateTime local) =>
      DateTime.utc(local.year, local.month, local.day).millisecondsSinceEpoch ~/
      Duration.millisecondsPerDay;

  static DateTime dateOf(int day) =>
      DateTime.utc(1970).add(Duration(days: day));

  static int sizeFor(int day) => sizes[day % 7];

  /// The pool repeats after a year, turned another way each time.
  static CrownPuzzle puzzle(int day, List<String> pool) =>
      CrownPuzzle.parse(pool[day % pool.length])
          .transformed(day ~/ pool.length % 8);

  /// Consecutive solved days ending today, or yesterday if today is open.
  static int streak(Set<int> solved, int today) {
    var day = solved.contains(today) ? today : today - 1;
    var count = 0;
    while (solved.contains(day--)) {
      count++;
    }
    return count;
  }

  static int bestStreak(Set<int> solved) {
    var best = 0;
    for (final d in solved) {
      if (solved.contains(d - 1)) continue;
      var len = 1;
      while (solved.contains(d + len)) {
        len++;
      }
      if (len > best) best = len;
    }
    return best;
  }
}
