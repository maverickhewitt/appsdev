import 'dart:convert';
import 'dart:math' as math;

import 'package:shared_preferences/shared_preferences.dart';

import '../game/bubble_game.dart';
import '../game/hex_grid.dart';
import '../game/levels.dart';

/// Game progress and settings, saved on the device.
class Progress {
  Progress._(this._prefs) {
    final saved = _prefs.getString(_kStars) ?? '';
    for (var i = 0; i < math.min(saved.length, levels.length); i++) {
      _stars[i] = (int.tryParse(saved[i]) ?? 0).clamp(0, 3);
    }
  }
  static late Progress instance;

  static Future<void> load() async {
    instance = Progress._(await SharedPreferences.getInstance());
  }

  final SharedPreferences _prefs;
  final _stars = List.filled(levels.length, 0);

  static const _kSound = 'sound';
  static const _kMusic = 'music';
  static const _kVibration = 'vibration';
  static const _kShapes = 'shapes';
  static const _kHelp = 'help_seen';
  static const _kStars = 'level_stars';
  static const _kBest = 'endless_best';
  static const _kLevelGame = 'level_game';
  static const _kEndlessGame = 'endless_game';

  bool get sound => _prefs.getBool(_kSound) ?? true;
  set sound(bool v) => _prefs.setBool(_kSound, v);

  bool get music => _prefs.getBool(_kMusic) ?? true;
  set music(bool v) => _prefs.setBool(_kMusic, v);

  bool get vibration => _prefs.getBool(_kVibration) ?? true;
  set vibration(bool v) => _prefs.setBool(_kVibration, v);

  /// Shapes on the bubbles, for players who mix up some colors.
  bool get shapes => _prefs.getBool(_kShapes) ?? true;
  set shapes(bool v) => _prefs.setBool(_kShapes, v);

  bool get helpSeen => _prefs.getBool(_kHelp) ?? false;
  set helpSeen(bool v) => _prefs.setBool(_kHelp, v);

  // ---------------------------------------------------------------- Levels

  /// 0 if the level has not been cleared yet.
  int starsOf(int level) => _stars[level];
  int get totalStars => _stars.fold(0, (a, b) => a + b);

  /// Levels open one after another.
  bool isUnlocked(int level) => level == 0 || _stars[level - 1] > 0;

  /// The first level not cleared yet, or the last one.
  int get currentLevel {
    final open = _stars.indexOf(0);
    return open < 0 ? levels.length - 1 : open;
  }

  bool get allCleared => !_stars.contains(0);

  /// Keeps the best result.
  void recordLevel(int level, int stars) {
    if (stars <= _stars[level]) return;
    _stars[level] = stars;
    _prefs.setString(_kStars, _stars.join());
  }

  // --------------------------------------------------------------- Endless

  int get bestScore => _prefs.getInt(_kBest) ?? 0;

  /// Returns true for a new best score.
  bool recordScore(int score) {
    if (score <= bestScore) return false;
    _prefs.setInt(_kBest, score);
    return true;
  }

  // ---------------------------------------------------------- Power bubbles

  static String _powerKey(int kind) =>
      kind == Kind.rainbow ? 'rainbows' : 'fireballs';

  /// Everyone starts with one of each to try them out.
  int powers(int kind) => _prefs.getInt(_powerKey(kind)) ?? 1;
  void addPower(int kind, int change) =>
      _prefs.setInt(_powerKey(kind), math.max(0, powers(kind) + change));

  // ------------------------------------------------------------ Saved games

  /// The unfinished level or endless run, if there is one.
  BubbleGame? savedGame({required bool endless}) {
    final text = _prefs.getString(endless ? _kEndlessGame : _kLevelGame);
    if (text == null) return null;
    try {
      final game = BubbleGame.fromJson(jsonDecode(text), levels);
      return game?.isEndless == endless ? game : null;
    } on FormatException {
      return null;
    }
  }

  /// Finished games are removed instead.
  void saveGame(BubbleGame game) {
    final key = game.isEndless ? _kEndlessGame : _kLevelGame;
    final keep =
        game.status == GameStatus.playing ||
        game.status == GameStatus.outOfShots;
    if (keep) {
      _prefs.setString(key, jsonEncode(game.toJson()));
    } else {
      _prefs.remove(key);
    }
  }
}
