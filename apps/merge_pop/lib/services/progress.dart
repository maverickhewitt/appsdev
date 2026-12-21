import 'package:shared_preferences/shared_preferences.dart';

/// Saved high scores, tile milestones, power-ups, saved boards, and settings.
class Progress {
  Progress._(this._prefs);
  static late Progress instance;

  static Future<void> load() async {
    instance = Progress._(await SharedPreferences.getInstance());
  }

  final SharedPreferences _prefs;

  static const _kBestScore4 = 'best_score_4';
  static const _kBestScore5 = 'best_score_5';
  static const _kBestTile = 'best_tile';
  static const _kSmashes = 'smashes';
  static const _kVibration = 'vibration';
  static const _kGamesFinished = 'games_finished';

  int bestScore(int size) =>
      _prefs.getInt(size == 5 ? _kBestScore5 : _kBestScore4) ?? 0;

  void recordScore(int size, int score) {
    if (score > bestScore(size)) {
      _prefs.setInt(size == 5 ? _kBestScore5 : _kBestScore4, score);
    }
  }

  int get bestTile => _prefs.getInt(_kBestTile) ?? 2;
  void recordTile(int value) {
    if (value > bestTile) _prefs.setInt(_kBestTile, value);
  }

  /// Free tile smashes remaining. Starts at 3.
  int get smashes => _prefs.getInt(_kSmashes) ?? 3;
  set smashes(int v) => _prefs.setInt(_kSmashes, v);

  int get gamesFinished => _prefs.getInt(_kGamesFinished) ?? 0;
  void addGameFinished() => _prefs.setInt(_kGamesFinished, gamesFinished + 1);

  bool get vibration => _prefs.getBool(_kVibration) ?? true;
  set vibration(bool v) => _prefs.setBool(_kVibration, v);

  String? savedBoard(int size) => _prefs.getString('saved_board_$size');
  void saveBoard(int size, String? json) {
    if (json == null) {
      _prefs.remove('saved_board_$size');
    } else {
      _prefs.setString('saved_board_$size', json);
    }
  }
}
