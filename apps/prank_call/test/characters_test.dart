import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:prank_call/characters/character.dart';
import 'package:prank_call/characters/face.dart';

void main() {
  test('character data is well-formed', () {
    final ids = characters.map((c) => c.id).toSet();
    expect(ids.length, characters.length, reason: 'ids must be unique');
    expect(characters.where((c) => !c.premium).length, greaterThanOrEqualTo(4));
    for (final c in characters) {
      expect(c.lines.length, greaterThanOrEqualTo(4), reason: c.id);
      expect(c.pitch, inInclusiveRange(0.5, 2.0), reason: c.id);
      expect(c.rate, inInclusiveRange(0.1, 1.0), reason: c.id);
    }
  });

  testWidgets('every character face paints in every state', (tester) async {
    for (final c in characters) {
      for (final (speaking, scare) in [
        (false, 0.0),
        (true, 0.0),
        (true, 0.7),
      ]) {
        await tester.pumpWidget(
          Directionality(
            textDirection: TextDirection.ltr,
            child: SizedBox(
              width: 300,
              height: 400,
              child: CharacterFace(
                look: c.look,
                speaking: speaking,
                scare: scare,
                animate: false,
              ),
            ),
          ),
        );
        expect(tester.takeException(), isNull, reason: c.id);
      }
    }
  });
}
