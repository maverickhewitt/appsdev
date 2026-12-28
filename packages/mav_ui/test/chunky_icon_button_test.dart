import 'package:flutter/rendering.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';

/// Text widths snap to small fractions of a pixel.
const _epsilon = 0.05;

void main() {
  for (final size in [44.0, 52.0, 62.0]) {
    testWidgets('the icon is centred at size $size', (tester) async {
      await tester.pumpWidget(
        MaterialApp(
          theme: buildGameTheme(const GameStyle()),
          home: Center(
            child: ChunkyIconButton(
              icon: Icons.close,
              size: size,
              onPressed: () {},
            ),
          ),
        ),
      );

      // The icon's glyph is a one-character paragraph.
      final glyph = tester.renderObject<RenderParagraph>(
        find.descendant(of: find.byType(Icon), matching: find.byType(RichText)),
      );
      final iconSize = size * 0.55;
      expect(glyph.size.width, moreOrLessEquals(iconSize, epsilon: _epsilon));

      // Where the glyph is painted, which can overflow a too narrow layout.
      final box = glyph
          .getBoxesForSelection(
            const TextSelection(baseOffset: 0, extentOffset: 1),
          )
          .single
          .toRect()
          .shift(glyph.localToGlobal(Offset.zero));
      final button = tester.getRect(find.byType(ChunkyIconButton));
      expect(box.width, moreOrLessEquals(iconSize, epsilon: _epsilon));
      expect(
        box.center.dx,
        moreOrLessEquals(button.center.dx, epsilon: _epsilon),
      );
      // The face is as high as [size]; the lip shows below it. Line heights
      // are rounded to whole pixels, so this can be half a pixel out.
      expect(
        box.center.dy,
        moreOrLessEquals(button.top + size / 2, epsilon: 0.5),
      );
    });
  }
}
