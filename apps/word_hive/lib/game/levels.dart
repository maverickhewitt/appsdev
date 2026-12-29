import 'crossword.dart';
import 'levels.g.dart';

export 'crossword.dart';

final _lines = levelsData.trim().split('\n');

int get levelCount => _lines.length;
const levelsPerChapter = 20;
int get chapterCount => levelCount ~/ levelsPerChapter;

/// Level [i], counted from 0.
Level loadLevel(int i) => Level.decode(_lines[i]);

/// All words the game accepts.
final Set<String> dictionary = dictionaryData
    .trim()
    .split(RegExp(r'\s+'))
    .toSet();
