import 'package:audioplayers/audioplayers.dart';

/// Offline WAV sound player; fails silently when audio hardware is absent.
class SoundPlayer {
  SoundPlayer._();
  static final SoundPlayer instance = SoundPlayer._();

  AudioPlayer? _player;
  String? _currentAsset;

  Future<void> play(String asset, {bool loop = false, double volume = 1.0}) async {
    try {
      _player ??= AudioPlayer();
      await _player!.stop();
      await _player!.setReleaseMode(loop ? ReleaseMode.loop : ReleaseMode.stop);
      _currentAsset = asset;
      await _player!.play(AssetSource(asset), volume: volume);
    } catch (_) {}
  }

  Future<void> stop() async {
    _currentAsset = null;
    try {
      await _player?.stop();
    } catch (_) {}
  }

  String? get currentAsset => _currentAsset;
}
