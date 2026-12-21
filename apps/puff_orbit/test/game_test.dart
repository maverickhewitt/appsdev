import 'dart:ui';

import 'package:flutter_test/flutter_test.dart';
import 'package:mav_ads/mav_ads.dart';
import 'package:puff_orbit/main.dart';
import 'package:puff_orbit/services/progress.dart';
import 'package:shared_preferences/shared_preferences.dart';

void main() {
  testWidgets('play, advance, hint, undo and resume offline', (tester) async {
    tester.view.physicalSize = const Size(960, 1704);
    tester.view.devicePixelRatio = 3;
    SharedPreferences.setMockInitialValues({});
    await Progress.load();
    await tester.pumpWidget(const PuffOrbitApp());
    Future<void> tap(Finder target) async {
      await tester.tap(target);
      await tester.pumpAndSettle();
    }

    await tap(find.text('PLAY'));
    await tap(find.bySemanticsLabel('Spin top left clockwise'));
    expect(Progress.instance.level, 2);
    await tap(find.text('Next level'));
    await tap(find.text('Hint  ·  3'));
    expect(Progress.instance.hints, 2);
    await tap(find.bySemanticsLabel('Spin top right clockwise'));
    await tap(find.byTooltip('Undo'));
    expect(find.text('Turns  0   /   Par  2'), findsOneWidget);
    await tap(find.byTooltip('Home'));
    expect(find.text('Level 2'), findsOneWidget);
  });

  testWidgets('settings offer UMP controls when required', (tester) async {
    SharedPreferences.setMockInitialValues({});
    await Progress.load();
    MavAds.instance.privacyOptionsRequired = true;
    addTearDown(() => MavAds.instance.privacyOptionsRequired = false);
    await tester.pumpWidget(const PuffOrbitApp());
    await tester.tap(find.byTooltip('Settings'));
    await tester.pumpAndSettle();
    expect(find.text('Ad privacy settings'), findsOneWidget);
    await tester.tap(find.text('Vibration'));
    await tester.pumpAndSettle();
    expect(Progress.instance.vibration, isFalse);
  });
}
