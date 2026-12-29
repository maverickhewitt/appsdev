# Shelf Sort

A 3D sorting puzzle. Drag goods between shelves; three of a kind on one shelf clear
it, and the row behind slides forward. Quick matches build a combo. The level is won
when every shelf is empty and lost when the clock runs out. Magnet, Shuffle and
Freeze help. Four aisles take turns: Supermarket, Bakery, Toy Corner, Night Market.

Built like `apps/otter_ferry`: a Three.js game in `game/`, bundled into the offline
page `assets/game/index.html` and shown in a WebView. Flutter handles ads, saving,
haptics and settings. The page talks to the app through a `Mav` channel, and the
app talks back through `window.ShelfSort`.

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

Levels are made from their number, and a test plays 330 of them to the end. Difficulty
and aisles are in `game/src/core.js`; the goods are in `game/src/models.js`. The
banner always shows, because nothing is ever dragged down there.

`game/src/kit.js`, `game/src/synth.js` and `game/tools/studio.mjs` are the same files in
Dough Rush, Shelf Sort, Gate Swarm, Helix Drop and Blade Flip: change them together.
Ad IDs, including the AdMob app ID, are in `lib/ads_config.dart`.
