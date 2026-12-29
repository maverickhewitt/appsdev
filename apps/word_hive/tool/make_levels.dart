// Builds lib/game/levels.g.dart from the word lists in tool/words:
//   dart run tool/make_levels.dart
// Deterministic: the same lists always give the same levels. Changing it
// changes levels that players may have half finished (their save is dropped).
import 'dart:io';
import 'dart:math';

import 'package:word_hive/game/crossword.dart';

const levelCount = 320;
const maxCols = 9;
const maxRows = 8;

Set<String> readWords(String name) => {
  for (final line in File('tool/words/$name').readAsLinesSync())
    if (!line.startsWith('#')) ...line.split(' ').where((w) => w.isNotEmpty),
};

/// Expands `root*` to the root and its usual endings.
Set<String> readBlocked() {
  final out = <String>{};
  for (final w in readWords('blocked.txt')) {
    if (!w.endsWith('*')) {
      out.add(w);
      continue;
    }
    final root = w.substring(0, w.length - 1);
    final last = root[root.length - 1];
    final stem = last == 'e' ? root.substring(0, root.length - 1) : root;
    out.addAll([
      root,
      for (final s in ['s', 'es', 'd', 'ed', 'er', 'ers', 'y', 'ing']) ...[
        '$root$s',
        '$root$last$s',
      ],
      for (final s in ['ing', 'er', 'ers', 'ed', 'y']) '$stem$s',
    ]);
  }
  return out;
}

/// (wheel letters, answers, most three-letter answers) for level [i].
(int, int, int) shape(int i) {
  final chapter = i ~/ 20;
  if (chapter == 0) return (4, i < 6 ? 3 : 4, 9);
  if (chapter == 1) return i.isEven ? (4, 4, 9) : (5, 5, 9);
  if (chapter < 5) return i % 5 == 4 ? (6, 6, 3) : (5, chapter < 3 ? 5 : 6, 4);
  if (chapter < 9) return i % 4 == 0 ? (5, 6, 4) : (6, chapter < 7 ? 7 : 8, 3);
  if (chapter < 12) return i.isEven ? (6, 9, 3) : (7, 9, 3);
  return i % 4 == 0 ? (6, 9, 3) : (7, chapter < 14 ? 10 : 11, 2);
}

/// Whether one word is just the other with an ending ("bake", "bakes").
bool related(String a, String b) {
  if (a.length > b.length) return related(b, a);
  final stem = a.endsWith('e') ? a.substring(0, a.length - 1) : a;
  if (!b.startsWith(stem)) return false;
  return const {
    's', 'es', 'd', 'ed', 'er', 'r', 'ing', 'y', 'ers', 'rs', 'ly', //
  }.contains(b.substring(stem.length));
}

class Builder {
  Builder(this.random);
  final Random random;
  final words = <PlacedWord>[];
  final grid = <Cell, String>{};
  // Which directions already pass through a cell.
  final used = <(Cell, bool)>{};

  void add(PlacedWord w) {
    words.add(w);
    for (final (i, c) in w.cells.indexed) {
      grid[c] = w.text[i];
      used.add((c, w.across));
    }
  }

  (int, int, int, int) bounds([PlacedWord? extra]) {
    var (l, t, r, b) = (99, 99, -99, -99);
    for (final c in [...grid.keys, ...?extra?.cells]) {
      l = min(l, c.x);
      t = min(t, c.y);
      r = max(r, c.x);
      b = max(b, c.y);
    }
    return (l, t, r, b);
  }

  /// Letters shared with the grid, or 0 if [w] does not fit.
  int crossings(PlacedWord w) {
    var n = 0;
    final (dx, dy) = w.across ? (1, 0) : (0, 1);
    final len = w.text.length;
    if (grid.containsKey(Cell(w.x - dx, w.y - dy)) ||
        grid.containsKey(Cell(w.x + dx * len, w.y + dy * len))) {
      return 0;
    }
    for (final (i, c) in w.cells.indexed) {
      final there = grid[c];
      if (there != null) {
        if (there != w.text[i] || used.contains((c, w.across))) return 0;
        n++;
      } else if (grid.containsKey(Cell(c.x + dy, c.y + dx)) ||
          grid.containsKey(Cell(c.x - dy, c.y - dx))) {
        return 0;
      }
    }
    return n;
  }

  bool tryAdd(String text) {
    PlacedWord? best;
    var bestScore = -1e9;
    for (final MapEntry(key: c, value: letter) in grid.entries.toList()) {
      for (var i = 0; i < text.length; i++) {
        if (text[i] != letter) continue;
        for (final across in [true, false]) {
          final w = PlacedWord(
            text,
            across ? c.x - i : c.x,
            across ? c.y : c.y - i,
            across: across,
          );
          final n = crossings(w);
          if (n == 0) continue;
          final (l, t, r, b) = bounds(w);
          final (cols, rows) = (r - l + 1, b - t + 1);
          if (cols > maxCols || rows > maxRows) continue;
          final score =
              n * 14 - cols * 3 - rows * 4 + random.nextDouble() * 9.0;
          if (score > bestScore) (best, bestScore) = (w, score);
        }
      }
    }
    if (best == null) return false;
    add(best);
    return true;
  }
}

