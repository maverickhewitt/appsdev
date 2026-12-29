import 'dart:convert';

import 'package:shared_preferences/shared_preferences.dart';

import '../game/skins.dart';
import '../game/stage_data.dart';
import '../game/zap_game.dart';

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
  static const _kFast = 'fast';
  static const _kHelp = 'helpSeen';
  static const _kBest = 'best';
  static const _kGems = 'gems';
  static const _kSkin = 'skin';
  static const _kOwned = 'ownedSkins';
  static const _kStars = 'stars';
  static const _kClassicRun = 'classicRun';
  static const _kStageRun = 'stageRun';

  /// Reads a value, treating one of the wrong type as missing.
  T? _read<T>(String key) {
    final v = _prefs.get(key);
    return v is T ? v : null;
  }

  bool get sound => _read<bool>(_kSound) ?? true;
  set sound(bool v) => _prefs.setBool(_kSound, v);

  bool get music => _read<bool>(_kMusic) ?? true;
  set music(bool v) => _prefs.setBool(_kMusic, v);

  bool get vibration => _read<bool>(_kVibration) ?? true;
  set vibration(bool v) => _prefs.setBool(_kVibration, v);

  /// Play volleys at double speed.
  bool get fast => _read<bool>(_kFast) ?? false;
  set fast(bool v) => _prefs.setBool(_kFast, v);

  bool get helpSeen => _read<bool>(_kHelp) ?? false;
  set helpSeen(bool v) => _prefs.setBool(_kHelp, v);

  /// Highest classic score (volleys played).
  int get best => _read<int>(_kBest) ?? 0;

  /// Returns true when [score] beats an earlier best.
  bool recordScore(int score) {
    final old = best;
    if (score <= old) return false;
    _prefs.setInt(_kBest, score);
    return old > 0;
  }

  // -------------------------------------------------------- gems and skins

  int get gems => _read<int>(_kGems) ?? 0;
  void addGems(int n) {
    if (n != 0) _prefs.setInt(_kGems, gems + n);
  }

  Set<int> get _owned => {
    0,
    for (final s in (_read<String>(_kOwned) ?? '').split(',')) ?int.tryParse(s),
  };

  bool ownsSkin(int i) => _owned.contains(i);

  int get skin {
    final i = _read<int>(_kSkin) ?? 0;
    return i >= 0 && i < ballSkins.length && ownsSkin(i) ? i : 0;
  }

  /// Uses skin [i], buying it first if needed. False = not enough gems.
  bool chooseSkin(int i) {
    if (!ownsSkin(i)) {
      final price = ballSkins[i].price;
      if (gems < price) return false;
      addGems(-price);
      _prefs.setString(_kOwned, {..._owned, i}.join(','));
    }
    _prefs.setInt(_kSkin, i);
    return true;
  }

  // --------------------------------------------------------------- stages

  static const firstClearGems = 3;

  String get _stars {
    final s = _read<String>(_kStars) ?? '';
    final clean = s.replaceAll(RegExp('[^0-3]'), '0');
    return clean.padRight(stages.length, '0').substring(0, stages.length);
  }

  int starsOf(int stage) => int.parse(_stars[stage - 1]);
  int get totalStars => _stars.codeUnits.fold(0, (sum, c) => sum + c - 48);

  /// First stage without stars; stages unlock in order.
  int get nextStage {
    final i = _stars.indexOf('0');
    return i < 0 ? stages.length : i + 1;
  }

  bool isUnlocked(int stage) => stage <= nextStage;

  /// Saves the result and returns the gems earned for a first clear.
  int completeStage(int stage, int stars) {
    final old = starsOf(stage);
    if (stars > old) {
      _prefs.setString(
        _kStars,
        _stars.replaceRange(stage - 1, stage, '$stars'),
      );
    }
    if (old > 0) return 0;
    addGems(firstClearGems);
    return firstClearGems;
  }

  // ----------------------------------------------------------------- runs

  ZapGame? _run(String key) {
    final text = _read<String>(key);
    if (text == null) return null;
    try {
      return ZapGame.fromJson(jsonDecode(text), stages);
    } on FormatException {
      return null;
    }
  }

  ZapGame? get classicRun {
    final g = _run(_kClassicRun);
    return g != null && g.isClassic ? g : null;
  }

  ZapGame? stageRun(int stage) {
    final g = _run(_kStageRun);
    return g?.stage?.number == stage ? g : null;
  }

  void saveRun(ZapGame g) => _prefs.setString(
    g.isClassic ? _kClassicRun : _kStageRun,
    jsonEncode(g.toJson()),
  );

  void clearRun({required bool classic}) =>
      _prefs.remove(classic ? _kClassicRun : _kStageRun);
}
