# Helix Drop

A 3D tower smasher. Hold to smash down through the turning rings, let go before a
dark wedge. Smashing without a stop fills the meter; a full one sets the ball on fire,
and then dark wedges break too. Every fifth tower is a giant. Gems buy 12 balls.

Built like `apps/otter_ferry`: a Three.js game in `game/`, bundled into the offline
page `assets/game/index.html` and shown in a WebView. Flutter handles ads, saving,
haptics and settings. The page talks to the app through a `Mav` channel, and the
app talks back through `window.HelixDrop`.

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

Towers are made from their number, and a test plays them with an automatic player.
Difficulty is `spec` in `game/src/core.js`; rings, balls and colors are in
`game/src/models.js`.

`game/src/kit.js`, `game/src/synth.js` and `game/tools/studio.mjs` are the same files in
Dough Rush, Shelf Sort, Gate Swarm, Helix Drop and Blade Flip: change them together.
Ad IDs, including the AdMob app ID, are in `lib/ads_config.dart`.
