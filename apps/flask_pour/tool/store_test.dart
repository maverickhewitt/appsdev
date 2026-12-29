// ignore_for_file: invalid_use_of_visible_for_testing_member
// Redraws every store picture and launcher icon from the real app widgets:
//   flutter test tool/store_test.dart
import 'package:flask_pour/game/flask_game.dart';
import 'package:flask_pour/game/levels.dart';
import 'package:flask_pour/game/solver.dart';
import 'package:flask_pour/main.dart';
import 'package:flask_pour/screens/game_screen.dart';
import 'package:flask_pour/services/progress.dart';
import 'package:flask_pour/theme.dart';
import 'package:flask_pour/widgets/flask_board.dart';
import 'package:flask_pour/widgets/flask_paint.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mav_store_kit/mav_store_kit.dart';
import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart' hide Step;
import 'package:shared_preferences/shared_preferences.dart';

/// A big flask pouring into another one.
class _Emblem extends CustomPainter {
  const _Emblem();

  @override
  void paint(Canvas canvas, Size size) {
    final flask = FlaskPaint(size.width * 0.31);
    final w = flask.w;
    final scale = size.width / 100;
    final target = Offset(61 * scale, size.height - flask.h * 0.52 - w * 0.1);
    // Short flasks: three layers read better than four on a small icon.
    canvas
      ..save()
      ..translate(target.dx, target.dy)
      ..clipRect(Rect.fromLTRB(-w, -w * 3, w * 2, flask.h));
    canvas.scale(1, 0.52);
    flask.paint(canvas, const [2, 3, 1], amount: 2.75, wave: 1, phase: 0.1);
    canvas.restore();
    final lip = target + Offset(w * 0.3, -w * 0.36);
    final path = Path()
      ..moveTo(lip.dx, lip.dy)
      ..quadraticBezierTo(
        target.dx + w * 0.5,
        lip.dy,
        target.dx + w * 0.5,
        target.dy + w * 0.3,
      )
      ..lineTo(target.dx + w * 0.5, target.dy + w * 0.76);
    Paint line(Color c, double width) => Paint()
      ..color = c
      ..style = PaintingStyle.stroke
      ..strokeWidth = width;
    canvas
      ..drawPath(path, line(ink, w * 0.42))
      ..drawPath(path, line(liquid(1), w * 0.26))
      ..save()
      ..translate(lip.dx, lip.dy)
      ..rotate(1.02)
      ..scale(1, 0.52)
      ..translate(-w, 0);
    flask.paint(canvas, const [8, 1, 1], tilt: 0.85);
    canvas.restore();
  }

  @override
  bool shouldRepaint(_Emblem old) => false;
}

Finder get _board => find.byType(FlaskBoard);

FlaskGame _game(WidgetTester tester) =>
    tester.state<GameScreenState>(find.byType(GameScreen)).game;

Future<void> _tapFlask(WidgetTester tester, int i) async {
  final layout = BoardLayout.of(
    tester.getSize(_board),
    _game(tester).flasks.length,
  );
  // The phone in the picture is scaled, so go through the render box.
  final box = tester.renderObject<RenderBox>(_board);
  await tester.tapAt(box.localToGlobal(layout.flask(i).center));
  await tester.pump(const Duration(milliseconds: 40));
}

Future<void> _pour(WidgetTester tester, Step step) async {
  await _tapFlask(tester, step.$1);
  await _tapFlask(tester, step.$2);
}

/// Opens the current level from the home screen.
Future<void> _play(WidgetTester tester) async {
  await tester.tap(find.textContaining(RegExp(r'^LEVEL \d+$')));
  await tester.pumpAndSettle();
}

List<Step> _solution(int level) => Solver.search(levelFor(level).flasks).path!;

Future<void> _prefs(Map<String, Object> values) async {
  SharedPreferences.setMockInitialValues({'mysterySeen': true, ...values});
  await Progress.load();
}

