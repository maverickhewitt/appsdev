/// Streak stars: 1 star for the first launch of each day, and [weekBonus]
/// more on every 7th day in a row.
class Streak {
  const Streak({this.days = 0, this.lastDay = 0, this.stars = 0});

  final int days;

  /// Day number since 1970 of the last visit, by the local calendar.
  final int lastDay;
  final int stars;

  static const weekBonus = 2;

  static int dayNumber(DateTime local) =>
      DateTime.utc(local.year, local.month, local.day).millisecondsSinceEpoch ~/
      Duration.millisecondsPerDay;

  /// The streak after opening the app at [now].
  Streak visit(DateTime now) {
    final today = dayNumber(now);
    if (today == lastDay) return this;
    // Clock moved back: carry on from today without a reward.
    if (today < lastDay) {
      return Streak(days: days, lastDay: today, stars: stars);
    }
    final d = today == lastDay + 1 ? days + 1 : 1;
    return Streak(
      days: d,
      lastDay: today,
      stars: stars + 1 + (d % 7 == 0 ? weekBonus : 0),
    );
  }
}
