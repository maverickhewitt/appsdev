import 'dart:convert';

import 'package:shared_preferences/shared_preferences.dart';

import '../game/sudoku.dart';

/// Saved settings, stats and the game in progress.
class Progress {
  Progress._(this._prefs);
  static late Progress instance;

  static Future<void> load() async {
    instance = Progress._(await SharedPreferences.getInstance());
  }

  final SharedPreferences _prefs;

  bool get vibration => _prefs.getBool('vibration') ?? true;
  set vibration(bool v) => _prefs.setBool('vibration', v);

  /// Hint stock. Starts at 3; videos add more.
  int get hints => _prefs.getInt('hints') ?? 3;
  set hints(int v) => _prefs.setInt('hints', v);

  int get gamesFinished => _prefs.getInt('finished') ?? 0;
  set gamesFinished(int v) => _prefs.setInt('finished', v);

  int wins(Difficulty d) => _prefs.getInt('wins_${d.name}') ?? 0;

  /// Best time in seconds, or null if never won.
  int? bestTime(Difficulty d) => _prefs.getInt('best_${d.name}');

  void recordWin(Difficulty d, int seconds) {
    _prefs.setInt('wins_${d.name}', wins(d) + 1);
    final best = bestTime(d);
    if (best == null || seconds < best) {
      _prefs.setInt('best_${d.name}', seconds);
    }
  }

  SudokuGame? get savedGame {
    final s = _prefs.getString('game');
    if (s == null) return null;
    try {
      return SudokuGame.fromJson(jsonDecode(s) as Map<String, Object?>);
    } catch (_) {
      return null;
    }
  }

  set savedGame(SudokuGame? g) {
    if (g == null) {
      _prefs.remove('game');
    } else {
      _prefs.setString('game', jsonEncode(g.toJson()));
    }
  }
}

String formatTime(int seconds) {
  final m = seconds ~/ 60, s = seconds % 60;
  final h = m ~/ 60;
  String two(int v) => v.toString().padLeft(2, '0');
  return h > 0 ? '$h:${two(m % 60)}:${two(s)}' : '${two(m)}:${two(s)}';
}
