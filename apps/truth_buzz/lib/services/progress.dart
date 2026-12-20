import 'package:shared_preferences/shared_preferences.dart';

/// Saved player progress, settings, and 24-hour rewarded unlocks.
class Progress {
  Progress._(this._prefs);
  static late Progress instance;

  static Future<void> load() async {
    instance = Progress._(await SharedPreferences.getInstance());
  }

  final SharedPreferences _prefs;

  static const _kScans = 'total_scans';
  static const _kTruths = 'total_truths';
  static const _kLies = 'total_lies';
  static const _kPartyRound = 'party_round';
  static const _kBestRound = 'best_round';
  static const _kSound = 'sound';
  static const _kVibration = 'vibration';
  static const _kActiveSkin = 'active_skin';
  static const _kUnlockPrefix = 'unlock_';
  static const _kPrankTipSeen = 'prank_tip_seen';

  int get totalScans => _prefs.getInt(_kScans) ?? 0;
  int get totalTruths => _prefs.getInt(_kTruths) ?? 0;
  int get totalLies => _prefs.getInt(_kLies) ?? 0;

  void recordScan({required bool isTruth, required bool isLie}) {
    _prefs.setInt(_kScans, totalScans + 1);
    if (isTruth) _prefs.setInt(_kTruths, totalTruths + 1);
    if (isLie) _prefs.setInt(_kLies, totalLies + 1);
  }

  /// Current endless Party Round (1-based level).
  int get partyRound => _prefs.getInt(_kPartyRound) ?? 1;
  set partyRound(int v) {
    _prefs.setInt(_kPartyRound, v);
    if (v > bestRound) _prefs.setInt(_kBestRound, v);
  }

  int get bestRound => _prefs.getInt(_kBestRound) ?? 1;

  bool get sound => _prefs.getBool(_kSound) ?? true;
  set sound(bool v) => _prefs.setBool(_kSound, v);

  bool get vibration => _prefs.getBool(_kVibration) ?? true;
  set vibration(bool v) => _prefs.setBool(_kVibration, v);

  String get activeSkin => _prefs.getString(_kActiveSkin) ?? 'classic';
  set activeSkin(String id) => _prefs.setString(_kActiveSkin, id);

  bool get prankTipSeen => _prefs.getBool(_kPrankTipSeen) ?? false;
  set prankTipSeen(bool v) => _prefs.setBool(_kPrankTipSeen, v);

  /// True while a rewarded-ad unlock is still active (24 hours).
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
