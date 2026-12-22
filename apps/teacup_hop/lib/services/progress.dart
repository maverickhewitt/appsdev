import 'package:shared_preferences/shared_preferences.dart';

/// Best score and settings, saved on the device.
class Progress {
  Progress._(this._prefs);
  static late Progress instance;

  static Future<void> load() async {
    instance = Progress._(await SharedPreferences.getInstance());
  }

  final SharedPreferences _prefs;

  static const _kBest = 'best';
  static const _kSound = 'sound';
  static const _kVibration = 'vibration';

  int get best => _prefs.getInt(_kBest) ?? 0;

  /// Keeps the higher of the saved and the new score.
  void submit(int score) {
    if (score > best) _prefs.setInt(_kBest, score);
  }

  bool get sound => _prefs.getBool(_kSound) ?? true;
  set sound(bool v) => _prefs.setBool(_kSound, v);

  bool get vibration => _prefs.getBool(_kVibration) ?? true;
  set vibration(bool v) => _prefs.setBool(_kVibration, v);
}
