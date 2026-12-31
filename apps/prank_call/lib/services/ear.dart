import 'dart:async';
import 'dart:typed_data';

import 'package:flutter/foundation.dart';
import 'package:record/record.dart';

import 'speech_detector.dart';

/// Hears whether the friend talks to the character. The sound is measured in
/// memory and dropped at once: nothing is recorded, saved or sent.
class Ear {
  static const _rate = 16000;

  /// 20 ms of 16-bit mono.
  static const _frame = _rate ~/ 50 * 2;

  final AudioRecorder _mic = AudioRecorder();
  final SpeechDetector _detector = SpeechDetector();
  StreamSubscription<Uint8List>? _sub;
  final BytesBuilder _rest = BytesBuilder();
  Completer<bool>? _waiting;
  bool _disposed = false;
  Future<void> _last = Future.value();

  /// One at a time, so quick taps on mute cannot mix up start and stop.
  Future<T> _queue<T>(Future<T> Function() job) {
    final result = _last.then((_) => job());
    _last = result.then((_) {}, onError: (_) {});
    return result;
  }

  static Future<bool> allowed({required bool ask}) async {
    final mic = AudioRecorder();
    try {
      return await mic.hasPermission(request: ask);
    } catch (e) {
      debugPrint('Microphone permission: $e');
      return false;
    } finally {
      unawaited(mic.dispose());
    }
  }

  /// The microphone works and is on.
  bool get on => _sub != null;

  Future<bool> start() => _queue(_start);

  Future<bool> _start() async {
    if (_disposed || on) return on;
    try {
      if (!await _mic.hasPermission(request: false)) return false;
      final stream = await _mic.startStream(
        const RecordConfig(
          encoder: AudioEncoder.pcm16bits,
          sampleRate: _rate,
          numChannels: 1,
          // Must not pause the character's voice, and must not be paused by it.
          audioInterruption: AudioInterruptionMode.none,
          androidConfig: AndroidRecordConfig(
            manageBluetooth: false,
            // The source with the same loudness on every phone.
            audioSource: AndroidAudioSource.voiceRecognition,
          ),
        ),
      );
      if (_disposed) {
        await _mic.stop();
        return false;
      }
      _sub = stream.listen(
        _onData,
        onError: (Object e) => debugPrint('Microphone: $e'),
      );
      return true;
    } catch (e) {
      debugPrint('Microphone unavailable: $e');
      return false;
    }
  }

  void _onData(Uint8List bytes) {
    if (_waiting == null) return;
    _rest.add(bytes);
    final data = _rest.takeBytes();
    var at = 0;
    for (; at + _frame <= data.length; at += _frame) {
      _detector.add(
        SpeechDetector.levelOf(Uint8List.sublistView(data, at, at + _frame)),
        20,
      );
      if (_detector.finished) return _finish(true);
    }
    _rest.add(Uint8List.sublistView(data, at));
  }

  void _finish(bool heard) {
    _rest.clear();
    final waiting = _waiting;
    _waiting = null;
    waiting?.complete(heard);
  }

  /// Waits until the friend has said something: true once they are done,
  /// false if they did not start within [patience].
  Future<bool> listen(Duration patience) async {
    // Lets the character's last word fade out first.
    await Future<void>.delayed(const Duration(milliseconds: 300));
    if (_disposed) return false;
    _detector.reset();
    _rest.clear();
    final waiting = _waiting = Completer<bool>();
    final timer = Timer(patience, () {
      if (!_detector.started && identical(_waiting, waiting)) _finish(false);
    });
    // Never wait forever if the microphone goes away in mid-sentence.
    final limit = Timer(patience + const Duration(seconds: 10), () {
      if (identical(_waiting, waiting)) _finish(_detector.started);
    });
    final heard = await waiting.future;
    timer.cancel();
    limit.cancel();
    return heard;
  }

  Future<void> stop() => _queue(_stop);

  Future<void> _stop() async {
    final sub = _sub;
    _sub = null;
    // Muted in mid-sentence: the character did not hear it.
    if (_detector.started) _detector.reset();
    await sub?.cancel();
    try {
      await _mic.stop();
    } catch (_) {}
  }

  Future<void> dispose() async {
    _disposed = true;
    _finish(false);
    await stop();
    await _mic.dispose();
  }
}
