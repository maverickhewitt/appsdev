// ignore_for_file: invalid_use_of_visible_for_testing_member
// Redraws every store picture and launcher icon from the real app widgets:
//   flutter test tool/store_test.dart
import 'package:flutter_test/flutter_test.dart';
import 'package:mav_store_kit/mav_store_kit.dart';
import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:word_hive/game/levels.dart';
import 'package:word_hive/main.dart';
import 'package:word_hive/screens/game_screen.dart';
import 'package:word_hive/screens/home_screen.dart';
import 'package:word_hive/services/progress.dart';
import 'package:word_hive/theme.dart';
import 'package:word_hive/widgets/letter_wheel.dart';
import 'package:word_hive/widgets/pieces.dart';
import 'package:word_hive/widgets/scenes.dart';

class _EmblemPainter extends CustomPainter {
  const _EmblemPainter();

  @override
  void paint(Canvas canvas, Size size) {
    paintHive(canvas, const Offset(50, 88), 41, 3.4);
    paintHexLetter(canvas, 'W', const Offset(50, 63), 32);
    paintBee(canvas, const Offset(83, 17), 12.5, 0.15, flip: true);
  }

  @override
  bool shouldRepaint(_EmblemPainter old) => false;
}

class _FeaturePainter extends CustomPainter {
  const _FeaturePainter();

  @override
  void paint(Canvas canvas, Size size) {
    paintHive(canvas, const Offset(225, 402), 122, 7);
    paintBee(canvas, const Offset(95, 130), 36, -0.2);
    paintBee(canvas, const Offset(372, 112), 28, 0.2, flip: true);
    for (final (row, word) in const ['word', 'hive'].indexed) {
      for (var i = 0; i < 4; i++) {
        paintHexLetter(
          canvas,
          word[i],
          Offset(486 + i * 118 + row * 59, 160 + row * 104),
          65,
          lit: row == 0,
        );
      }
    }
  }

  @override
  bool shouldRepaint(_FeaturePainter old) => false;
}

Future<void> _seed(Map<String, Object> values) async {
  SharedPreferences.setMockInitialValues({'helpSeen': true, ...values});
  await Progress.load();
}

Future<void> _settle(WidgetTester tester) async {
  for (var i = 0; i < 12; i++) {
    await tester.pump(const Duration(milliseconds: 100));
  }
}

/// Spells [word] on the wheel; with [release] false the finger stays down.
Future<void> _swipe(
  WidgetTester tester,
  String word, {
  bool release = true,
}) async {
  final finder = find.byType(LetterWheel);
  final box = tester.renderObject<RenderBox>(finder);
  final letters = tester.widget<LetterWheel>(finder).letters;
  final centers = wheelLayout(box.size, letters.length).centers;
  final free = [for (var i = 0; i < letters.length; i++) i];
  TestGesture? gesture;
  final mid = box.localToGlobal(box.size.center(Offset.zero));
  for (final c in word.split('')) {
    final i = free.firstWhere((k) => letters[k] == c);
    free.remove(i);
    final at = box.localToGlobal(centers[i]);
    if (gesture == null) {
      gesture = await tester.startGesture(at);
    } else {
      await gesture.moveTo(mid);
      await gesture.moveTo(at);
    }
  }
  if (release) await gesture!.up();
  await _settle(tester);
}

GameScreenState _game(WidgetTester tester) =>
    tester.state<GameScreenState>(find.byType(GameScreen));

/// Opens the current level and solves some of it by swiping.
Future<void> _play(WidgetTester tester, int level, {required int words}) async {
  await tester.tap(find.text('LEVEL $level'));
  await _settle(tester);
  final all = _game(tester).game.level.words;
  for (final w in all.skip(1).take(words)) {
    if (!_game(tester).game.isFound(w)) await _swipe(tester, w.text);
  }
  final open = all.lastWhere((w) => !_game(tester).game.isFound(w));
  await _swipe(tester, open.text, release: false);
}

void main() {
  setUp(() => _seed({}));

  testWidgets('icons', (tester) async {
    addTearDown(tester.view.reset);
    await writeIcons(
      tester,
      theme: buildTheme(),
      top: const Color(0xFF38BDF8),
      bottom: const Color(0xFF0284C7),
      emblem: const CustomPaint(painter: _EmblemPainter()),
    );
  });

  testWidgets('feature graphic', (tester) async {
    addTearDown(tester.view.reset);
    await writeFeatureGraphic(
      tester,
      theme: buildTheme(),
      child: SceneView(
        scene: scenes[0],
        child: const CustomPaint(
          painter: _FeaturePainter(),
          child: Align(
            alignment: Alignment(0.5, 0.72),
            child: OutlinedText('Swipe letters, fill the crossword', size: 33),
          ),
        ),
      ),
    );
  });

  testWidgets('screenshot 1', (tester) async {
    addTearDown(tester.view.reset);
    await _seed({'finished': 106, 'coins': 340, 'honey': 5, 'words': 712});
    await writeScreenshot(
      tester,
      number: 1,
      theme: buildTheme(),
      title: 'SWIPE & SPELL',
      subtitle: 'Fill the crossword with words you find',
      app: const WordHiveApp(),
      drive: (t) => _play(t, 107, words: 4),
    );
  });

  testWidgets('screenshot 2', (tester) async {
    addTearDown(tester.view.reset);
    await _seed({'finished': 266, 'coins': 615, 'honey': 7, 'words': 2140});
    await writeScreenshot(
      tester,
      number: 2,
      theme: buildTheme(),
      title: 'UP TO 7 LETTERS',
      subtitle: '320 levels, from easy to tricky',
      app: const WordHiveApp(),
      drive: (t) => _play(t, 267, words: 6),
    );
  });

  testWidgets('screenshot 3', (tester) async {
    addTearDown(tester.view.reset);
    await _seed({'finished': 26, 'coins': 185, 'honey': 7, 'words': 131});
    await writeScreenshot(
      tester,
      number: 3,
      theme: buildTheme(),
      title: 'FILL THE HONEY JAR',
      subtitle: 'Extra words earn coins for hints',
      app: const WordHiveApp(),
      drive: (t) async {
        await t.tap(find.text('LEVEL 27'));
        await _settle(t);
        final level = _game(t).game.level;
        for (final w in level.words.skip(1).take(2)) {
          await _swipe(t, w.text);
        }
        final extra = dictionary.firstWhere(
          (w) =>
              w.length == 4 &&
              canSpell(level.letters, w) &&
              !level.words.any((a) => a.text == w),
        );
        await _swipe(t, extra);
      },
    );
  });

  testWidgets('screenshot 4', (tester) async {
    addTearDown(tester.view.reset);
    await _seed({'finished': 87, 'coins': 260, 'words': 498});
    await writeScreenshot(
      tester,
      number: 4,
      theme: buildTheme(),
      title: '16 CHAPTERS',
      subtitle: 'Each with its own painted landscape',
      app: const WordHiveApp(),
      drive: (t) async {
        await t.tap(find.text('CHAPTERS'));
        await _settle(t);
      },
    );
  });
}
