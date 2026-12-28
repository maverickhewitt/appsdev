# Sum Grid

Crossword of equations: drag number tiles into the blanks until every equation,
across and down, is true. Four endless difficulties and a Daily Challenge.

- `lib/game/puzzle.dart`: grid model. `generator.dart`: layouts, numbers, blanks.
- `lib/game/logic.dart`: the step-by-step solver behind unique puzzles and hints.
- `lib/game/session.dart`: moves, undo, hints, saves. `daily.dart`: dates, streak.
- `lib/widgets/play_field.dart`: board, tray, dragging and effects on one canvas.
- `lib/screens/`: home, game, calendar, help, settings.
- `lib/ads_config.dart`: real AdMob IDs; Gradle reads the app ID from here.

Puzzles are made on the phone in a few milliseconds from their number or date.
Changing `generator.dart` or `rng.dart` therefore changes every puzzle; games in
progress are safe because a save holds its whole grid.

Tests: `flutter test`. Store pictures and icons: `flutter test tool/store_test.dart`.
