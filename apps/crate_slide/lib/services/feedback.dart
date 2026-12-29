import 'dart:async';
import 'dart:io';

import 'package:audioplayers/audioplayers.dart';
import 'package:flutter/services.dart';

import 'progress.dart';

/// Bundled effects in assets/sounds (made by scripts/make_sounds.py).
enum Sfx {
  tap,
  place,
  pop,
  clear,
  error,
  bonus,
  win,
  lose,
  tick,
  whoosh,
  slide,
  pour,
}

/// Plays effects and haptics if the player left them on. Never throws.
abstract final class Fx {
  // There is no audio plugin in widget tests.
  static final _hasAudio = !Platform.environment.containsKey('FLUTTER_TEST');
  static final _players = <Sfx, Future<AudioPlayer>>{};

  static Future<AudioPlayer> _create(Sfx sfx) async {
    final player = AudioPlayer();
    await player.setPlayerMode(PlayerMode.lowLatency);
    // Mix with the player's own music instead of stopping it.
    await player.setAudioContext(
      AudioContext(
        android: const AudioContextAndroid(
          contentType: AndroidContentType.sonification,
          usageType: AndroidUsageType.game,
          audioFocus: AndroidAudioFocus.none,
        ),
      ),
    );
    await player.setReleaseMode(ReleaseMode.stop);
    await player.setSource(AssetSource('sounds/${sfx.name}.wav'));
    return player;
  }

  static Future<void> play(Sfx sfx, {double volume = 0.8}) async {
    if (!_hasAudio || !Progress.instance.sound) return;
    try {
      final player = await (_players[sfx] ??= _create(sfx));
      await player.stop();
      await player.setVolume(volume);
      await player.resume();
    } catch (_) {
      _players.remove(sfx);
    }
  }

  static void _haptic(Future<void> Function() kind) {
    if (Progress.instance.vibration) unawaited(kind());
  }

  static void light() => _haptic(HapticFeedback.selectionClick);
  static void medium() => _haptic(HapticFeedback.mediumImpact);
  static void heavy() => _haptic(HapticFeedback.heavyImpact);
}
