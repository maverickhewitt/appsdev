import 'logic.dart';
import 'puzzle.dart';

enum EquationState { open, right, wrong }

/// What changed in the equations after a move.
class MoveResult {
  const MoveResult(this.newlyRight, this.newlyWrong);
  final List<int> newlyRight;
  final List<int> newlyWrong;
}

/// A placed hint and the reason it must be right.
class Hint {
  const Hint(this.cell, this.equations, this.text);
  final int cell;
  final List<int> equations;
  final String text;
}

/// One puzzle being played: which tile lies on which blank.
class Session {
  Session(this.puzzle) : at = List.filled(puzzle.cells.length, null);

  final Puzzle puzzle;

  /// Tile id (index into `puzzle.tiles`) on each cell, or null.
  final List<int?> at;

  /// Cells filled by a hint; these can no longer be moved.
  final Set<int> locked = {};

  int seconds = 0;
  int hintsUsed = 0;
  int checksUsed = 0;

  final List<List<int?>> _undo = [];

  bool get canUndo => _undo.isNotEmpty;
  int get filled => at.nonNulls.length;
  bool get hasLoose =>
      puzzle.blanks.any((b) => at[b] != null && !locked.contains(b));

  int? valueAt(int cell) {
    if (puzzle.given[cell]) return puzzle.solution[cell];
    final t = at[cell];
    return t == null ? null : puzzle.tiles[t];
  }

  /// Cell a tile lies on, or null when it is in the tray.
  int? cellOf(int tile) {
    final i = at.indexOf(tile);
    return i < 0 ? null : i;
  }

  bool canFill(int cell) => !puzzle.given[cell] && !locked.contains(cell);

  EquationState stateOf(int equation) {
    final eq = puzzle.equations[equation];
    final a = valueAt(eq.cells[0]);
    final b = valueAt(eq.cells[1]);
    final c = valueAt(eq.cells[2]);
    if (a == null || b == null || c == null) return EquationState.open;
    return eq.holds(a, b, c) ? EquationState.right : EquationState.wrong;
  }

  List<EquationState> get states => [
    for (var e = 0; e < puzzle.equations.length; e++) stateOf(e),
  ];

  bool get isSolved => states.every((s) => s == EquationState.right);

  /// Cells whose number differs from the only solution.
  Set<int> get wrongCells => {
    for (final b in puzzle.blanks)
      if (at[b] != null && valueAt(b) != puzzle.solution[b]) b,
  };

  /// Puts [tile] on [cell]. A tile already there moves to where [tile] came
  /// from: the tray, or the other cell. Null if the move is not allowed.
  MoveResult? place(int tile, int cell) {
    final from = cellOf(tile);
    if (!canFill(cell) || from == cell) return null;
    if (from != null && !canFill(from)) return null;
    return _change(() {
      if (from != null) at[from] = at[cell];
      at[cell] = tile;
    });
  }

  MoveResult? takeBack(int cell) {
    if (at[cell] == null || !canFill(cell)) return null;
    return _change(() => at[cell] = null);
  }

  MoveResult? clear() {
    if (!hasLoose) return null;
    return _change(() {
      for (final b in puzzle.blanks) {
        if (!locked.contains(b)) at[b] = null;
      }
    });
  }

  MoveResult? undo() {
    if (_undo.isEmpty) return null;
    return _diff(() => at.setAll(0, _undo.removeLast()));
  }

  MoveResult _change(void Function() action) {
    _undo.add([...at]);
    if (_undo.length > 200) _undo.removeAt(0);
    return _diff(action);
  }

