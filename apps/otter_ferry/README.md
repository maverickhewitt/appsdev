# Otter Ferry

A 3D harbour puzzle. Tap a boat and it sails out the way it points, if nothing is
in front of it. Animals board boats of their own colour in queue order, and a full
boat frees its dock. The level is lost when every dock holds a boat nobody at the
front is waiting for. Frozen boats start at level 9, mystery boats at level 14.

Built like `apps/gulp_town`: a Three.js game in `game/`, bundled into the offline
page `assets/game/index.html` and shown in a WebView. Flutter handles ads, saving,
haptics and settings. The page talks to the app through a `Mav` channel, and the
app talks back through `window.OtterFerry`.

```bash
cd game
npm ci
npm test               # rules, plus an automatic player
npm run build          # rewrites ../assets/game/index.html: commit the result
node tools/check.mjs   # plays the page in a browser (needs Playwright)
node tools/store.mjs   # store pictures and launcher icons (needs Playwright)
```

Open `assets/game/index.html` in any browser to play. M mutes, Esc pauses. Helpers
paid for with ads only appear inside the app.

Levels are made from their number, and each one is used only after its own solution
has been played through. Difficulty is `spec` in `game/src/core.js`; boats, animals
and harbours are in `game/src/models.js`. Ad IDs, including the AdMob app ID, are in
`lib/ads_config.dart`.
