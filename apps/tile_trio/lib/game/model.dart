import 'dart:math';

/// Board positions are in half-tile units: a tile at (x, y) covers
/// x..x+2 and y..y+2. Higher [z] lies on top.
class Tile {
  Tile(this.id, this.x, this.y, this.z, [this.type = 0]);
  final int id;
  final int x;
  final int y;
  final int z;
  int type;
  bool removed = false;
}

/// What one tap did.
class PickResult {
  const PickResult(this.trayBefore, this.slot, this.cleared);

  /// Tray right after inserting the tile (before a triple clears).
  final List<int> trayBefore;

  /// Slot the tile went to in [trayBefore].
  final int slot;

  /// Tile ids that cleared as a triple (empty if none).
  final List<int> cleared;
}

class Game {
  Game(this.tiles, {this.trayCap = 7});

  final List<Tile> tiles;
  int trayCap;

  /// A known winning order of tile ids (from the generator).
  List<int> solution = const [];

  /// Tile ids in the tray, grouped by type.
  final List<int> tray = [];
  final List<(int, List<int>)> _history = [];

  bool covers(Tile top, Tile t) =>
      top.z > t.z && (top.x - t.x).abs() < 2 && (top.y - t.y).abs() < 2;

  bool isFree(Tile t) =>
      !t.removed && !tiles.any((u) => !u.removed && covers(u, t));

  bool get lost => tray.length >= trayCap;
  bool get won => tiles.every((t) => t.removed) && tray.isEmpty;
  bool get canUndo => _history.isNotEmpty;
  int get tilesLeft => tiles.where((t) => !t.removed).length;

  PickResult? pick(int id) {
    final t = tiles[id];
    if (lost || !isFree(t)) return null;
    _history.add((id, List.of(tray)));
    t.removed = true;
    // Insert after the last tile of the same type, else at the end.
    var slot = tray.lastIndexWhere((i) => tiles[i].type == t.type) + 1;
    if (slot == 0) slot = tray.length;
    tray.insert(slot, id);
    final before = List.of(tray);
    final same = tray.where((i) => tiles[i].type == t.type).toList();
    final cleared = <int>[];
    if (same.length >= 3) {
      cleared.addAll(same.take(3));
      tray.removeWhere(cleared.contains);
    }
    return PickResult(before, slot, cleared);
  }

  /// Puts the last picked tile back on the board.
  int? undo() {
    if (_history.isEmpty) return null;
    final (id, trayBefore) = _history.removeLast();
    tiles[id].removed = false;
    tray
      ..clear()
      ..addAll(trayBefore);
    return id;
  }
}

// ---------------------------------------------------------------- levels

class LevelSpec {
  LevelSpec(int level)
    : layers = min(2 + level ~/ 4, 6),
      maxTiles = min(18 + level * 3, 108) ~/ 3 * 3,
      types = min(3 + level ~/ 2, tileTypeCount),
      newTypeChance = min(0.15 + level * 0.012, 0.75),
      trayLimit = level <= 10
          ? 3
          : level <= 15
          ? 4
          : 5,
      density = min(0.55 + level * 0.01, 0.8);

  final int layers;
  final int maxTiles;
  final int types;
  final double newTypeChance;

  /// Most tiles the intended solution ever leaves in the tray.
  final int trayLimit;
  final double density;
}

/// Number of tile symbols available (see tile_art.dart).
const tileTypeCount = 18;

/// Builds a level that is guaranteed solvable: the generator removes tiles
/// in a random legal order and chooses symbols along the way so the tray
/// never holds more than [LevelSpec.trayLimit] tiles.
Game generateLevel(int level) {
  final spec = LevelSpec(level);
  for (var attempt = 0; attempt < 300; attempt++) {
    final rnd = Random(level * 4099 + attempt * 13 + 7);
    final tiles = _layout(rnd, spec);
    if (tiles == null) continue;
    final order = _assignTypes(rnd, spec, tiles);
    if (order != null) return Game(tiles)..solution = order;
  }
  throw StateError('Could not build level $level');
}

const _cols = 7, _rows = 8;

List<Tile>? _layout(Random rnd, LevelSpec spec) {
  final tiles = <Tile>[];
  for (var k = 0; k < spec.layers; k++) {
    final off = k.isOdd ? 1 : 0;
    final cols = _cols - off, rows = _rows - off;
    final p = spec.density - k * 0.09;
    final layer = <Tile>[];
    for (var r = 0; r < rows; r++) {
      for (var c = 0; c < (cols + 1) ~/ 2; c++) {
        if (rnd.nextDouble() > p) continue;
        for (final cc in {c, cols - 1 - c}) {
          final x = cc * 2 + off, y = r * 2 + off;
          // Upper layers must rest on something.
          if (k > 0 &&
              !tiles.any(
                (t) =>
                    t.z == k - 1 && (t.x - x).abs() < 2 && (t.y - y).abs() < 2,
              )) {
            continue;
          }
          layer.add(Tile(0, x, y, k));
        }
      }
    }
    tiles.addAll(layer);
  }
  // Trim from the top down to the target size, a multiple of 3.
  var target = min(spec.maxTiles, tiles.length ~/ 3 * 3);
  if (target < 9) return null;
  tiles.sort((a, b) => a.z.compareTo(b.z));
  while (tiles.length > target) {
    final top = tiles.last.z;
    final candidates = [
      for (var i = 0; i < tiles.length; i++)
        if (tiles[i].z == top) i,
    ];
    tiles.removeAt(candidates[rnd.nextInt(candidates.length)]);
  }
  return [
    for (var i = 0; i < tiles.length; i++)
      Tile(i, tiles[i].x, tiles[i].y, tiles[i].z),
  ];
}

List<int>? _assignTypes(Random rnd, LevelSpec spec, List<Tile> tiles) {
  final g = Game(tiles, trayCap: 999);
  final counts = <int, int>{}; // open types in the tray -> count
  var remaining = tiles.length;
  final palette = List.generate(tileTypeCount, (i) => i)..shuffle(rnd);
  final pool = palette.take(spec.types).toList();
  var sizeNow = 0;
  final order = <int>[];
  while (remaining > 0) {
    final free = [
      for (final t in tiles)
        if (g.isFree(t)) t,
    ];
    if (free.isEmpty) return null;
    final t = free[rnd.nextInt(free.length)];
    final need = counts.values.fold(0, (a, c) => a + 3 - c);
    final canNew = remaining - 1 >= need + 2 && sizeNow + 2 <= spec.trayLimit;
    final mustNew = counts.isEmpty;
    int type;
    if (mustNew || (canNew && rnd.nextDouble() < spec.newTypeChance)) {
      final options = pool.where((p) => !counts.containsKey(p)).toList();
      if (options.isEmpty) return null;
      type = options[rnd.nextInt(options.length)];
    } else {
      // Prefer finishing pairs when the tray is getting full.
      final open = counts.keys.toList();
      final pairs = open.where((k) => counts[k] == 2).toList();
      type = sizeNow >= spec.trayLimit - 1 && pairs.isNotEmpty
          ? pairs[rnd.nextInt(pairs.length)]
          : open[rnd.nextInt(open.length)];
    }
    t.type = type;
    t.removed = true;
    order.add(t.id);
    remaining--;
    final c = (counts[type] ?? 0) + 1;
    if (c == 3) {
      counts.remove(type);
      sizeNow -= 2;
    } else {
      counts[type] = c;
      sizeNow++;
    }
    if (sizeNow > spec.trayLimit) return null;
  }
  for (final t in tiles) {
    t.removed = false;
  }
  return order;
}
