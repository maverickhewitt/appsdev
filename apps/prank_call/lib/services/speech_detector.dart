import 'dart:math';
import 'dart:typed_data';

/// Decides from the loudness of the microphone whether somebody talks.
/// Only the volume is used: what is said is never recognised or kept.
class SpeechDetector {
  /// Quietest level (dB, 0 = maximum) that can count as talking.
  static const _minLevel = -50.0;

  /// Talking must be this much louder than the room.
  static const _aboveRoom = 10.0;

  static const _startMs = 160;
  static const _endMs = 900;
  static const _longestMs = 8000;

  double _room = -60;
  double _loudMs = 0;
  double _quietMs = 0;
  double _talkMs = 0;

  /// The friend has started to talk.
  bool started = false;

  /// The friend talked and is now quiet (or goes on and on).
  bool finished = false;

  /// Forgets the last sentence, but not how loud the room is.
  void reset() {
    _loudMs = _quietMs = _talkMs = 0;
    started = finished = false;
  }

  /// [level] in dB over the last [ms] milliseconds.
  void add(double level, double ms) {
    final loud = level > max(_minLevel, _room + _aboveRoom);
    // Falls fast to a quieter room, and slowly gets used to a steady noise.
    _room = level < _room
        ? _room + (level - _room) * min(1, ms / 200)
        : min(level, _room + 3 * ms / 1000);
    _room = max(_room, -80);

    if (loud) {
      _loudMs += ms;
      _quietMs = 0;
    } else {
      _quietMs += ms;
      // Drops single clicks and bumps, but not the gaps between syllables.
      if (!started) _loudMs = max(0, _loudMs - ms / 2);
    }
    if (_loudMs >= _startMs) started = true;
    if (started) {
      _talkMs += ms;
      if (_quietMs >= _endMs || _talkMs >= _longestMs) finished = true;
    }
  }

  /// Loudness in dB of 16-bit little-endian samples.
  static double levelOf(Uint8List pcm) {
    final data = ByteData.sublistView(pcm);
    final n = pcm.length ~/ 2;
    if (n == 0) return -100;
    var sum = 0.0;
    for (var i = 0; i < n; i++) {
      final s = data.getInt16(i * 2, Endian.little) / 32768;
      sum += s * s;
    }
    return max(-100, 10 * log(sum / n + 1e-12) / ln10);
  }
}
