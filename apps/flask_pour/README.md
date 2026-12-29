# Flask Pour

A water sort puzzle: pour colors between flasks until each one holds a single
color. 600 stored levels, then endless recolored versions of them. Every 5th
level is a mystery level with hidden layers.

- `lib/game/flask_game.dart`: rules, undo, extra tube, save and resume
- `lib/game/solver.dart`: finds solutions, dead ends and the par for stars
- `lib/game/levels.dart`, `level_data.dart`: difficulty curve and level data
- `lib/widgets/flask_paint.dart`: draws flasks, liquid, corks and symbols
- `lib/widgets/flask_board.dart`: layout, taps and all board animations
- `lib/screens/`: home, levels, game, help and settings

Make the levels again (about a minute; players' saves refer to level numbers,
so avoid this after release): `dart run tool/make_levels.dart`

Draw the store pictures and launcher icons again:
`flutter test tool/store_test.dart` (with `--dart-define=PREVIEW=true` it also
writes `store/screenshot-5.png` to `-9.png` of other screens; delete those).

Music: `lib/services/music.dart` plays `assets/music/theme.ogg`, composed by
`python3 scripts/make_music.py flask_pour` (run from the repo root).
