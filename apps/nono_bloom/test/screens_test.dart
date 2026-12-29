import 'package:flutter_test/flutter_test.dart';
import 'package:mav_store_kit/mav_store_kit.dart';
import 'package:material_ui/material_ui.dart';
import 'package:nono_bloom/game/nono_game.dart';
import 'package:nono_bloom/screens/gallery_screen.dart';
import 'package:nono_bloom/screens/game_screen.dart';
import 'package:nono_bloom/screens/home_screen.dart';
import 'package:nono_bloom/screens/settings_screen.dart';
import 'package:nono_bloom/services/progress.dart';
import 'package:nono_bloom/theme.dart';
import 'package:nono_bloom/widgets/board.dart';
import 'package:shared_preferences/shared_preferences.dart';

const sizes = [Size(320, 568), Size(360, 640), Size(412, 915)];

Future<void> pump(
  WidgetTester tester,
  Widget home, {
  Size size = const Size(360, 640),
  double textScale = 1,
}) async {
  await tester.runAsync(loadAppFonts);
  tester.view.physicalSize = size;
  tester.view.devicePixelRatio = 1;
  addTearDown(tester.view.reset);
  await tester.pumpWidget(
    MaterialApp(
      key: UniqueKey(),
      theme: buildTheme(),
      builder: (context, child) => MediaQuery(
        data: MediaQuery.of(context)
            .copyWith(textScaler: TextScaler.linear(textScale)),
        // Room of the banner, which is empty in tests.
        child: Padding(
          padding: const EdgeInsets.only(bottom: 60),
          child: child,
        ),
      ),
      home: home,
    ),
  );
  await tester.pumpAndSettle();
}

Offset center(WidgetTester tester, NonoGame game, int cell) {
  final box = tester.getRect(find.byType(NonoBoard));
  final l = BoardLayout(box.size, game);
  final n = game.size;
  return box.topLeft +
      l.grid.topLeft +
      Offset((cell % n + .5) * l.cell, (cell ~/ n + .5) * l.cell);
}

GameScreenState state(WidgetTester tester) =>
    tester.state<GameScreenState>(find.byType(GameScreen));

/// Fills everything still missing, group by group, by dragging.
Future<void> solveByDragging(WidgetTester tester) async {
  final game = state(tester).game, n = game.size;
  for (var y = 0; y < n; y++) {
    var x = 0;
    while (x < n) {
      if (!game.picture.filled(y * n + x)) {
        x++;
        continue;
      }
      final from = x;
      while (x < n && game.picture.filled(y * n + x)) {
        x++;
      }
      final a = center(tester, game, y * n + from);
      final b = center(tester, game, y * n + x - 1);
      final finger = await tester.startGesture(a);
      // Wobbles down a row on the way: the stroke must stay in its row.
      if (x - from > 2) await finger.moveTo(Offset((a.dx + b.dx) / 2, a.dy));
      await finger.moveTo(b + const Offset(0, 3));
      await finger.up();
    }
  }
}

