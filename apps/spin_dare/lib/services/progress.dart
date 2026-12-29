import 'dart:convert';

import 'package:shared_preferences/shared_preferences.dart';

import '../game/decks.dart';
import '../game/party.dart';
import '../game/streak.dart';
import '../game/wheel.dart';
import '../game/wheel_themes.dart';

/// Saved wheels, party state, unlocks and settings, kept on the device.
class Progress {
  Progress._(this._prefs);
  static late Progress instance;

  static Future<void> load() async {
    instance = Progress._(await SharedPreferences.getInstance());
  }

  final SharedPreferences _prefs;

  static const _kSound = 'sound';
  static const _kVibration = 'vibration';

  bool get sound => _prefs.getBool(_kSound) ?? true;
  set sound(bool v) => _prefs.setBool(_kSound, v);

  bool get vibration => _prefs.getBool(_kVibration) ?? true;
  set vibration(bool v) => _prefs.setBool(_kVibration, v);

  /// Decoded JSON, or null when missing or damaged.
  Object? _json(String key) {
    try {
      return jsonDecode(_prefs.getString(key) ?? 'null');
    } catch (_) {
      return null;
    }
  }

  void _save(String key, Object? value) => value == null
      ? _prefs.remove(key)
      : _prefs.setString(key, jsonEncode(value));

  // ------------------------------------------------------------- First-run help

  bool helpSeen(String topic) => _prefs.getBool('help_$topic') ?? false;
  void markHelpSeen(String topic) => _prefs.setBool('help_$topic', true);

  // --------------------------------------------------------------------- Wheels

  List<Wheel> get savedWheels {
    final j = _json('wheels');
    return j is List ? j.map(Wheel.fromJson).nonNulls.toList() : [];
  }

  /// Adds or replaces a custom wheel and makes it the current one.
  void saveWheel(Wheel wheel) {
    final all = savedWheels;
    final i = all.indexWhere((w) => w.id == wheel.id);
    i < 0 ? all.add(wheel) : all[i] = wheel;
    _save('wheels', all);
    wheelId = wheel.id;
  }

  void deleteWheel(String id) =>
      _save('wheels', savedWheels.where((w) => w.id != id).toList());

  String? get wheelId => _prefs.getString('wheel');
  set wheelId(String? id) =>
      id == null ? _prefs.remove('wheel') : _prefs.setString('wheel', id);

  Wheel get currentWheel {
    final id = wheelId;
    for (final w in [...presetWheels, ...savedWheels]) {
      if (w.id == id) return w;
    }
    return presetWheels.first;
  }

  // -------------------------------------------------------------- Stars, unlocks

  Streak get streak => Streak(
    days: _prefs.getInt('streak_days') ?? 0,
    lastDay: _prefs.getInt('streak_last') ?? 0,
    stars: _prefs.getInt('stars') ?? 0,
  );

  /// Counts today's visit. Returns the stars earned by it (0 if already done).
  int visit(DateTime now) {
    final before = streak;
    final after = before.visit(now);
    _prefs.setInt('streak_days', after.days);
    _prefs.setInt('streak_last', after.lastDay);
    _prefs.setInt('stars', after.stars);
    return after.stars - before.stars;
  }

  static const themeCost = 5;
  static const deckCost = 7;

  // Gone when the app closes, on purpose.
  final Set<String> _session = {};

  Set<String> get _owned => (_prefs.getStringList('owned') ?? []).toSet();

  bool isUnlocked(String id) => _session.contains(id) || _owned.contains(id);

  void unlockForSession(String id) => _session.add(id);

  /// Trades streak stars for a permanent unlock.
  bool buy(String id, int cost) {
    if (_owned.contains(id) || streak.stars < cost) return false;
    _prefs.setInt('stars', streak.stars - cost);
    _prefs.setStringList('owned', [..._owned, id]);
    return true;
  }

  static String themeKey(WheelTheme t) => 'theme.${t.id}';
  static String deckKey(Deck d) => 'deck.${d.id}';

  bool themeOpen(WheelTheme t) => !t.premium || isUnlocked(themeKey(t));
  bool deckOpen(Deck d) => !d.premium || isUnlocked(deckKey(d));

  WheelTheme get theme {
    final t = wheelThemeById(_prefs.getString('theme'));
    return themeOpen(t) ? t : wheelThemes.first;
  }

  set theme(WheelTheme t) => _prefs.setString('theme', t.id);

  // ---------------------------------------------------------------------- Party

  List<String> get playerNames {
    final names = _prefs.getStringList('players') ?? const [];
    return names.length < minPlayers
        ? ['Player 1', 'Player 2']
        : names.take(maxPlayers).toList();
  }

  bool get hasPlayers => _prefs.containsKey('players');
  set playerNames(List<String> v) => _prefs.setStringList('players', v);

  Deck get deck {
    final d = deckById(_prefs.getString('deck'));
    return deckOpen(d) ? d : decks.first;
  }

  set deck(Deck d) => _prefs.setString('deck', d.id);

  int get rounds => _prefs.getInt('rounds') ?? 3;
  set rounds(int v) => _prefs.setInt('rounds', v);

  bool get fairTurns => _prefs.getBool('fair') ?? true;
  set fairTurns(bool v) => _prefs.setBool('fair', v);

  Party? get party => Party.fromJson(_json('party'));
  set party(Party? p) => _save('party', p);

  PromptBag get promptBag => PromptBag.fromJson(_json('prompts'));
  set promptBag(PromptBag b) => _save('prompts', b);

  // --------------------------------------------------------------- Group picks

  int get winners => (_prefs.getInt('winners') ?? 1).clamp(1, 4);
  set winners(int v) => _prefs.setInt('winners', v);

  bool get bottleNames => _prefs.getBool('bottle_names') ?? false;
  set bottleNames(bool v) => _prefs.setBool('bottle_names', v);
}