void main() {
  testWidgets('icons', (tester) async {
    addTearDown(tester.view.reset);
    await writeIcons(
      tester,
      theme: buildTheme(),
      top: appStyle.backgroundTop,
      bottom: const Color(0xFF38BDF8),
      emblem: const CustomPaint(size: Size.square(100), painter: _Emblem()),
    );
  });

  testWidgets('feature graphic', (tester) async {
    addTearDown(tester.view.reset);
    await writeFeatureGraphic(
      tester,
      theme: buildTheme(),
      child: const LabBackground(
        child: Padding(
          padding: EdgeInsets.symmetric(horizontal: 56),
          child: Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  OutlinedText('FLASK', size: 122),
                  OutlinedText('POUR', size: 122, color: GameColors.sun),
                  SizedBox(height: 14),
                  OutlinedText('Sort the colors!', size: 40),
                ],
              ),
              FlaskArt(
                flaskWidth: 84,
                gap: 0.36,
                flasks: [
                  [2, 1, 6, 3],
                  [8, 8, 8, 8],
                  [5, 4, 7],
                  [1, 1, 1, 1],
                ],
              ),
            ],
          ),
        ),
      ),
    );
  });

  testWidgets('screenshot 1: a pour', (tester) async {
    addTearDown(tester.view.reset);
    await _prefs({'unlocked': 52, 'stars': '3' * 51});
    await writeScreenshot(
      tester,
      number: 1,
      theme: buildTheme(),
      title: 'POUR & SORT',
      subtitle: 'Tap one flask, then another',
      app: const FlaskPourApp(),
      drive: (tester) async {
        await _play(tester);
        final path = _solution(52);
        for (final step in path.take(path.length ~/ 2)) {
          await _pour(tester, step);
        }
        await tester.pumpAndSettle();
        await _pour(tester, path[path.length ~/ 2]);
        await tester.pump(const Duration(milliseconds: 290));
      },
    );
  });

  testWidgets('screenshot 2: a mystery level', (tester) async {
    addTearDown(tester.view.reset);
    await _prefs({'unlocked': 85, 'stars': '3' * 84});
    await writeScreenshot(
      tester,
      number: 2,
      theme: buildTheme(),
      title: 'MYSTERY LEVELS',
      subtitle: 'Every 5th level hides its colors',
      app: const FlaskPourApp(),
      drive: (tester) async {
        await _play(tester);
        for (final step in _solution(85).take(7)) {
          await _pour(tester, step);
        }
        await tester.pumpAndSettle();
      },
    );
  });

  testWidgets('screenshot 3: eleven colors with symbols', (tester) async {
    addTearDown(tester.view.reset);
    await _prefs({'unlocked': 303, 'stars': '3' * 302, 'patterns': true});
    await writeScreenshot(
      tester,
      number: 3,
      theme: buildTheme(),
      title: 'UP TO 11 COLORS',
      subtitle: 'Symbols help if colors look alike',
      app: const FlaskPourApp(),
      drive: (tester) async {
        await _play(tester);
        final path = _solution(303);
        for (final step in path.take(path.length ~/ 3)) {
          await _pour(tester, step);
        }
        await tester.pumpAndSettle();
      },
    );
  });

  testWidgets('screenshot 4: the level list', (tester) async {
    addTearDown(tester.view.reset);
    await _prefs({
      'unlocked': 38,
      'stars': '3332331233332133323323332333213323323',
    });
    await writeScreenshot(
      tester,
      number: 4,
      theme: buildTheme(),
      title: '600 LEVELS & MORE',
      subtitle: 'Every one checked by a solver',
      app: const FlaskPourApp(),
      drive: (tester) async {
        await tester.tap(find.text('All levels'));
        await tester.pumpAndSettle();
      },
    );
  });

  // Not store pictures: extra looks at the app while working on it.
  testWidgets('previews', skip: !const bool.fromEnvironment('PREVIEW'), (
    tester,
  ) async {
    addTearDown(tester.view.reset);
    Future<void> shot(
      int number,
      Map<String, Object> prefs,
      Future<void> Function(WidgetTester) drive,
    ) async {
      await _prefs(prefs);
      await writeScreenshot(
        tester,
        number: number,
        theme: buildTheme(),
        title: 'PREVIEW $number',
        subtitle: '',
        app: FlaskPourApp(key: UniqueKey()),
        drive: drive,
      );
    }

    await shot(5, {'unlocked': 45}, (_) async {});
    await shot(6, {}, (tester) async {
      await _play(tester);
      final path = _solution(1);
      for (final step in path) {
        await _pour(tester, step);
      }
      await tester.pump(const Duration(milliseconds: 650));
      await tester.pump(const Duration(milliseconds: 150));
    });
    await shot(7, {}, (tester) async {
      await _play(tester);
      for (final step in _solution(1)) {
        await _pour(tester, step);
      }
      await tester.pumpAndSettle();
    });
    await shot(8, {'patterns': true}, (tester) async {
      await tester.tap(find.byTooltip('How to play'));
      await tester.pumpAndSettle();
    });
    await shot(9, {'patterns': true}, (tester) async {
      await tester.tap(find.byTooltip('Settings'));
      await tester.pumpAndSettle();
    });
  });
}
