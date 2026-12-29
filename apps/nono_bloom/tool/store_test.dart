// ignore_for_file: invalid_use_of_visible_for_testing_member
// Redraws every store picture and launcher icon from the real app widgets:
//   flutter test tool/store_test.dart
import 'package:flutter_test/flutter_test.dart';
import 'package:mav_store_kit/mav_store_kit.dart';
import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';
import 'package:nono_bloom/game/nono_game.dart';
import 'package:nono_bloom/game/picture.dart';
import 'package:nono_bloom/game/pictures.dart';
import 'package:nono_bloom/game/solver.dart';
import 'package:nono_bloom/screens/gallery_screen.dart';
import 'package:nono_bloom/screens/game_screen.dart';
import 'package:nono_bloom/services/progress.dart';
import 'package:nono_bloom/theme.dart';
import 'package:nono_bloom/widgets/art.dart';
import 'package:shared_preferences/shared_preferences.dart';

Picture named(String name) => curatedPictures.firstWhere((p) => p.name == name);

Widget app(Widget home) => MaterialApp(
  debugShowCheckedModeBanner: false,
  theme: buildTheme(),
  home: home,
);

/// Solves every line in turn, as a player would, until [share] of the
/// picture is filled, and keeps the crosses proved on the way.
NonoGame played(Picture p, double share) {
  final g = NonoGame(p);
  final want = p.filledCount * share;
  var line = p.size ~/ 2;
  for (var guard = 0; guard < 400; guard++, line++) {
    final l = line % (p.size * 2);
    final proof = deduceLine(g.clueOfLine(l), [
      for (var i = 0; i < p.size; i++)
        switch (g.marks[g.cellOf(l, i)]) {
          Mark.filled => true,
          Mark.empty => null,
          _ => false,
        },
    ])!;
    for (var i = 0; i < p.size; i++) {
      if (proof[i] == null) continue;
      g.paint(g.cellOf(l, i), proof[i]! ? Brush.fill : Brush.cross);
    }
    if (g.marks.where((m) => m == Mark.filled).length >= want) break;
  }
  return g;
}

void main() {
  setUp(() async {
    SharedPreferences.setMockInitialValues({'seenHelp': true});
    await Progress.load();
    Progress.clock = () => DateTime(2027, 1, 20, 10);
  });

  testWidgets('icons', (tester) async {
    addTearDown(tester.view.reset);
    await writeIcons(
      tester,
      theme: buildTheme(),
      top: const Color(0xFF4CC36B),
      bottom: const Color(0xFF178A44),
      emblem: const LogoBloom(),
    );
  });

  testWidgets('feature graphic', (tester) async {
    addTearDown(tester.view.reset);
    Widget frame(String name, double side, double angle) => Transform.rotate(
      angle: angle,
      child: SizedBox.square(
        dimension: side,
        child: ArtFrame(painter: ArtPainter(named(name)), border: 9),
      ),
    );
    await writeFeatureGraphic(
      tester,
      theme: buildTheme(),
      child: GameBackground(
        child: Stack(
          children: [
            Positioned(left: 55, top: 48, child: frame('Lion', 205, -.07)),
            Positioned(left: 80, top: 268, child: frame('Rose', 178, .06)),
            Positioned(
              right: 55,
              top: 48,
              child: frame('Blue Butterfly', 205, .07),
            ),
            Positioned(
              right: 80,
              top: 268,
              child: frame('Strawberry', 178, -.06),
            ),
            const Align(
              child: SizedBox(
                width: 440,
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    SizedBox(height: 150, child: LogoBloom()),
                    SizedBox(height: 14),
                    OutlinedText('NONO', size: 92, color: Bloom.terracotta),
                    OutlinedText('BLOOM', size: 92, color: Bloom.terracotta),
                    SizedBox(height: 10),
                    Text(
                      'Solve the numbers, grow the picture',
                      style: TextStyle(
                        color: Bloom.ink,
                        fontSize: 25,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ],
        ),
      ),
    );
  });

  Future<void> shot(
    WidgetTester tester,
    int number,
    String title,
    String subtitle,
    Widget screen, [
    Future<void> Function(WidgetTester)? drive,
  ]) async {
    addTearDown(tester.view.reset);
    await writeScreenshot(
      tester,
      number: number,
      theme: _captions,
      title: title,
      subtitle: subtitle,
      app: app(screen),
      drive: drive,
    );
  }

  testWidgets('screenshot 1: a 10x10 in progress', (tester) async {
    final puzzle = Puzzle.gallery(named('Fox'));
    Progress.instance.saveGame(puzzle, played(puzzle.picture, .7));
    await shot(
      tester,
      1,
      'SOLVE BY LOGIC',
      'Numbers show which squares to fill',
      GameScreen(puzzle: puzzle),
    );
  });

  testWidgets('screenshot 2: the picture blooms', (tester) async {
    final puzzle = Puzzle.gallery(named('Blue Butterfly'));
    final game = NonoGame(puzzle.picture);
    while (game.marks.where((m) => m == Mark.filled).length <
        puzzle.picture.filledCount - 1) {
      game.hint();
    }
    Progress.instance.saveGame(puzzle, game);
    await shot(
      tester,
      2,
      'WATCH IT BLOOM',
      'Every puzzle turns into colorful art',
      GameScreen(puzzle: puzzle),
      (tester) async {
        await tester.tap(find.byTooltip('Reveal a square'));
        await tester.pumpAndSettle();
      },
    );
  });

  testWidgets('screenshot 3: gallery', (tester) async {
    final p = Progress.instance;
    for (final q in packs[0].pictures.take(12)) {
      p.recordWin(Puzzle.gallery(q), 3);
    }
    var i = 0;
    for (final q in packs[1].pictures) {
      if (i < 14) p.recordWin(Puzzle.gallery(q), i % 4 == 1 ? 2 : 3);
      i++;
    }
    await shot(
      tester,
      3,
      'FILL YOUR GALLERY',
      '108 pictures: 5×5, 10×10 and 15×15',
      const GalleryScreen(page: 1),
    );
  });

  testWidgets('screenshot 4: daily pictures', (tester) async {
    final p = Progress.instance;
    for (var d = 1; d < 20; d++) {
      if (d != 4 && d != 9) {
        p.recordWin(Puzzle.daily(DateTime(2027, 1, d)), 3);
      }
    }
    await shot(
      tester,
      4,
      'A NEW BLOOM EVERY DAY',
      'Grow your streak with the Daily Picture',
      const GalleryScreen(page: 3),
    );
  });
}

/// Darker green behind the white captions of the screenshots.
final _captions = buildGameTheme(
  appStyle.copyWith(
    backgroundTop: const Color(0xFF3FB765),
    backgroundBottom: const Color(0xFF14713A),
  ),
);
