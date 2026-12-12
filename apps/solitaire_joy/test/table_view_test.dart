import 'dart:math';

import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:solitaire_joy/game/klondike.dart';
import 'package:solitaire_joy/game/table_view.dart';
import 'package:solitaire_joy/theme.dart';

void main() {
  testWidgets('tapping the deck draws a card', (tester) async {
    final g = Klondike(draw3: false)..deal(Random(3));
    var changes = 0;
    await tester.pumpWidget(
      MaterialApp(
        theme: buildTheme(),
        home: Scaffold(
          body: SizedBox(
            width: 400,
            height: 700,
            child: TableView(
              game: g,
              backColor: cardBackColor,
              onChanged: () => changes++,
              onInvalid: () {},
            ),
          ),
        ),
      ),
    );
    await tester.pump(const Duration(milliseconds: 100));
    // Stock is the top-left slot.
    await tester.tapAt(const Offset(30, 40));
    await tester.pump(const Duration(milliseconds: 500));
    expect(g.waste.length, 1);
    expect(g.stock.length, 23);
    expect(changes, 1);
  });
}
