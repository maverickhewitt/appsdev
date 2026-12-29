import 'level.dart';
import 'level_data.dart';

/// A set of levels of similar difficulty.
class LevelPack {
  LevelPack(this.id, this.name, this.starsNeeded);

  /// Used in save keys: never change it.
  final String id;
  final String name;

  /// Total stars that open this pack.
  final int starsNeeded;

  late final List<Level> levels = [
    for (final code in levelData[name]!) Level.parse(code),
  ];
}

final packs = [
  LevelPack('b', 'Beginner', 0),
  LevelPack('i', 'Intermediate', 45),
  LevelPack('a', 'Advanced', 150),
  LevelPack('m', 'Master', 270),
];
