import 'dart:math';

import 'package:shared_preferences/shared_preferences.dart';

/// Game progress and settings, saved on the device.
class Progress {
  Progress._(this._prefs);
  static late Progress instance;

  static Future<void> load() async {
    instance = Progress._(await SharedPreferences.getInstance());
  }

  final SharedPreferences _prefs;

  static const _kSound = 'sound';
  static const _kMusic = 'music';
  static const _kVibration = 'vibration';

  bool get sound => _get<bool>(_kSound) ?? true;
  set sound(bool v) => _prefs.setBool(_kSound, v);

  bool get music => _get<bool>(_kMusic) ?? true;
  set music(bool v) => _prefs.setBool(_kMusic, v);

  bool get vibration => _get<bool>(_kVibration) ?? true;
  set vibration(bool v) => _prefs.setBool(_kVibration, v);

  // ------------------------------------------------------------------ Levels

  static const _kUnlocked = 'unlocked';
  static const _kStars = 'stars';
  static const _kPatterns = 'patterns';
  static const _kMysterySeen = 'mysterySeen';

  /// Draw a symbol on every liquid, for players who mix up colors.
  bool get patterns => _get<bool>(_kPatterns) ?? false;
  set patterns(bool v) => _prefs.setBool(_kPatterns, v);

  bool get mysterySeen => _get<bool>(_kMysterySeen) ?? false;
  set mysterySeen(bool v) => _prefs.setBool(_kMysterySeen, v);

  /// The highest level the player may open.
  int get unlocked => max(1, _get<int>(_kUnlocked) ?? 1);

  /// One digit per finished level.
  String get _stars => _get<String>(_kStars) ?? '';

  int starsOf(int level) {
    final s = _stars;
    if (level > s.length) return 0;
    return (int.tryParse(s[level - 1]) ?? 0).clamp(0, 3);
  }

  int get totalStars =>
      _stars.codeUnits.fold(0, (sum, unit) => sum + (unit - 48).clamp(0, 3));

  /// Saves a win, keeps the best stars and unlocks the next level.
  void completeLevel(int level, int stars) {
    // First: unlocking changes which slot the level uses.
    saveGame(level, null);
    if (stars > starsOf(level)) {
      final all = _stars.padRight(level, '0');
      _prefs.setString(_kStars, all.replaceRange(level - 1, level, '$stars'));
    }
    if (level >= unlocked) _prefs.setInt(_kUnlocked, level + 1);
  }

  /// The newest level and a replayed older one are kept apart, so replaying
  /// does not throw away the puzzle in progress.
  String _slot(int level) => level >= unlocked ? 'game' : 'replay';

  String? savedGame(int level) => _get<String>(_slot(level));

  void saveGame(int level, String? json) => json == null
      ? _prefs.remove(_slot(level))
      : _prefs.setString(_slot(level), json);

  /// Reads a value; a broken save counts as no save.
  T? _get<T>(String key) {
    final v = _prefs.get(key);
    return v is T ? v : null;
  }
}
