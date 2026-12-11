import 'dart:async';

import 'package:audioplayers/audioplayers.dart';
import 'package:flutter/services.dart';

/// Looping ringtone + vibration for the incoming-call screen.
class Ringer {
  final AudioPlayer _player = AudioPlayer();
  Timer? _buzz;

  Future<void> start({required bool vibrate}) async {
    try {
      await _player.setReleaseMode(ReleaseMode.loop);
      await _player.play(AssetSource('sounds/ringtone.wav'), volume: 1);
    } catch (_) {}
    if (vibrate) {
      HapticFeedback.vibrate();
      _buzz = Timer.periodic(
        const Duration(milliseconds: 1400),
        (_) => HapticFeedback.vibrate(),
      );
    }
  }

  Future<void> stop() async {
    _buzz?.cancel();
    _buzz = null;
    try {
      await _player.stop();
    } catch (_) {}
  }

  Future<void> dispose() async {
    await stop();
    await _player.dispose();
  }
}
