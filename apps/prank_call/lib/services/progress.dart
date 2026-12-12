import 'package:shared_preferences/shared_preferences.dart';

/// Saved settings and premium-character unlocks.
class Progress {
  Progress._(this._prefs);
  static late Progress instance;

  static Future<void> load() async {
    instance = Progress._(await SharedPreferences.getInstance());
  }

  final SharedPreferences _prefs;

  bool get vibration => _prefs.getBool('vibration') ?? true;
  set vibration(bool v) => _prefs.setBool('vibration', v);

  int get calls => _prefs.getInt('calls') ?? 0;
  void addCall() => _prefs.setInt('calls', calls + 1);

  /// Premium characters stay unlocked for this long after a rewarded video.
  static const unlockDuration = Duration(hours: 24);

  bool isUnlocked(String id) {
    final until = _prefs.getInt('unlock_$id') ?? 0;
    return DateTime.now().millisecondsSinceEpoch < until;
  }

  void unlock(String id) => _prefs.setInt(
    'unlock_$id',
    DateTime.now().add(unlockDuration).millisecondsSinceEpoch,
  );
}
