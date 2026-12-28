# Satay Dash

A 3D night-market cooking game. Tap raw food to grill it, tap it again when it is
golden to serve it, and tap the stands for drinks. Cooked food nobody wants yet goes
to the warm tray; food left on the grill burns. Each night has a number of coins to
earn, and coins buy upgrades between nights.

Built like `apps/gulp_town`: a Three.js game in `game/`, bundled into the offline
page `assets/game/index.html` and shown in a WebView. Flutter handles ads, saving,
haptics and settings. The page talks to the app through a `Mav` channel, and the
app talks back through `window.SatayDash`.

```bash
cd game
npm ci
npm test               # rules, plus automatic players of three speeds
npm run build          # rewrites ../assets/game/index.html: commit the result
node tools/check.mjs   # plays the page in a browser (needs Playwright)
node tools/store.mjs   # store pictures and launcher icons (needs Playwright)
```

Open `assets/game/index.html` in any browser to play. M mutes, Esc pauses. Rewarded
extras only appear inside the app.

Menu, prices, upgrades and difficulty are at the top of `game/src/core.js`; run
`npm test` after changing them, it prints how each player does. Food, customers and
markets are in `game/src/models.js`. Ad IDs, including the AdMob app ID, are in
`lib/ads_config.dart`.
