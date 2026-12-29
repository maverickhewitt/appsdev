# Brick Zap

Neon ball-and-brick shooter: drag down to aim, fire a stream of balls, break the
numbered bricks before they reach the red line. Endless classic mode, 100 stages,
ball skins for gems. Flutter only, offline, ads through `packages/mav_ads`.

- `lib/game/zap_game.dart` rules and fixed-step physics (pure Dart, deterministic;
  the aiming preview plays the shot on a copy of the board)
- `lib/game/bot.dart` simple player that tunes and proves the stages
- `lib/game/stage_data.dart` generated stages, each with the bot's winning shots
- `lib/game/skins.dart` ball looks and prices
- `lib/widgets/board_controller.dart` real-time loop and effects,
  `zap_painter.dart` drawing, `zap_board.dart` gestures and ticker
- `lib/services/progress.dart` saves (best score, stars, gems, runs)

Regenerate stages after any physics change: `dart run tool/make_stages.dart`
(about a minute). `dart run tool/classic_stats.dart` shows how long classic runs last.
Store pictures and launcher icons: `flutter test tool/store_test.dart`.

Music: `lib/services/music.dart` plays `assets/music/theme.ogg`, composed by
`python3 scripts/make_music.py brick_zap` (run from the repo root).
