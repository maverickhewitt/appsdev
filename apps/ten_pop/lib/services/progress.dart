import 'dart:math';

import 'package:shared_preferences/shared_preferences.dart';

import '../game/game.dart';
import '../game/levels.dart';

/// Today's date; tests and store pictures replace it.
DateTime Function() clock = DateTime.now;

int get today => dayNumber(clock());

/// Game progress and settings, saved on the device.
class Progress {
  Progress._(this._prefs);
  static late Progress instance;

  static Future<void> load() async {
    instance = Progress._(await SharedPreferences.getInstance());
  }

  final SharedPreferences _prefs;

  static const _kSound = 'sound';
  static const _kVibration = 'vibration';
  static const _kPairColors = 'pairColors';
  static const _kSeenHelp = 'seenHelp';
  static const _kStage = 'stage';
  static const _kRunScore = 'runScore';
  static const _kBestScore = 'bestScore';
  static const _kHints = 'hints';
  static const _kDailyBest = 'dailyBest';
  static const _kStreak = 'streak';
  static const _kBestStreak = 'bestStreak';
  static const _kDailyDays = 'dailyDays';

  static const adHints = 3;

  T _get<T>(String key, T fallback) {
    final value = _prefs.get(key);
    return value is T ? value : fallback;
  }

  bool get sound => _get(_kSound, true);
  set sound(bool v) => _prefs.setBool(_kSound, v);

  bool get vibration => _get(_kVibration, true);
  set vibration(bool v) => _prefs.setBool(_kVibration, v);

  /// Matching digits share a tile color.
  bool get pairColors => _get(_kPairColors, true);
  set pairColors(bool v) => _prefs.setBool(_kPairColors, v);

  bool get seenHelp => _get(_kSeenHelp, false);
  set seenHelp(bool v) => _prefs.setBool(_kSeenHelp, v);

  int get stage => max(1, _get(_kStage, 1));

  /// Score at the start of the current stage.
  int get runScore => _get(_kRunScore, 0);
  int get bestScore => _get(_kBestScore, 0);
  int get dailyBest => _get(_kDailyBest, 0);

  int get hints => max(0, _get(_kHints, 3));
  void useHint() => _prefs.setInt(_kHints, max(0, hints - 1));

  /// Reward for a finished video.
  void grantHints() => _prefs.setInt(_kHints, hints + adHints);

  // ---- Games in progress

  static String _saveKey(GameMode mode) => 'game_${mode.name}';

  TenPopGame? savedGame(GameMode mode, {int? day}) => TenPopGame.decode(
    _get<String?>(_saveKey(mode), null),
    mode,
    mode == GameMode.stage ? stage : day ?? today,
  );

  /// Saves the game and raises the best score. A cleared board is finished:
  /// the stage or the daily streak moves on at once, so closing the app on the
  /// result dialog loses nothing.
  void record(TenPopGame game) {
    final daily = game.mode == GameMode.daily;
    final bestKey = daily ? _kDailyBest : _kBestScore;
    if (game.score > _get(bestKey, 0)) _prefs.setInt(bestKey, game.score);
    if (!game.isCleared) {
      _prefs.setString(_saveKey(game.mode), game.encode());
      return;
    }
    _prefs.remove(_saveKey(game.mode));
    if (daily) {
      _completeDaily(game.id);
    } else {
      _prefs.setInt(_kStage, game.id + 1);
      _prefs.setInt(_kRunScore, game.score);
    }
  }

  /// Starting a stage over ends the run: the score begins again at zero.
  void endRun() {
    _prefs.setInt(_kRunScore, 0);
    _prefs.remove(_saveKey(GameMode.stage));
  }

  // ---- Daily board

  /// Days with a cleared daily board, oldest first.
  List<int> get _dailyDays => _prefs.get(_kDailyDays) is List
      ? [
          for (final d in _prefs.getStringList(_kDailyDays) ?? const <String>[])
            ?int.tryParse(d),
        ]
      : const [];

  bool dailyDone(int day) => _dailyDays.contains(day);

  /// Days in a row, as seen on [day]. Survives until a full day is missed.
  int streakOn(int day) {
    final days = _dailyDays;
    return days.isNotEmpty && days.last >= day - 1 ? _get(_kStreak, 0) : 0;
  }

  int get bestStreak => _get(_kBestStreak, 0);

  void _completeDaily(int day) {
    final days = _dailyDays;
    // Also ignores days behind the last one (a clock set back).
    if (days.isNotEmpty && days.last >= day) return;
    final streak = streakOn(day) + 1;
    _prefs.setInt(_kStreak, streak);
    _prefs.setInt(_kBestStreak, max(streak, bestStreak));
    final kept = [...days, day];
    _prefs.setStringList(_kDailyDays, [
      for (final d in kept.skip(max(0, kept.length - 31))) '$d',
    ]);
  }
}
