import 'package:shared_preferences/shared_preferences.dart';

/// Game progress and settings, saved on the device.
class Progress {
  Progress._(this._prefs);
  static late Progress instance;

  static Future<void> load() async {
    instance = Progress._(await SharedPreferences.getInstance());
  }

  final SharedPreferences _prefs;

  static const _kSave = 'save';
  static const _kVibration = 'vibration';

  /// Progress, coins, the open match and the sound setting, as JSON written by the game page.
  String get save => _prefs.getString(_kSave) ?? '{}';
  set save(String json) => _prefs.setString(_kSave, json);

  bool get vibration => _prefs.getBool(_kVibration) ?? true;
  set vibration(bool v) => _prefs.setBool(_kVibration, v);
}
