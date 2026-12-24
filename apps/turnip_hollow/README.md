# Turnip Hollow

A cozy 3D farm-life game. Till, plant, water and harvest through four seasons of
seven days each. Fish in the lake, chop trees, mine the quarry, pick wild things,
befriend five neighbours, help with requests and rebuild six old places. A day takes
about three and a half minutes and time stands still on every card. Staying up past
midnight only costs some energy, and planted crops survive a change of season.

Built like `apps/gulp_town`: a Three.js game in `game/`, bundled into the offline
page `assets/game/index.html` and shown in a WebView. Flutter handles ads, saving,
haptics and settings. The page talks to the app through a `Mav` channel, and the
app talks back through `window.TurnipHollow`.

```bash
cd game
npm ci
npm test               # rules, plus an automatic farmer that plays a whole year
npm run build          # rewrites ../assets/game/index.html: commit the result
node tools/check.mjs   # plays the page in a browser (needs Playwright)
node tools/store.mjs   # store pictures and launcher icons (needs Playwright)
```

Open `assets/game/index.html` in any browser to play. Tap a place to go there and use
it, or drag to walk and hold the big button to work. On a keyboard: arrow keys or
WASD, Space to use, B for the bag, M mutes, Esc pauses. Rewarded extras only appear
inside the app.

Crops, prices, neighbours, projects and goals are lists in `game/src/data.js`; the map
and the rules are in `game/src/core.js`. Run `npm test` after changing them: it prints
how the automatic farmer does. Models and season colours are in `game/src/models.js`,
the cards (shop, bag, talk) in `game/src/sheets.js`. Ad IDs, including the AdMob app
ID, are in `lib/ads_config.dart`.
