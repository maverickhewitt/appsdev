# Crown Grid

Logic puzzle: one crown per row, column and colored region, and no two crowns
touch. 150 boards for each size from 5×5 to 9×9, plus a Daily Crown with a
streak. Everything works offline.

- `lib/game/puzzle.dart`: board format, clash rule and uniqueness solver
- `lib/game/logic.dart`: deductions behind the hints and the difficulty grade
- `lib/game/crown_game.dart`: marks, undo, mistakes, saving
- `lib/game/daily.dart`: date → board, streaks
- `lib/game/boards.dart`: generated board data (do not edit)
- `lib/widgets/`: board painter and touch handling, crown and × art, confetti
- `lib/screens/`: home, board list, daily, game, how to play, settings

Rebuild the boards with `dart run tool/generate_boards.dart` (fixed seed;
changing them shifts players' saved progress). Redraw the store pictures and
launcher icons with `flutter test tool/store_test.dart`.
