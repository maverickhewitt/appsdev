import 'dart:typed_data';

import 'level.dart';

/// One crate slid to a new first cell.
class SlideMove {
  const SlideMove(this.crate, this.to);
  final int crate;
  final int to;

  @override
  bool operator ==(Object other) =>
      other is SlideMove && other.crate == crate && other.to == to;

  @override
  int get hashCode => Object.hash(crate, to);
}

/// Breadth-first search over all positions of a set of crates.
///
/// A position is packed into one int, three bits per crate, so even the
/// biggest yards are searched in a few milliseconds.
class Solver {
  Solver(this.crates)
    : _masks = [
        for (final c in crates)
          [for (var p = 0; p <= c.maxPos; p++) c.maskAt(p)],
      ];

  final List<Crate> crates;
  final List<List<int>> _masks;

  int pack(List<int> pos) {
    var s = 0;
    for (var i = 0; i < pos.length; i++) {
      s |= pos[i] << (3 * i);
    }
    return s;
  }

  int posOf(int state, int crate) => (state >> (3 * crate)) & 7;

  List<int> unpack(int state) => [
    for (var i = 0; i < crates.length; i++) posOf(state, i),
  ];

  static bool isSolved(int state) => (state & 7) == exitColumn;

  int _neighbours(int state, Int64List out) {
    var occupied = 0;
    for (var i = 0; i < crates.length; i++) {
      occupied |= _masks[i][posOf(state, i)];
    }
    var n = 0;
    for (var i = 0; i < crates.length; i++) {
      final masks = _masks[i];
      final p = posOf(state, i);
      final others = occupied & ~masks[p];
      for (var q = p - 1; q >= 0 && masks[q] & others == 0; q--) {
        out[n++] = state - ((p - q) << (3 * i));
      }
      for (var q = p + 1; q < masks.length && masks[q] & others == 0; q++) {
        out[n++] = state + ((q - p) << (3 * i));
      }
    }
    return n;
  }

  /// A shortest way out from [pos], or null if there is none.
  List<SlideMove>? solve(List<int> pos) {
    final start = pack(pos);
    if (isSolved(start)) return const [];
    final seen = _StateTable();
    final parent = <int>[-1];
    seen.add(start);
    final next = Int64List(boardSize * boardSize * 4);
    for (var head = 0; head < seen.length; head++) {
      final n = _neighbours(seen[head], next);
      for (var k = 0; k < n; k++) {
        final s = next[k];
        if (!seen.add(s)) continue;
        parent.add(head);
        if (isSolved(s)) return _path(seen, parent);
      }
    }
    return null;
  }

  List<SlideMove> _path(_StateTable seen, List<int> parent) {
    final moves = <SlideMove>[];
    var at = seen.length - 1;
    while (parent[at] >= 0) {
      final to = seen[at], from = seen[parent[at]];
      for (var i = 0; i < crates.length; i++) {
        if (posOf(to, i) != posOf(from, i)) {
          moves.add(SlideMove(i, posOf(to, i)));
        }
      }
      at = parent[at];
    }
    return moves.reversed.toList();
  }

  /// Every position reachable from [pos] with its distance to the gate, or
  /// null if there are more than [limit] or none of them is solved. Used by
  /// the level maker to find the very hardest starting position.
  Reachable? explore(List<int> pos, {int limit = 20000}) {
    final seen = _StateTable()..add(pack(pos));
    final next = Int64List(boardSize * boardSize * 4);
    for (var head = 0; head < seen.length; head++) {
      final n = _neighbours(seen[head], next);
      for (var k = 0; k < n; k++) {
        seen.add(next[k]);
      }
      if (seen.length > limit) return null;
    }
    // Moves can be reversed, so walk back from all solved positions at once.
    final dist = Int32List(seen.length)..fillRange(0, seen.length, -1);
    final queue = Int32List(seen.length);
    var tail = 0;
    for (var i = 0; i < seen.length; i++) {
      if (isSolved(seen[i])) {
        dist[i] = 0;
        queue[tail++] = i;
      }
    }
    if (tail == 0) return null;
    for (var head = 0; head < tail; head++) {
      final at = queue[head];
      final n = _neighbours(seen[at], next);
      for (var k = 0; k < n; k++) {
        final j = seen.indexOf(next[k]);
        if (dist[j] < 0) {
          dist[j] = dist[at] + 1;
          queue[tail++] = j;
        }
      }
    }
    var smallest = seen[0];
    for (var i = 1; i < seen.length; i++) {
      if (seen[i] < smallest) smallest = seen[i];
    }
    final last = queue[tail - 1];
    return Reachable(
      count: seen.length,
      smallest: smallest,
      par: dist[last],
      farthest: unpack(seen[last]),
    );
  }
}

class Reachable {
  const Reachable({
    required this.count,
    required this.smallest,
    required this.par,
    required this.farthest,
  });

  final int count;

  /// Lowest packed position: the same for all starts of one puzzle.
  final int smallest;

  /// Moves needed from [farthest], the hardest position there is.
  final int par;
  final List<int> farthest;
}

/// Insertion-ordered set of ints; much faster than a Dart Set here.
class _StateTable {
  Int64List _items = Int64List(1024);
  Int32List _slots = Int32List(4096);
  int length = 0;

  int operator [](int i) => _items[i];

  int _slot(int s) {
    final mask = _slots.length - 1;
    var h = ((s * 0x9E3779B97F4A7C15) >>> 32) & mask;
    while (_slots[h] != 0 && _items[_slots[h] - 1] != s) {
      h = (h + 1) & mask;
    }
    return h;
  }

  int indexOf(int s) => _slots[_slot(s)] - 1;

  bool add(int s) {
    final h = _slot(s);
    if (_slots[h] != 0) return false;
    if (length == _items.length) {
      _items = Int64List(length * 2)..setRange(0, length, _items);
      _slots = Int32List(_slots.length * 2);
      for (var i = 0; i < length; i++) {
        _slots[_slot(_items[i])] = i + 1;
      }
      return add(s);
    }
    _items[length++] = s;
    _slots[h] = length;
    return true;
  }
}
