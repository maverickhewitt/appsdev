import 'dart:convert';
import 'dart:math';

import 'package:shared_preferences/shared_preferences.dart';

import '../game/hive_game.dart';
import '../game/levels.dart';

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

  bool get sound => _prefs.get(_kSound) != false;
  set sound(bool v) => _prefs.setBool(_kSound, v);

  bool get music => _prefs.get(_kMusic) != false;
  set music(bool v) => _prefs.setBool(_kMusic, v);

  bool get vibration => _prefs.get(_kVibration) != false;
  set vibration(bool v) => _prefs.setBool(_kVibration, v);

  int _int(String key, int fallback) {
    // A damaged value must not keep the game from starting.
    final v = _prefs.get(key);
    return v is int && v >= 0 ? v : fallback;
  }

  int get coins => _int('coins', startCoins);
  set coins(int v) => _prefs.setInt('coins', max(0, v));

  /// Levels finished in order; also the index of the next level to play.
  int get finished => min(_int('finished', 0), levelCount);
  bool get allDone => finished >= levelCount;

  /// Bonus words in the Honey Jar. May run past a full jar until collected.
  int get honey => _int('honey', 0);
  set honey(int v) => _prefs.setInt('honey', max(0, v));
  bool get jarFull => honey >= jarSize;

  int get wordsFound => _int('words', 0);
  void addWord() => _prefs.setInt('words', wordsFound + 1);

  bool get helpSeen => _prefs.get('helpSeen') == true;
  set helpSeen(bool v) => _prefs.setBool('helpSeen', v);

  /// Pays [cost] if there are enough coins.
  bool spend(int cost) {
    if (coins < cost) return false;
    coins -= cost;
    return true;
  }

  /// Empties one full jar and returns the coins paid (0 if it is not full).
  int collectJar({bool doubled = false}) {
    if (!jarFull) return 0;
    final paid = doubled ? jarCoins * 2 : jarCoins;
    honey -= jarSize;
    coins += paid;
    return paid;
  }

  /// Books a finished level and returns the coins earned. Playing an old level
  /// again earns nothing, so levels cannot be farmed.
  int completeLevel(int level) {
    saveGame(level, null);
    if (level != finished) return 0;
    _prefs.setInt('finished', level + 1);
    final paid =
        levelCoins + ((level + 1) % levelsPerChapter == 0 ? chapterCoins : 0);
    coins += paid;
    return paid;
  }

  void saveGame(int level, HiveGame? game) {
    if (game == null) {
      _prefs.remove('game_$level');
    } else {
      _prefs.setString('game_$level', jsonEncode(game.toJson()));
    }
  }

  /// The half-finished [level], or a fresh one.
  HiveGame loadGame(int level) {
    final data = loadLevel(level);
    try {
      final saved = _prefs.get('game_$level');
      if (saved is String) {
        return HiveGame.fromJson(jsonDecode(saved), data) ?? HiveGame(data);
      }
    } on FormatException {
      // Damaged save: start the level over.
    }
    return HiveGame(data);
  }
}
