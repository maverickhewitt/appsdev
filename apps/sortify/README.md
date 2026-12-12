# Sortify

Ball sort puzzle. Package `com.mavdevelopment.sortify`.

- `lib/game/model.dart` – tubes, move rules, win/stuck detection.
- `lib/game/solver.dart` – DFS solver (verifies every level, powers hints).
- `lib/game/generator.dart` – seeded levels, 3 → 12 colors, always solvable.
- `lib/game/board_view.dart` – tubes, tap-to-pour, arc animation.
- `lib/ads_config.dart` – AdMob IDs (**test IDs until real ones are added**).

Monetization: banner on home + game; interstitial after a level (from level 4, capped) and on restart; rewarded for +1 tube (once per level), +5 undos (5 free per level), +3 hints.
