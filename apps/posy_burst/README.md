# Posy Burst

An endless 3D garden game. Plants grow by themselves; tapping a ripe flower bursts
every ripe neighbour of the same kind. Groups of 5, 8 and 11 leave a watering can
(row and column), a beehive (one whole kind) or a sun (everything around it), and
these set each other off. Picking fills the meter for a Bloom Rush, when everything
grows at once and swiping picks it all. There is no way to lose: levels, gardens and
upgrades just go on.

Built like `apps/gulp_town`: a Three.js game in `game/`, bundled into the offline
page `assets/game/index.html` and shown in a WebView. Flutter handles ads, saving,
haptics and settings. The page talks to the app through a `Mav` channel, and the
app talks back through `window.PosyBurst`.

```bash
cd game
npm ci
npm test               # rules, plus a casual and a keen automatic player
npm run build          # rewrites ../assets/game/index.html: commit the result
node tools/check.mjs   # plays the page in a browser (needs Playwright)
node tools/store.mjs   # store pictures and launcher icons (needs Playwright)
```

Open `assets/game/index.html` in any browser to play. M mutes, Esc pauses. Rewarded
extras only appear inside the app.

Speeds, prices and level lengths are at the top of `game/src/core.js`; run
`npm test` after changing them, it prints how each player does. Flowers, gardens and
decorations are in `game/src/models.js`. Ad IDs, including the AdMob app ID, are in
`lib/ads_config.dart`.
