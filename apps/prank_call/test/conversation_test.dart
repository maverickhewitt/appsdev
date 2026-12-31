import 'dart:io';
import 'dart:math';
import 'dart:typed_data';

import 'package:flutter_test/flutter_test.dart';
import 'package:prank_call/characters/character.dart';
import 'package:prank_call/services/conversation.dart';
import 'package:prank_call/services/speech_detector.dart';

/// Plays a call and returns the clips in order. [heard] answers each listen.
Future<List<String>> play(
  Character c,
  bool Function(int listen) heard, {
  bool canHear = true,
  int? hangUpAfter,
}) async {
  final said = <String>[];
  var listens = 0;
  await Conversation(
    c,
    say: (clip, text) async {
      expect(c.clips[clip], text);
      said.add(clip.replaceAll(RegExp(r'^voices/[a-z]+_|\.ogg$'), ''));
    },
    listen: (_) async => heard(listens++),
    canHear: () => canHear,
    stopped: () => said.length == hangUpAfter,
    random: Random(1),
  ).run();
  return said;
}

void main() {
  final santa = characters.first;

  test('every line has its recorded clip, and there are no others', () {
    final files = Directory('assets/voices')
        .listSync()
        .map((f) => 'voices/${f.uri.pathSegments.last}')
        .toSet();
    expect(files, {for (final c in characters) ...c.clips.keys});
    for (final c in characters) {
      expect(File('assets/music/${c.id}.ogg').existsSync(), isTrue);
      expect(c.replies.length, greaterThanOrEqualTo(3), reason: c.id);
    }
  });

  test('answers a friend who talks', () async {
    // Speaks after every line, but does not talk back to the answers.
    final said = await play(santa, (i) => i.isEven);
    expect(said, containsAllInOrder(['line2', 'answer2', 'line3', 'answer3']));
    expect(said.where((s) => s.startsWith('reply')).toSet().length, 3);
    expect(said, isNot(contains('nudge')));
    expect(said.last, 'line5');
  });

  test('a silent friend is nudged once and the call goes on', () async {
    expect(await play(santa, (_) => false), [
      'line0',
      'line1',
      'line2',
      'nudge',
      'line3',
      'line4',
      'line5',
    ]);
  });

  test('without a microphone the answers still come', () async {
    expect(await play(santa, (_) => false, canHear: false), [
      'line0',
      'line1',
      'line2',
      'answer2',
      'line3',
      'answer3',
      'line4',
      'line5',
    ]);
  });

  test('nothing is said after hanging up', () async {
    for (final c in characters) {
      for (var n = 1; n < 12; n++) {
        final said = await play(c, (i) => true, hangUpAfter: n);
        expect(said.length, n, reason: c.id);
      }
    }
  });

  group('SpeechDetector', () {
    void feed(SpeechDetector d, double level, int ms) {
      for (var t = 0; t < ms; t += 20) {
        d.add(level, 20);
      }
    }

    test('hears talking and its end', () {
      final d = SpeechDetector();
      feed(d, -65, 1000);
      expect(d.started, isFalse);
      for (var i = 0; i < 6; i++) {
        feed(d, -35, 140);
        feed(d, -58, 80);
      }
      expect(d.started, isTrue);
      expect(d.finished, isFalse);
      feed(d, -65, 1000);
      expect(d.finished, isTrue);
      d.reset();
      feed(d, -65, 1000);
      expect(d.started, isFalse);
    });

    test('ignores a click, a quiet room and steady noise', () {
      final d = SpeechDetector();
      feed(d, -65, 500);
      feed(d, -20, 60);
      feed(d, -65, 500);
      expect(d.started, isFalse);
      feed(d, -53, 3000);
      expect(d.started, isFalse);
      feed(d, -40, 20000); // a fan switched on: noticed once...
      d.reset();
      feed(d, -40, 5000); // ...then it is just the room.
      expect(d.started, isFalse);
      feed(d, -25, 400);
      expect(d.started, isTrue);
    });

    test('does not wait forever for a long talk', () {
      final d = SpeechDetector();
      for (var i = 0; i < 45; i++) {
        feed(d, -30, 160);
        feed(d, -60, 40);
      }
      expect(d.finished, isTrue);
    });

    test('measures loudness', () {
      expect(SpeechDetector.levelOf(Uint8List(640)), lessThan(-99));
      final loud = Int16List.fromList(List.filled(320, 16384));
      expect(
        SpeechDetector.levelOf(loud.buffer.asUint8List()),
        closeTo(-6, 0.1),
      );
    });
  });
}
