import 'dart:convert';

import 'package:shared_preferences/shared_preferences.dart';

import '../game/daily.dart';
import '../game/nono_game.dart';
import '../game/picture.dart';
import '../game/pictures.dart';

/// A picture to play: from the gallery, or the Daily Picture of [day].
class Puzzle {
  Puzzle.gallery(this.picture) : day = null, id = picture.name;
  Puzzle.daily(DateTime this.day)
    : picture = dailyPicture(day),
      id = 'day${dayNumber(day)}';

  final Picture picture;
  final DateTime? day;

  /// Key of its save.
  final String id;

  bool get isDaily => day != null;
}

/// One gallery page: all pictures of a grid size.
class Pack {
  Pack(this.size, this.name, this.opensAfter)
    : pictures = [
        for (final p in curatedPictures)
          if (p.size == size) p,
      ];

  final int size;
  final String name;

  /// Pictures to solve in the pack before this one.
  final int opensAfter;
  final List<Picture> pictures;

  String get label => '$size×$size';
}

final packs = [
  Pack(5, 'Seedlings', 0),
  Pack(10, 'Garden', 6),
  Pack(15, 'Grand Blooms', 8),
];

Pack packOf(Picture p) => packs.firstWhere((k) => k.size == p.size);

/// Game progress and settings, saved on the device.
class Progress {
  Progress._(this._prefs) {
    _solved = _readMap(_kSolved);
    _days = {
      for (final e in _readMap(_kDays).entries) ?int.tryParse(e.key): e.value,
    };
  }
  static late Progress instance;

  /// Today's date; replaced in tests.
  static DateTime Function() clock = DateTime.now;

  static Future<void> load() async {
    instance = Progress._(await SharedPreferences.getInstance());
  }

  final SharedPreferences _prefs;
  late final Map<String, int> _solved;
  late final Map<int, int> _days;

  static const _kSound = 'sound';
  static const _kVibration = 'vibration';
  static const _kAutoCross = 'autoCross';
  static const _kSeenHelp = 'seenHelp';
  static const _kHints = 'hints';
  static const _kSolved = 'solved';
  static const _kDays = 'days';
  static const _kLast = 'last';
  static const _save = 'save.';

  /// Pictures open at the same time in a pack, so nobody gets stuck.
  static const openAhead = 3;
  static const freeHints = 3;

  bool get sound => _prefs.getBool(_kSound) ?? true;
  set sound(bool v) => _prefs.setBool(_kSound, v);

  bool get vibration => _prefs.getBool(_kVibration) ?? true;
  set vibration(bool v) => _prefs.setBool(_kVibration, v);

  bool get autoCross => _prefs.getBool(_kAutoCross) ?? true;
  set autoCross(bool v) => _prefs.setBool(_kAutoCross, v);

  bool get seenHelp => _prefs.getBool(_kSeenHelp) ?? false;
  set seenHelp(bool v) => _prefs.setBool(_kSeenHelp, v);

  int get hints => _prefs.getInt(_kHints) ?? freeHints;
  set hints(int v) => _prefs.setInt(_kHints, v < 0 ? 0 : v);

  /// A saved JSON object of whole numbers; anything damaged is dropped.
  Map<String, int> _readMap(String key) {
    try {
      final json = jsonDecode(_prefs.getString(key) ?? '{}');
      return {
        if (json is Map)
          for (final e in json.entries)
            if (e.value case final int v) '${e.key}': v,
      };
    } catch (_) {
      return {};
    }
  }

  // --------------------------------------------------------------- solved

  /// Best stars (1-3) of a gallery picture, 0 = not solved yet.
  int stars(Picture p) => _solved[p.name] ?? 0;
  bool isSolved(Picture p) => stars(p) > 0;
  int solvedIn(Pack k) => k.pictures.where(isSolved).length;

  int dayStars(DateTime day) => _days[dayNumber(day)] ?? 0;
  int get daysSolved => _days.length;
  int streak(DateTime today) => dailyStreak(_days.keys.toSet(), today);

  bool puzzleSolved(Puzzle p) =>
      p.isDaily ? dayStars(p.day!) > 0 : isSolved(p.picture);

  bool isPackOpen(Pack k) => missingFor(k) == 0;

  /// Pictures still to solve before [k] opens.
  int missingFor(Pack k) {
    final i = packs.indexOf(k);
    if (i == 0) return 0;
    final missing = k.opensAfter - solvedIn(packs[i - 1]);
    return missing < 0 ? 0 : missing;
  }

  bool isOpen(Picture p) {
    final pack = packOf(p);
    return isSolved(p) ||
        (isPackOpen(pack) &&
            pack.pictures
                    .takeWhile((q) => q != p)
                    .where((q) => !isSolved(q))
                    .length <
                openAhead);
  }

  /// Stores a win and drops its save. The first time a Daily Picture is
  /// solved it also brings a free hint.
  void recordWin(Puzzle p, int stars) {
    if (p.isDaily) {
      final n = dayNumber(p.day!);
      if (!_days.containsKey(n)) hints++;
      if (stars > (_days[n] ?? 0)) _days[n] = stars;
      _prefs.setString(
        _kDays,
        jsonEncode({for (final e in _days.entries) '${e.key}': e.value}),
      );
    } else {
      final name = p.picture.name;
      if (stars > (_solved[name] ?? 0)) _solved[name] = stars;
      _prefs.setString(_kSolved, jsonEncode(_solved));
      _prefs.setString(_kLast, name);
    }
    clearSave(p);
  }

  // ---------------------------------------------------------------- saves

  void saveGame(Puzzle p, NonoGame game) {
    if (game.isUntouched) return clearSave(p);
    _prefs.setString('$_save${p.id}', jsonEncode(game.toJson()));
    if (!p.isDaily) _prefs.setString(_kLast, p.id);
  }

  void clearSave(Puzzle p) => _prefs.remove('$_save${p.id}');

  bool hasSave(Puzzle p) => _prefs.containsKey('$_save${p.id}');

  /// The unfinished game of [p], or null if there is none worth resuming.
  NonoGame? savedGame(Puzzle p) {
    try {
      final text = _prefs.getString('$_save${p.id}');
      if (text == null) return null;
      return NonoGame.fromJson(
        p.picture,
        jsonDecode(text),
        autoCross: autoCross,
      );
    } catch (_) {
      return null;
    }
  }

  /// Forgets unfinished Daily Pictures of other days: they cannot be opened
  /// any more.
  void dropOldDailySaves(DateTime today) {
    final keep = '${_save}day${dayNumber(today)}';
    for (final key in _prefs.getKeys().toList()) {
      if (key.startsWith('${_save}day') && key != keep) _prefs.remove(key);
    }
  }

  /// What PLAY opens: the unfinished picture, else the next one in the same
  /// pack, else any other open one. Null when everything is solved.
  Picture? nextPicture({Pack? from}) {
    final last = curatedPictures
        .where((p) => p.name == _prefs.getString(_kLast))
        .firstOrNull;
    if (from == null &&
        last != null &&
        isOpen(last) &&
        hasSave(Puzzle.gallery(last))) {
      return last;
    }
    final first = from ?? (last == null ? packs.first : packOf(last));
    for (final k in [first, ...packs]) {
      if (!isPackOpen(k)) continue;
      for (final p in k.pictures) {
        if (!isSolved(p)) return p;
      }
    }
    return null;
  }
}
