import 'dart:convert';

import 'level.dart';
import 'solver.dart';

/// One counted move: [crate] slid between two first cells.
class MoveRecord {
  const MoveRecord(this.crate, this.from, this.to);
  final int crate;
  final int from;
  final int to;
}

/// A level being played: positions, move history and undo.
class SlideGame {
  SlideGame(this.level)
    : _pos = [for (final c in level.crates) c.start],
      _solver = Solver(level.crates);

  /// Continues a saved game by replaying its moves. Anything that is not a
  /// legal game of [level] gives a fresh one.
  factory SlideGame.restore(Level level, String? saved) {
    final game = SlideGame(level);
    if (saved == null) return game;
    try {
      for (final m in jsonDecode(saved) as List) {
        final crate = (m as List)[0] as int, to = m[1] as int;
        if (game.solved || !game.canSlide(crate, to)) return SlideGame(level);
        game._pos[crate] = to;
        game._history.add(MoveRecord(crate, m[2] as int, to));
      }
      // The saved "from" values must describe the same moves.
      final check = [for (final c in level.crates) c.start];
      for (final m in game._history) {
        if (check[m.crate] != m.from) return SlideGame(level);
        check[m.crate] = m.to;
      }
    } catch (_) {
      return SlideGame(level);
    }
    return game.solved ? SlideGame(level) : game;
  }

  final Level level;
  final Solver _solver;
  final List<int> _pos;
  final _history = <MoveRecord>[];

  List<int> get positions => List.unmodifiable(_pos);
  int get moves => _history.length;
  bool get canUndo => _history.isNotEmpty && !solved;
  bool get solved => _pos[0] == exitColumn;

  /// Stars the player would get by leaving right now.
  int get stars => level.starsFor(moves);

  String save() => jsonEncode([
    for (final m in _history) [m.crate, m.to, m.from],
  ]);

  /// Free way of [crate] as its lowest and highest reachable first cell.
  (int, int) range(int crate) {
    var occupied = 0;
    for (var i = 0; i < _pos.length; i++) {
      if (i != crate) occupied |= level.crates[i].maskAt(_pos[i]);
    }
    final c = level.crates[crate];
    var lo = _pos[crate], hi = lo;
    while (lo > 0 && c.maskAt(lo - 1) & occupied == 0) {
      lo--;
    }
    while (hi < c.maxPos && c.maskAt(hi + 1) & occupied == 0) {
      hi++;
    }
    return (lo, hi);
  }

  bool canSlide(int crate, int to) {
    if (crate < 0 || crate >= _pos.length || to == _pos[crate]) return false;
    final (lo, hi) = range(crate);
    return to >= lo && to <= hi;
  }

  /// Slides [crate] to [to]. Sliding the same crate again belongs to the same
  /// move, and putting it back where it came from takes the move back.
  bool slide(int crate, int to) {
    if (solved || !canSlide(crate, to)) return false;
    var from = _pos[crate];
    if (_history.isNotEmpty && _history.last.crate == crate) {
      from = _history.removeLast().from;
    }
    _pos[crate] = to;
    if (from != to) _history.add(MoveRecord(crate, from, to));
    return true;
  }

  bool undo() {
    if (!canUndo) return false;
    final last = _history.removeLast();
    _pos[last.crate] = last.from;
    return true;
  }

  void restart() {
    _history.clear();
    for (var i = 0; i < _pos.length; i++) {
      _pos[i] = level.crates[i].start;
    }
  }

  /// First move of a shortest way out from the current position.
  SlideMove? hint() {
    if (solved) return null;
    return _solver.solve(_pos)?.first;
  }
}
