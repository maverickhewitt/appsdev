import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:bubble_bop/services/music.dart';
import 'package:bubble_bop/services/progress.dart';

class _FakeOutput implements MusicOutput {
  final log = <String>[];
  bool busy = false;

  @override
  Future<bool> isBusy() async => busy;
  @override
  Future<void> play() async => log.add('play');
  @override
  Future<void> pause() async => log.add('pause');
}

void main() {
  late _FakeOutput output;
  late Music music;

  Future<void> begin(WidgetTester tester) async {
    SharedPreferences.setMockInitialValues({});
    await Progress.load();
    output = _FakeOutput();
    music = Music(output);
    addTearDown(music.dispose);
  }

  testWidgets('the Music switch stops and restarts the loop', (tester) async {
    await begin(tester);
    music.start();
    await tester.pump();
    expect(output.log, ['play']);
    Progress.instance.music = false;
    await music.refresh();
    expect(output.log, ['play', 'pause']);
    Progress.instance.music = true;
    await music.refresh();
    expect(output.log, ['play', 'pause', 'play']);
  });

  testWidgets('music that is off stays off after a restart', (tester) async {
    await begin(tester);
    Progress.instance.music = false;
    await Progress.load();
    expect(Progress.instance.music, isFalse);
    music.start();
    music.didChangeAppLifecycleState(AppLifecycleState.inactive);
    music.didChangeAppLifecycleState(AppLifecycleState.resumed);
    await tester.pump();
    expect(output.log, isEmpty);
  });

  testWidgets('silent in the background and under full-screen ads', (
    tester,
  ) async {
    await begin(tester);
    music.start();
    await tester.pump();
    music.didChangeAppLifecycleState(AppLifecycleState.inactive);
    music.didChangeAppLifecycleState(AppLifecycleState.paused);
    await tester.pump();
    expect(output.log, ['play', 'pause']);
    music.didChangeAppLifecycleState(AppLifecycleState.resumed);
    await tester.pump();
    expect(output.log, ['play', 'pause', 'play']);
  });

  testWidgets('leaving while the loop is starting still ends in silence', (
    tester,
  ) async {
    await begin(tester);
    music.start();
    music.didChangeAppLifecycleState(AppLifecycleState.paused);
    await tester.pump();
    expect(output.log, ['play', 'pause']);
  });

  testWidgets("waits for the player's own music to end", (tester) async {
    await begin(tester);
    output.busy = true;
    music.start();
    await tester.pump(Music.retryDelay * 3);
    expect(output.log, isEmpty);
    output.busy = false;
    await tester.pump(Music.retryDelay);
    expect(output.log, ['play']);
  });
}
