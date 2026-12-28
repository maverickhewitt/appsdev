# Ten Pop: Number Match Puzzle

Tap two numbers that are equal or add up to 10 and that see each other along a
row (also around row ends), a column or a diagonal. Clear the board. Stage mode
has a rising score multiplier; the daily board has a streak.

- `lib/game/board.dart` rules; `game.dart` score, combo, + charges, undo, save
- `lib/game/levels.dart` picks the board for a stage or day; stages past 300 and
  later years reuse boards with the digits swapped, which keeps them solvable
- `lib/game/boards.dart` 300 stage and 366 daily boards (generated)
- `lib/screens/`, `lib/widgets/board_view.dart` UI and board animation
- `lib/services/progress.dart` saved progress, streak and settings
- `test/solutions.txt` one winning line per board, replayed by the tests

New boards and solutions: `dart run tool/make_boards.dart` (about 30 seconds).
This changes the board of saved stages, so do it only before a release.
Store pictures and launcher icons: `flutter test tool/store_test.dart`.
