# Crate Slide

Sliding crate puzzle: drag the wooden crates of a 6x6 yard along their grain
until the golden crate can leave through the gate. 280 levels in four packs.

- `lib/game/level.dart` – crates, levels, stars and the compact level format
- `lib/game/solver.dart` – breadth-first search: par, hints, hardest start
- `lib/game/slide_game.dart` – moves, undo, saving (one crate = one move)
- `lib/game/level_data.dart` – the levels, made by the tool below
- `lib/services/progress.dart` – best moves, stars, unlocking, hints, resume
- `lib/widgets/yard_view.dart` – dragging and animation; `crate_painter.dart`
  and `yard_painter.dart` draw everything

Make the levels again (same seed, same levels; about half an hour):
`dart compile exe tool/make_levels.dart -o /tmp/make_levels && /tmp/make_levels`

Redraw store pictures and icons: `flutter test tool/store_test.dart`

The tests solve every shipped level again and check its par.
