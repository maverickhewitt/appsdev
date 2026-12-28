// Finds the boards shipped in lib/game/boards.dart and a winning line for each
// one (test/solutions.txt, replayed by the tests):
//   dart run tool/make_boards.dart
import 'dart:io';
import 'dart:math';

import 'package:ten_pop/game/board.dart';

const _moves = '0123456789abcdefghijklmnopqrstuvwxyz';

/// Plays [digits] at random, adding rows only when stuck. Returns the winning
/// line: one character per move, the number of the pair in Board.pairs() or +.
String? playout(String digits, int charges, Random rng) {
  final board = Board.fromDigits(digits);
  final line = StringBuffer();
  var left = charges;
  while (true) {
    final pairs = board.pairs();
    if (pairs.isEmpty) {
      if (left-- == 0) return null;
      board.addRemaining();
      line.write('+');
      continue;
    }
    final n = rng.nextInt(min(pairs.length, _moves.length));
    board.clearPair(pairs[n].$1, pairs[n].$2);
    board.collapse();
    line.write(_moves[n]);
    if (board.isCleared) return line.toString();
  }
}

class Spec {
  const Spec(this.size, this.charges, this.minRate, this.maxRate);
  final int size;
  final int charges;

  /// How often random play wins: our difficulty measure.
  final double minRate;
  final double maxRate;
}

(String, String) find(Spec s, Random rng, Set<String> used) {
  while (true) {
    final digits = [for (var i = 0; i < s.size; i++) 1 + rng.nextInt(9)].join();
    if (used.contains(digits)) continue;
    String? best;
    var wins = 0;
    const tries = 200;
    for (var t = 0; t < tries; t++) {
      final line = playout(digits, s.charges, rng);
      if (line == null) continue;
      wins++;
      if (best == null || line.length < best.length) best = line;
    }
    if (best == null) continue;
    final rate = wins / tries;
    if (rate < s.minRate || rate > s.maxRate) continue;
    used.add(digits);
    return ('${s.charges}$digits', best);
  }
}

/// Boards get bigger, with fewer extra rows, and random play wins less often.
/// Every fifth stage is a breather.
Spec stageSpec(int stage) {
  final breather = stage > 20 && stage % 5 == 0;
  if (stage <= 3) return const Spec(18, 4, .75, 1);
  if (stage <= 10) return const Spec(27, 4, .65, .95);
  if (stage <= 30) return Spec(stage.isEven ? 31 : 27, 3, .45, .75);
  if (stage <= 80 || breather) return Spec(stage.isEven ? 36 : 31, 3, .3, .55);
  if (stage <= 160) return Spec(stage.isEven ? 42 : 36, 2, .15, .35);
  if (stage <= 230) return Spec(stage.isEven ? 45 : 40, 2, .1, .25);
  return Spec(stage.isEven ? 36 : 45, 1, .02, .15);
}

void main() {
  final rng = Random(2026);
  final used = <String>{};
  final stages = [for (var s = 1; s <= 300; s++) find(stageSpec(s), rng, used)];
  // One per day of the year; a gentle, even difficulty.
  final daily = [
    for (var d = 0; d < 366; d++) find(const Spec(36, 3, .35, .65), rng, used),
  ];
  String list(String name, List<(String, String)> boards) =>
      'const $name = <String>[\n'
      '${boards.map((b) => "  '${b.$1}',\n").join()}];\n';
  File('lib/game/boards.dart').writeAsStringSync(
    '// Made by tool/make_boards.dart. Do not edit.\n'
    '// The first character is the number of + charges, the rest is the board.\n'
    '// test/solutions.txt holds a winning line for every one of them.\n\n'
    '${list('stageBoards', stages)}\n${list('dailyBoards', daily)}',
  );
  File('test/solutions.txt')
      .writeAsStringSync([...stages, ...daily].map((b) => '${b.$2}\n').join());
}
