import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:mav_ads/mav_ads.dart';
import 'package:material_ui/material_ui.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:bubble_bop/ads_config.dart';
import 'package:bubble_bop/screens/settings_screen.dart';
import 'package:bubble_bop/services/progress.dart';
import 'package:bubble_bop/theme.dart';

void main() {
  test('Gradle can read the real AdMob app ID from ads_config.dart', () {
    final config = File('lib/ads_config.dart').readAsStringSync();
    final id = RegExp("const admobAppId = '(ca-app-pub-[0-9]+~[0-9]+)';")
        .firstMatch(config)
        ?.group(1);
    expect(id, admobAppId);
    expect(config, isNot(contains('3940256099942544')));
    expect(releaseAdUnits.isTest, isFalse);
  });

  testWidgets('settings fit a small phone and offer UMP controls when needed', (
    tester,
  ) async {
    SharedPreferences.setMockInitialValues({});
    await Progress.load();
    tester.view.physicalSize = const Size(1080, 1920);
    tester.view.devicePixelRatio = 3;
    addTearDown(tester.view.reset);
    MavAds.instance.privacyOptionsRequired = true;
    addTearDown(() => MavAds.instance.privacyOptionsRequired = false);
    await tester.pumpWidget(
      MaterialApp(theme: buildTheme(), home: const SettingsScreen()),
    );
    await tester.tap(find.text('Sound'));
    await tester.tap(find.text('Music'));
    await tester.tap(find.text('Vibration'));
    await tester.pumpAndSettle();
    expect(Progress.instance.sound, isFalse);
    expect(Progress.instance.music, isFalse);
    expect(Progress.instance.vibration, isFalse);
    await tester.scrollUntilVisible(find.text('Ad privacy settings'), 80);
    expect(find.text('Privacy policy'), findsOneWidget);
    expect(tester.takeException(), isNull);
  });
}
