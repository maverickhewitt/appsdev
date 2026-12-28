# Gleam Bay

A first-person car wash in a dark garage at night. A car rolls in under so much mud
that nobody can tell what it is. The player blasts it off, covers the car in foam,
rinses it, pulls out the dents and polishes the paint. 20 cars to find in four ranks,
things stuck in the mud for extra coins, a meter that starts a Gold Rush, six tools to
upgrade, and endless customers. No way to lose.

Built like `apps/gulp_town`: a Three.js game in `game/`, bundled into the offline
page `assets/game/index.html` and shown in a WebView. Flutter handles ads, saving,
haptics and settings. The page talks to the app through a `Mav` channel, and the
app talks back through `window.GleamBay`.

```bash
cd game
npm ci
npm test               # the dirt rules and the list of cars
npm run build          # rewrites ../assets/game/index.html: commit the result
node tools/check.mjs   # plays the page in a browser (needs Playwright)
node tools/store.mjs   # store pictures and launcher icons (needs Playwright)
```

Open `assets/game/index.html` in any browser to play. Hold and drag to clean, go to
the edge of the picture or use the arrows to walk around the car; the eye button shows
what is left. Rewarded extras (double pay, one free upgrade per car) only appear
inside the app.

Mud, foam, film and shine are small cells in a box around the car (`game/src/wash.js`),
sent to the shaders in `game/src/paint.js` as a 3D texture. Car shapes (`TYPES`) and the
cars to find (`FINDS`) are in `game/src/cars.js`, gloves, tools and stuck things in
`game/src/tools.js`, the garage in `game/src/bay.js`, everything else in
`game/src/main.js`. There are no picture files. Ad IDs, including the AdMob app ID, are
in `lib/ads_config.dart`.
