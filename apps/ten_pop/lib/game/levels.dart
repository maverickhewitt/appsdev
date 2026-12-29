import 'boards.dart';

/// A starting board and the number of + charges it was solved with.
class Level {
  const Level(this.digits, this.charges);
  final String digits;
  final int charges;
}

/// Stages after the last shipped board replay the hardest ones with the digits
/// swapped around, see [relabel].
const _tailBoards = 100;

int stageBoardIndex(int stage) => stage <= stageBoards.length
    ? stage - 1
    : stageBoards.length -
          _tailBoards +
          (stage - 1 - stageBoards.length) % _tailBoards;

Level levelForStage(int stage) {
  final extra = stage - 1 - stageBoards.length;
  return _level(
    stageBoards[stageBoardIndex(stage)],
    extra < 0 ? 0 : 1 + extra ~/ _tailBoards,
  );
}

Level levelForDay(int day) =>
    _level(dailyBoards[day % dailyBoards.length], day ~/ dailyBoards.length);

Level _level(String data, int seed) =>
    Level(relabel(data.substring(1), seed), int.parse(data[0]));

/// Stage scores are multiplied by the stage number, up to ten.
int multiplierFor(int stage) => stage < 10 ? stage : 10;

/// Calendar day number of [now] in local time.
int dayNumber(DateTime now) =>
    DateTime.utc(now.year, now.month, now.day).millisecondsSinceEpoch ~/
    Duration.millisecondsPerDay;

/// Swaps digits so a solved board looks new. Two digits match after the swap
/// exactly when they matched before it, so the old solution still works.
String relabel(String digits, int seed) {
  if (seed == 0) return digits;
  // Own generator: must give the same result in every Dart version.
  var state = seed;
  int next(int max) {
    state = (state * 1103515245 + 12345) & 0x7fffffff;
    return (state >> 16) % max;
  }

  // Shuffle the pairs 1-9, 2-8, 3-7, 4-6 and flip some of them. 5 stays.
  final order = [1, 2, 3, 4];
  for (var i = 3; i > 0; i--) {
    final j = next(i + 1);
    final t = order[i];
    order[i] = order[j];
    order[j] = t;
  }
  final map = List.filled(10, 5);
  for (var i = 0; i < 4; i++) {
    final to = next(2) == 0 ? order[i] : 10 - order[i];
    map[i + 1] = to;
    map[9 - i] = 10 - to;
  }
  return [for (final c in digits.codeUnits) map[c - 48]].join();
}
