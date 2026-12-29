import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:mav_ads/mav_ads.dart';
import 'package:material_ui/material_ui.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:helix_drop/ads_config.dart';
import 'package:helix_drop/screens/settings_screen.dart';
import 'package:helix_drop/services/game_message.dart';
import 'package:helix_drop/services/progress.dart';
import 'package:helix_drop/theme.dart';

void main() {
  test('the game is one offline page with nothing to download', () {
    final page = File('assets/game/index.html').readAsStringSync();
    expect(page, contains('HelixDrop'));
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
    // Google's test IDs must never reach a release build.
    expect(config, isNot(contains('3940256099942544')));
  });

  test('messages from the game are parsed, junk is ignored', () {
    final m = GameMessage.parse('{"type":"reward","kind":"revive","on":true}')!;
    expect(m.type, 'reward');
    expect(m.text('kind'), 'revive');
    expect(m.text('missing'), '');
    expect(m.flag('on'), isTrue);
    expect(GameMessage.parse('hello'), isNull);
    expect(GameMessage.parse('[1]'), isNull);
    expect(GameMessage.parse('{"score":1}'), isNull);
  });

  test('the game save survives a restart', () async {
    SharedPreferences.setMockInitialValues({});
    await Progress.load();
    expect(Progress.instance.save, '{}');
    Progress.instance.save = '{"level":20}';
    await Progress.load();
    expect(Progress.instance.save, '{"level":20}');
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
    expect(find.text('More games'), findsOneWidget);
    expect(find.text('Ad privacy settings'), findsOneWidget);
    for (final name in ['Sound', 'Music', 'Vibration']) {
      await tester.tap(find.text(name));
      await tester.pumpAndSettle();
    }
    expect(Progress.instance.sound, isFalse);
    expect(Progress.instance.music, isFalse);
    expect(Progress.instance.vibration, isFalse);
    expect(tester.takeException(), isNull);
  });
}
