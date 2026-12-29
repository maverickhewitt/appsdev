import 'dart:convert';
import 'dart:math';

import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:mav_store_kit/mav_store_kit.dart';
import 'package:mav_ui/mav_ui.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:spin_dare/game/decks.dart';
import 'package:spin_dare/game/party.dart';
import 'package:spin_dare/game/wheel.dart';
import 'package:spin_dare/screens/bottle_screen.dart';
import 'package:spin_dare/screens/deck_screen.dart';
import 'package:spin_dare/screens/finger_screen.dart';
import 'package:spin_dare/screens/home_screen.dart';
import 'package:spin_dare/screens/party_screen.dart';
import 'package:spin_dare/screens/party_setup_screen.dart';
import 'package:spin_dare/screens/themes_screen.dart';
import 'package:spin_dare/screens/wheel_editor_screen.dart';
import 'package:spin_dare/screens/wheel_list_screen.dart';
import 'package:spin_dare/screens/wheel_screen.dart';
import 'package:spin_dare/services/progress.dart';
import 'package:spin_dare/theme.dart';
import 'package:spin_dare/widgets/common.dart';
import 'package:spin_dare/widgets/spin_wheel.dart';

const seenHelp = <String, Object>{
  'help_wheel': true,
  'help_party': true,
  'help_fingers': true,
  'help_bottle': true,
};

const longNames = [
  'Wilhelmina XIV', 'Bartholomew II', 'Maximiliana 3', 'Constantine 4', //
  'Mo', 'Al', 'Christopher 7', 'Alexandrina 8', 'Montgomery 9', 'Guinevere 10',
];

Future<void> show(
  WidgetTester tester,
  Widget screen, {
  Size size = const Size(360, 640),
  double scale = 1,
  Map<String, Object> prefs = seenHelp,
}) async {
  // Real letter widths: test boxes are much wider than Fredoka.
  await tester.runAsync(loadAppFonts);
  SharedPreferences.setMockInitialValues(prefs);
  await Progress.load();
  tester.view.physicalSize = size * 2;
  tester.view.devicePixelRatio = 2;
  tester.platformDispatcher.textScaleFactorTestValue = scale;
  addTearDown(tester.view.reset);
  addTearDown(tester.platformDispatcher.clearTextScaleFactorTestValue);
  await tester.pumpWidget(
    MaterialApp(theme: buildTheme(), home: const SizedBox()),
  );
  // Pushed, so back buttons and pops behave as in the app.
  tester
      .state<NavigatorState>(find.byType(Navigator))
      .push(MaterialPageRoute<void>(builder: (_) => screen));
  await tester.pumpAndSettle();
}

Future<void> reveal(WidgetTester tester, Finder f) async {
  await tester.scrollUntilVisible(f, 100);
  await tester.ensureVisible(f);
  await tester.pumpAndSettle();
}

Future<void> closeDialog(WidgetTester tester) async {
  await tester.tap(find.byType(ChunkyButton).last);
  await tester.pumpAndSettle();
}

