import 'dart:math';

import 'package:flutter_test/flutter_test.dart';
import 'package:solitaire_joy/game/klondike.dart';

int card(int suit, int rank) => suit * 13 + rank - 1;

void main() {
  test('deal', () {
    final k = Klondike(draw3: false)..deal(Random(1));
    for (var i = 0; i < 7; i++) {
      expect(k.tableau[i].length, i + 1);
      expect(k.faceUp[k.tableau[i].last], isTrue);
      expect(k.tableau[i].where((c) => k.faceUp[c]).length, 1);
    }
    expect(k.stock.length, 24);
    final all = {...k.stock, ...k.tableau.expand((t) => t)};
    expect(all.length, 52);
  });

  test('rules, moves, flips and undo', () {
    final k = Klondike(draw3: false);
    // Column 0: hidden 5♣, 7♠ face up. Column 1: 6♥ face up.
    k.tableau[0].addAll([card(3, 5), card(0, 7)]);
    k.tableau[1].add(card(1, 6));
    k.faceUp[card(0, 7)] = true;
    k.faceUp[card(1, 6)] = true;
    k.stock.addAll([card(2, 1)]);
    final m = ((PileKind.tableau, 1), 1, (PileKind.tableau, 0));
    expect(k.isLegal(m), isTrue);
    expect(
      k.isLegal(((PileKind.tableau, 0), 1, (PileKind.tableau, 1))),
      isFalse,
    );
    k.apply(m);
    expect(k.tableau[0].length, 3);
    // Lift the 7♠ + 6♥ run onto the empty column: only kings go there.
    expect(k.canLift((PileKind.tableau, 0), 2), isTrue);
    expect(
      k.isLegal(((PileKind.tableau, 0), 2, (PileKind.tableau, 1))),
      isFalse,
    );
    k.drawStock();
    expect(k.waste, [card(2, 1)]);
    expect(k.autoTarget(wastePile, 1), (PileKind.foundation, 0));
    k.apply((wastePile, 1, (PileKind.foundation, 0)));
    expect(k.foundations[0], [card(2, 1)]);
    k.undo();
    expect(k.waste, [card(2, 1)]);
    expect(k.foundations[0], isEmpty);
    // Recycling the waste.
    k.drawStock();
    expect(k.stock, [card(2, 1)]);
    expect(k.faceUp[card(2, 1)], isFalse);
  });

  test('moving a card off a hidden one flips it', () {
    final k = Klondike(draw3: false);
    k.tableau[0].addAll([card(3, 5), card(1, 1)]);
    k.faceUp[card(1, 1)] = true;
    k.apply(((PileKind.tableau, 0), 1, (PileKind.foundation, 2)));
    expect(k.faceUp[card(3, 5)], isTrue);
  });

  test('auto finish plays everything out', () {
    final k = Klondike(draw3: true);
    // Each column holds one suit, King at the bottom, all face up.
    for (var s = 0; s < 4; s++) {
      for (var r = 13; r >= 1; r--) {
        k.tableau[s].add(card(s, r));
        k.faceUp[card(s, r)] = true;
      }
    }
    expect(k.canAutoFinish, isTrue);
    var steps = 0;
    while (k.autoStep() != null) {
      steps++;
    }
    expect(steps, 52);
    expect(k.won, isTrue);
  });

  test('save/load round trip', () {
    final k = Klondike(draw3: true)..deal(Random(3));
    k.drawStock();
    k.seconds = 99;
    final back = Klondike.fromJson(k.toJson())!;
    expect(back.waste, k.waste);
    expect(back.tableau, k.tableau);
    expect(back.faceUp, k.faceUp);
    expect(back.seconds, 99);
    expect(back.draw3, isTrue);
    expect(Klondike.fromJson({'d3': true}), isNull);
  });

  test(
    'a hint-following bot wins some deals and never makes illegal moves',
    () {
      var wins = 0;
      for (var seed = 0; seed < 40; seed++) {
        final k = Klondike(draw3: false)..deal(Random(seed));
        var guard = 0;
        var stockCycles = 0;
        while (!k.won && guard++ < 1500) {
          if (k.canAutoFinish) {
            while (k.autoStep() != null) {}
            break;
          }
          final h = k.hint();
          if (h != null) {
            expect(k.apply(h), isTrue);
            stockCycles = 0;
          } else {
            if (!k.drawStock() || ++stockCycles > 60) break;
          }
        }
        if (k.won) wins++;
        final all = {
          ...k.stock,
          ...k.waste,
          ...k.foundations.expand((x) => x),
          ...k.tableau.expand((x) => x),
        };
        expect(all.length, 52);
      }
      // ignore: avoid_print
      print('bot won $wins/40');
      expect(wins, greaterThan(0));
    },
  );
}
