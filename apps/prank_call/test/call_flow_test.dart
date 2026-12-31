import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:prank_call/characters/character.dart';
import 'package:prank_call/screens/call_screen.dart';
import 'package:prank_call/services/progress.dart';
import 'package:shared_preferences/shared_preferences.dart';

void main() {
  late List<bool?> ended;

  Future<void> startCall(WidgetTester tester) async {
    // Plugins do nothing here, as on a phone without sound or microphone.
    final messenger = tester.binding.defaultBinaryMessenger;
    for (final name in [
      'xyz.luan/audioplayers',
      'xyz.luan/audioplayers.global',
      'com.llfbandit.record/messages',
      'flutter_tts',
    ]) {
      messenger.setMockMethodCallHandler(
        MethodChannel(name),
        (_) async => null,
      );
    }
    tester.view
      ..physicalSize = const Size(1080, 2340)
      ..devicePixelRatio = 2.75;
    addTearDown(tester.view.reset);
    SharedPreferences.setMockInitialValues({'vibration': false});
    await Progress.load();
    ended = [];
    await tester.pumpWidget(
      MaterialApp(
        home: Builder(
          builder: (context) => TextButton(
            onPressed: () async => ended.add(
              await Navigator.of(context).push<bool>(
                MaterialPageRoute(
                  builder: (_) =>
                      CallScreen(character: characters.first, video: false),
                ),
              ),
            ),
            child: const Text('call me'),
          ),
        ),
      ),
    );
    await tester.tap(find.text('call me'));
    await tester.pump();
    await tester.pump(const Duration(seconds: 1));
    expect(find.text('Incoming call'), findsOneWidget);
  }

  testWidgets('the call is over (time for an ad) only after hanging up', (
    tester,
  ) async {
    await startCall(tester);
    await tester.tap(find.byIcon(Icons.call_rounded));
    await tester.pump();
    await tester.pump(const Duration(seconds: 1));
    expect(find.text('Connecting…'), findsOneWidget);
    expect(ended, isEmpty);
    await tester.pump(const Duration(seconds: 5));
    expect(ended, isEmpty);

    await tester.tap(find.byIcon(Icons.call_end_rounded));
    for (var i = 0; i < 40; i++) {
      await tester.pump(const Duration(milliseconds: 500));
    }
    expect(ended, [true]);
  });

  testWidgets('declining ends it at once', (tester) async {
    await startCall(tester);
    await tester.tap(find.byIcon(Icons.call_end_rounded));
    await tester.pump();
    await tester.pump(const Duration(seconds: 1));
    expect(ended, [false]);
  });
}
