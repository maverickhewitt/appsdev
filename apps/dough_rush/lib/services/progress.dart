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
  static const _kSound = 'sound';
  static const _kMusic = 'music';

  /// Everything the player has reached and bought, as JSON written by the game page.
  String get save => _prefs.getString(_kSave) ?? '{}';
  set save(String json) => _prefs.setString(_kSave, json);

  bool get vibration => _prefs.getBool(_kVibration) ?? true;
  set vibration(bool v) => _prefs.setBool(_kVibration, v);

  bool get sound => _prefs.getBool(_kSound) ?? true;
  set sound(bool v) => _prefs.setBool(_kSound, v);

  bool get music => _prefs.getBool(_kMusic) ?? true;
  set music(bool v) => _prefs.setBool(_kMusic, v);
}