  MoveResult _diff(void Function() action) {
    final before = [
      for (final e in puzzle.equations) [for (final c in e.cells) valueAt(c)],
    ];
    final was = states;
    action();
    final right = <int>[];
    final wrong = <int>[];
    for (var e = 0; e < was.length; e++) {
      final cells = puzzle.equations[e].cells;
      final now = stateOf(e);
      if (now == EquationState.right && was[e] != now) right.add(e);
      // Another wrong number in a full equation shakes it again.
      final changed = [
        for (var i = 0; i < 3; i++) valueAt(cells[i]) != before[e][i],
      ].contains(true);
      if (now == EquationState.wrong && changed) wrong.add(e);
    }
    return MoveResult(right, wrong);
  }

  /// Places one right tile, chosen as the easiest number to prove from what is
  /// already correct, and says why. Null when nothing is left to place.
  Hint? useHint() {
    final p = puzzle;
    final known = [
      for (var i = 0; i < p.cells.length; i++)
        valueAt(i) == p.solution[i] ? p.solution[i] : null,
    ];
    if (!known.contains(null)) return null;
    // The generator proved every step, so the fallback is only a safety net.
    final fallback = known.indexOf(null);
    final d =
        deduce(p, known) ??
        Deduction(
          fallback,
          p.solution[fallback],
          Proof.chain,
          p.equationsAt[fallback],
        );
    // Clear wrong tiles out of the equations the explanation talks about.
    var cleared = 0;
    for (final e in d.equations) {
      for (final c in p.equations[e].cells) {
        if (known[c] == null && at[c] != null && c != d.cell) {
          at[c] = null;
          cleared++;
        }
      }
    }
    var tile = -1;
    for (var t = 0; t < p.tiles.length; t++) {
      if (p.tiles[t] != d.value) continue;
      final where = cellOf(t);
      if (where == null) {
        tile = t;
        break;
      }
      // Otherwise take a copy that lies on a wrong cell.
      if (known[where] == null) tile = t;
    }
    final from = cellOf(tile);
    if (from != null) at[from] = null;
    at[d.cell] = tile;
    locked.add(d.cell);
    _undo.clear();
    hintsUsed++;
    return Hint(d.cell, d.equations, _explain(d, known, cleared));
  }

  String _explain(Deduction d, List<int?> known, int cleared) {
    final v = d.value;
    final eqs = [
      for (final e in d.equations) puzzle.equations[e].text((c) => known[c]),
    ];
    final why = switch (d.proof) {
      Proof.lastGap => 'Only $v completes ${eqs.first}',
      Proof.oneEquation =>
        'Of the tiles left, only $v fits here in ${eqs.first}',
      Proof.crossing => 'Only $v fits both ${eqs.join(' and ')}',
      Proof.onlyPlace => '$v fits nowhere else on the grid',
      Proof.chain => 'Any number but $v here leaves a blank nothing can fill',
    };
    return cleared == 0 ? '$why.' : '$why. Wrong tiles went back.';
  }

  Map<String, Object> toJson() => {
    'puzzle': puzzle.toJson(),
    'at': at,
    'locked': locked.toList(),
    'seconds': seconds,
    'hints': hintsUsed,
    'checks': checksUsed,
  };

  /// Null when the save is damaged or already finished.
  static Session? fromJson(Object? json) {
    try {
      final m = json! as Map<String, dynamic>;
      final puzzle = Puzzle.fromJson(m['puzzle'])!;
      final s = Session(puzzle);
      final at = (m['at'] as List).cast<int?>();
      if (at.length != puzzle.cells.length) return null;
      final seen = <int>{};
      for (var i = 0; i < at.length; i++) {
        final t = at[i];
        if (t == null) continue;
        if (puzzle.given[i] || t < 0 || t >= puzzle.tiles.length) return null;
        if (!seen.add(t)) return null;
        s.at[i] = t;
      }
      for (final c in (m['locked'] as List).cast<int>()) {
        if (s.valueAt(c) != puzzle.solution[c]) return null;
        s.locked.add(c);
      }
      s.seconds = m['seconds'] as int;
      s.hintsUsed = m['hints'] as int;
      s.checksUsed = m['checks'] as int;
      return s.isSolved ? null : s;
    } catch (_) {
      return null;
    }
  }
}
