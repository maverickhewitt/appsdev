import 'package:crate_slide/game/level.dart';
import 'package:crate_slide/game/packs.dart';
import 'package:crate_slide/game/slide_game.dart';
import 'package:crate_slide/main.dart';
import 'package:crate_slide/screens/game_screen.dart';
import 'package:crate_slide/screens/levels_screen.dart';
import 'package:crate_slide/services/progress.dart';
import 'package:crate_slide/theme.dart';
import 'package:crate_slide/widgets/yard_painter.dart';
import 'package:crate_slide/widgets/yard_view.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mav_store_kit/mav_store_kit.dart';
import 'package:material_ui/material_ui.dart';
import 'package:shared_preferences/shared_preferences.dart';

const sizes = [Size(320, 568), Size(360, 640), Size(412, 915)];

Future<void> open(
  WidgetTester tester,
  Widget home, {
  Size size = const Size(360, 640),
  double textScale = 1,
}) async {
  // Real letter widths, or the overflow checks mean little.
  await tester.runAsync(loadAppFonts);
  tester.view.physicalSize = size * 2;
  tester.view.devicePixelRatio = 2;
  addTearDown(tester.view.reset);
  tester.platformDispatcher.textScaleFactorTestValue = textScale;
  addTearDown(tester.platformDispatcher.clearTextScaleFactorTestValue);
  await tester.pumpWidget(
    // The banner takes this much once it has loaded.
    Padding(
      padding: EdgeInsets.only(bottom: textScale > 1 ? 60 : 0),
      child: home is CrateSlideApp
          ? home
          : MaterialApp(theme: buildTheme(), home: home),
    ),
  );
  await tester.pumpAndSettle();
}

/// Drags [crate] with the finger until it is at [to].
Future<void> drag(
  WidgetTester tester,
  SlideGame mirror,
  int crate,
  int to,
) async {
  final box = tester.getRect(
    find
        .byWidgetPredicate((w) => w is CustomPaint && w.painter is YardPainter)
        .last,
  );
  final g = YardGeometry(box.width);
  final c = mirror.level.crates[crate];
  final from = mirror.positions[crate];
  final start =
      box.topLeft +
      g.cornerOf(c, from.toDouble()) +
      Offset(g.cell / 2, g.cell / 2);
  final way = (to - from) * g.cell;
  await tester.timedDragFrom(
    start,
    c.horizontal ? Offset(way, 3) : Offset(3, way),
    const Duration(milliseconds: 400),
  );
  mirror.slide(crate, to);
}

