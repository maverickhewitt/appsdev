# Big Beak Dive

A 3D diving game. Drag to steer a pelican down past jellyfish to a treasure chest,
then back up through schools of fish, scooping them into its beak. A bubble takes
the first sting; the next one on the way down only turns the pelican round early, and
one on the way up costs three fish. A full beak starts a dash that catches everything
and bursts jellyfish. Coins buy upgrades, and deeper water has other fish.

Built like `apps/gulp_town`: a Three.js game in `game/`, bundled into the offline
page `assets/game/index.html` and shown in a WebView. Flutter handles ads, saving,
haptics and settings. The page talks to the app through a `Mav` channel, and the
app talks back through `window.BigBeakDive`.

```bash
cd game
npm ci
npm test               # rules, plus a casual and a keen automatic player
npm run build          # rewrites ../assets/game/index.html: commit the result
node tools/check.mjs   # plays the page in a browser (needs Playwright)
node tools/store.mjs   # store pictures and launcher icons (needs Playwright)
```

Open `assets/game/index.html` in any browser to play. Drag or use the left and right
arrow keys, M mutes, Esc pauses. Rewarded extras only appear inside the app.

Depths, prices and speeds are at the top of `game/src/core.js`; run `npm test` after
changing them, it prints how each player does. The pelican, fish and seas are in
`game/src/models.js`. Ad IDs, including the AdMob app ID, are in `lib/ads_config.dart`.
