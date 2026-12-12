import 'dart:convert';

import 'package:shared_preferences/shared_preferences.dart';

import '../game/model.dart';

/// Saved best score, settings and the game in progress.
class Progress {
  Progress._(this._prefs);
  static late Progress instance;

  static Future<void> load() async {
    instance = Progress._(await SharedPreferences.getInstance());
  }

  final SharedPreferences _prefs;

  static const _kBest = 'best_score';
  static const _kVibration = 'vibration';
  static const _kGame = 'saved_game';
  static const _kGames = 'games_played';

  int get best => _prefs.getInt(_kBest) ?? 0;
  set best(int v) => _prefs.setInt(_kBest, v);

  int get gamesPlayed => _prefs.getInt(_kGames) ?? 0;
  set gamesPlayed(int v) => _prefs.setInt(_kGames, v);

  bool get vibration => _prefs.getBool(_kVibration) ?? true;
  set vibration(bool v) => _prefs.setBool(_kVibration, v);

  /// The unfinished game, if any.
  Game? get savedGame {
    final s = _prefs.getString(_kGame);
    if (s == null) return null;
    try {
      return Game.fromJson(jsonDecode(s) as Map<String, Object?>);
    } catch (_) {
      return null;
    }
  }

  set savedGame(Game? g) {
    if (g == null) {
      _prefs.remove(_kGame);
    } else {
      _prefs.setString(_kGame, jsonEncode(g.toJson()));
    }
  }
}
