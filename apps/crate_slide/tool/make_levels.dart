// Writes lib/game/level_data.dart. Same seed, same levels:
//   dart tool/make_levels.dart
//
// Each level starts as a random yard that is changed one crate at a time as
// long as it does not get easier. The whole graph of reachable positions is
// searched and the one farthest from the gate becomes the start. Crates that
// make no difference are then taken out, so every crate on the board matters.
import 'dart:io';
import 'dart:math';

import 'package:crate_slide/game/level.dart';
import 'package:crate_slide/game/solver.dart';

/// How many levels of each par a pack gets, from the easiest to the hardest.
const packs = {
  'Beginner': {2: 2, 3: 6, 4: 9, 5: 11, 6: 12, 7: 11, 8: 10, 9: 9},
  'Intermediate': {10: 14, 11: 13, 12: 12, 13: 11, 14: 10, 15: 10},
  'Advanced': {16: 12, 17: 11, 18: 10, 19: 9, 20: 8, 21: 7, 22: 7, 23: 6},
  'Master': {
    24: 8, 25: 8, 26: 7, 27: 7, 28: 6, 29: 6, 30: 6, 31: 5, 32: 4, //
    33: 3, 34: 3, 35: 2, 36: 2, 37: 1, 38: 1, 39: 1,
  },
};

final rng = Random(20260107);

class Candidate {
  Candidate(this.crates, this.found);
  final List<Crate> crates;
  final Reachable found;
  int get par => found.par;
}

int occupied(List<Crate> crates) =>
    crates.fold(0, (m, c) => m | c.maskAt(c.start));

Crate randomCrate() {
  final length = rng.nextInt(10) < 7 ? 2 : 3;
  return Crate(
    horizontal: rng.nextInt(100) < 45,
    line: rng.nextInt(boardSize),
    start: rng.nextInt(boardSize - length + 1),
    length: length,
  );
}

/// Adds a random crate if there is room. None may share the master's row.
bool addCrate(List<Crate> crates) {
  for (var tries = 0; tries < 20; tries++) {
    final c = randomCrate();
    if (c.horizontal && c.line == exitRow) continue;
    if (c.maskAt(c.start) & occupied(crates) != 0) continue;
    crates.add(c);
    return true;
  }
  return false;
}

/// Same order for the same crates, so that equal puzzles get equal keys.
List<Crate> sorted(List<Crate> crates) => [
  crates.first,
  ...crates.sublist(1)..sort(
    (a, b) => ((a.horizontal ? 0 : 100) + a.line * 10 + a.start).compareTo(
      (b.horizontal ? 0 : 100) + b.line * 10 + b.start,
    ),
  ),
];

Candidate? evaluate(List<Crate> crates) {
  final list = sorted(crates);
  // The hardest yards are tight ones, so big searches are not worth the time
  // (and hints stay fast).
  final found = Solver(list)
      .explore([for (final c in list) c.start], limit: 8000);
  if (found == null) return null;
  return Candidate([
    for (var i = 0; i < list.length; i++) list[i].movedTo(found.farthest[i]),
  ], found);
}

/// The same yard with a crate or two taken out, added or replaced.
List<Crate> changed(List<Crate> crates) {
  final next = [...crates];
  final kind = rng.nextInt(4);
  if (kind != 0 && next.length > 4) {
    next.removeAt(1 + rng.nextInt(next.length - 1));
  }
  if (kind != 1 && next.length < 14) addCrate(next);
  if (kind == 3 && next.length < 14) addCrate(next);
  return next;
}

Candidate? randomYard(int target) {
  final crates = [
    Crate(
      horizontal: true,
      line: exitRow,
      start: rng.nextInt(exitColumn),
      length: 2,
    ),
  ];
  final wanted = 4 + min(7, target ~/ 3) + rng.nextInt(3);
  while (crates.length < wanted && addCrate(crates)) {}
  return evaluate(crates);
}

/// Very hard yards are hardly ever reached from nothing, so those start from
/// an earlier hard one, changed so much that it is another puzzle.
Candidate shaken(Candidate from) {
  var at = from;
  for (var changes = 0; changes < 7;) {
    final c = evaluate(changed(at.crates));
    if (c == null || c.par < 9) continue;
    at = c;
    changes++;
  }
  return at;
}

Candidate climb(int target, List<Candidate> hard) {
  while (true) {
    var best = hard.isEmpty
        ? randomYard(target)
        : shaken(hard[rng.nextInt(hard.length)]);
    if (best == null) continue;
    // Steps that are a little easier are taken now and then to get out of dead
    // ends; without any progress a new yard is quicker than going on.
    var at = best;
    var stuck = 0;
    while (best!.par < target && stuck < 500) {
      stuck++;
      final c = evaluate(changed(at.crates));
      if (c == null) continue;
      final loss = at.par - c.par;
      if (loss <= 0 || rng.nextDouble() < 0.06 / (loss * loss)) at = c;
      if (c.par > best.par) {
        best = c;
        stuck = 0;
      }
    }
    if (best.par >= target) return best;
  }
}

/// Takes out crates until every one left makes the puzzle harder.
Candidate strip(Candidate from) {
  var best = from;
  for (var i = 1; i < best.crates.length;) {
    final c = evaluate([...best.crates]..removeAt(i));
    if (c != null && c.par >= best.par) {
      best = c;
      i = 1;
    } else {
      i++;
    }
  }
  return best;
}

Set<String> shapes(List<Crate> crates) {
  final out = <String>{};
  for (final c in crates.skip(1)) {
    var n = 0;
    while (!out.add('${c.horizontal}${c.line}${c.length}$n')) {
      n++;
    }
  }
  return out;
}

void main() {
  final need = {for (final p in packs.values) ...p};
  final found = <int, List<Candidate>>{for (final p in need.keys) p: []};
  final taken = <Set<String>>[];
  final clock = Stopwatch()..start();
  var total = 0;
  final wanted = need.values.reduce((a, b) => a + b);
  for (final target in need.keys) {
    while (found[target]!.length < need[target]!) {
      final hard = target < 24
          ? const <Candidate>[]
          : [for (final p in found.keys.where((p) => p >= 22)) ...found[p]!];
      final c = strip(climb(target, hard));
      final list = found[c.par];
      if (list == null || list.length >= need[c.par]!) continue;
      if (c.crates.length < min(4, c.par)) continue;
      // No near copies: levels must differ in several crates.
      final mine = shapes(c.crates);
      final apart = c.par < 4 ? 1 : (c.par < 10 ? 3 : 5);
      final copy = taken.any(
        (o) => mine.difference(o).length + o.difference(mine).length < apart,
      );
      if (copy) continue;
      taken.add(mine);
      list.add(c);
      total++;
    }
    stderr.writeln('par $target  $total/$wanted  ${clock.elapsed}');
  }
  final out = StringBuffer(
    '// Made by tool/make_levels.dart; do not edit by hand.\n'
    '// Format: see Level.parse.\n'
    'const levelData = <String, List<String>>{\n',
  );
  for (final pack in packs.entries) {
    out.writeln("  '${pack.key}': [");
    for (final par in pack.value.keys) {
      // Among equal pars the yard with more positions is easier to get lost in.
      final list = found[par]!
        ..sort((a, b) => a.found.count.compareTo(b.found.count));
      for (final c in list) {
        out.writeln("    '${Level(c.crates, c.par).encode()}',");
      }
    }
    out.writeln('  ],');
  }
  out.writeln('};');
  File('lib/game/level_data.dart').writeAsStringSync('$out');
}
