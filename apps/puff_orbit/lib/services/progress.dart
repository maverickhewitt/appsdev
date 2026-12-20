import 'package:shared_preferences/shared_preferences.dart';

/// Saved player progress and settings.
class Progress {
  Progress._(this._prefs);
  static late Progress instance;

  static Future<void> load() async {
    instance = Progress._(await SharedPreferences.getInstance());
  }

  final SharedPreferences _prefs;

  static const _kLevel = 'level';
  static const _kHints = 'hints';
  static const _kVibration = 'vibration';

  /// Next level the player will play (1-based).
  int get level => _prefs.getInt(_kLevel) ?? 1;
  set level(int v) {
    _prefs.setInt(_kLevel, v);
  }

  /// Free hints the player still has. Starts at 3.
  int get hints => _prefs.getInt(_kHints) ?? 3;
  set hints(int v) => _prefs.setInt(_kHints, v);

  bool get vibration => _prefs.getBool(_kVibration) ?? true;
  set vibration(bool v) => _prefs.setBool(_kVibration, v);
}
