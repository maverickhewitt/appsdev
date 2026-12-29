import 'dart:async';
import 'dart:io';

import 'package:audioplayers/audioplayers.dart';
import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart';

import 'progress.dart';

/// What [Music] needs from the phone; replaced by a fake in tests.
abstract class MusicOutput {
  Future<void> play();
  Future<void> pause();

  /// True while another app (or an ad that is just closing) plays audio.
  Future<bool> isBusy();
}

class _PhoneOutput implements MusicOutput {
  static const _channel = MethodChannel('mav/audio');
  AudioPlayer? _player;

  @override
  Future<bool> isBusy() async =>
      await _channel.invokeMethod<bool>('isMusicActive') ?? false;

  @override
  Future<void> play() async {
    if (_player case final player?) return player.resume();
    final player = AudioPlayer();
    try {
      await player.setAudioContext(
        AudioContext(
          android: const AudioContextAndroid(
            usageType: AndroidUsageType.game,
            audioFocus: AndroidAudioFocus.none,
          ),
        ),
      );
      await player.setReleaseMode(ReleaseMode.loop);
      await player.play(AssetSource('music/theme.ogg'), volume: 0.35);
      _player = player;
    } catch (_) {
      unawaited(player.dispose());
      rethrow;
    }
  }

  @override
  Future<void> pause() async => _player?.pause();
}

/// The background loop (made by scripts/make_music.py).
///
/// Plays only while the app is in front, so it stops in the background and
/// under full-screen ads. Waits while the player listens to their own music.
class Music with WidgetsBindingObserver {
  @visibleForTesting
  Music(this._output);

  // There is no audio plugin in widget tests.
  static final Music? instance =
      Platform.environment.containsKey('FLUTTER_TEST')
      ? null
      : Music(_PhoneOutput());

  static const retryDelay = Duration(seconds: 5);

  final MusicOutput _output;
  bool _inFront = true;
  bool _playing = false;
  bool _working = false;
  bool _again = false;
  Timer? _retry;

  void start() {
    WidgetsBinding.instance.addObserver(this);
    refresh();
  }

  @visibleForTesting
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    _retry?.cancel();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    _inFront = state == AppLifecycleState.resumed;
    refresh();
  }

  /// Call after the Music setting changed.
  Future<void> refresh() async {
    _retry?.cancel();
    _again = true;
    // One change at a time, or a late "play" could follow a "pause".
    if (_working) return;
    _working = true;
    while (_again) {
      _again = false;
      final wanted = _inFront && Progress.instance.music;
      if (wanted == _playing) continue;
      try {
        if (!wanted) {
          await _output.pause();
          _playing = false;
        } else if (await _output.isBusy()) {
          _retry?.cancel();
          _retry = Timer(retryDelay, refresh);
        } else {
          await _output.play();
          _playing = true;
        }
      } catch (_) {
        // Music is never worth an error; the next refresh tries again.
      }
    }
    _working = false;
  }
}
