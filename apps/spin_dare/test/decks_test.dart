import 'dart:math';

import 'package:flutter_test/flutter_test.dart';
import 'package:spin_dare/game/decks.dart';

/// Word starts that must never appear in a prompt.
const banned = [
  // sexual or romantic
  'sex', 'kiss', 'naked', 'nude', 'strip', 'underwear', 'lingerie', 'crush',
  'flirt', 'romantic', 'girlfriend', 'boyfriend', 'virgin', 'hookup',
  'seduc', 'lap', 'massage', 'intimate', 'porn', 'erotic',
  // alcohol and drugs
  'alcohol', 'beer', 'wine', 'vodka', 'whisky', 'whiskey', 'drunk', 'drink',
  'cocktail', 'tequila', 'cigar', 'smok', 'vap', 'weed', 'drug', 'pill',
  'hangover', 'booze',
  // dangerous
  'knife', 'gun', 'climb', 'balcony', 'roof', 'lighter', 'burn', 'electric',
  'choke', 'breath-hold', 'traffic', 'outside', 'slap', 'punch', 'kick',
  'blindfold', 'swallow', 'spicy', 'needle', 'steal from',
  // humiliating
  'ugly', 'stupid', 'idiot', 'fat', 'loser', 'lick', 'toilet', 'pee', 'poop',
  'fart(?!h)', 'spit', 'worst person', 'hate',
  // privacy
  'password', 'phone', 'text message', 'messages', 'inbox', 'browser',
  'salary', 'secret about', 'address', 'contacts', 'bank', 'post on',
  'social media', 'gallery',
  // prank calls
  'prank', 'call someone', 'call a', 'dial',
  // beliefs and private life
  'religio', 'politic', 'vote for', 'weigh',
]; // Whole-prompt check, by word start.

String normal(String s) =>
    s.toLowerCase().replaceAll(RegExp(r'[^a-z0-9 ]'), '').trim();

void main() {
  final all = [
    for (final d in decks)
      for (final k in PromptKind.values) ...d.prompts(k),
  ];

  test('6 decks, 2 premium, at least 40 truths and 40 dares each', () {
    expect(decks, hasLength(6));
    expect(decks.where((d) => d.premium), hasLength(2));
    for (final d in decks) {
      expect(d.truths.length, greaterThanOrEqualTo(40), reason: d.id);
      expect(d.dares.length, greaterThanOrEqualTo(40), reason: d.id);
    }
    expect({for (final d in decks) d.id}, hasLength(6));
  });

  test('no prompt repeats, not even nearly', () {
    expect({for (final p in all) normal(p)}, hasLength(all.length));
    final words = [for (final p in all) normal(p).split(' ').toSet()];
    for (var i = 0; i < all.length; i++) {
      for (var j = i + 1; j < all.length; j++) {
        final same = words[i].intersection(words[j]).length;
        final either = words[i].union(words[j]).length;
        expect(same / either, lessThan(0.7), reason: '${all[i]} | ${all[j]}');
      }
    }
  });

  test('prompts are clean, short and well formed', () {
    for (final p in all) {
      for (final w in banned) {
        expect(
          RegExp('\\b$w', caseSensitive: false).hasMatch(p),
          isFalse,
          reason: '"$w" in: $p',
        );
      }
      expect(p.length, inInclusiveRange(6, 110), reason: p);
      expect(p, matches(RegExp(r'^[A-Z].*[.?!]"?$')), reason: p);
      // Only plain characters, so every letter is in the font.
      expect(p, matches(RegExp(r'^[ -~]+$')), reason: p);
    }
    for (final d in decks) {
      expect(
        d.dares.where((p) => RegExp(r'\b(eat|taste|chew)\b').hasMatch(p)),
        isEmpty,
      );
    }
  });

  test('nothing repeats until a pile is used up, even across saves', () {
    final rng = Random(4);
    var bag = PromptBag();
    for (final d in decks) {
      for (final k in PromptKind.values) {
        final n = d.prompts(k).length;
        for (var round = 0; round < 2; round++) {
          final seen = <String>{};
          for (var i = 0; i < n; i++) {
            expect(seen.add(bag.draw(d, k, rng)), isTrue);
            if (i == n ~/ 2) bag = PromptBag.fromJson(bag.toJson());
          }
          expect(bag.left(d, k), 0);
        }
      }
    }
  });

  test('a new pile never starts with the prompt just shown', () {
    for (var seed = 0; seed < 60; seed++) {
      final rng = Random(seed);
      final bag = PromptBag();
      late String last;
      for (var i = 0; i < 40; i++) {
        last = bag.draw(decks[0], PromptKind.dare, rng);
      }
      expect(bag.draw(decks[0], PromptKind.dare, rng), isNot(last));
    }
  });

  test('damaged prompt history is ignored', () {
    final bag = PromptBag.fromJson({
      'classic.truth': [0, 999, -1, 'x'],
      'nope': 3,
    });
    expect(bag.left(decks[0], PromptKind.truth), 39);
    expect(PromptBag.fromJson('bad').left(decks[0], PromptKind.dare), 40);
  });

  test('timed prompts are recognized', () {
    expect(secondsIn('Dance for 20 seconds.'), 20);
    expect(secondsIn('Dance.'), isNull);
    expect(decks[0].dares.where((d) => secondsIn(d) != null), isNotEmpty);
  });
}
