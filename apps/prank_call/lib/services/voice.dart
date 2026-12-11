import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:flutter_tts/flutter_tts.dart';

/// Text-to-speech for character lines, with a [speaking] flag that drives
/// the mouth animation. Falls back to a timed "fake" speech if the device
/// has no TTS engine, so the call still looks alive.
class Voice {
  final FlutterTts _tts = FlutterTts();
  final ValueNotifier<bool> speaking = ValueNotifier(false);
  bool _ready = false;
  bool _stopped = false;

  Future<void> init() async {
    try {
      await _tts.awaitSpeakCompletion(true);
      await _tts.setLanguage('en-US');
      await _tts.setVolume(1.0);
      _ready = true;
    } catch (e) {
      debugPrint('TTS unavailable: $e');
    }
  }

  Future<void> say(String text, {double pitch = 1, double rate = 0.5}) async {
    if (_stopped) return;
    speaking.value = true;
    final started = DateTime.now();
    if (_ready) {
      try {
        await _tts.setPitch(pitch);
        await _tts.setSpeechRate(rate);
        await _tts.speak(text);
      } catch (e) {
        debugPrint('TTS speak failed: $e');
      }
    }
    // If TTS returned instantly (no engine), fake a natural speaking time.
    final expected = Duration(milliseconds: 250 + text.length * 55);
    final spent = DateTime.now().difference(started);
    if (!_stopped && spent < expected * 0.3) {
      await Future<void>.delayed(expected - spent);
    }
    speaking.value = false;
  }

  Future<void> stop() async {
    _stopped = true;
    speaking.value = false;
    try {
      await _tts.stop();
    } catch (_) {}
  }
}