void main() {
  for (final (size, scale) in [
    (const Size(320, 568), 1.3),
    (const Size(360, 640), 1.3),
    (const Size(412, 915), 1.0),
  ]) {
    final at = '${size.width.toInt()}x${size.height.toInt()} @$scale';
    Future<void> open(WidgetTester t, Widget w, [Map<String, Object>? prefs]) =>
        show(t, w, size: size, scale: scale, prefs: {...seenHelp, ...?prefs});

    testWidgets('home and streak dialog fit $at', (tester) async {
      await open(tester, HomeScreen(now: () => DateTime(2027, 1, 5)));
      expect(find.text('Spin the Bottle'), findsOneWidget);
      expect(Progress.instance.streak.stars, 1);
      await tester.tap(find.byIcon(Icons.star_rounded));
      await tester.pumpAndSettle();
      expect(tester.takeException(), isNull);
      await closeDialog(tester);
    });

    testWidgets('help dialogs fit $at', (tester) async {
      await open(tester, const HomeScreen());
      for (final h in HelpTopic.values) {
        showHelp(tester.element(find.byType(HomeScreen)), h);
        await tester.pumpAndSettle();
        expect(tester.takeException(), isNull, reason: h.name);
        await closeDialog(tester);
      }
    });

    testWidgets('lists, themes, decks and unlock dialog fit $at', (
      tester,
    ) async {
      await open(tester, const WheelListScreen());
      expect(tester.takeException(), isNull);
      await open(tester, const ThemesScreen());
      await reveal(tester, find.text('Royal Gold'));
      await tester.tap(find.text('Royal Gold'));
      await tester.pumpAndSettle();
      expect(find.text('Open for now'), findsOneWidget);
      expect(tester.takeException(), isNull);
      await closeDialog(tester);
      await open(tester, DeckScreen(current: decks.first));
      expect(tester.takeException(), isNull);
    });

    testWidgets('editor with 24 long slices fits $at', (tester) async {
      final wheel = Wheel(
        id: 'big',
        name: 'M' * maxWheelName,
        slices: [for (var i = 0; i < 24; i++) WheelSlice('Wide label $i ' * 3)],
      );
      await open(tester, WheelEditorScreen(wheel: wheel));
      await tester.tap(find.byKey(const ValueKey('color0')));
      await tester.pumpAndSettle();
      expect(tester.takeException(), isNull);
      await tester.tap(find.byKey(const ValueKey('swatch4')));
      await tester.pumpAndSettle();
      // Leaving with unsaved changes asks first.
      await tester.tap(find.byIcon(Icons.arrow_back_rounded));
      await tester.pumpAndSettle();
      expect(find.text('LEAVE EDITOR?'), findsWidgets);
      expect(tester.takeException(), isNull);
    });

    testWidgets('wheel spins to a result dialog that fits $at', (tester) async {
      final wheel = Wheel(
        id: 'big',
        name: 'W' * maxWheelName,
        slices: [
          for (var i = 0; i < 24; i++) WheelSlice('Everyone picks a place $i'),
        ],
      );
      await open(tester, WheelScreen(rng: Random(2)), {
        'wheels': jsonEncode([wheel]),
        'wheel': 'big',
      });
      await tester.tap(find.text('SPIN'));
      await tester.pumpAndSettle();
      expect(find.text('Remove it'), findsOneWidget);
      expect(tester.takeException(), isNull);
      await tester.tap(find.text('Remove it'));
      await tester.pumpAndSettle();
      expect(find.text('1 removed. Tap to restore'), findsOneWidget);
      expect(tester.takeException(), isNull);
    });

    testWidgets('party with 10 long names fits in every stage $at', (
      tester,
    ) async {
      final names = tidyNames(longNames);
      await open(tester, const PartySetupScreen(), {'players': names});
      expect(find.text('10 players, full!'), findsOneWidget);
      expect(tester.takeException(), isNull);
      for (final (kind, prompt) in [
        (PromptKind.truth, decks[4].truths.first),
        (
          PromptKind.dare,
          'Keep a straight face for 20 seconds while everyone tries to make '
              'you smile.',
        ),
      ]) {
        final p = Party(names: names, deckId: 'cozy', rounds: 10);
        await open(tester, PartyScreen(party: p));
        expect(tester.takeException(), isNull);
        p
          ..pick(0)
          ..choose(kind, prompt);
        await open(tester, PartyScreen(party: p));
        expect(find.text(prompt), findsOneWidget);
        await tester.tap(find.byIcon(Icons.leaderboard_rounded));
        await tester.pumpAndSettle();
        expect(tester.takeException(), isNull);
        await closeDialog(tester);
      }
    });

    testWidgets('chooser and bottle fit $at', (tester) async {
      await open(tester, const FingerScreen());
      expect(tester.takeException(), isNull);
      await open(tester, BottleScreen(rng: Random(1)));
      expect(tester.takeException(), isNull);
      await open(tester, BottleScreen(rng: Random(1)), {
        'players': longNames,
        'bottle_names': true,
      });
      final chips = [
        for (final n in longNames)
          tester.getRect(
            find.ancestor(
              of: find.text(n),
              matching: find.byType(AnimatedScale),
            ),
          ),
      ];
      for (var i = 0; i < chips.length; i++) {
        for (var j = i + 1; j < chips.length; j++) {
          expect(
            chips[i].overlaps(chips[j]),
            isFalse,
            reason: '${longNames[i]} covers ${longNames[j]}',
          );
        }
      }
      await tester.tap(find.text('SPIN'));
      await tester.pumpAndSettle();
      expect(tester.takeException(), isNull);
      final winner = tester
          .widgetList<OutlinedText>(find.byType(OutlinedText))
          .map((w) => w.text)
          .firstWhere((t) => t.endsWith('!'));
      expect(longNames, contains(winner.replaceAll('!', '')));
    });
  }

  testWidgets('first visit shows the how-to once', (tester) async {
    await show(tester, const WheelScreen(), prefs: {});
    expect(find.text('GOT IT'), findsOneWidget);
    await closeDialog(tester);
    expect(Progress.instance.helpSeen('wheel'), isTrue);
  });

  testWidgets('a flick spins the wheel, a slow turn does not', (tester) async {
    await show(tester, WheelScreen(rng: Random(3)));
    final rect = tester.getRect(find.byType(SpinWheel));
    final right = rect.center + Offset(rect.width * 0.35, -30);
    await tester.timedDragFrom(
      right,
      const Offset(0, 40),
      const Duration(seconds: 2),
    );
    await tester.pump();
    expect(find.text('Round and round...'), findsNothing);
    await tester.flingFrom(right, const Offset(0, 90), 1500);
    await tester.pump();
    expect(find.text('Round and round...'), findsOneWidget);
    // Double taps while it turns are ignored.
    await tester.tap(find.text('SPIN'));
    await tester.pumpAndSettle();
    expect(find.byIcon(Icons.emoji_events_rounded), findsOneWidget);
    await tester.tap(find.text('Done'));
    await tester.pumpAndSettle();
    expect(find.textContaining('Last result:'), findsOneWidget);
  });

  testWidgets('leaving mid-spin and mid-timer is safe', (tester) async {
    await show(tester, const WheelScreen());
    await tester.tap(find.text('SPIN'));
    await tester.pump(const Duration(seconds: 1));
    await tester.tap(find.byIcon(Icons.arrow_back_rounded));
    await tester.pumpAndSettle();
    expect(find.byType(WheelScreen), findsNothing);
    expect(tester.takeException(), isNull);
  });

  testWidgets('make, reorder, save and spin a custom wheel', (tester) async {
    await show(tester, const WheelScreen());
    await tester.tap(find.text('What to Eat'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Custom wheel'));
    await tester.pumpAndSettle();
    final fields = find.byType(TextField);
    await tester.enterText(fields.at(0), 'Trips');
    await tester.enterText(fields.at(1), 'Beach');
    await tester.tap(find.text('Add slice'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Save')); // The new one is still empty.
    await tester.pump();
    expect(find.textContaining('Give every slice a name'), findsOneWidget);
    await tester.enterText(find.byType(TextField).last, 'Museum');
    // Drag the first slice below the second.
    final handle = tester.getCenter(
      find.byIcon(Icons.drag_indicator_rounded).first,
    );
    final g = await tester.startGesture(handle);
    await tester.pump(const Duration(milliseconds: 100));
    for (var i = 0; i < 8; i++) {
      await g.moveBy(const Offset(0, 10));
      await tester.pump(const Duration(milliseconds: 30));
    }
    await g.up();
    await tester.pumpAndSettle();
    await tester.pump(const Duration(seconds: 5)); // Snackbar gone.
    await tester.pumpAndSettle();
    await tester.tap(find.text('Save'));
    await tester.pumpAndSettle();
    final w = Progress.instance.currentWheel;
    expect(w.name, 'Trips');
    expect(
      [for (final s in w.slices) s.label],
      ['Choice 2', 'Beach', 'Choice 3', 'Choice 4', 'Museum'],
    );
    expect(find.byType(WheelScreen), findsOneWidget);
    expect(find.text('Trips'), findsOneWidget);
    await tester.tap(find.text('SPIN'));
    await tester.pumpAndSettle();
    expect(find.text('Spin again'), findsOneWidget);
  });

  testWidgets('a whole party is played to the winner', (tester) async {
    await show(
      tester,
      const PartySetupScreen(),
      prefs: {
        ...seenHelp,
        'players': ['Mia', 'Leo'],
        'rounds': 3,
      },
    );
    await tester.tap(find.text('START'));
    await tester.pumpAndSettle();
    for (var round = 1; round <= 3; round++) {
      await tester.tap(find.text('SPIN'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('DARE'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Done +2'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('YOUR TURN'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('TRUTH'));
      await tester.pumpAndSettle();
      expect(Progress.instance.party!.stage, PartyStage.card);
      await tester.tap(find.text('Skip'));
      await tester.pumpAndSettle();
      if (round < 3) {
        expect(find.text('Round ${round + 1} of 3'), findsOneWidget);
        await tester.tap(find.text('Round ${round + 1} of 3'));
        await tester.pumpAndSettle();
      }
    }
    expect(find.byIcon(Icons.emoji_events_rounded), findsOneWidget);
    expect(Progress.instance.party, isNull);
    await tester.tap(find.text('Finish'));
    await tester.pumpAndSettle();
    expect(find.byType(PartySetupScreen), findsOneWidget);
    expect(find.text('Continue'), findsNothing);
  });

  testWidgets('an open party continues; decks switch during it', (
    tester,
  ) async {
    final p = Party(names: ['Mia', 'Leo', 'Ana'], deckId: 'classic')
      ..pick(1)
      ..choose(PromptKind.dare, 'Hum a tune.');
    await show(
      tester,
      const PartySetupScreen(),
      prefs: {...seenHelp, 'party': jsonEncode(p)},
    );
    await tester.tap(find.text('Continue'));
    await tester.pumpAndSettle();
    expect(find.text('Hum a tune.'), findsOneWidget);
    await tester.tap(find.text('Done +2'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Classic Fun'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Funny'));
    await tester.pumpAndSettle();
    expect(find.text('Funny'), findsOneWidget);
    expect(Progress.instance.party!.deckId, 'funny');
    // Premium stays shut without a video or stars.
    await tester.tap(find.text('Funny'));
    await tester.pumpAndSettle();
    await reveal(tester, find.text('Showtime'));
    await tester.tap(find.text('Showtime'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Open for now'));
    await tester.pumpAndSettle();
    expect(find.text('No video available. Try again soon.'), findsOneWidget);
    expect(find.byType(DeckScreen), findsOneWidget);
    expect(Progress.instance.isUnlocked('deck.showtime'), isFalse);
  });

  testWidgets('streak stars buy a theme and select it', (tester) async {
    await show(tester, const ThemesScreen(), prefs: {'stars': 6});
    await reveal(tester, find.text('Neon Night'));
    await tester.tap(find.text('Neon Night'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Keep: ${Progress.themeCost} stars'));
    await tester.pumpAndSettle();
    expect(Progress.instance.theme.id, 'neon');
    expect(Progress.instance.streak.stars, 1);
  });

  testWidgets('five real fingers: countdown, restart, winners', (tester) async {
    await show(
      tester,
      FingerScreen(rng: Random(1)),
      prefs: {...seenHelp, 'winners': 2},
    );
    final pad = tester.getRect(find.byKey(const ValueKey('pad')));
    final fingers = <TestGesture>[];
    for (var i = 0; i < 5; i++) {
      fingers.add(
        await tester.startGesture(
          pad.topLeft + Offset(50 + 60.0 * i, 80 + 50.0 * (i % 3)),
          pointer: 20 + i,
        ),
      );
      await tester.pump(const Duration(milliseconds: 200));
    }
    await tester.pump(const Duration(milliseconds: 1500));
    expect(find.text('Hold still!'), findsWidgets);
    await fingers.removeLast().up(); // Someone lets go: starts over.
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 2500));
    expect(find.text('Hold still!'), findsWidgets);
    await tester.pump(const Duration(milliseconds: 600));
    await tester.pump(const Duration(milliseconds: 50));
    expect(find.text('These are chosen!'), findsWidgets);
    await tester.pumpAndSettle();
    for (final f in fingers) {
      await f.up();
    }
    await tester.pump();
    expect(find.text('These are chosen!'), findsWidgets);
    final again = await tester.startGesture(pad.center, pointer: 40);
    await tester.pump();
    expect(find.text('Waiting for 2 more fingers'), findsWidgets);
    await again.up();
    await tester.pumpAndSettle();
    expect(tester.takeException(), isNull);
  });
}
