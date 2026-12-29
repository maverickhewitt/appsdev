import 'package:shared_preferences/shared_preferences.dart';

import '../game/packs.dart';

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
  static const _kHints = 'hints';
  static const _kSeenHelp = 'seenHelp';
  static const _kLastPack = 'lastPack';
  static const _kLastLevel = 'lastLevel';

  static const startHints = 3;
  static const hintsPerVideo = 3;

  /// This many unsolved levels are open at once, so one hard yard never
  /// blocks the way.
  static const openAhead = 3;

  // A damaged save can hold another type under a key: fall back quietly.
  T? _read<T>(String key) {
    final v = _prefs.get(key);
    return v is T ? v : null;
  }

  bool get sound => _read<bool>(_kSound) ?? true;
  set sound(bool v) => _prefs.setBool(_kSound, v);

  bool get vibration => _read<bool>(_kVibration) ?? true;
  set vibration(bool v) => _prefs.setBool(_kVibration, v);

  bool get seenHelp => _read<bool>(_kSeenHelp) ?? false;
  set seenHelp(bool v) => _prefs.setBool(_kSeenHelp, v);

  int get hints => (_read<int>(_kHints) ?? startHints).clamp(0, 999);
  set hints(int v) => _prefs.setInt(_kHints, v);

  void addVideoHints() => hints = hints + hintsPerVideo;

  // ------------------------------------------------------------ results

  final _best = <String, List<int>>{};

  /// Best move counts of a pack; 0 = not solved yet.
  List<int> _bestOf(LevelPack pack) => _best[pack.id] ??= () {
    final saved = (_read<String>('best_${pack.id}') ?? '').split(',');
    return [
      for (var i = 0; i < pack.levels.length; i++)
        _valid(i < saved.length ? int.tryParse(saved[i]) : null, pack, i),
    ];
  }();

  int _valid(int? moves, LevelPack pack, int i) =>
      moves != null && moves >= pack.levels[i].par ? moves : 0;

  int bestMoves(LevelPack pack, int level) => _bestOf(pack)[level];

  int starsOf(LevelPack pack, int level) {
    final best = bestMoves(pack, level);
    return best == 0 ? 0 : pack.levels[level].starsFor(best);
  }

  int solvedIn(LevelPack pack) => _bestOf(pack).where((m) => m > 0).length;

  int starsIn(LevelPack pack) {
    var sum = 0;
    for (var i = 0; i < pack.levels.length; i++) {
      sum += starsOf(pack, i);
    }
    return sum;
  }

  int get totalStars => packs.fold(0, (sum, p) => sum + starsIn(p));
  int get totalSolved => packs.fold(0, (sum, p) => sum + solvedIn(p));

  bool isPackOpen(LevelPack pack) => totalStars >= pack.starsNeeded;

  bool isLevelOpen(LevelPack pack, int level) {
    if (!isPackOpen(pack)) return false;
    if (bestMoves(pack, level) > 0) return true;
    var unsolvedBefore = 0;
    for (var i = 0; i < level; i++) {
      if (bestMoves(pack, i) == 0) unsolvedBefore++;
    }
    return unsolvedBefore < openAhead;
  }

  /// Saves a finished level. Returns true if it beats an earlier result.
  bool recordWin(LevelPack pack, int level, int moves) {
    final best = _bestOf(pack);
    final old = best[level];
    if (old == 0 || moves < old) {
      best[level] = moves;
      _prefs.setString('best_${pack.id}', best.join(','));
    }
    return old > 0 && moves < old;
  }

  // ------------------------------------------------------------ resume

  static String _gameKey(LevelPack pack, int level) => 'game_${pack.id}_$level';

  String? savedGame(LevelPack pack, int level) =>
      _read<String>(_gameKey(pack, level));

  void saveGame(LevelPack pack, int level, String? game) {
    final key = _gameKey(pack, level);
    game == null ? _prefs.remove(key) : _prefs.setString(key, game);
  }

  void setLastPlayed(LevelPack pack, int level) {
    _prefs.setString(_kLastPack, pack.id);
    _prefs.setInt(_kLastLevel, level);
  }

  /// Where the Play button goes: the level left unfinished, else the next
  /// unsolved one of the last pack, else the first unsolved one anywhere.
  (LevelPack, int) get nextUp {
    final id = _read<String>(_kLastPack);
    final last = packs.where((p) => p.id == id && isPackOpen(p)).firstOrNull;
    if (last != null) {
      final level = _read<int>(_kLastLevel) ?? 0;
      if (level >= 0 && level < last.levels.length) {
        if (isLevelOpen(last, level) &&
            (bestMoves(last, level) == 0 || savedGame(last, level) != null)) {
          return (last, level);
        }
        for (var i = level + 1; i < last.levels.length; i++) {
          if (bestMoves(last, i) == 0 && isLevelOpen(last, i)) return (last, i);
        }
      }
    }
    for (final p in packs) {
      if (!isPackOpen(p)) break;
      for (var i = 0; i < p.levels.length; i++) {
        if (bestMoves(p, i) == 0) return (p, i);
      }
    }
    // Everything open is solved: play the last level again for more stars.
    final p = last ?? packs.first;
    return (p, p.levels.length - 1);
  }

  /// The level after [level], or null at the end of the last open pack.
  (LevelPack, int)? after(LevelPack pack, int level) {
    if (level + 1 < pack.levels.length) {
      return isLevelOpen(pack, level + 1) ? (pack, level + 1) : null;
    }
    final at = packs.indexOf(pack) + 1;
    return at < packs.length && isPackOpen(packs[at]) ? (packs[at], 0) : null;
  }
}
