// ignore_for_file: invalid_use_of_visible_for_testing_member
// Redraws every store picture and launcher icon from the real app widgets:
//   flutter test tool/store_test.dart
import 'package:crate_slide/game/packs.dart';
import 'package:crate_slide/game/slide_game.dart';
import 'package:crate_slide/screens/game_screen.dart';
import 'package:crate_slide/screens/levels_screen.dart';
import 'package:crate_slide/services/progress.dart';
import 'package:crate_slide/theme.dart';
import 'package:crate_slide/widgets/crate_painter.dart';
import 'package:crate_slide/widgets/warehouse_background.dart';
import 'package:crate_slide/widgets/yard_painter.dart';
import 'package:crate_slide/widgets/yard_preview.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mav_store_kit/mav_store_kit.dart';
import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';
import 'package:shared_preferences/shared_preferences.dart';

/// The golden crate between wooden ones; the pile runs on past the edges so
/// that every launcher shape is filled.
class _IconPainter extends CustomPainter {
  const _IconPainter();

  @override
  void paint(Canvas canvas, Size size) {
    const u = 54.0;
    canvas.drawRect(
      const Rect.fromLTRB(-80, -80, 180, 180),
      Paint()..color = YardColors.floor,
    );
    void crate(double x, double y, int length, int? look) {
      canvas
        ..save()
        ..translate(x, y);
      paintCrate(
        canvas,
        u: u,
        length: length,
        horizontal: true,
        look: look == null ? null : CrateLook.of(look, 1),
      );
      canvas.restore();
    }

    const top = 50 - u / 2;
    crate(50 - 3 * u, top - u, 3, 0);
    crate(50, top - u, 2, 1);
    crate(50 - 2 * u, top + u, 2, 6);
    crate(50, top + u, 3, 5);
    crate(50 - u, top, 2, null);
  }

  @override
  bool shouldRepaint(_IconPainter oldDelegate) => false;
}

SlideGame played(LevelPack pack, int index, int moves) {
  final game = SlideGame(pack.levels[index]);
  for (var i = 0; i < moves; i++) {
    final h = game.hint()!;
    game.slide(h.crate, h.to);
  }
  return game;
}

/// A player some way into the game.
void seedProgress() {
  final p = Progress.instance;
  p.seenHelp = true;
  for (final (pack, count) in [(packs[0], 70), (packs[1], 41), (packs[2], 9)]) {
    for (var i = 0; i < count; i++) {
      final l = pack.levels[i];
      p.recordWin(pack, i, i % 5 == 3 ? l.twoStarMoves : l.par);
    }
  }
}

void main() {
  setUp(() async {
    SharedPreferences.setMockInitialValues({});
    await Progress.load();
    seedProgress();
  });

  testWidgets('icons', (tester) async {
    addTearDown(tester.view.reset);
    await writeIcons(
      tester,
      theme: buildTheme(),
      top: YardColors.floor,
      bottom: YardColors.floor,
      emblem: const CustomPaint(painter: _IconPainter()),
    );
  });

  testWidgets('feature graphic', (tester) async {
    addTearDown(tester.view.reset);
    final game = played(packs[2], 12, 6);
    await writeFeatureGraphic(
      tester,
      theme: buildTheme(),
      child: WarehouseBackground(
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 48, vertical: 36),
          child: Row(
            children: [
              const Expanded(
                child: Column(
                  mainAxisAlignment: MainAxisAlignment.center,
                  children: [
                    FittedBox(
                      child: OutlinedText(
                        'CRATE\nSLIDE',
                        size: 128,
                        color: YardColors.gold,
                      ),
                    ),
                    SizedBox(height: 18),
                    FittedBox(
                      child: OutlinedText('Free the golden crate!', size: 40),
                    ),
                  ],
                ),
              ),
              const SizedBox(width: 44),
              YardPreview(
                level: game.level,
                positions: game.positions,
                seed: yardSeed(packs[2], 12),
              ),
            ],
          ),
        ),
      ),
    );
  });

  Widget app(Widget home) => MaterialApp(
    debugShowCheckedModeBanner: false,
    theme: buildTheme(),
    home: home,
  );

  testWidgets('screenshot 1', (tester) async {
    addTearDown(tester.view.reset);
    final pack = packs[1];
    Progress.instance.saveGame(pack, 41, played(pack, 41, 5).save());
    await writeScreenshot(
      tester,
      number: 1,
      theme: buildTheme(),
      title: 'FREE THE GOLDEN CRATE',
      subtitle: 'Slide the others out of its way',
      app: app(GameScreen(pack: pack, index: 41)),
    );
  });

  testWidgets('screenshot 2', (tester) async {
    addTearDown(tester.view.reset);
    final pack = packs[3];
    Progress.instance.saveGame(pack, 40, played(pack, 40, 11).save());
    await writeScreenshot(
      tester,
      number: 2,
      theme: buildTheme(),
      title: 'STUCK? GET A HINT',
      subtitle: 'It shows the best next move',
      app: app(GameScreen(pack: pack, index: 40)),
      drive: (tester) async {
        await tester.tap(find.byTooltip('Hint'));
        await tester.pump();
        await tester.pump(const Duration(milliseconds: 500));
      },
    );
  });

  testWidgets('screenshot 3', (tester) async {
    addTearDown(tester.view.reset);
    final pack = packs[2];
    final game = played(pack, 9, pack.levels[9].par - 1);
    Progress.instance.saveGame(pack, 9, game.save());
    await writeScreenshot(
      tester,
      number: 3,
      theme: buildTheme(),
      title: 'MATCH THE PAR',
      subtitle: 'Fewer moves, more stars',
      app: app(GameScreen(pack: pack, index: 9)),
      drive: (tester) async {
        final box = tester.getRect(
          find.byWidgetPredicate(
            (w) => w is CustomPaint && w.painter is YardPainter,
          ),
        );
        final g = YardGeometry(box.width);
        final h = game.hint()!;
        final from =
            box.topLeft +
            g.cornerOf(game.level.crates[0], game.positions[0].toDouble()) +
            Offset(g.cell / 2, g.cell / 2);
        await tester.dragFrom(
          from,
          Offset((h.to - game.positions[0]) * g.cell, 0),
        );
        await tester.pump();
        await tester.pump(const Duration(milliseconds: 640));
        await tester.pump();
        await tester.pump(const Duration(milliseconds: 300));
        await tester.pump(const Duration(milliseconds: 1200));
      },
    );
  });

  testWidgets('screenshot 4', (tester) async {
    addTearDown(tester.view.reset);
    await writeScreenshot(
      tester,
      number: 4,
      theme: buildTheme(),
      title: '280 LEVELS, 4 PACKS',
      subtitle: 'From first steps to true brain burners',
      app: app(LevelsScreen(pack: packs[1])),
    );
  });
}