void main() {
  final blocked = readBlocked()..addAll(readWords('too_obscure.txt'));
  final reserved = readWords('not_answers.txt');
  final extra = readWords('extra_answers.txt');
  final dictionary = <String>{};
  final answers = <String>{};
  for (final line in File('tool/words/scowl.txt').readAsLinesSync()) {
    if (line.startsWith('#')) continue;
    final [head, body] = line.split(': ');
    for (final w in body.split(' ')) {
      if (blocked.contains(w)) continue;
      dictionary.add(w);
      if ((head == '10' || head == '20' || extra.contains(w)) &&
          !reserved.contains(w)) {
        answers.add(w);
      }
    }
  }

  final random = Random(20261);
  // Longest words start levels; plain forms only, inflections are dull.
  final bases = <int, List<String>>{
    for (final n in [4, 5, 6, 7])
      n:
          [
              for (final w in answers)
                if (w.length == n &&
                    !answers.any(
                      (a) => a != w && a.length < n && related(a, w),
                    ))
                  w,
            ]
            ..sort()
            ..shuffle(random),
  };
  final uses = <String, int>{};
  final lastUse = <String, int>{};
  final wheels = <String>{};
  final levels = <Level>[];

  for (var i = 0; i < levelCount; i++) {
    final (size, target, maxShort) = shape(i);
    Level? found;
    for (final base in bases[size]!) {
      final key = (base.split('')..sort()).join();
      if (wheels.contains(key)) continue;
      final pool = [
        for (final w in answers)
          if (w != base && canSpell(base, w) && w.length > 2) w,
      ];
      if (pool.length + 1 < target) continue;
      Builder? best;
      var bestArea = double.infinity;
      for (var attempt = 0; attempt < 30; attempt++) {
        final b = Builder(random)
          ..add(PlacedWord(base, 0, 0, across: size > 5 || random.nextBool()));
        double cost(String w) =>
            (uses[w] ?? 0) * 1.0 +
            (i - (lastUse[w] ?? -99) < 12 ? 8 : 0) +
            (w.length == 3 ? 1.5 : 0) +
            random.nextDouble() * 4;
        final costs = {for (final w in pool) w: cost(w)};
        final order = pool.toList()
          ..sort((a, b) => costs[a]!.compareTo(costs[b]!));
        // Twice, as words that miss at first may fit once others are in.
        for (final w in [...order, ...order]) {
          if (b.words.length == target) break;
          if (b.words.any((p) => p.text == w || related(p.text, w))) continue;
          if (w.length == 3 &&
              b.words.where((p) => p.text.length == 3).length >= maxShort) {
            continue;
          }
          b.tryAdd(w);
        }
        if (b.words.length < target) continue;
        final (l, t, r, bt) = b.bounds();
        // Repeats weigh as much as a little wasted space.
        var area = (r - l + 1) * (bt - t + 1) * 1.0;
        for (final w in b.words.skip(1)) {
          area += costs[w.text]! / 2;
        }
        if (area < bestArea) (best, bestArea) = (b, area);
      }
      if (best == null) continue;
      final (l, t, _, _) = best.bounds();
      final wheel = base.split('');
      do {
        wheel.shuffle(random);
      } while (wheel.join() == base);
      found = Level(wheel.join(), [
        for (final w in best.words)
          PlacedWord(w.text, w.x - l, w.y - t, across: w.across),
      ]);
      wheels.add(key);
      break;
    }
    if (found == null) {
      throw StateError('No level ${i + 1} of shape ${shape(i)}');
    }
    for (final w in found.words) {
      uses[w.text] = (uses[w.text] ?? 0) + 1;
      lastUse[w.text] = i;
    }
    levels.add(found);
  }

  // Only words some wheel can spell are worth shipping.
  final reachable =
      dictionary
          .where((w) => levels.any((l) => canSpell(l.letters, w)))
          .toList()
        ..sort();
  final lines = <String>[];
  var line = '';
  for (final w in reachable) {
    if (line.length + w.length > 90) {
      lines.add(line);
      line = '';
    }
    line = line.isEmpty ? w : '$line $w';
  }
  lines.add(line);
  File('lib/game/levels.g.dart').writeAsStringSync('''
// Made by tool/make_levels.dart. Do not edit by hand.
// Word lists: SCOWL, see assets/licenses/word_lists.txt.

/// One level per line: wheel letters, then each answer as word + x + y + a/d.
const levelsData = \'\'\'
${levels.map((l) => l.encode()).join('\n')}\'\'\';

/// Every accepted word that at least one wheel can spell.
const dictionaryData = \'\'\'
${lines.join('\n')}\'\'\';
''');
  stdout.writeln(
    '${levels.length} levels, ${uses.length} different answers, '
    '${reachable.length} accepted words, most used: '
    '${(uses.entries.toList()..sort((a, b) => b.value - a.value)).take(12).map((e) => '${e.key} ${e.value}').join(', ')}',
  );
  final short = [
    for (final e in extra)
      if (!dictionary.contains(e)) e,
  ];
  if (short.isNotEmpty) {
    stdout.writeln('Extras blocked or not in SCOWL: ${short.join(' ')}');
  }
}
