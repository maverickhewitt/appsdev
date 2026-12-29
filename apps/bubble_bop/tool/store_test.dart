// ignore_for_file: invalid_use_of_visible_for_testing_member
// Redraws every store picture and launcher icon from the real app widgets:
//   flutter test tool/store_test.dart
import 'dart:convert';
import 'dart:math' as math;

import 'package:bubble_bop/game/bot.dart';
import 'package:bubble_bop/game/bubble_game.dart';
import 'package:bubble_bop/game/flight.dart';
import 'package:bubble_bop/game/levels.dart';
import 'package:bubble_bop/main.dart';
import 'package:bubble_bop/screens/game_screen.dart';
import 'package:bubble_bop/services/progress.dart';
import 'package:bubble_bop/theme.dart';
import 'package:bubble_bop/widgets/bubble_art.dart';
import 'package:bubble_bop/widgets/bubble_field.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mav_store_kit/mav_store_kit.dart';
import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';
import 'package:shared_preferences/shared_preferences.dart';

/// [count] cleared levels with a believable mix of stars.
String cleared(int count) =>
    [for (var i = 0; i < count; i++) i % 4 == 2 ? 2 : 3].join();

Future<void> seed(Map<String, Object> values) async {
  SharedPreferences.setMockInitialValues({'help_seen': true, ...values});
  await Progress.load();
}

String afterShots(BubbleGame game, int count) {
  final bot = Bot();
  for (var i = 0; i < count; i++) {
    game.land(bot.chooseShot(game)..finish());
  }
  return jsonEncode(game.toJson());
}

BubbleGame gameOf(WidgetTester tester) =>
    tester.state<GameScreenState>(find.byType(GameScreen)).game;

/// Holds a finger so that the launcher points along [angle].
Future<TestGesture> aim(WidgetTester tester, double angle) async {
  final box = tester.getRect(find.byType(BubbleField));
  final g = FieldGeometry(box.size);
  final finger = await tester.startGesture(
    box.topLeft +
        g.toPixels(
          Offset(
            Flight.launcherX + 10 * math.cos(angle),
            Flight.launcherY - 10 * math.sin(angle),
          ),
        ),
  );
  await tester.pump(const Duration(milliseconds: 16));
  return finger;
}

Future<void> frames(WidgetTester tester, int count) async {
  for (var i = 0; i < count; i++) {
    await tester.pump(const Duration(milliseconds: 16));
  }
}

void main() {
  setUp(() => seed({}));

  testWidgets('icons', (tester) async {
    addTearDown(tester.view.reset);
    await writeIcons(
      tester,
      theme: buildTheme(),
      top: const Color(0xFF7DE8F8),
      bottom: const Color(0xFF12A9CC),
      emblem: const CustomPaint(painter: _Emblem()),
    );
  });

  testWidgets('feature graphic', (tester) async {
    addTearDown(tester.view.reset);
    await writeFeatureGraphic(
      tester,
      theme: buildTheme(),
      child: const GameBackground(child: _Feature()),
    );
  });

  Future<void> shot(
    WidgetTester tester,
    int number,
    String title,
    String subtitle,
    Map<String, Object> saved,
    Future<void> Function() drive,
  ) async {
    addTearDown(tester.view.reset);
    await seed(saved);
    await writeScreenshot(
      tester,
      number: number,
      theme: buildTheme(),
      title: title,
      subtitle: subtitle,
      app: const BubbleBopApp(),
      drive: (_) => drive(),
    );
  }

  testWidgets('screenshot 1: aiming off the wall in a star level', (t) async {
    await shot(
      t,
      1,
      'AIM, BOUNCE, POP!',
      'The dotted line shows every ricochet',
      {
        'level_stars': cleared(48),
        'level_game': afterShots(BubbleGame.level(48, levels[48]), 3),
      },
      () async {
        await t.tap(find.text('LEVEL 49'));
        await t.pumpAndSettle();
        // The bank shot that pops most.
        final game = gameOf(t);
        var best = 0.5;
        var most = -1;
        for (var a = 0.4; a < 2.75; a += 0.02) {
          final f = game.aim(a)..finish();
          if (f.bounces != 1) continue;
          final grid = game.grid.copy()..cells[f.landing!] = game.current;
          final n = grid.cluster(f.landing!).length;
          if (n > most) {
            most = n;
            best = a;
          }
        }
        await aim(t, best);
      },
    );
  });

  testWidgets('screenshot 2: a big cascade', (t) async {
    // Look for the game position whose next shot drops the most.
    var bestDrop = 0;
    var bestLevel = 0;
    var bestSave = '';
    var bestStars = 0;
    for (var i = 20; i < 100; i++) {
      final game = BubbleGame.level(i, levels[i]);
      final bot = Bot();
      for (var s = 0; s < 14 && game.status == GameStatus.playing; s++) {
        final before = jsonEncode(game.toJson());
        final hit = game.land(bot.chooseShot(game)..finish());
        if (game.status == GameStatus.playing &&
            hit.dropped.length > bestDrop &&
            game.grid.bubbles > 25) {
          bestDrop = hit.dropped.length;
          bestLevel = i;
          bestSave = before;
          bestStars = hit.starsFreed;
        }
      }
    }
    printOnFailure('level $bestLevel drops $bestDrop, $bestStars stars');
    await shot(
      t,
      2,
      'DROP HUGE CASCADES',
      'Cut the bubbles that hold the rest',
      {'level_stars': cleared(bestLevel), 'level_game': bestSave},
      () async {
        await t.tap(find.text('LEVEL ${bestLevel + 1}'));
        await t.pumpAndSettle();
        // The bot may swap, which the picture then shows just the same.
        final shot = Bot().chooseShot(gameOf(t));
        final finger = await aim(t, shot.angle);
        await finger.up();
        while (gameOf(t).combo == 0 ||
            t.state<GameScreenState>(find.byType(GameScreen)).scene.flight !=
                null) {
          await frames(t, 1);
        }
        await frames(t, 25);
      },
    );
  });

  testWidgets('screenshot 3: level list', (t) async {
    await shot(
      t,
      3,
      '160 LEVELS TO CLEAR',
      'Win up to 3 stars in each one',
      {'level_stars': cleared(73)},
      () async {
        await t.tap(find.text('ALL LEVELS'));
        await t.pumpAndSettle();
        await t.drag(find.byType(CustomScrollView), const Offset(0, 190));
        await t.pumpAndSettle();
      },
    );
  });

  testWidgets('screenshot 4: endless mode with a fireball', (t) async {
    await shot(
      t,
      4,
      'PLAY ENDLESS MODE',
      'New rows keep coming down!',
      {
        'level_stars': cleared(24),
        'endless_best': 48250,
        'endless_game': afterShots(BubbleGame.endless(21), 34),
      },
      () async {
        await t.tap(find.text('ENDLESS'));
        await t.pumpAndSettle();
        await t.tap(find.byKey(const ValueKey('power-9')));
        await t.pumpAndSettle();
        await aim(t, 1.95);
      },
    );
  });
}

