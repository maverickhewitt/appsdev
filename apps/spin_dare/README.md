# Spin Dare

Party tools in one Android app: a custom spin wheel, Truth or Dare, a finger
chooser and spin the bottle. Entertainment app, 13+, strictly clean prompts.

- `lib/game/` pure logic: `spin_physics.dart` (friction model, fair targets),
  `wheel.dart` (slices, presets), `wheel_themes.dart`, `decks.dart` + `decks/`
  (prompts, no-repeat bag), `party.dart`, `finger_chooser.dart`, `streak.dart`
- `lib/widgets/` wheel, bottle and card painters, `SpinController`, text field,
  unlock dialog; `lib/screens/` one file per screen
- `lib/services/progress.dart` saves and unlocks; `lib/ads_config.dart` ad IDs

Streak stars: 1 for the first launch each day, 2 more on every 7th day in a row.
Themes cost 5, decks 7; a rewarded video opens one until the app closes.

Adding prompts: edit `lib/game/decks/*.dart`, then run `flutter test`. It checks
counts, near duplicates and the banned-word list in `test/decks_test.dart`.

Store pictures and launcher icons: `flutter test tool/store_test.dart`.
