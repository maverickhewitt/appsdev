// ignore_for_file: invalid_use_of_visible_for_testing_member
// Redraws every store picture and launcher icon from the real app widgets:
//   flutter test tool/store_test.dart
import 'dart:convert';
import 'dart:math';

import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:mav_store_kit/mav_store_kit.dart';
import 'package:mav_ui/mav_ui.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:spin_dare/game/decks.dart';
import 'package:spin_dare/game/party.dart';
import 'package:spin_dare/screens/bottle_screen.dart';
import 'package:spin_dare/screens/finger_screen.dart';
import 'package:spin_dare/screens/party_screen.dart';
import 'package:spin_dare/screens/wheel_screen.dart';
import 'package:spin_dare/services/progress.dart';
import 'package:spin_dare/theme.dart';
import 'package:spin_dare/widgets/art.dart';
import 'package:spin_dare/widgets/common.dart';

class _WheelEmblem extends CustomPainter {
  const _WheelEmblem();
  @override
  void paint(Canvas canvas, Size size) =>
      paintMiniWheel(canvas, size.width, slices: 6, rotation: pi / 6);
  @override
  bool shouldRepaint(_WheelEmblem old) => false;
}

Widget _app(Widget screen) => MaterialApp(
  debugShowCheckedModeBanner: false,
  theme: buildTheme(),
  home: screen,
);

/// Lets a spin run to its end plus [after] of the confetti.
Future<void> _spinOut(WidgetTester tester, {int after = 420}) async {
  bool spinning() => tester
      .widgetList<ChunkyButton>(find.byType(ChunkyButton))
      .any((b) => b.label == 'SPIN' && b.onPressed == null);
  await tester.pump();
  while (spinning()) {
    await tester.pump(const Duration(milliseconds: 25));
  }
  await tester.pump(const Duration(milliseconds: 20));
  await tester.pump(Duration(milliseconds: after));
}

void main() {
  const players = ['Mia', 'Leo', 'Ana', 'Sam', 'Zoe', 'Max', 'Ivy', 'Kai'];

  setUp(() async {
    SharedPreferences.setMockInitialValues({
      for (final h in HelpTopic.values) 'help_${h.name}': true,
      'players': players.take(6).toList(),
      'bottle_names': true,
      'wheel': 'eat',
    });
    await Progress.load();
  });

  testWidgets('icons', (tester) async {
    addTearDown(tester.view.reset);
    await writeIcons(
      tester,
      theme: buildTheme(),
      top: const Color(0xFFFB3F6C),
      bottom: const Color(0xFFBE123C),
      emblem: const CustomPaint(
        size: Size.square(100),
        painter: _WheelEmblem(),
      ),
    );
  });

  testWidgets('feature graphic', (tester) async {
    addTearDown(tester.view.reset);
    await writeFeatureGraphic(
      tester,
      theme: buildTheme(),
      child: const CarnivalBackground(
        child: Stack(
          children: [
            Positioned(
              left: 50,
              top: 38,
              child: CustomPaint(
                size: Size.square(424),
                painter: _WheelEmblem(),
              ),
            ),
            Positioned(
              left: 500,
              top: 58,
              width: 460,
              child: Column(
                children: [
                  FittedBox(
                    child: OutlinedText(
                      'SPIN\nDARE',
                      size: 118,
                      color: AppColors.sunshine,
                    ),
                  ),
                ],
              ),
            ),
            Positioned(
              left: 500,
              top: 356,
              width: 460,
              child: Center(
                child: OutlinedText('Party picks for every group', size: 32),
              ),
            ),
          ],
        ),
      ),
    );
  });

  testWidgets('screenshot 1: a wheel result', (tester) async {
    addTearDown(tester.view.reset);
    await writeScreenshot(
      tester,
      number: 1,
      theme: buildTheme(),
      title: 'SPIN TO DECIDE',
      subtitle: 'Make your own wheels with 2 to 24 slices',
      app: _app(WheelScreen(rng: Random(8))),
      drive: (t) async {
        await t.tap(find.text('SPIN'));
        await _spinOut(t);
      },
    );
  });

  testWidgets('screenshot 2: a dare', (tester) async {
    addTearDown(tester.view.reset);
    final party = Party(
      names: players.take(6).toList(),
      deckId: 'classic',
      rounds: 5,
    )..round = 2;
    party
      ..pick(0)
      ..choose(
        PromptKind.dare,
        decks.first.dares.firstWhere((d) => d.startsWith('Keep a straight')),
      );
    // Same path as reopening the app in the middle of a turn.
    final resumed = Party.fromJson(jsonDecode(jsonEncode(party)))!;
    await writeScreenshot(
      tester,
      number: 2,
      theme: buildTheme(),
      title: 'TRUTH OR DARE',
      subtitle: '${decks.length} decks, all clean and original',
      app: _app(PartyScreen(party: resumed)),
      drive: (t) async => t.pump(const Duration(milliseconds: 600)),
    );
  });

  testWidgets('screenshot 3: finger chooser', (tester) async {
    addTearDown(tester.view.reset);
    await writeScreenshot(
      tester,
      number: 3,
      theme: buildTheme(),
      title: 'WHO IS CHOSEN?',
      subtitle: 'Everyone holds one finger on the screen',
      app: _app(FingerScreen(rng: Random(5))),
      drive: (t) async {
        final pad = t.getRect(find.byKey(const ValueKey('pad')));
        const spots = [
          Offset(0.24, 0.17),
          Offset(0.73, 0.2),
          Offset(0.25, 0.72),
          Offset(0.5, 0.87),
          Offset(0.82, 0.74),
        ];
        for (final (i, s) in spots.indexed) {
          await t.startGesture(
            pad.topLeft + Offset(pad.width * s.dx, pad.height * s.dy),
            pointer: 10 + i,
          );
        }
        await t.pump();
        for (var i = 0; i < 38; i++) {
          await t.pump(const Duration(milliseconds: 100));
        }
      },
    );
  });

  testWidgets('screenshot 4: spin the bottle', (tester) async {
    addTearDown(tester.view.reset);
    await writeScreenshot(
      tester,
      number: 4,
      theme: buildTheme(),
      title: 'SPIN THE BOTTLE',
      subtitle: 'Sit in a circle or place names around it',
      app: _app(BottleScreen(rng: Random(12))),
      drive: (t) async {
        await t.tap(find.text('SPIN'));
        await _spinOut(t, after: 1150);
      },
    );
  });
}
