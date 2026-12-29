# Nono Bloom

Nonogram puzzle game: row and column clues tell which squares to fill, and the
solved grid turns into colored pixel art. 108 curated pictures (5×5, 10×10,
15×15) plus a Daily Picture made by a seeded generator.

- `lib/game/pictures.dart`: the art, one palette letter per square, in play order
- `lib/game/solver.dart`: line solver; every picture must be solvable without guessing
- `lib/game/daily.dart`: Daily Picture generator and streak. Changing it changes
  the pictures of all dates, so leave it alone once released
- `lib/game/nono_game.dart`: rules of one puzzle (marks, hearts, hints, save)
- `lib/services/progress.dart`: solved pictures, packs, saves, settings
- `lib/widgets/board.dart`: board painting, touch strokes, reveal animation
- `lib/screens/`: home, game, gallery + calendar, settings

To add a picture, append a `Picture` to `pictures.dart` (names are save keys: do
not rename released ones), update the counts in `test/pictures_test.dart`, and
run `flutter test`: it fails if the picture is ambiguous or needs guessing.

Store pictures and launcher icons: `flutter test tool/store_test.dart`.
