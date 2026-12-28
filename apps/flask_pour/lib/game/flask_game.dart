import 'dart:convert';
import 'dart:math';

import 'levels.dart';
import 'solver.dart';

/// A pour that was made: [count] layers of [color].
class Pour {
  const Pour(this.from, this.to, this.count, this.color);
  final int from, to, count, color;
}

/// One level being played.
class FlaskGame {
  FlaskGame(this.level) {
    restart();
  }

  static const freeUndos = 3;

  final Level level;
  final flasks = <List<int>>[];

  /// Number of still hidden layers, counted from the bottom of each flask.
  /// Only ever goes down: once seen, a layer stays visible after an undo.
  final hidden = <int>[];

  final _history = <Pour>[];
  int undos = freeUndos;
  bool extraTube = false;

  int get moves => _history.length;
  bool get hasHistory => _history.isNotEmpty;
  bool get canUndo => hasHistory && undos > 0;

  /// Puts the level back to its start. An earned extra tube stays, and undos
  /// go back up to the free ones.
  void restart() {
    _history.clear();
    flasks
      ..clear()
      ..addAll([
        for (final f in level.flasks) [...f],
      ]);
    if (extraTube) flasks.add([]);
    hidden
      ..clear()
      ..addAll([for (final f in flasks) level.mystery ? f.length : 0]);
    for (var i = 0; i < flasks.length; i++) {
      _reveal(i);
    }
    undos = max(undos, freeUndos);
  }

  static int runOf(List<int> flask) {
    var n = 0;
    while (n < flask.length && flask[flask.length - 1 - n] == flask.last) {
      n++;
    }
    return n;
  }

  static bool isDone(List<int> flask) =>
      flask.length == flaskSize && runOf(flask) == flaskSize;

  bool done(int i) => isDone(flasks[i]);
  bool canLift(int i) => flasks[i].isNotEmpty && !done(i);

  bool canPour(int from, int to) =>
      from != to &&
      canLift(from) &&
      flasks[to].length < flaskSize &&
      (flasks[to].isEmpty || flasks[to].last == flasks[from].last);

  bool get isWon => flasks.every((f) => f.isEmpty || isDone(f));

  Pour? pour(int from, int to) {
    if (!canPour(from, to)) return null;
    final a = flasks[from], b = flasks[to];
    final p = Pour(from, to, min(runOf(a), flaskSize - b.length), a.last);
    _move(a, b, p.count);
    _reveal(from);
    _history.add(p);
    return p;
  }

  /// Takes back the last pour and returns it.
  Pour? undo() {
    if (!canUndo) return null;
    final p = _history.removeLast();
    _move(flasks[p.to], flasks[p.from], p.count);
    undos--;
    return p;
  }

  void _move(List<int> a, List<int> b, int count) {
    b.addAll(a.sublist(a.length - count));
    a.length -= count;
  }

  /// The whole run on top is visible, so a pour never splits it.
  void _reveal(int i) =>
      hidden[i] = min(hidden[i], flasks[i].length - runOf(flasks[i]));

  /// Rewarded: one more empty flask, once per level.
  bool addTube() {
    if (extraTube) return false;
    extraTube = true;
    flasks.add([]);
    hidden.add(0);
    return true;
  }

  /// Rewarded: three more undos.
  void refillUndos() => undos += freeUndos;

  /// True when it is certain that no pours can win from here.
  bool get isStuck => !isWon && Solver.outlook(flasks) == Outlook.dead;

  String toJson() => jsonEncode({
    'level': level.number,
    'tube': extraTube,
    'undos': undos,
    'hidden': hidden,
    'pours': [
      for (final p in _history) [p.from, p.to],
    ],
  });

  /// Replays a save. Null if it is broken, finished or for another level.
  static FlaskGame? fromJson(String? json, Level level) {
    if (json == null) return null;
    try {
      final data = jsonDecode(json) as Map<String, dynamic>;
      if (data['level'] != level.number) return null;
      final game = FlaskGame(level);
      if (data['tube'] == true) game.addTube();
      for (final p in data['pours'] as List) {
        final [from as int, to as int] = p as List;
        if (game.pour(from, to) == null) return null;
      }
      final undos = data['undos'] as int;
      if (undos < 0 || game.isWon) return null;
      game.undos = undos;
      // Layers seen before an undo are not in the replay.
      final hidden = data['hidden'] as List;
      if (hidden.length != game.hidden.length) return null;
      for (var i = 0; i < hidden.length; i++) {
        game.hidden[i] = (hidden[i] as int).clamp(0, game.hidden[i]);
      }
      return game;
    } catch (_) {
      return null;
    }
  }
}
