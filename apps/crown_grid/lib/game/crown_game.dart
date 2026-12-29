import 'logic.dart';
import 'puzzle.dart';

enum Mark { empty, cross, crown }

/// One play-through of a board: marks, undo, rule checks and saving.
class CrownGame {
  CrownGame(this.puzzle)
    : _cells = List.filled(puzzle.cellCount, Mark.empty),
      _seconds = 0;

  /// Restores [toSave] data, or null if it is damaged or from another board.
  static CrownGame? fromSave(CrownPuzzle puzzle, Object? data) {
    if (data is! Map) return null;
    final marks = data['m'], seconds = data['t'];
    if (marks is! String || marks.length != puzzle.cellCount) return null;
    if (seconds is! int || seconds < 0) return null;
    final cells = <Mark>[];
    for (final c in marks.codeUnits) {
      final i = c - 48;
      if (i < 0 || i > 2) return null;
      cells.add(Mark.values[i]);
    }
    final game = CrownGame(puzzle)
      .._cells = cells
      .._seconds = seconds
      ..assisted = data['a'] == true;
    // A solved board is never saved, so this would be a damaged file.
    return game.isSolved ? null : game;
  }

  static const _undoLimit = 200;

  final CrownPuzzle puzzle;
  List<Mark> _cells;
  int _seconds;
  final _history = <List<Mark>>[];

  /// A hint or mistake check was used, so the time is no record.
  bool assisted = false;

  bool? _strokeErases;

  int get seconds => _seconds;
  void tick() => _seconds++;

  Mark operator [](int cell) => _cells[cell];
  bool get isEmpty => _cells.every((m) => m == Mark.empty);
  bool get canUndo => _history.isNotEmpty;

  Set<int> _where(Mark mark) => {
    for (var i = 0; i < _cells.length; i++)
      if (_cells[i] == mark) i,
  };
  Set<int> get crowns => _where(Mark.crown);
  Set<int> get crosses => _where(Mark.cross);

  /// Empty cells ruled out by a placed crown (the auto-× assist shows them).
  Set<int> get ruledOut {
    final placed = crowns;
    return {
      for (var i = 0; i < _cells.length; i++)
        if (_cells[i] == Mark.empty && placed.any((c) => puzzle.clash(c, i))) i,
    };
  }

  /// Crowns that break a rule together.
  Set<int> get conflicts {
    final placed = crowns;
    return {
      for (final a in placed)
        if (placed.any((b) => puzzle.clash(a, b))) a,
    };
  }

  /// The first broken rule in words, or null.
  String? get conflictText {
    final placed = crowns.toList();
    for (final a in placed) {
      for (final b in placed) {
        if (b <= a || !puzzle.clash(a, b)) continue;
        if (puzzle.row(a) == puzzle.row(b)) {
          return 'Two crowns in row ${puzzle.row(a) + 1}';
        }
        if (puzzle.col(a) == puzzle.col(b)) {
          return 'Two crowns in column ${puzzle.col(a) + 1}';
        }
        if (puzzle.regions[a] == puzzle.regions[b]) {
          return 'Two crowns in the ${regionNames[puzzle.regions[a]]} region';
        }
        return 'Crowns may not touch, not even diagonally';
      }
    }
    return null;
  }

  bool get isSolved => crowns.length == puzzle.size && conflicts.isEmpty;

  void _remember() {
    _history.add([..._cells]);
    if (_history.length > _undoLimit) _history.removeAt(0);
  }

  /// Empty → × → crown → empty. With [autoCross], a cell that already shows
  /// an automatic × goes straight to a crown.
  void tap(int cell, {bool autoCross = false}) {
    final shown = autoCross && ruledOut.contains(cell)
        ? Mark.cross
        : _cells[cell];
    _remember();
    _cells[cell] = Mark.values[(shown.index + 1) % 3];
  }

  /// Starts painting ×s; starting on an × rubs them out instead.
  /// Crowns are never touched.
  void beginStroke(int cell) {
    _remember();
    _strokeErases = _cells[cell] == Mark.cross;
    strokeTo(cell);
  }

  bool strokeTo(int cell) {
    final erase = _strokeErases;
    if (erase == null) return false;
    if (_cells[cell] != (erase ? Mark.cross : Mark.empty)) return false;
    _cells[cell] = erase ? Mark.empty : Mark.cross;
    return true;
  }

  void endStroke() {
    if (_strokeErases == null) return;
    _strokeErases = null;
    if (!canUndo) return;
    // A drag over crowns only changed nothing: no undo step for it.
    final before = _history.last;
    for (var i = 0; i < _cells.length; i++) {
      if (before[i] != _cells[i]) return;
    }
    _history.removeLast();
  }

  void undo() {
    // A second finger may press Undo in the middle of a drag.
    _strokeErases = null;
    if (canUndo) _cells = _history.removeLast();
  }

  void clear() {
    if (isEmpty) return;
    _remember();
    _cells = List.filled(puzzle.cellCount, Mark.empty);
  }

  /// Marks that contradict the solution.
  Set<int> get mistakes => {
    for (var i = 0; i < _cells.length; i++)
      if (_cells[i] == (puzzle.isCrown(i) ? Mark.cross : Mark.crown)) i,
  };

  /// Removes every wrong mark and returns the cells it changed.
  Set<int> fixMistakes() {
    assisted = true;
    final wrong = mistakes;
    if (wrong.isEmpty) return wrong;
    _remember();
    for (final i in wrong) {
      _cells[i] = Mark.empty;
    }
    return wrong;
  }

  /// Next logical step from the current marks. Wrong marks come first,
  /// because nothing true can be deduced from them.
  Hint? hint() {
    final wrong = mistakes;
    if (wrong.isNotEmpty) {
      final cell = wrong.firstWhere(
        (i) => _cells[i] == Mark.crown,
        orElse: () => wrong.first,
      );
      final crown = _cells[cell] == Mark.crown;
      return Hint(
        rule: Rule.mistake,
        action: HintAction.erase,
        targets: [cell],
        because: const [],
        text: crown
            ? 'This crown can\'t stay: with it here, the rest of the board '
                  'can\'t be finished. Take it off.'
            : 'This × covers the only spot that works for the crown of '
                  'row ${puzzle.row(cell) + 1}. Clear it.',
      );
    }
    return Logic.next(puzzle, crowns, crosses);
  }

  void applyHint(Hint hint) {
    _remember();
    for (final i in hint.targets) {
      _cells[i] = switch (hint.action) {
        HintAction.placeCrown => Mark.crown,
        HintAction.cross => Mark.cross,
        HintAction.erase => Mark.empty,
      };
    }
  }

  Map<String, Object> toSave() => {
    'm': _cells.map((m) => m.index).join(),
    't': _seconds,
    'a': assisted,
  };
}
