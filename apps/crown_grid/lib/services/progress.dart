import 'dart:convert';

import 'package:shared_preferences/shared_preferences.dart';

import '../game/boards.dart';
import '../game/daily.dart';

/// What a finished board earned.
typedef SolveResult = ({bool newBest, int? best});

/// Game progress and settings, saved on the device.
class Progress {
  Progress._(this._prefs);
  static late Progress instance;

  /// Replaced in tests.
  static DateTime Function() clock = DateTime.now;

  static Future<void> load() async {
    instance = Progress._(await SharedPreferences.getInstance());
  }

  static const sizes = [5, 6, 7, 8, 9];

  final SharedPreferences _prefs;

  /// Reads that survive a value of the wrong type.
  T _get<T>(String key, T fallback) {
    final v = _prefs.get(key);
    return v is T ? v : fallback;
  }

  bool get sound => _get('sound', true);
  set sound(bool v) => _prefs.setBool('sound', v);

  bool get vibration => _get('vibration', true);
  set vibration(bool v) => _prefs.setBool('vibration', v);

  /// Shows an × on every cell a crown rules out.
  bool get autoCross => _get('autoCross', false);
  set autoCross(bool v) => _prefs.setBool('autoCross', v);

  bool get seenHelp => _get('seenHelp', false);
  set seenHelp(bool v) => _prefs.setBool('seenHelp', v);

  int get hints => _get('hints', 3).clamp(0, 999);
  set hints(int v) => _prefs.setInt('hints', v);

  /// Size picked on the home screen.
  int get lastSize {
    final v = _get('lastSize', 6);
    return sizes.contains(v) ? v : 6;
  }

  set lastSize(int v) => _prefs.setInt('lastSize', v);

  // ------------------------------------------------------------- board packs

  /// Per board: 0 = open, -1 = solved with help, else best unaided seconds.
  List<int> times(int size) {
    final count = boardPacks[size]!.length;
    final parts = _get('times_$size', '').split(',');
    return List.generate(
      count,
      (i) => i < parts.length ? int.tryParse(parts[i]) ?? 0 : 0,
    );
  }

  int solvedCount(int size) => times(size).where((t) => t != 0).length;

  int get totalSolved =>
      sizes.fold(0, (sum, n) => sum + solvedCount(n)) + solvedDays.length;

  /// Two boards past the solved ones are always open, so nobody gets stuck.
  bool isOpen(int size, int index) {
    final t = times(size);
    return t[index] != 0 || t.take(index).where((x) => x == 0).length < 3;
  }

  /// First unsolved board after [from], wrapping around; null if all solved.
  int? nextBoard(int size, {int from = -1}) {
    final t = times(size);
    for (var k = 1; k <= t.length; k++) {
      final i = (from + k) % t.length;
      if (t[i] == 0 && isOpen(size, i)) return i;
    }
    return null;
  }

  int? bestTime(int size) {
    final v = _get('best_$size', 0);
    return v > 0 ? v : null;
  }

  SolveResult _recordTime(int size, int seconds, bool assisted) {
    final old = bestTime(size);
    final better = !assisted && (old == null || seconds < old);
    if (better) _prefs.setInt('best_$size', seconds);
    return (newBest: better, best: better ? seconds : old);
  }

  SolveResult recordSolve(
    int size,
    int index,
    int seconds, {
    required bool assisted,
  }) {
    final s = seconds < 1 ? 1 : seconds;
    final t = times(size);
    if (assisted) {
      if (t[index] == 0) t[index] = -1;
    } else if (t[index] <= 0 || s < t[index]) {
      t[index] = s;
    }
    _prefs.setString('times_$size', t.join(','));
    return _recordTime(size, s, assisted);
  }

  // ------------------------------------------------------------- daily crown

  int get today => Daily.dayNumber(clock());

  Set<int> get solvedDays => {
    for (final s in _get('days', '').split(',')) ?int.tryParse(s),
  };

  int get streak => Daily.streak(solvedDays, today);
  int get bestStreak => Daily.bestStreak(solvedDays);
  bool get dailyDone => solvedDays.contains(today);

  /// Returns null if this day was already solved. A first solve pays a hint.
  SolveResult? recordDaily(int day, int seconds, {required bool assisted}) {
    final days = solvedDays;
    if (!days.add(day)) return null;
    _prefs.setString('days', (days.toList()..sort()).join(','));
    hints = hints + 1;
    return _recordTime(Daily.sizeFor(day), seconds < 1 ? 1 : seconds, assisted);
  }

  // --------------------------------------------------------- unfinished games

  static String boardKey(int size, int index) => 'game_${size}_$index';
  static const dailyKey = 'game_daily';

  bool hasGame(String key) => _prefs.containsKey(key);

  /// Decoded save, or null if there is none or it is damaged.
  Object? savedGame(String key) {
    try {
      return jsonDecode(_get(key, 'null'));
    } on FormatException {
      return null;
    }
  }

  void saveGame(String key, Map<String, Object>? data) {
    if (data == null) {
      _prefs.remove(key);
    } else {
      _prefs.setString(key, jsonEncode(data));
    }
  }
}

String formatTime(int seconds) {
  final h = seconds ~/ 3600, m = seconds ~/ 60 % 60;
  final s = (seconds % 60).toString().padLeft(2, '0');
  return h > 0 ? '$h:${m.toString().padLeft(2, '0')}:$s' : '$m:$s';
}
