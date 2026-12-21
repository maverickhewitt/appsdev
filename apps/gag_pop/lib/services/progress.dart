import 'package:shared_preferences/shared_preferences.dart';

/// Saved prank stats, settings, and 24-hour rewarded unlocks.
class Progress {
  Progress._(this._prefs);
  static late Progress instance;

  static Future<void> load() async {
    instance = Progress._(await SharedPreferences.getInstance());
  }

  final SharedPreferences _prefs;

  static const _kPranks = 'prank_count';
  static const _kVibration = 'vibration';
  static const _kUnlockPrefix = 'unlock_';

  int get prankCount => _prefs.getInt(_kPranks) ?? 0;
  void addPrank() => _prefs.setInt(_kPranks, prankCount + 1);

  bool get vibration => _prefs.getBool(_kVibration) ?? true;
  set vibration(bool v) => _prefs.setBool(_kVibration, v);

  /// True while a rewarded-ad unlock is active (24 hours).
  bool isUnlocked(String key) {
    final until = _prefs.getInt('$_kUnlockPrefix$key') ?? 0;
    return DateTime.now().millisecondsSinceEpoch < until;
  }

  void unlockFor24Hours(String key) {
    final until = DateTime.now()
        .add(const Duration(hours: 24))
        .millisecondsSinceEpoch;
    _prefs.setInt('$_kUnlockPrefix$key', until);
  }
}
