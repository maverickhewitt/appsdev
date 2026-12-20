import 'dart:math';

import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:truth_buzz/game/questions.dart';
import 'package:truth_buzz/game/scanner_engine.dart';
import 'package:truth_buzz/game/skins.dart';
import 'package:truth_buzz/screens/duel_screen.dart';
import 'package:truth_buzz/screens/home_screen.dart';
import 'package:truth_buzz/screens/party_screen.dart';
import 'package:truth_buzz/screens/scanner_screen.dart';
import 'package:truth_buzz/screens/settings_screen.dart';
import 'package:truth_buzz/screens/skins_screen.dart';
import 'package:truth_buzz/services/progress.dart';
import 'package:truth_buzz/theme.dart';

void main() {
  test('question packs have unique IDs and plenty of clean questions', () {
    final ids = questionPacks.map((p) => p.id).toSet();
    expect(ids.length, questionPacks.length);
    for (final pack in questionPacks) {
      expect(pack.name.isNotEmpty, isTrue);
      expect(pack.questions.length, greaterThanOrEqualTo(10));
    }
    expect(
      questionPacks.where((p) => !p.premium).length,
      greaterThanOrEqualTo(2),
    );
  });

  test('scanner skins have unique IDs and free defaults', () {
    final ids = scannerSkins.map((s) => s.id).toSet();
    expect(ids.length, scannerSkins.length);
    expect(
      scannerSkins.where((s) => !s.premium).length,
      greaterThanOrEqualTo(2),
    );
    expect(skinById('nonexistent').id, scannerSkins.first.id);
  });

  test('secret prank overrides always produce the requested verdict', () {
    final engine = ScannerEngine(Random(42));
    for (var i = 0; i < 20; i++) {
      final t = engine.evaluateScan(override: PrankOverride.forceTruth);
      expect(t.verdict, ScanVerdict.truth);
      expect(t.confidencePercent, inInclusiveRange(86, 99));
      expect(t.bpm, inInclusiveRange(64, 81));

      final l = engine.evaluateScan(override: PrankOverride.forceLie);
      expect(l.verdict, ScanVerdict.lie);
      expect(l.confidencePercent, inInclusiveRange(84, 99));
      expect(l.bpm, inInclusiveRange(112, 147));

      final s = engine.evaluateScan(override: PrankOverride.forceSuspicious);
      expect(s.verdict, ScanVerdict.suspicious);
      expect(s.confidencePercent, inInclusiveRange(51, 75));
    }
  });

  test('auto scan produces all three verdict types across many trials', () {
    final engine = ScannerEngine(Random(7));
    final seen = <ScanVerdict>{};
    for (var i = 0; i < 120; i++) {
      seen.add(engine.evaluateScan().verdict);
    }
    expect(seen, containsAll(ScanVerdict.values));
  });

  test('duel evaluation produces valid sync percentage and summary', () {
    final engine = ScannerEngine(Random(123));
    for (var i = 0; i < 30; i++) {
      final res = engine.evaluateDuel();
      expect(res.syncPercent, inInclusiveRange(1, 100));
      expect(res.headline.isNotEmpty, isTrue);
      expect(res.summary.isNotEmpty, isTrue);
    }
  });

  test('party rounds generate 5 distinct questions and endless levels', () {
    for (final level in [1, 2, 15, 25, 100]) {
      final round = ScannerEngine.generatePartyRound(level);
      expect(round.roundNumber, level);
      expect(round.title.isNotEmpty, isTrue);
      expect(round.questions.length, 5);
      expect(round.questions.toSet().length, 5);
    }
  });

  test('party rank reflects truth/lie balance', () {
    expect(
      ScannerEngine.rankForRound(truths: 5, lies: 0, total: 5).title,
      'Certified Angel',
    );
    expect(
      ScannerEngine.rankForRound(truths: 0, lies: 5, total: 5).title,
      'Master Fibber',
    );
    expect(
      ScannerEngine.rankForRound(truths: 1, lies: 4, total: 5).title,
      'Pants on Fire',
    );
    expect(
      ScannerEngine.rankForRound(truths: 4, lies: 1, total: 5).title,
      'Smooth Talker',
    );
  });

  testWidgets('all screens render without layout errors on phone viewport', (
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
      ScannerScreen(),
      DuelScreen(),
      PartyScreen(),
      SkinsScreen(),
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