void _spark(Canvas canvas, Offset at, double r, Color color) {
  canvas.drawCircle(at, r + 1.6, Paint()..color = ink);
  canvas.drawCircle(at, r, Paint()..color = color);
}

class _Emblem extends CustomPainter {
  const _Emblem();

  @override
  void paint(Canvas canvas, Size size) {
    void drop(Offset at, double r) => canvas.drawCircle(
      at + const Offset(0, 4),
      r * 1.02,
      Paint()..color = ink,
    );
    const r = 25.0;
    const spots = [Offset(25.5, 28), Offset(74.5, 28), Offset(50, 70)];
    for (final s in spots) {
      drop(s, r);
    }
    BubbleArt.paint(canvas, spots[0], r, 3);
    BubbleArt.paint(canvas, spots[1], r, 5);
    BubbleArt.paint(canvas, spots[2], r, 1);
    _spark(canvas, const Offset(14, 66), 4.5, Colors.white);
    _spark(canvas, const Offset(87, 64), 5.5, bubbleColors[2]);
    _spark(canvas, const Offset(82, 82), 3, Colors.white);
    _spark(canvas, const Offset(18, 82), 3.2, bubbleColors[5]);
  }

  @override
  bool shouldRepaint(_Emblem old) => false;
}

class _Feature extends StatelessWidget {
  const _Feature();

  @override
  Widget build(BuildContext context) => const Stack(
    fit: StackFit.expand,
    children: [
      CustomPaint(painter: _FeatureArt()),
      Positioned(
        left: 70,
        top: 56,
        bottom: 50,
        width: 480,
        child: FittedBox(
          child: Column(
            children: [
              OutlinedText('BUBBLE', size: 104, color: Color(0xFFFFE27A)),
              SizedBox(height: 4),
              OutlinedText('BOP', size: 120, color: Color(0xFFFF7DBB)),
              SizedBox(height: 10),
              OutlinedText('Aim, match and pop!', size: 40),
            ],
          ),
        ),
      ),
    ],
  );
}

class _FeatureArt extends CustomPainter {
  const _FeatureArt();

  @override
  void paint(Canvas canvas, Size size) {
    // Bubbles hanging on the right, with a shot on its way.
    const r = 34.0;
    const rows = ['115522', '15*332', '.5533', '..3.66', '...6'];
    for (var y = 0; y < rows.length; y++) {
      for (var x = 0; x < rows[y].length; x++) {
        final c = rows[y][x];
        if (c == '.') continue;
        BubbleArt.paint(
          canvas,
          Offset(620 + x * 2 * r + (y.isOdd ? r : 0), 26 + y * r * 1.732),
          r,
          c == '*' ? 7 : int.parse(c),
        );
      }
    }
    for (var i = 0; i < 7; i++) {
      final at = Offset.lerp(
        const Offset(702, 440),
        const Offset(723, 190),
        i / 7,
      )!;
      _spark(canvas, at, 5, bubbleColors[2]);
    }
    BubbleArt.paint(canvas, const Offset(702, 440), 44, 3);
    BubbleArt.paint(canvas, const Offset(860, 400), 34, 2);
    BubbleArt.paint(canvas, const Offset(940, 330), 26, 4);
    const sparks = [
      (Offset(800, 340), 7.0, 0),
      (Offset(905, 445), 6.0, 5),
      (Offset(780, 440), 5.0, 1),
      (Offset(975, 420), 8.0, 4),
      (Offset(610, 300), 6.0, 3),
    ];
    for (final (at, size, color) in sparks) {
      _spark(canvas, at, size, bubbleColors[color]);
    }
  }

  @override
  bool shouldRepaint(_FeatureArt old) => false;
}
