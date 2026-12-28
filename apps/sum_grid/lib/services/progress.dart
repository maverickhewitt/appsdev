import 'dart:convert';

import 'package:shared_preferences/shared_preferences.dart';

import '../game/daily.dart';
import '../game/generator.dart';
import '../game/session.dart';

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
  static const _kTimer = 'timer';
  static const _kSeenHelp = 'seen_help';
  static const _kHints = 'hints';
  static const _kChecks = 'checks';
  static const _kDaily = 'daily_done';
  static const _kBestStreak = 'best_streak';

  /// Free helpers a new player starts with.
  static const startHints = 3;
  static const startChecks = 3;

  bool get sound => _bool(_kSound, true);
  set sound(bool v) => _prefs.setBool(_kSound, v);

  bool get vibration => _bool(_kVibration, true);
  set vibration(bool v) => _prefs.setBool(_kVibration, v);

  bool get showTimer => _bool(_kTimer, true);
  set showTimer(bool v) => _prefs.setBool(_kTimer, v);

  bool get seenHelp => _bool(_kSeenHelp, false);
  set seenHelp(bool v) => _prefs.setBool(_kSeenHelp, v);

  int get hints => _int(_kHints, startHints);
  set hints(int v) => _prefs.setInt(_kHints, v);

  int get checks => _int(_kChecks, startChecks);
  set checks(int v) => _prefs.setInt(_kChecks, v);

  // Reading through `get` keeps a value of the wrong type from throwing.
  bool _bool(String key, bool fallback) {
    final v = _prefs.get(key);
    return v is bool ? v : fallback;
  }

  int _int(String key, int fallback) {
    final v = _prefs.get(key);
    return v is int && v >= 0 ? v : fallback;
  }

  Object? _json(String key) {
    final v = _prefs.get(key);
    if (v is! String) return null;
    try {
      return jsonDecode(v);
    } catch (_) {
      return null;
    }
  }

  // ---------------------------------------------------------------- endless

  /// Number of the puzzle to play next, from 1.
  int number(Difficulty d) => _int('number_${d.name}', 1).clamp(1, 1 << 30);

  /// Best time in seconds, or null.
  int? best(Difficulty d) {
    final v = _int('best_${d.name}', 0);
    return v == 0 ? null : v;
  }

  // ---------------------------------------------------------------- sessions

  static String endlessSlot(Difficulty d) => 'save_${d.name}';
  static String dailySlot(DateTime day) => 'save_daily_${dayKey(day)}';

  Session? session(String slot) => Session.fromJson(_json(slot));
  void saveSession(String slot, Session s) =>
      _prefs.setString(slot, jsonEncode(s.toJson()));
  bool hasSession(String slot) => _prefs.containsKey(slot);

  /// Records a win. Returns true for a new best time.
  bool finishEndless(Difficulty d, int seconds) {
    _prefs.remove(endlessSlot(d));
    _prefs.setInt('number_${d.name}', number(d) + 1);
    final old = best(d);
    if (old != null && old <= seconds) return false;
    _prefs.setInt('best_${d.name}', seconds < 1 ? 1 : seconds);
    return old != null;
  }

  // ------------------------------------------------------------------ daily

  /// Solved days: true when solved on the day itself, false when later.
  Map<String, bool> get dailies {
    final m = _json(_kDaily);
    if (m is! Map) return {};
    return {
      for (final e in m.entries)
        if (e.key is String && e.value is bool)
          e.key as String: e.value as bool,
    };
  }

  Set<String> get _onTime => {
    for (final e in dailies.entries)
      if (e.value) e.key,
  };

  int get streak => currentStreak(_onTime, clock());
  int get bestStreak => _int(_kBestStreak, 0);

  bool dailyDone(DateTime day) => dailies.containsKey(dayKey(day));

  /// Records a solved daily. [onTime] days count for the streak.
  void finishDaily(DateTime day, {required bool onTime}) {
    _prefs.remove(dailySlot(day));
    final done = dailies;
    final key = dayKey(day);
    if (done.containsKey(key)) return;
    done[key] = onTime;
    _prefs.setString(_kDaily, jsonEncode(done));
    if (onTime) {
      final s = currentStreak(_onTime, day);
      if (s > bestStreak) _prefs.setInt(_kBestStreak, s);
    }
  }
}

String formatTime(int seconds) {
  final m = seconds ~/ 60;
  final s = '${seconds % 60}'.padLeft(2, '0');
  return m < 60 ? '$m:$s' : '${m ~/ 60}:${'${m % 60}'.padLeft(2, '0')}:$s';
}
