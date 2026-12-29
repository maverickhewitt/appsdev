import 'picture.dart';
import 'solver.dart';

enum Mark { empty, filled, cross, mistake }

/// What one stroke does to every square it passes.
enum Brush { fill, cross, erase }

enum PaintResult { none, changed, mistake }

/// One puzzle being played. Fills are checked at once: a wrong one costs a
/// heart and stays marked. Crosses are the player's own notes.
class NonoGame {
  NonoGame(this.picture, {this.autoCross = true})
    : marks = List.filled(picture.length, Mark.empty),
      rowClues = [for (var i = 0; i < picture.size; i++) picture.rowClue(i)],
      columnClues = [
        for (var i = 0; i < picture.size; i++) picture.columnClue(i),
      ] {
    if (autoCross) _crossFinishedLines();
  }

  static const maxHearts = 3;

  final Picture picture;

  /// Cross the rest of a line as soon as its clue is complete.
  final bool autoCross;
  final List<Mark> marks;
  final List<List<int>> rowClues;
  final List<List<int>> columnClues;
  int hearts = maxHearts;

  /// Mistakes made in this puzzle, also those repaired by restored hearts.
  int mistakes = 0;

  int get size => picture.size;

  bool get isWon {
    for (var i = 0; i < marks.length; i++) {
      if (picture.filled(i) && marks[i] != Mark.filled) return false;
    }
    return true;
  }

  bool get isOut => hearts <= 0 && !isWon;
  bool get isUntouched =>
      mistakes == 0 && !marks.contains(Mark.filled) && !_hasOwnCross;
  bool get _hasOwnCross {
    for (var i = 0; i < marks.length; i++) {
      if (marks[i] == Mark.cross &&
          !(autoCross && (lineDone(i ~/ size) || lineDone(size + i % size)))) {
        return true;
      }
    }
    return false;
  }

  int get stars => (maxHearts - mistakes).clamp(1, maxHearts);

  /// The first square decides what the whole stroke does.
  Brush brushFor(int index, {required bool crossMode}) =>
      marks[index] == Mark.cross
      ? Brush.erase
      : crossMode
      ? Brush.cross
      : Brush.fill;

  PaintResult paint(int index, Brush brush) {
    if (isOut || isWon) return PaintResult.none;
    final mark = marks[index];
    switch (brush) {
      case Brush.cross:
        if (mark != Mark.empty) return PaintResult.none;
        marks[index] = Mark.cross;
      case Brush.erase:
        if (mark != Mark.cross) return PaintResult.none;
        marks[index] = Mark.empty;
      case Brush.fill:
        if (mark != Mark.empty) return PaintResult.none;
        if (!picture.filled(index)) {
          marks[index] = Mark.mistake;
          mistakes++;
          hearts--;
          return PaintResult.mistake;
        }
        marks[index] = Mark.filled;
        if (autoCross) {
          _crossLine(index ~/ size);
          _crossLine(size + index % size);
        }
    }
    return PaintResult.changed;
  }

  /// Rewarded: carry on after the last heart is gone.
  void restoreHearts() => hearts = maxHearts;

  // ---------------------------------------------------------------- lines
  // Rows are lines 0..size-1, columns follow.

  int cellOf(int line, int i) =>
      line < size ? line * size + i : i * size + line - size;

  List<int> clueOfLine(int line) =>
      line < size ? rowClues[line] : columnClues[line - size];

  bool lineDone(int line) {
    for (var i = 0; i < size; i++) {
      final c = cellOf(line, i);
      if (picture.filled(c) && marks[c] != Mark.filled) return false;
    }
    return true;
  }

  void _crossLine(int line) {
    if (!lineDone(line)) return;
    for (var i = 0; i < size; i++) {
      final c = cellOf(line, i);
      if (marks[c] == Mark.empty) marks[c] = Mark.cross;
    }
  }

  void _crossFinishedLines() {
    for (var line = 0; line < size * 2; line++) {
      _crossLine(line);
    }
  }

  /// Which numbers of a clue are done: all of a finished line, otherwise the
  /// groups that are closed off when reading in from either edge.
  List<bool> clueDone(int line) {
    final clue = clueOfLine(line);
    if (lineDone(line)) return List.filled(clue.length, true);
    final done = List.filled(clue.length, false);
    for (final forward in [true, false]) {
      var run = 0, group = 0;
      for (var k = 0; k < size; k++) {
        final m = marks[cellOf(line, forward ? k : size - 1 - k)];
        if (m == Mark.empty) break;
        if (m == Mark.filled) {
          run++;
          continue;
        }
        if (run == 0) continue;
        final at = forward ? group : clue.length - 1 - group;
        // A wrong cross can split a group: stop trusting this side.
        if (at < 0 || at >= clue.length || clue[at] != run) break;
        done[at] = true;
        group++;
        run = 0;
      }
    }
    return done;
  }

  // ----------------------------------------------------------------- hint

  /// Fills one correct square, chosen where logic can already prove it, and
  /// returns its index. Null if the game is over.
  int? hint() {
    if (isWon || isOut) return null;
    final known = [
      for (var i = 0; i < marks.length; i++)
        switch (marks[i]) {
          Mark.filled => true,
          Mark.mistake => false,
          // A cross on a square of the picture is wrong: ignore it.
          Mark.cross => picture.filled(i) ? null : false,
          Mark.empty => null,
        },
    ];
    int? target;
    for (var line = 0; line < size * 2 && target == null; line++) {
      final proof = deduceLine(clueOfLine(line), [
        for (var i = 0; i < size; i++) known[cellOf(line, i)],
      ]);
      if (proof == null) continue;
      for (var i = 0; i < size; i++) {
        final c = cellOf(line, i);
        if (known[c] == null && proof[i] == true) {
          target = c;
          break;
        }
      }
    }
    for (var i = 0; i < marks.length && target == null; i++) {
      if (picture.filled(i) && marks[i] != Mark.filled) target = i;
    }
    marks[target!] = Mark.empty;
    paint(target, Brush.fill);
    return target;
  }

  // ----------------------------------------------------------------- save

  Map<String, Object> toJson() => {
    'm': [for (final m in marks) m.index].join(),
    'h': hearts,
    'x': mistakes,
  };

  /// Null if [json] is damaged or belongs to another picture.
  static NonoGame? fromJson(
    Picture picture,
    Object? json, {
    bool autoCross = true,
  }) {
    if (json is! Map) return null;
    final m = json['m'], h = json['h'], x = json['x'];
    if (m is! String || h is! int || x is! int) return null;
    if (m.length != picture.length || h < 0 || h > maxHearts || x < 0) {
      return null;
    }
    final loaded = NonoGame(picture, autoCross: autoCross);
    for (var i = 0; i < m.length; i++) {
      final v = int.tryParse(m[i]);
      if (v == null || v >= Mark.values.length) return null;
      final mark = Mark.values[v];
      if (mark == Mark.filled && !picture.filled(i)) return null;
      if (mark == Mark.mistake && picture.filled(i)) return null;
      loaded.marks[i] = mark;
    }
    loaded
      ..hearts = h
      ..mistakes = x;
    return loaded.isWon ? null : loaded;
  }
}
