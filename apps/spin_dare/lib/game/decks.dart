import 'dart:math';

import 'decks/classic.dart';
import 'decks/cozy.dart';
import 'decks/friends.dart';
import 'decks/funny.dart';
import 'decks/icebreakers.dart';
import 'decks/showtime.dart';

enum PromptKind { truth, dare }

/// A set of original, clean prompts.
class Deck {
  const Deck(
    this.id,
    this.name,
    this.blurb, {
    required this.truths,
    required this.dares,
    this.premium = false,
  });

  final String id;
  final String name;
  final String blurb;
  final List<String> truths;
  final List<String> dares;
  final bool premium;

  List<String> prompts(PromptKind kind) =>
      kind == PromptKind.truth ? truths : dares;

  int get size => truths.length + dares.length;
}

const decks = [
  Deck(
    'classic',
    'Classic Fun',
    'A bit of everything',
    truths: classicTruths,
    dares: classicDares,
  ),
  Deck(
    'friends',
    'Friends',
    'For people who know each other',
    truths: friendsTruths,
    dares: friendsDares,
  ),
  Deck(
    'funny',
    'Funny',
    'Silly questions and acts',
    truths: funnyTruths,
    dares: funnyDares,
  ),
  Deck(
    'icebreakers',
    'Icebreakers',
    'Get to know new people',
    truths: icebreakerTruths,
    dares: icebreakerDares,
  ),
  Deck(
    'cozy',
    'Cozy Night',
    'Warm stories and memories',
    truths: cozyTruths,
    dares: cozyDares,
    premium: true,
  ),
  Deck(
    'showtime',
    'Showtime',
    'Act, sing and perform',
    truths: showtimeTruths,
    dares: showtimeDares,
    premium: true,
  ),
];

Deck deckById(String? id) =>
    decks.firstWhere((d) => d.id == id, orElse: () => decks.first);

/// "Do X for 20 seconds" gets a timer button.
int? secondsIn(String prompt) {
  final m = RegExp(r'(\d+) seconds').firstMatch(prompt);
  return m == null ? null : int.parse(m.group(1)!);
}

/// Remembers which prompts were used, so none repeats until its pile is empty.
class PromptBag {
  PromptBag([Map<String, Set<int>>? used]) : _used = used ?? {};

  final Map<String, Set<int>> _used;

  static String _key(Deck d, PromptKind k) => '${d.id}.${k.name}';

  int left(Deck deck, PromptKind kind) =>
      deck.prompts(kind).length - (_used[_key(deck, kind)]?.length ?? 0);

  String draw(Deck deck, PromptKind kind, Random rng) {
    final all = deck.prompts(kind);
    final used = _used.putIfAbsent(_key(deck, kind), () => {});
    int? last;
    if (used.length >= all.length) {
      last = used.last; // Sets keep insertion order.
      used.clear();
    }
    final free = [
      for (var i = 0; i < all.length; i++)
        if (!used.contains(i) && i != last) i,
    ];
    final pick = free[rng.nextInt(free.length)];
    used.add(pick);
    return all[pick];
  }

  Map<String, Object?> toJson() => {
    for (final e in _used.entries) e.key: e.value.toList(),
  };

  /// Ignores anything that does not fit the current decks.
  factory PromptBag.fromJson(Object? json) {
    final used = <String, Set<int>>{};
    if (json is Map) {
      for (final d in decks) {
        for (final k in PromptKind.values) {
          final list = json[_key(d, k)];
          if (list is! List) continue;
          used[_key(d, k)] = {
            for (final i in list)
              if (i is int && i >= 0 && i < d.prompts(k).length) i,
          };
        }
      }
    }
    return PromptBag(used);
  }
}
