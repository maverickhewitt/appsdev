import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:gag_pop/pranks/prank_catalog.dart';
import 'package:gag_pop/screens/clipper_screen.dart';
import 'package:gag_pop/screens/home_screen.dart';
import 'package:gag_pop/screens/settings_screen.dart';
import 'package:gag_pop/screens/trap_screen.dart';
import 'package:gag_pop/services/progress.dart';
import 'package:gag_pop/theme.dart';
import 'package:material_ui/material_ui.dart';
import 'package:shared_preferences/shared_preferences.dart';

void main() {
  test('prank catalog has unique IDs, free defaults, and existing WAV files', () {
    final ids = prankSounds.map((s) => s.id).toSet();
    expect(ids.length, prankSounds.length);
    expect(prankSounds.where((s) => !s.premium).length, greaterThanOrEqualTo(6));
    for (final sound in prankSounds) {
      expect(sound.name.isNotEmpty, isTrue);
      expect(
        File('assets/${sound.asset}').existsSync(),
        isTrue,
        reason: 'Missing sound asset: assets/${sound.asset}',
      );
    }
    expect(File('assets/sounds/clipper_buzz.wav').existsSync(), isTrue);
    expect(File('assets/sounds/clipper_turbo.wav').existsSync(), isTrue);
  });

  test('clipper styles have unique IDs and free defaults', () {
    final ids = clipperStyles.map((c) => c.id).toSet();
    expect(ids.length, clipperStyles.length);
    expect(clipperStyles.where((c) => !c.premium).length, greaterThanOrEqualTo(2));
  });

  test('prankster ranks progress cleanly', () {
    expect(pranksterRank(0), 'Rookie Prankster');
    expect(pranksterRank(8), 'Giggle Gremlin');
    expect(pranksterRank(20), 'Prank Captain');
    expect(pranksterRank(40), 'Master Joker');
    expect(pranksterRank(75), 'Legend of Laughs');
  });

  testWidgets('all screens render without layout errors on compact viewport', (
    tester,
  ) async {
    SharedPreferences.setMockInitialValues({});
    await Progress.load();
    tester.view.physicalSize = const Size(1080, 1920);
    tester.view.devicePixelRatio = 3.0; // 360x640 compact phone logical size
    addTearDown(() {
      tester.view.resetPhysicalSize();
      tester.view.resetDevicePixelRatio();
    });

    for (final screen in const <Widget>[
      HomeScreen(),
      ClipperScreen(),
      TrapScreen(),
      SettingsScreen(),
    ]) {
      await tester.pumpWidget(
        MaterialApp(theme: buildTheme(), home: screen),
      );
      await tester.pump(const Duration(milliseconds: 100));
      expect(
        tester.takeException(),
        isNull,
        reason: 'Overflow or error on ${screen.runtimeType}',
      );
    }
  });
}
