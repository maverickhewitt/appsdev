import 'dart:math';
import 'dart:ui' show Offset;

/// Board size in board units (the painter scales this to the screen).
const boardW = 8.0;
const boardH = 10.5;
const screwRadius = 0.42;
const screwsPerBox = 3;

enum PlateKind { bar, disc }

/// A colored plate held down by screws. Higher [z] is drawn on top.
class Plate {
  Plate({
    required this.id,
    required this.kind,
    required this.center,
    required this.size,
    required this.angle,
    required this.tint,
    required this.z,
  });

  final int id;
  final PlateKind kind;
  final Offset center;

  /// Bar: length. Disc: radius.
  final double size;
  final double angle;
  final int tint;
  final int z;
  final List<int> screwIds = [];
  bool fallen = false;

  static const barWidth = 1.25;

  /// Unit direction along a bar.
  Offset get axis => Offset(cos(angle), sin(angle));

  /// Is [p] within this plate's shape grown by [margin]?
  bool contains(Offset p, double margin) {
    if (kind == PlateKind.disc) return (p - center).distance <= size + margin;
    final half = size / 2 - barWidth / 2; // segment half-length (round caps)
    final d = p - center;
    final along = (d.dx * axis.dx + d.dy * axis.dy).clamp(-half, half);
    final closest = center + axis * along;
    return (p - closest).distance <= barWidth / 2 + margin;
  }
}

class Screw {
  Screw({
    required this.id,
    required this.plateId,
    required this.pos,
    this.color = 0,
  });
  final int id;
  final int plateId;
  final Offset pos;
  int color;
  bool removed = false;
}

/// A toolbox that accepts [screwsPerBox] screws of one color.
class Box {
  Box(this.color);
  final int color;
  int filled = 0;
  bool get full => filled >= screwsPerBox;
}

/// Where a removed screw went.
class Placement {
  const Placement.box(this.index, this.slot) : toBox = true;
  const Placement.buffer(this.index) : toBox = false, slot = 0;
  final bool toBox;
  final int index;
  final int slot;
}

/// A screw moving from the buffer into a newly arrived box.
class BufferMove {
  const BufferMove(this.color, this.fromSlot, this.boxIndex, this.boxSlot);
  final int color;
  final int fromSlot;
  final int boxIndex;
  final int boxSlot;
}

/// Full game state + rules. Used by both the generator and the UI.
class GameState {
  GameState({
    required this.plates,
    required this.screws,
    required List<int> boxColors,
    this.activeCount = 2,
    this.bufferSize = 5,
  }) : queue = List.of(boxColors) {
    for (var i = 0; i < activeCount && queue.isNotEmpty; i++) {
      active.add(Box(queue.removeAt(0)));
    }
  }

  final List<Plate> plates;
  final List<Screw> screws;
  final List<int> queue;
  final int activeCount;
  final List<Box?> active = [];
  final List<int> buffer = [];
  int bufferSize;

  Plate plateOf(Screw s) => plates[s.plateId];

  /// The plate covering [s] (on top of it), or null if [s] is free.
  Plate? coverOf(Screw s) {
    final own = plateOf(s);
    Plate? top;
    for (final p in plates) {
      if (p.fallen || p.z <= own.z) continue;
      if (p.contains(s.pos, screwRadius * 0.75) &&
          (top == null || p.z > top.z)) {
        top = p;
      }
    }
    return top;
  }

  bool isFree(Screw s) => !s.removed && coverOf(s) == null;

  int? _boxFor(int color) {
    for (var i = 0; i < active.length; i++) {
      final b = active[i];
      if (b != null && b.color == color && !b.full) return i;
    }
    return null;
  }

  bool canPlace(Screw s) =>
      isFree(s) && (_boxFor(s.color) != null || buffer.length < bufferSize);

  /// Removes free screw [id]. Returns where it went (or null if illegal) and
  /// the id of a plate that fell because of it.
  (Placement, int?)? place(int id) {
    final s = screws[id];
    if (!canPlace(s)) return null;
    s.removed = true;
    final bi = _boxFor(s.color);
    final Placement where;
    if (bi != null) {
      where = Placement.box(bi, active[bi]!.filled);
      active[bi]!.filled++;
    } else {
      where = Placement.buffer(buffer.length);
      buffer.add(s.color);
    }
    final plate = plateOf(s);
    int? fell;
    if (plate.screwIds.every((i) => screws[i].removed)) {
      plate.fallen = true;
      fell = plate.id;
    }
    return (where, fell);
  }

