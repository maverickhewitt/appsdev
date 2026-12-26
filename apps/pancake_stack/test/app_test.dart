import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:mav_ads/mav_ads.dart';
import 'package:material_ui/material_ui.dart';
import 'package:pancake_stack/ads_config.dart';
import 'package:pancake_stack/screens/settings_screen.dart';
import 'package:pancake_stack/services/game_message.dart';
import 'package:pancake_stack/services/progress.dart';
import 'package:pancake_stack/theme.dart';
import 'package:shared_preferences/shared_preferences.dart';

void main() {
  test('the game is one offline page with nothing to download', () {
    final page = File('assets/game/index.html').readAsStringSync();
    expect(page, contains('PancakeStack'));
    expect(page, isNot(contains('/*SCRIPT*/')));
    expect(RegExp(r'(src|href)="?https?:').hasMatch(page), isFalse);
    expect(RegExp(r'url\((?!data:)').hasMatch(page), isFalse);
  });

  test('Gradle can read the AdMob app ID from ads_config.dart', () {
    final config = File('lib/ads_config.dart').readAsStringSync();
    final id = RegExp("const admobAppId = '(ca-app-pub-[0-9]+~[0-9]+)';")
        .firstMatch(config)
        ?.group(1);
    expect(id, admobAppId);
  });

  test('messages from the game are parsed, junk is ignored', () {
    final m = GameMessage.parse('{"type":"over","score":18,"on":true}')!;
    expect(m.type, 'over');
    expect(m.number('score'), 18);
    expect(m.number('missing'), 0);
    expect(m.flag('on'), isTrue);
    expect(GameMessage.parse('hello'), isNull);
    expect(GameMessage.parse('[1]'), isNull);
    expect(GameMessage.parse('{"score":1}'), isNull);
  });

  test('best score only goes up', () async {
    SharedPreferences.setMockInitialValues({});
    await Progress.load();
    Progress.instance
      ..submit(24)
      ..submit(9);
    expect(Progress.instance.best, 24);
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
    expect(find.text('Privacy policy'), findsOneWidget);
    expect(find.text('Ad privacy settings'), findsOneWidget);
    await tester.tap(find.byType(SwitchListTile));
    await tester.pumpAndSettle();
    expect(Progress.instance.vibration, isFalse);
    expect(tester.takeException(), isNull);
  });
}
