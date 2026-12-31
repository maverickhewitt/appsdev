import 'dart:math';

import '../characters/character.dart';

/// The order in which a character talks, listens and answers.
class Conversation {
  Conversation(
    this.character, {
    required this.say,
    required this.listen,
    required this.canHear,
    required this.stopped,
    this.onScare,
    Random? random,
  }) : _random = random ?? Random();

  final Character character;

  /// Plays a clip (asset path) with its text; done when it ends.
  final Future<void> Function(String clip, String text) say;

  /// True once the friend has said something, false if they stay silent.
  final Future<bool> Function(Duration patience) listen;

  /// False when the owner gave no microphone access.
  final bool Function() canHear;
  final bool Function() stopped;
  final void Function()? onScare;
  final Random _random;

  static const _afterQuestion = Duration(milliseconds: 4500);
  static const _afterLine = Duration(milliseconds: 2000);

  late final List<int> _replies = [
    for (var i = 0; i < character.replies.length; i++) i,
  ]..shuffle(_random);
  int _nextReply = 0;
  bool _nudged = false;

  Future<void> run() async {
    final c = character;
    for (final (i, line) in c.lines.indexed) {
      if (stopped()) return;
      if (line.scare) onScare?.call();
      await say('voices/${c.id}_line$i.ogg', line.text);
      if (stopped() || i == c.lines.length - 1) return;

      final answer = line.answer;
      if (!canHear()) {
        // Without a microphone: leave time to talk and answer anyway, since
        // the answers fit whatever the friend said.
        await listen(Duration(milliseconds: 1500 + _random.nextInt(1500)));
        if (stopped()) return;
        if (answer != null && !line.scare) {
          await say('voices/${c.id}_answer$i.ogg', answer);
        }
        continue;
      }

      var heard = await listen(answer == null ? _afterLine : _afterQuestion);
      if (stopped()) return;
      if (!heard && answer != null && !line.scare && !_nudged) {
        _nudged = true;
        await say('voices/${c.id}_nudge.ogg', c.nudge);
        if (stopped()) return;
        heard = await listen(_afterQuestion);
        if (stopped()) return;
      }
      if (!heard) continue;
      if (answer != null) {
        await say('voices/${c.id}_answer$i.ogg', answer);
      } else {
        await _reply();
      }
      // They may talk back once more before the story goes on.
      if (stopped()) return;
      if (await listen(_afterLine) && !stopped()) await _reply();
    }
  }

  Future<void> _reply() {
    final i = _replies[_nextReply++ % _replies.length];
    return say('voices/${character.id}_reply$i.ogg', character.replies[i]);
  }
}
