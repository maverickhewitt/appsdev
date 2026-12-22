# Pancake Stack: Syrup Sky Tower

One-tap 3D stacking arcade game starring Pat the Butter Buddy. Drop sliding
pancakes right on the center for "Sweet!" combos, widen your stack on a 5-combo
streak, collect floating berry stars, and climb from honey morning to starry
midnight.

The game itself is Three.js, in `game/`. It is bundled into one offline page,
`assets/game/index.html`, which `lib/screens/game_screen.dart` displays in a
WebView. Flutter handles AdMob ads, UMP consent, high-score storage, haptics,
and settings; the two communicate via a `Mav` JS channel (page to app) and
`window.PancakeStack` (app to page).

```bash
cd game
npm ci
npm test              # physics rules, bot run, and procedural music-box loop
npm run build         # rebuilds ../assets/game/index.html (commit the result)
node tools/store.mjs  # store pictures and launcher icons (needs Playwright)
```

Open `assets/game/index.html` in any browser to play. Space or Enter drops a
pancake. Add `?bot` to watch the automatic player, or `?seed=4` for a fixed
sequence.

Tuning constants live at the top of `game/src/core.js`. All 5 AdMob IDs
(including `admobAppId`, which Gradle reads automatically) are in
`lib/ads_config.dart`.