void main() {
  setUp(() async {
    SharedPreferences.setMockInitialValues({'seenHelp': true});
    await Progress.load();
  });

  for (final size in sizes) {
    for (final scale in [1.0, 1.3]) {
      testWidgets('all screens fit $size at text scale $scale', (tester) async {
        final p = Progress.instance;
        await open(tester, const CrateSlideApp(), size: size, textScale: scale);
        await tester.tap(find.byTooltip('How to play'));
        await tester.pumpAndSettle();
        expect(find.text('GOT IT'), findsOneWidget);
        await tester.tap(find.text('GOT IT'));
        await tester.pumpAndSettle();
        await tester.tap(find.text('ALL LEVELS'));
        await tester.pumpAndSettle();
        await tester.tap(find.text('Master'));
        await tester.pumpAndSettle();
        expect(find.textContaining('Earn 270'), findsOneWidget);
        await tester.tap(find.text('Beginner'));
        await tester.pumpAndSettle();
        await tester.tap(find.text('3'));
        await tester.pumpAndSettle();
        expect(find.byType(YardView), findsOneWidget);
        // Hints run out, then the video is offered.
        p.hints = 0;
        await tester.tap(find.byTooltip('Hint'));
        await tester.pumpAndSettle();
        await tester.tap(find.text('GET 3 HINTS'));
        await tester.pumpAndSettle();
        expect(p.hints, 0);
        expect(
          find.text('No video available. Try again soon.'),
          findsOneWidget,
        );
        expect(tester.takeException(), isNull);
      });
    }
  }

  testWidgets('dragging crates wins a level and goes on', (tester) async {
    for (final scale in [1.0, 1.3]) {
      const index = 12;
      final pack = packs[0];
      for (var i = 0; i < index; i++) {
        Progress.instance.recordWin(pack, i, pack.levels[i].par);
      }
      final game = SlideGame(pack.levels[index]);
      await tester.pumpWidget(const SizedBox());
      await open(
        tester,
        GameScreen(pack: pack, index: index),
        size: const Size(320, 568),
        textScale: scale,
      );
      while (!game.solved) {
        final h = game.hint()!;
        await drag(tester, game, h.crate, h.to);
        await tester.pump(const Duration(milliseconds: 30));
      }
      expect(Progress.instance.starsOf(pack, index), 3);
      expect(Progress.instance.savedGame(pack, index), isNull);
      await tester.pumpAndSettle();
      expect(find.text('PERFECT!'), findsWidgets);
      expect(tester.takeException(), isNull);
      await tester.tap(find.text('NEXT'));
      await tester.pumpAndSettle();
      expect(find.text('Beginner ${index + 2}'), findsWidgets);
      expect(find.text('Moves 0'), findsOneWidget);
    }
  });

  testWidgets('crates cannot be pulled through others', (tester) async {
    final pack = packs[0];
    final level = pack.levels[8];
    await open(tester, GameScreen(pack: pack, index: 8));
    final game = SlideGame(level);
    final (_, hi) = game.range(0);
    expect(hi, lessThan(exitColumn));
    await drag(tester, SlideGame(level), 0, 6);
    await tester.pumpAndSettle();
    final yard = tester.widget<YardView>(find.byType(YardView));
    expect(yard.game.positions[0], hi);
    expect(yard.game.solved, isFalse);
  });

  testWidgets('hint, undo, restart and resume', (tester) async {
    final pack = packs[0];
    const index = 60;
    const small = Size(320, 568);
    await open(
      tester,
      GameScreen(pack: pack, index: index),
      size: small,
      textScale: 1.3,
    );
    SlideGame game() => tester.widget<YardView>(find.byType(YardView)).game;
    final mirror = SlideGame(pack.levels[index]);

    await tester.tap(find.byTooltip('Hint'));
    await tester.pumpAndSettle();
    final hint = tester.widget<YardView>(find.byType(YardView)).hint!;
    expect(hint, mirror.hint());
    // The same arrow is not charged again.
    await tester.tap(find.byTooltip('Hint'));
    await tester.pumpAndSettle();
    expect(Progress.instance.hints, 2);

    await drag(tester, mirror, hint.crate, hint.to);
    await tester.pumpAndSettle();
    expect(find.text('Moves 1'), findsOneWidget);
    expect(tester.widget<YardView>(find.byType(YardView)).hint, isNull);
    await tester.tap(find.byTooltip('Undo'));
    await tester.pumpAndSettle();
    expect(find.text('Moves 0'), findsOneWidget);

    mirror.undo();
    for (var i = 0; i < 6; i++) {
      final h = mirror.hint()!;
      await drag(tester, mirror, h.crate, h.to);
      await tester.pumpAndSettle();
    }
    expect(game().moves, 6);

    // Kill the app: the yard comes back as it was left.
    await tester.pumpWidget(const SizedBox());
    await Progress.load();
    await open(
      tester,
      GameScreen(pack: pack, index: index),
      size: small,
      textScale: 1.3,
    );
    expect(game().positions, mirror.positions);
    expect(find.text('Moves 6'), findsOneWidget);

    await tester.tap(find.byTooltip('Restart'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('START OVER'));
    await tester.pumpAndSettle();
    expect(find.text('Moves 0'), findsOneWidget);
    expect(Progress.instance.savedGame(pack, index), isNull);
  });

  testWidgets('first run explains the game, then guides level 1', (
    tester,
  ) async {
    SharedPreferences.setMockInitialValues({});
    await Progress.load();
    await open(tester, const CrateSlideApp());
    await tester.tap(find.text('PLAY'));
    await tester.pumpAndSettle();
    expect(find.text('GOT IT'), findsOneWidget);
    await tester.tap(find.text('GOT IT'));
    await tester.pumpAndSettle();
    expect(Progress.instance.seenHelp, isTrue);
    final game = SlideGame(packs[0].levels[0]);
    while (!game.solved) {
      final h = tester.widget<YardView>(find.byType(YardView)).hint!;
      await drag(tester, game, h.crate, h.to);
      await tester.pump(const Duration(milliseconds: 50));
    }
    await tester.pumpAndSettle();
    expect(Progress.instance.hints, Progress.startHints);
    await tester.tap(find.text('LEVELS'));
    await tester.pumpAndSettle();
    expect(find.byType(LevelsScreen), findsOneWidget);
    expect(tester.takeException(), isNull);
  });
}