  /// Completes full boxes, brings in the next ones and moves matching
  /// buffered screws into them. Returns indices of boxes that completed and
  /// the buffer moves (for animation).
  (List<int>, List<BufferMove>) settle() {
    final done = <int>[];
    final moves = <BufferMove>[];
    // Original tray index of each remaining tray screw (for animation).
    final orig = List.generate(buffer.length, (i) => i);
    var changed = true;
    while (changed) {
      changed = false;
      for (var i = 0; i < active.length; i++) {
        final b = active[i];
        if (b == null || !b.full) continue;
        done.add(i);
        active[i] = queue.isEmpty ? null : Box(queue.removeAt(0));
        changed = true;
        final nb = active[i];
        if (nb == null) continue;
        for (var k = 0; k < buffer.length && !nb.full;) {
          if (buffer[k] == nb.color) {
            moves.add(BufferMove(nb.color, orig[k], i, nb.filled));
            nb.filled++;
            buffer.removeAt(k);
            orig.removeAt(k);
          } else {
            k++;
          }
        }
      }
    }
    lastTrayOrigin = orig;
    return (done, moves);
  }

  /// After [settle]: for each tray slot, the slot it was in before.
  List<int> lastTrayOrigin = const [];

  int get boxesLeft => queue.length + active.where((b) => b != null).length;

  bool get isWon =>
      screws.every((s) => s.removed) &&
      buffer.isEmpty &&
      active.every((b) => b == null);

  /// No free screw can go anywhere.
  bool get isStuck {
    if (isWon) return false;
    return !screws.any(canPlace);
  }

  /// Deep copy (plates/screws are mutable).
  GameState clone() {
    final ps = [
      for (final p in plates)
        Plate(
            id: p.id,
            kind: p.kind,
            center: p.center,
            size: p.size,
            angle: p.angle,
            tint: p.tint,
            z: p.z,
          )
          ..screwIds.addAll(p.screwIds)
          ..fallen = p.fallen,
    ];
    final ss = [
      for (final s in screws)
        Screw(id: s.id, plateId: s.plateId, pos: s.pos, color: s.color)
          ..removed = s.removed,
    ];
    final g = GameState._raw(ps, ss, List.of(queue), activeCount, bufferSize);
    for (final b in active) {
      g.active.add(b == null ? null : (Box(b.color)..filled = b.filled));
    }
    g.buffer.addAll(buffer);
    return g;
  }

  GameState._raw(
    this.plates,
    this.screws,
    this.queue,
    this.activeCount,
    this.bufferSize,
  );

  String get _key => [
    for (final s in screws) s.removed ? '1' : '0',
    '|',
    ...(List.of(buffer)..sort()).map((c) => '$c,'),
    '|',
    for (final b in active) '${b?.color}:${b?.filled};',
  ].join();

  /// Moves ordered best-first (same scoring as the greedy hint).
  List<int> _orderedMoves() {
    final moves = [
      for (final s in screws)
        if (canPlace(s)) s.id,
    ];
    int score(int id) {
      final s = screws[id];
      final left = plateOf(s).screwIds.where((i) => !screws[i].removed).length;
      var v = -left;
      if (_boxFor(s.color) != null) {
        v += 100;
      } else if (queue.isNotEmpty && queue.first == s.color) {
        v += 20;
      }
      return v;
    }

    moves.sort((a, b) => score(b) - score(a));
    return moves;
  }

  /// Depth-first search for a winning sequence from here. Returns the moves,
  /// or null if none was found within [maxNodes].
  List<int>? solve({int maxNodes = 20000}) {
    final seen = <String>{};
    var nodes = 0;
    final path = <int>[];
    bool dfs(GameState g) {
      if (g.isWon) return true;
      if (++nodes > maxNodes || !seen.add(g._key)) return false;
      for (final m in g._orderedMoves()) {
        final next = g.clone();
        next.place(m);
        next.settle();
        path.add(m);
        if (dfs(next)) return true;
        path.removeLast();
        if (nodes > maxNodes) return false;
      }
      return false;
    }

    return dfs(clone()) ? path : null;
  }

  /// Best next screw: the first step of a found solution, else the greedy pick.
  int? smartHint({int maxNodes = 20000}) {
    final sol = solve(maxNodes: maxNodes);
    if (sol != null && sol.isNotEmpty) return sol.first;
    return hint();
  }

  int get screwsLeft => screws.where((s) => !s.removed).length;

  /// A good next screw: free, matching an open box, preferring plates that
  /// are almost released.
  int? hint() {
    int? best;
    var bestScore = -1 << 30;
    for (final s in screws) {
      if (!isFree(s)) continue;
      final plate = plateOf(s);
      final left = plate.screwIds.where((i) => !screws[i].removed).length;
      var score = -left;
      if (_boxFor(s.color) != null) {
        score += 100;
      } else if (queue.isNotEmpty && queue.first == s.color) {
        score += 20;
      } else {
        score -= 50;
      }
      if (score > bestScore) {
        bestScore = score;
        best = s.id;
      }
    }
    return best;
  }
}
