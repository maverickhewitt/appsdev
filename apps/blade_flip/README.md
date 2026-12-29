# Blade Flip

A 3D slicing game. Each tap flips the blade forward. The sharp edge cuts things in
two, the tip sticks in a table, the back of the blade bounces off, and a fall between
the tables ends the run. Red mats end it too. The last flip goes into a pillar that
multiplies the coins by up to 10. Coins buy 12 blades.

Built like `apps/otter_ferry`: a Three.js game in `game/`, bundled into the offline
page `assets/game/index.html` and shown in a WebView. Flutter handles ads, saving,
haptics and settings. The page talks to the app through a `Mav` channel, and the
app talks back through `window.BladeFlip`.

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

Courses are made from the stage number, and a test plays them with an automatic
player. Physics and courses are in `game/src/core.js`. `game/src/models.js` builds the
things and cuts them in two; only objects are ever sliced. No banner shows while a
stage runs.

`game/src/kit.js`, `game/src/synth.js` and `game/tools/studio.mjs` are the same files in
Dough Rush, Shelf Sort, Gate Swarm, Helix Drop and Blade Flip: change them together.
Ad IDs, including the AdMob app ID, are in `lib/ads_config.dart`.
