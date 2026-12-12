import 'dart:math';

import 'package:flutter_test/flutter_test.dart';
import 'package:tile_trio/game/model.dart';
import 'package:tile_trio/game/tile_art.dart';

/// Depth-first search: can this game be won from here?
bool solvable(Game g, {int maxNodes = 200000}) {
  var nodes = 0;
  final seen = <String>{};
  bool dfs() {
    if (g.won) return true;
    if (g.lost || ++nodes > maxNodes) return false;
    final key = [
      for (final t in g.tiles) t.removed ? 1 : 0,
      -1,
      ...(g.tray.map((i) => g.tiles[i].type).toList()..sort()),
    ].join(',');
    if (!seen.add(key)) return false;
    final free = [
      for (final t in g.tiles)
        if (g.isFree(t)) t,
    ];
    // Matching the tray first finds solutions fast.
    int score(Tile t) => -g.tray.where((i) => g.tiles[i].type == t.type).length;
    free.sort((a, b) => score(a).compareTo(score(b)));
    for (final t in free) {
      g.pick(t.id);
      if (dfs()) return true;
      g.undo();
      if (nodes > maxNodes) return false;
    }
    return false;
  }

  return dfs();
}

/// A sensible player: finish a triple when possible, else uncover tiles.
bool smartPlayerWins(Game g) {
  while (!g.won && !g.lost) {
    final free = [
      for (final t in g.tiles)
        if (g.isFree(t)) t,
    ];
    int inTray(Tile t) => g.tray.where((i) => g.tiles[i].type == t.type).length;
    int freeSame(Tile t) => free.where((u) => u.type == t.type).length;
    int covered(Tile t) =>
        g.tiles.where((u) => !u.removed && g.covers(t, u)).length;
    int score(Tile t) {
      final total = inTray(t) + freeSame(t);
      var v = 0;
      if (total >= 3) v += 1000 + inTray(t) * 100; // completable now
      if (inTray(t) > 0 && total < 3) v += 50 * inTray(t);
      v += covered(t) * 30; // uncover more
      if (inTray(t) == 0 && total < 3) v -= 40;
      return v;
    }

    final sc = {for (final t in free) t: score(t)};
    free.sort((a, b) => sc[b]! - sc[a]!);
    g.pick(free.first.id);
  }
  return g.won;
}

void main() {
  test('every tile type has art', () {
    expect(tileArt.length, tileTypeCount);
  });

  test('pick groups by type, clears triples, undo restores', () {
    final tiles = [
      Tile(0, 0, 0, 0, 1),
      Tile(1, 2, 0, 0, 2),
      Tile(2, 4, 0, 0, 1),
      Tile(3, 6, 0, 0, 1),
      Tile(4, 1, 1, 1, 2), // covers tiles 0 and 1
    ];
    final g = Game(tiles, trayCap: 4);
    expect(g.isFree(tiles[0]), isFalse);
    expect(g.pick(0), isNull);
    g.pick(2);
    g.pick(4);
    expect(g.isFree(tiles[0]), isTrue);
    final r = g.pick(0)!;
    expect(r.slot, 1); // next to the other type-1 tile
    expect(g.tray, [2, 0, 4]);
    final r2 = g.pick(3)!;
    expect(r2.cleared.toSet(), {2, 0, 3});
    expect(g.tray, [4]);
    expect(g.undo(), 3);
    expect(g.tray, [2, 0, 4]);
    expect(tiles[3].removed, isFalse);
  });

  test('levels are well formed and deterministic', () {
    for (var level = 1; level <= 120; level++) {
      final g = generateLevel(level);
      expect(g.tiles.length % 3, 0);
      final counts = <int, int>{};
      for (final t in g.tiles) {
        counts[t.type] = (counts[t.type] ?? 0) + 1;
      }
      expect(counts.values.every((c) => c % 3 == 0), isTrue, reason: '$level');
      expect(counts.keys.every((k) => k >= 0 && k < tileTypeCount), isTrue);
    }
    expect(
      generateLevel(30).tiles.map((t) => '${t.x},${t.y},${t.z},${t.type}'),
      generateLevel(30).tiles.map((t) => '${t.x},${t.y},${t.z},${t.type}'),
    );
  });

  test('the recorded solution wins every level with the real tray', () {
    for (var level = 1; level <= 150; level++) {
      final g = generateLevel(level);
      for (final id in g.solution) {
        expect(g.pick(id), isNotNull, reason: 'level $level');
        expect(g.lost, isFalse, reason: 'level $level');
      }
      expect(g.won, isTrue, reason: 'level $level');
    }
  });

  test('an independent search also solves early levels', () {
    for (var level = 1; level <= 15; level++) {
      expect(solvable(generateLevel(level)), isTrue, reason: 'level $level');
    }
  });

  test('a sensible player wins early levels, most later ones', () {
    var early = 0, late = 0;
    for (var level = 1; level <= 15; level++) {
      if (smartPlayerWins(generateLevel(level))) early++;
    }
    for (var level = 40; level < 60; level++) {
      if (smartPlayerWins(generateLevel(level))) late++;
    }
    // ignore: avoid_print
    print('smart player: $early/15 early, $late/20 late');
    expect(early, greaterThanOrEqualTo(14));
    expect(late, greaterThanOrEqualTo(10));
  });

  test('random play often loses on later levels (not trivial)', () {
    var losses = 0;
    var early = 0;
    for (var level = 1; level <= 5; level++) {
      final g = generateLevel(level);
      final rnd = Random(level);
      while (!g.won && !g.lost) {
        final free = [
          for (final t in g.tiles)
            if (g.isFree(t)) t,
        ];
        g.pick(free[rnd.nextInt(free.length)].id);
      }
      if (g.lost) early++;
    }
    // ignore: avoid_print
    print('random player lost $early/5 early levels');
    for (var level = 20; level < 40; level++) {
      final g = generateLevel(level);
      final rnd = Random(level);
      while (!g.won && !g.lost) {
        final free = [
          for (final t in g.tiles)
            if (g.isFree(t)) t,
        ];
        g.pick(free[rnd.nextInt(free.length)].id);
      }
      if (g.lost) losses++;
    }
    // ignore: avoid_print
    print('random player lost $losses/20');
    expect(losses, greaterThan(5));
  });
}
