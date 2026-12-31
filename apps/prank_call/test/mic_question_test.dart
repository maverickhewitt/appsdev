import 'dart:io';

import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:prank_call/characters/character.dart';
import 'package:prank_call/screens/character_screen.dart';
import 'package:prank_call/screens/settings_screen.dart';
import 'package:prank_call/services/progress.dart';
import 'package:prank_call/theme.dart';
import 'package:shared_preferences/shared_preferences.dart';

void main() {
  final asked = <bool>[];

  // Real letter widths: the test font is far wider and overflows.
  setUpAll(() async {
    final loader = FontLoader('packages/mav_ui/Fredoka');
    for (final weight in ['Medium', 'SemiBold', 'Bold']) {
      final file = File('../../packages/mav_ui/fonts/Fredoka-$weight.ttf');
      loader.addFont(file.readAsBytes().then((b) => ByteData.sublistView(b)));
    }
    await loader.load();
  });

  Future<void> open(WidgetTester tester, Widget screen) async {
    asked.clear();
    tester.binding.defaultBinaryMessenger.setMockMethodCallHandler(
      const MethodChannel('com.llfbandit.record/messages'),
      (call) async {
        if (call.method != 'hasPermission') return null;
        asked.add((call.arguments as Map)['request'] as bool? ?? true);
        return false;
      },
    );
    tester.view
      ..physicalSize = const Size(720, 1280)
      ..devicePixelRatio = 2;
    addTearDown(tester.view.reset);
    SharedPreferences.setMockInitialValues({});
    await Progress.load();
    await tester.pumpWidget(MaterialApp(theme: buildTheme(), home: screen));
    await tester.pump(const Duration(seconds: 1));
  }

  Future<void> settle(WidgetTester tester) async {
    for (var i = 0; i < 5; i++) {
      await tester.pump(const Duration(milliseconds: 300));
    }
  }

  testWidgets('"Not now" turns answering off and still calls', (tester) async {
    await open(tester, CharacterScreen(character: characters.first));
    await tester.tap(find.text('Voice Call'));
    await settle(tester);
    expect(tester.takeException(), isNull);
    expect(find.text('Not now'), findsOneWidget);
    await tester.tap(find.text('Not now'));
    await settle(tester);
    expect(find.text('Incoming call'), findsOneWidget);
    expect(Progress.instance.talkBack, isFalse);
    expect(asked, isNot(contains(true)));
  });

  testWidgets('settings fit a small phone; a refused microphone stays off', (
    tester,
  ) async {
    await open(tester, const SettingsScreen());
    expect(tester.takeException(), isNull);
    final row = find.text('Callers answer back');
    await tester.tap(row);
    await settle(tester);
    expect(Progress.instance.talkBack, isFalse);
    expect(asked, isEmpty);
    await tester.tap(row);
    await settle(tester);
    expect(asked, [true]);
    expect(Progress.instance.talkBack, isFalse);
  });
}
