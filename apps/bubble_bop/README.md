# Bubble Bop

Bubble shooter with 160 levels and an endless mode. Flutter, Android only.

- `lib/game/`: rules in plain Dart. `hex_grid.dart` (board), `flight.dart`
  (fixed-step shot, also used for the aim line), `bubble_game.dart` (both
  modes, save format), `bot.dart` (computer player), `levels.dart` (generated).
- `lib/widgets/`: `bubble_art.dart` (drawing), `field_scene.dart` (animation
  state), `bubble_field.dart` (input, ticker, painters), dialogs.
- `lib/screens/`: home, level list, game, settings.
- `lib/services/`: saved progress, sound and vibration.

Levels: `dart run tool/make_levels.dart` rebuilds `levels.dart` (about ten
minutes). Bots play each candidate to set its shot budget, and `flutter test`
replays the shipped levels to prove that each can be won with three stars.

Store pictures and launcher icons: `flutter test tool/store_test.dart`.

Music: `lib/services/music.dart` plays `assets/music/theme.ogg`, composed by
`python3 scripts/make_music.py bubble_bop` (run from the repo root).
