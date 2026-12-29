# Word Hive

Letter-wheel word puzzle: swipe letters to fill a crossword. 320 levels in 16
chapters, bonus words that fill the Honey Jar, and coin or video hints. Offline.

- `lib/game/` rules, level format and `levels.g.dart` (levels + dictionary)
- `lib/screens/` home, chapters, game, settings
- `lib/widgets/` letter wheel, crossword and effects, painted scenes, pieces
- `lib/services/progress.dart` coins, jar, finished levels, saved games
- `tool/words/` SCOWL word list plus our hand-kept filter lists

New levels, after editing `tool/words/` (saves of changed levels start over):
`dart run tool/make_levels.dart && dart format lib/game`

Store pictures and icons: `flutter test tool/store_test.dart`

Word list license: `assets/licenses/word_lists.txt` (keep it in the bundle).

Music: `lib/services/music.dart` plays `assets/music/theme.ogg`, composed by
`python3 scripts/make_music.py word_hive` (run from the repo root).
