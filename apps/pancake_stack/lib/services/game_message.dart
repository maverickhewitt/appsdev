import 'dart:convert';

/// One message from the game page (see `send` in game/src/main.js).
class GameMessage {
  const GameMessage(this.type, this.data);

  final String type;
  final Map<String, dynamic> data;

  /// Returns null for anything that is not a well-formed message.
  static GameMessage? parse(String raw) {
    try {
      final json = jsonDecode(raw);
      if (json is Map<String, dynamic> && json['type'] is String) {
        return GameMessage(json['type'] as String, json);
      }
    } on FormatException {
      // Not ours.
    }
    return null;
  }

  int number(String key) => (data[key] as num?)?.toInt() ?? 0;
  bool flag(String key) => data[key] == true;
}
