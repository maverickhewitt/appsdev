# Skyfire Drake

A dragon races down a three-lane sky road, breathing fire by itself. Slide left and
right to dodge pillars, burn monsters and beat titans. Levels bring three power rings
to fly through, so the action never stops. Gems unlock dragons (looks only) and places.

Built like `apps/gulp_town`: a Three.js game in `game/`, bundled into the offline
page `assets/game/index.html` and shown in a WebView. Flutter handles ads, saving,
haptics and settings. The page talks to the app through a `Mav` channel, and the
app talks back through `window.SkyfireDrake`.

```bash
cd game
npm ci
npm test         # rules, plus automatic players
npm run build    # rewrites ../assets/game/index.html: commit the result
node tools/store.mjs   # store pictures and launcher icons (needs Playwright)
```

Open `assets/game/index.html` in any browser to play. Drag or use the left and right
arrow keys, M mutes, Esc pauses. Rewarded extras only appear inside the app.

Difficulty is in `game/src/core.js`, dragons, places and their prices in
`game/src/models.js`, light and the film look in `game/src/fx.js`. Ad IDs, including
the AdMob app ID, are in `lib/ads_config.dart`.
