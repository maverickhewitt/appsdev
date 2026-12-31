import 'dart:async';

import 'package:audioplayers/audioplayers.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter_tts/flutter_tts.dart';

import 'call_audio.dart';

/// Plays the recorded character lines, with a [speaking] flag that drives the
/// mouth animation. If a clip cannot play, the phone's text-to-speech reads
/// the line, and without that the mouth just moves for a natural time.
class Voice {
  final AudioPlayer _player = AudioPlayer();
  final FlutterTts _tts = FlutterTts();
  final ValueNotifier<bool> speaking = ValueNotifier(false);
  final Completer<void> _stop = Completer();
  bool _ttsReady = false;
  double _volume = 1;

  bool get _stopped => _stop.isCompleted;

  Future<void> init() async {
    try {
      await shareFocus(_player);
      await _player.setReleaseMode(ReleaseMode.stop);
    } catch (e) {
      debugPrint('Voice player setup failed: $e');
    }
  }

  Future<void> setVolume(double volume) async {
    _volume = volume;
    try {
      await _player.setVolume(volume);
      if (_ttsReady) await _tts.setVolume(volume);
    } catch (_) {}
  }

  Future<void> say(
    String clip,
    String text, {
    double pitch = 1,
    double rate = 0.5,
  }) async {
    if (_stopped) return;
    speaking.value = true;
    if (!await _playClip(clip) && !_stopped) {
      await _speak(text, pitch, rate);
    }
    speaking.value = false;
  }

  Future<bool> _playClip(String clip) async {
    final done = Completer<void>();
    final sub = _player.onPlayerComplete.listen(
      (_) => done.isCompleted ? null : done.complete(),
      onError: (Object e) => done.isCompleted ? null : done.completeError(e),
    );
    try {
      // Also returns when the call ends while the clip is still loading.
      await Future.any([
        _player
            .play(AssetSource(clip), volume: _volume)
            .timeout(const Duration(seconds: 4)),
        _stop.future,
      ]);
      if (_stopped) {
        await _player.stop();
        return true;
      }
      // No clip is longer than this; never hang if "complete" gets lost.
      await Future.any([done.future, _stop.future])
          .timeout(const Duration(seconds: 15), onTimeout: () {});
      return true;
    } catch (e) {
      debugPrint('Clip $clip failed: $e');
      return false;
    } finally {
      await sub.cancel();
    }
  }

  Future<void> _speak(String text, double pitch, double rate) async {
    final started = DateTime.now();
    try {
      if (!_ttsReady) {
        await _tts.awaitSpeakCompletion(true);
        await _tts.setLanguage('en-US');
        _ttsReady = true;
      }
      await _tts.setVolume(_volume);
      await _tts.setPitch(pitch);
      await _tts.setSpeechRate(rate);
      await _tts.speak(text);
    } catch (e) {
      debugPrint('TTS failed: $e');
    }
    // If TTS returned instantly (no engine), fake a natural speaking time.
    final expected = Duration(milliseconds: 250 + text.length * 55);
    final spent = DateTime.now().difference(started);
    if (!_stopped && spent < expected * 0.3) {
      await Future.any([Future<void>.delayed(expected - spent), _stop.future]);
    }
  }

  Future<void> stop() async {
    if (!_stopped) _stop.complete();
    speaking.value = false;
    try {
      await _player.stop();
      if (_ttsReady) await _tts.stop();
    } catch (_) {}
  }

  Future<void> dispose() async {
    await stop();
    await _player.dispose();
  }
}