void main() {
  setUp(() async {
    SharedPreferences.setMockInitialValues({'seenHelp': true});
    await Progress.load();
    Progress.clock = () => DateTime(2027, 1, 2, 10); // a Saturday: 15x15
  });
  tearDown(() => Progress.clock = DateTime.now);

  testWidgets('every screen fits small phones with large text', (tester) async {
    final p = Progress.instance;
    for (final q in packs[0].pictures.take(7)) {
      p.recordWin(Puzzle.gallery(q), 2);
    }
    for (var d = 26; d < 32; d++) {
      p.recordWin(Puzzle.daily(DateTime(2026, 12, d)), 3);
    }
    for (final size in sizes) {
      for (final scale in [1.0, 1.3]) {
        Future<void> show(Widget w) async {
          await pump(tester, w, size: size, textScale: scale);
          expect(tester.takeException(), isNull, reason: '$w $size $scale');
        }

        await show(const HomeScreen());
        await tester.tap(find.byTooltip('How to play'));
        await tester.pumpAndSettle();
        expect(find.text('GOT IT'), findsOneWidget);
        expect(tester.takeException(), isNull, reason: 'help $size $scale');
        await show(const SettingsScreen());
        for (var page = 0; page < 4; page++) {
          await show(GalleryScreen(page: page));
        }
        await show(const GalleryScreen());
        await tester.tap(find.byKey(const ValueKey('tile Heart')));
        await tester.pumpAndSettle();
        expect(find.text('PLAY AGAIN'), findsOneWidget);
        expect(tester.takeException(), isNull, reason: 'view $size $scale');
        for (final pack in packs) {
          await show(GameScreen(puzzle: Puzzle.gallery(pack.pictures.last)));
        }
        // Out of hearts, then the result panel.
        await show(GameScreen(puzzle: Puzzle.daily(DateTime(2027, 1, 2))));
        for (var i = 0; i < 3; i++) {
          final g = state(tester).game;
          final wrong = [
            for (var c = 0; c < g.marks.length; c++)
              if (!g.picture.filled(c) && g.marks[c] == Mark.empty) c,
          ].first;
          await tester.tapAt(center(tester, g, wrong));
        }
        await tester.pumpAndSettle();
        expect(find.text('OUT OF HEARTS'), findsWidgets);
        expect(tester.takeException(), isNull, reason: 'fail $size $scale');
        await tester.tap(find.text('START OVER'));
        await tester.pumpAndSettle();
        final s = state(tester);
        while (!s.game.isWon) {
          s.revealCell();
        }
        await tester.pumpAndSettle();
        expect(find.text('NEXT'), findsOneWidget);
        expect(tester.takeException(), isNull, reason: 'result $size $scale');
      }
    }
  });

  testWidgets('squares stay big enough to touch at 15x15 on 360 px', (
    tester,
  ) async {
    for (final p in packs[2].pictures) {
      final l = BoardLayout(const Size(348, 420), NonoGame(p));
      expect(l.cell, greaterThanOrEqualTo(16), reason: p.name);
      expect(l.grid.right, lessThanOrEqualTo(348.1));
      expect(l.grid.bottom, lessThanOrEqualTo(420.1));
    }
  });

  testWidgets('first game shows help, then dragging solves it', (tester) async {
    Progress.instance.seenHelp = false;
    await pump(tester, const HomeScreen());
    await tester.tap(find.text('PLAY'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('GOT IT'));
    await tester.pumpAndSettle();
    final first = packs[0].pictures[0];
    await solveByDragging(tester);
    expect(state(tester).game.hearts, 3);
    expect(Progress.instance.stars(first), 3);
    await tester.pumpAndSettle();
    expect(find.text('No mistakes. Perfect bloom!'), findsOneWidget);
    // A double tap must not skip a picture.
    await tester.tap(find.text('NEXT'));
    await tester.tap(find.text('NEXT'), warnIfMissed: false);
    await tester.pumpAndSettle();
    expect(state(tester).game.picture, packs[0].pictures[1]);
    expect(find.text('5×5  #2'), findsOneWidget);
  });

  testWidgets('a 15x15 puzzle can be dragged to a win on a small phone', (
    tester,
  ) async {
    final puzzle = Puzzle.daily(DateTime(2027, 1, 2));
    await pump(tester, GameScreen(puzzle: puzzle), size: const Size(320, 568));
    await solveByDragging(tester);
    await tester.pumpAndSettle();
    expect(find.text('Daily streak: 1 day'), findsOneWidget);
    expect(Progress.instance.dayStars(DateTime(2027, 1, 2)), 3);
  });

  testWidgets('cross mode, axis lock, hold to aim, and resume', (tester) async {
    final puzzle = Puzzle.gallery(packs[0].pictures[0]); // Heart: .r.r. rprrr
    await pump(tester, GameScreen(puzzle: puzzle));
    await tester.tap(find.text('CROSS'));
    await tester.pump();
    var g = state(tester).game;
    await tester.tapAt(center(tester, g, 0));
    expect(g.marks[0], Mark.cross);
    await tester.tapAt(center(tester, g, 0));
    expect(g.marks[0], Mark.empty);
    await tester.tap(find.text('FILL'));
    await tester.pump();

    final finger = await tester.startGesture(center(tester, g, 0));
    await tester.pump(const Duration(milliseconds: 400));
    await finger.moveTo(center(tester, g, 7));
    await tester.pump();
    expect(g.marks[0], Mark.empty, reason: 'aiming paints nothing yet');
    await finger.up();
    expect(g.marks[7], Mark.filled);
    expect(g.hearts, 3);
    await tester.pumpAndSettle();

    await tester.tap(find.byTooltip('Reveal a square'));
    await tester.pumpAndSettle();
    expect(Progress.instance.hints, Progress.freeHints - 1);
    final marks = [...g.marks];
    await pump(tester, GameScreen(puzzle: puzzle));
    g = state(tester).game;
    expect(g.marks, marks);
  });

  testWidgets('three mistakes end the game until hearts come back', (
    tester,
  ) async {
    final puzzle = Puzzle.gallery(packs[0].pictures[0]);
    await pump(tester, GameScreen(puzzle: puzzle));
    final g = state(tester).game;
    // One stroke stops at its first mistake.
    final finger = await tester.startGesture(center(tester, g, 15));
    await finger.moveTo(center(tester, g, 19));
    await finger.up();
    expect(g.hearts, 2);
    expect(g.marks[16], Mark.empty);
    await tester.tapAt(center(tester, g, 0));
    await tester.tapAt(center(tester, g, 2));
    await tester.pumpAndSettle();
    expect(find.text('OUT OF HEARTS'), findsWidgets);
    // No ad in tests: the dialog comes back and nothing is lost.
    await tester.tap(find.text('GET 3 HEARTS'));
    await tester.pumpAndSettle();
    expect(find.text('No video available. Try again soon.'), findsOneWidget);
    expect(find.text('OUT OF HEARTS'), findsWidgets);
    // Reopened after an app kill, the choice is still there.
    await pump(tester, GameScreen(puzzle: puzzle));
    expect(find.text('OUT OF HEARTS'), findsWidgets);
    // What a finished video does.
    state(tester).restoreHearts();
    expect(state(tester).game.hearts, 3);
    expect(state(tester).game.marks[0], Mark.mistake);
    await pump(tester, GameScreen(puzzle: puzzle));
    expect(find.text('OUT OF HEARTS'), findsNothing);
    expect(state(tester).game.hearts, 3);
  });

  testWidgets('no hints and no video leaves the board alone', (tester) async {
    Progress.instance.hints = 0;
    final puzzle = Puzzle.gallery(packs[0].pictures[0]);
    await pump(tester, GameScreen(puzzle: puzzle));
    await tester.tap(find.byTooltip('Reveal a square'));
    await tester.pump();
    expect(find.text('No video available. Try again soon.'), findsOneWidget);
    expect(state(tester).game.isUntouched, isTrue);
    state(tester).revealCell();
    expect(state(tester).game.marks.where((m) => m == Mark.filled).length, 1);
    await tester.pumpAndSettle();
  });
}
