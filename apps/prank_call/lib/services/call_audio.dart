import 'dart:async';

import 'package:audioplayers/audioplayers.dart';
import 'package:flutter/foundation.dart';

/// Several sounds play together in a call. By default each player takes the
/// audio focus, which would pause the others (and the microphone).
AudioContext _context(AndroidAudioFocus focus) => AudioContext(
  android: AudioContextAndroid(
    contentType: AndroidContentType.speech,
    usageType: AndroidUsageType.media,
    audioFocus: focus,
  ),
);

Future<void> shareFocus(AudioPlayer player) =>
    player.setAudioContext(_context(AndroidAudioFocus.none));

/// Background loop and sound effects of a call.
/// Files are made by scripts/make_call_audio.py.
class CallAudio {
  static const _talkingVolume = 0.22;

  /// Quiet enough that the microphone does not take it for the friend.
  static const _listeningVolume = 0.04;

  final AudioPlayer _music = AudioPlayer();
  final AudioPlayer _effects = AudioPlayer();
  bool _enabled = true;
  bool _listening = false;
  double _speaker = 1;

  /// The loop also runs (silently) when music is off, because it holds the
  /// audio focus: the phone's own music pauses during the call.
  Future<void> start(String id, {required bool music}) async {
    _enabled = music;
    try {
      await shareFocus(_effects);
      await _music.setAudioContext(_context(AndroidAudioFocus.gain));
      await _music.setReleaseMode(ReleaseMode.loop);
      await _music.play(AssetSource('music/$id.ogg'), volume: _volume);
    } catch (e) {
      debugPrint('Call music failed: $e');
    }
  }

  double get _volume => !_enabled
      ? 0
      : _speaker * (_listening ? _listeningVolume : _talkingVolume);

  Future<void> setListening(bool on) async {
    _listening = on;
    await _apply();
  }

  Future<void> setSpeaker(double volume) async {
    _speaker = volume;
    await _apply();
  }

  Future<void> _apply() async {
    try {
      await _music.setVolume(_volume);
    } catch (_) {}
  }

  void scare() => unawaited(_effect('scare', 1));

  Future<void> hangUp() async {
    _enabled = false;
    try {
      await _music.stop();
    } catch (_) {}
    await _effect('hangup', 0.6);
  }

  Future<void> _effect(String name, double volume) async {
    try {
      await _effects.play(
        AssetSource('sounds/$name.ogg'),
        volume: volume * _speaker,
      );
    } catch (e) {
      debugPrint('Sound $name failed: $e');
    }
  }

  Future<void> dispose() async {
    await _music.dispose();
    await _effects.dispose();
  }
}
