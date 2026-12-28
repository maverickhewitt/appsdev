import 'dart:convert';
import 'dart:math';

import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:spin_dare/game/decks.dart';
import 'package:spin_dare/game/finger_chooser.dart';
import 'package:spin_dare/game/party.dart';
import 'package:spin_dare/game/streak.dart';
import 'package:spin_dare/game/wheel.dart';
import 'package:spin_dare/game/wheel_themes.dart';
import 'package:spin_dare/services/progress.dart';

Duration ms(int v) => Duration(milliseconds: v);

void turn(Party p, int player, PromptKind kind, {bool done = true}) {
  p
    ..pick(player)
    ..choose(kind, 'x')
    ..finishTurn(done: done);
}

void main() {
  group('party', () {
    test('scores, rounds and ranking', () {
      final p = Party(names: ['A', 'B', 'C'], deckId: 'funny', rounds: 2);
      turn(p, 1, PromptKind.dare);
      expect(p.onWheel, [0, 2]);
      p.pick(1); // Already had a turn.
      expect(p.stage, PartyStage.pick);
      turn(p, 0, PromptKind.truth);
      expect(p.onWheel, [2]);
      turn(p, 2, PromptKind.dare, done: false);
      expect(p.stage, PartyStage.roundEnd);
      expect([for (final x in p.ranking) x.name], ['B', 'A', 'C']);
      expect(p.players[2].skips, 1);
      p.nextRound();
      expect(p.round, 2);
      expect(p.onWheel, [0, 1, 2]);
      turn(p, 0, PromptKind.truth);
      turn(p, 1, PromptKind.truth, done: false);
      turn(p, 2, PromptKind.truth);
      expect(p.stage, PartyStage.gameEnd);
      expect([for (final x in p.leaders) x.name], ['A', 'B']);
    });

    test('a turn can only be finished once', () {
      final p = Party(names: ['A', 'B'], deckId: 'funny');
      turn(p, 0, PromptKind.dare);
      p.finishTurn(done: true);
      expect(p.players[0].points, 2);
      expect(p.turnsThisRound, 1);
    });

    test('anyone mode keeps everybody on the wheel; endless never ends', () {
      final p = Party(
        names: ['A', 'B'],
        deckId: 'classic',
        rounds: 0,
        fairTurns: false,
      );
      for (var r = 0; r < 30; r++) {
        turn(p, 0, PromptKind.truth);
        expect(p.onWheel, [0, 1]);
        turn(p, 0, PromptKind.truth);
        expect(p.stage, PartyStage.roundEnd);
        p.nextRound();
      }
    });

    test('resumes in every stage', () {
      Party copy(Party p) => Party.fromJson(jsonDecode(jsonEncode(p)))!;
      var p = Party(names: ['A', 'B', 'C'], deckId: 'cozy', rounds: 3);
      turn(p, 0, PromptKind.dare);
      p = copy(p);
      expect(p.onWheel, [1, 2]);
      expect(p.players[0].points, 2);
      p.pick(2);
      p = copy(p);
      expect(p.stage, PartyStage.choose);
      expect(p.current, 2);
      p.choose(PromptKind.truth, 'Why?');
      p = copy(p);
      expect(p.stage, PartyStage.card);
      expect(p.prompt, 'Why?');
      p.finishTurn(done: true);
      turn(p, 1, PromptKind.truth);
      p = copy(p);
      expect(p.stage, PartyStage.roundEnd);
      p.nextRound();
      expect(copy(p).round, 2);
    });

    test('damaged parties do not crash', () {
      for (final bad in [
        null,
        3,
        {},
        {'players': []},
        {
          'players': [
            {'n': 'A'},
          ],
        },
      ]) {
        expect(Party.fromJson(bad), isNull);
      }
      final p = Party.fromJson({
        'players': [
          {'n': 'A', 'p': 'x'},
          {'n': 'B'},
        ],
        'gone': [7, 'a', 1],
        'stage': 'card',
        'current': 9,
        'deck': 'zzz',
      })!;
      expect(p.stage, PartyStage.pick);
      expect(p.onWheel, [0]);
      expect(p.deckId, 'classic');
    });

    test('names are tidied and unique', () {
      expect(tidyNames(['  Mia ', '', 'mia', 'A' * 40]), [
        'Mia',
        'Player 2',
        'mia 2',
        'A' * maxPlayerName,
      ]);
    });
  });

  group('finger chooser', () {
    test('counts down only with enough fingers', () {
      final c = FingerChooser(rng: Random(1));
      c.down(1, 0, 0, ms(0));
      expect(c.phase, ChooserPhase.waiting);
      expect(c.tick(ms(9000)), isFalse);
      c.down(2, 5, 5, ms(9000));
      expect(c.phase, ChooserPhase.countdown);
      expect(c.secondsLeft(ms(9000)), 3);
      expect(c.secondsLeft(ms(11500)), 1);
    });

    test('restarts when a finger joins or leaves', () {
      final c = FingerChooser(rng: Random(1));
      for (var i = 0; i < 3; i++) {
        c.down(i, 0, 0, ms(0));
      }
      c.down(3, 0, 0, ms(2900));
      expect(c.tick(ms(3000)), isFalse);
      c.up(3, ms(5800));
      expect(c.tick(ms(5900)), isFalse);
      expect(c.tick(ms(8799)), isFalse);
      expect(c.tick(ms(8800)), isTrue);
      expect(c.tick(ms(8900)), isFalse, reason: 'drawn once');
      expect(c.chosen, hasLength(1));
    });

    test('moving does not restart', () {
      final c = FingerChooser(rng: Random(1))
        ..down(1, 0, 0, ms(0))
        ..down(2, 0, 0, ms(0))
        ..move(1, 40, 50);
      expect(c.fingers.first.x, 40);
      expect(c.tick(ms(3000)), isTrue);
    });

    test('picks 1 to 4 winners among 10 fingers, fairly', () {
      final rng = Random(5);
      for (var w = 1; w <= 4; w++) {
        final hits = List.filled(10, 0);
        for (var g = 0; g < 1500; g++) {
          final c = FingerChooser(rng: rng, winners: w);
          for (var i = 0; i < 12; i++) {
            c.down(i, 0, 0, ms(0));
          }
          expect(c.fingers, hasLength(10));
          expect({for (final f in c.fingers) f.color}, hasLength(10));
          c.tick(ms(3000));
          expect(c.chosen, hasLength(w));
          for (final id in c.chosen) {
            hits[id]++;
          }
        }
        final e = 1500 * w / 10;
        for (final h in hits) {
          expect(h, closeTo(e, 5 * sqrt(e)));
        }
      }
    });

    test('result stays until everyone let go, then a touch starts over', () {
      final c = FingerChooser(rng: Random(2))
        ..down(1, 0, 0, ms(0))
        ..down(2, 0, 0, ms(0))
        ..tick(ms(3000))
        ..up(1, ms(3100))
        ..down(3, 0, 0, ms(3200));
      expect(c.phase, ChooserPhase.result);
      expect(c.fingers, hasLength(2));
      c
        ..up(2, ms(3300))
        ..down(4, 0, 0, ms(3400));
      expect(c.phase, ChooserPhase.waiting);
      expect(c.fingers.single.id, 4);
      expect(c.chosen, isEmpty);
    });

    test('raising the winner count waits for more fingers', () {
      final c = FingerChooser()
        ..down(1, 0, 0, ms(0))
        ..down(2, 0, 0, ms(0))
        ..setWinners(2, ms(100));
      expect(c.phase, ChooserPhase.waiting);
      expect(c.tick(ms(5000)), isFalse);
    });
  });

  group('streak', () {
    test('1 star a day, 2 more every 7th, reset after a gap', () {
      var s = const Streak();
      for (var d = 1; d <= 14; d++) {
        s = s.visit(DateTime(2027, 1, d, 23, 59));
        s = s.visit(DateTime(2027, 1, d, 23, 59)); // Same day: nothing.
        expect(s.days, d);
      }
      expect(s.stars, 14 + 2 * Streak.weekBonus);
      s = s.visit(DateTime(2027, 1, 17));
      expect(s.days, 1);
      expect(s.stars, 19);
    });

    test('moving the clock back earns nothing and does not get stuck', () {
      var s = const Streak().visit(DateTime(2030, 5, 5));
      s = s.visit(DateTime(2027, 3, 1));
      expect(s.stars, 1);
      s = s.visit(DateTime(2027, 3, 2));
      expect(s.stars, 2);
    });
  });

  group('progress', () {
    Future<Progress> fresh([Map<String, Object> v = const {}]) async {
      SharedPreferences.setMockInitialValues(v);
      await Progress.load();
      return Progress.instance;
    }

    final neon = wheelThemeById('neon');

    test('video unlock lasts for the session only', () async {
      final p = await fresh();
      expect(p.themeOpen(neon), isFalse);
      p.unlockForSession(Progress.themeKey(neon));
      p.theme = neon;
      expect(p.theme.id, 'neon');
      await Progress.load(); // Restart.
      expect(Progress.instance.themeOpen(neon), isFalse);
      expect(Progress.instance.theme.id, 'carnival');
    });

    test('stars buy a permanent unlock exactly once', () async {
      final p = await fresh({'stars': Progress.deckCost + 1});
      final cozy = deckById('cozy');
      final key = Progress.deckKey(cozy);
      expect(p.buy(key, Progress.deckCost), isTrue);
      expect(p.buy(key, Progress.deckCost), isFalse);
      expect(p.streak.stars, 1);
      expect(p.buy('other', 5), isFalse);
      await Progress.load();
      expect(Progress.instance.deckOpen(cozy), isTrue);
    });

    test('daily visits', () async {
      final p = await fresh();
      expect(p.visit(DateTime(2027, 2, 1)), 1);
      expect(p.visit(DateTime(2027, 2, 1, 20)), 0);
      expect(p.visit(DateTime(2027, 2, 2)), 1);
      expect(p.streak.days, 2);
    });

    test('custom wheels are saved, replaced and deleted', () async {
      final p = await fresh();
      Wheel w(String name) =>
          Wheel(id: 'w1', name: name, slices: customStarter.slices);
      p.saveWheel(w('One'));
      p.saveWheel(w('Two'));
      expect(p.savedWheels.single.name, 'Two');
      expect(p.currentWheel.name, 'Two');
      p.deleteWheel('w1');
      expect(p.currentWheel.id, 'eat');
    });

    test('damaged saves fall back to defaults', () async {
      final p = await fresh({
        'wheels': '{bad',
        'party': '[1',
        'prompts': 'x',
        'winners': 77,
        'deck': 'zz',
        'theme': 'zz',
      });
      expect(p.savedWheels, isEmpty);
      expect(p.party, isNull);
      expect(p.promptBag.left(decks[0], PromptKind.truth), 40);
      expect(p.winners, 4);
      expect(p.deck.id, 'classic');
      expect(p.theme.id, 'carnival');
    });
  });
}
