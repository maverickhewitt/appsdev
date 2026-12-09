# Arrow Exit

Tap-the-arrows escape puzzle. Package `com.mavdevelopment.arrowexit`.

- `lib/game/generator.dart` – seeded level generator (every level is solvable; see `test/`).
- `lib/game/board_view.dart` – board rendering, taps and animations.
- `lib/screens/` – home, game, settings.
- `lib/ads_config.dart` – AdMob unit IDs and store/privacy URLs (**replace test IDs before release**).
- `store/` – Play listing text, icon, feature graphic, privacy policy.

Monetization: banner on home + game, interstitial after a level (from level 4, capped to one every 2 breaks and 45s), rewarded for hints and +1 heart, app-open ad when returning to the app.
