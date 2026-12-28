import 'dart:convert';
import 'dart:math';

import 'board.dart';
import 'levels.dart';

enum GameMode { stage, daily }

/// What one cleared pair did, for scoring messages and animation.
class MatchResult {
  const MatchResult({
    required this.a,
    required this.b,
    required this.digitA,
    required this.digitB,
    required this.removedRows,
    required this.points,
    required this.combo,
    required this.clearBonus,
  });

  /// Cell numbers before any row was removed.
  final int a;
  final int b;
  final int digitA;
  final int digitB;
  final List<int> removedRows;
  final int points;
  final int combo;

  /// Extra points for the empty board; 0 while numbers remain.
  final int clearBonus;
}

/// One stage or daily board in play, with score, combo, + charges and undo.
class TenPopGame {
  TenPopGame._(this.mode, this.id, this.board, this.score, this.granted);

  /// [startScore] is the score carried over from earlier stages of the run.
  factory TenPopGame.stage(int stage, {int startScore = 0}) {
    final level = levelForStage(stage);
    return TenPopGame._(
      GameMode.stage,
      stage,
      Board.fromDigits(level.digits),
      startScore,
      level.charges,
    );
  }

  factory TenPopGame.daily(int day) {
    final level = levelForDay(day);
    return TenPopGame._(
      GameMode.daily,
      day,
      Board.fromDigits(level.digits),
      0,
      level.charges,
    );
  }

  static const _historyLimit = 30;
  static const adCharges = 2;

  final GameMode mode;

  /// Stage number, or day number for the daily board.
  final int id;
  Board board;
  int score;
  int combo = 0;

  /// + charges given so far (level + videos). Kept apart from [_used] so that
  /// undo can never take back a charge earned with a video.
  int granted;
  int _used = 0;
  final List<String> _history = [];

  int get charges => granted - _used;
  int get multiplier => mode == GameMode.stage ? multiplierFor(id) : 1;
  bool get isCleared => board.isCleared;
  bool get needsRows => !isCleared && !board.hasPair;
  bool get isStuck => needsRows && charges <= 0;
  bool get canUndo => _history.isNotEmpty && !isCleared;

  void _remember() {
    _history.add(_snapshot());
    if (_history.length > _historyLimit) _history.removeAt(0);
  }

  /// Clears the pair, or returns null if the rules do not allow it.
  MatchResult? tryMatch(int a, int b) {
    if (!board.canMatch(a, b)) return null;
    _remember();
    final digitA = board.cells[a];
    final digitB = board.cells[b];
    combo++;
    board.clearPair(a, b);
    final removed = board.collapse();
    final base =
        (Board.touching(a, b) ? 10 : 20) +
        removed.length * 50 +
        min(combo - 1, 10) * 5;
    final points = base * multiplier;
    final bonus = isCleared ? (200 + 50 * charges) * multiplier : 0;
    score += points + bonus;
    return MatchResult(
      a: a,
      b: b,
      digitA: digitA,
      digitB: digitB,
      removedRows: removed,
      points: points,
      combo: combo,
      clearBonus: bonus,
    );
  }

  /// A blocked pair, a hint or new rows end the combo.
  void breakCombo() => combo = 0;

  /// Uses a + charge. Returns the index of the first new cell, or null.
  int? addRows() {
    if (charges <= 0 || isCleared) return null;
    _remember();
    _used++;
    breakCombo();
    final from = board.cells.length;
    board.addRemaining();
    return from;
  }

  /// Reward for a finished video.
  void grantCharges() => granted += adCharges;

  /// The pair that clears the most rows, or null when there is none.
  (int, int)? findHint() {
    (int, int)? best;
    var bestRows = -1;
    for (final pair in board.pairs()) {
      final copy = Board([...board.cells])..clearPair(pair.$1, pair.$2);
      final rows = copy.collapse().length;
      if (rows > bestRows) {
        best = pair;
        bestRows = rows;
      }
    }
    return best;
  }

  void undo() {
    if (canUndo) _restore(_history.removeLast());
  }

  String _snapshot() => '${board.encode()},$score,$combo,$_used';

  void _restore(String text) {
    final parts = text.split(',');
    board = Board.decode(parts[0]);
    score = int.parse(parts[1]);
    combo = int.parse(parts[2]);
    _used = int.parse(parts[3]);
  }

  String encode() => jsonEncode({
    'id': id,
    'now': _snapshot(),
    'granted': granted,
    'history': _history,
  });

  /// The saved game if it belongs to [id] and is intact, otherwise null.
  static TenPopGame? decode(String? text, GameMode mode, int id) {
    if (text == null) return null;
    try {
      final data = jsonDecode(text) as Map<String, dynamic>;
      if (data['id'] != id) return null;
      final game = TenPopGame._(mode, id, Board([]), 0, data['granted'] as int);
      final history = (data['history'] as List).cast<String>();
      // Restoring each one checks that undo will work later.
      history.forEach(game._restore);
      game._restore(data['now'] as String);
      game._history.addAll(history);
      return game.isCleared || game.charges < 0 ? null : game;
    } catch (_) {
      return null;
    }
  }
}
