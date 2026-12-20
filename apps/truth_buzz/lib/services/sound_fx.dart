import 'package:audioplayers/audioplayers.dart';

import 'progress.dart';

/// Plays bundled offline WAV effects; never throws if audio is unavailable.
class SoundFx {
  SoundFx._();
  static final SoundFx instance = SoundFx._();

  AudioPlayer? _scanPlayer;
  AudioPlayer? _fxPlayer;

  Future<void> startScanLoop() async {
    if (!Progress.instance.sound) return;
    try {
      _scanPlayer ??= AudioPlayer();
      await _scanPlayer!.setReleaseMode(ReleaseMode.loop);
      await _scanPlayer!.play(AssetSource('sounds/scan_beep.wav'), volume: 0.7);
    } catch (_) {}
  }

  Future<void> stopScanLoop() async {
    try {
      await _scanPlayer?.stop();
    } catch (_) {}
  }

  Future<void> playTruth() => _playOneShot('sounds/truth_chime.wav');
  Future<void> playLie() => _playOneShot('sounds/lie_buzzer.wav');
  Future<void> playSuspicious() => _playOneShot('sounds/suspicious_boing.wav');

  Future<void> _playOneShot(String asset) async {
    if (!Progress.instance.sound) return;
    try {
      _fxPlayer ??= AudioPlayer();
      await _fxPlayer!.stop();
      await _fxPlayer!.setReleaseMode(ReleaseMode.stop);
      await _fxPlayer!.play(AssetSource(asset), volume: 0.9);
    } catch (_) {}
  }
}
