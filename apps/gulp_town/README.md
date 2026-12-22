# Gulp Town

Slide a hungry mouth around a tiny island. Eating small things makes it grow, so
bigger things fit. Swallow the island's landmark before time runs out to reach the
next island. Eating streaks, Frenzy, surprise gifts and golden food keep a run lively.

Built like `apps/sweet_squish`: a Three.js game in `game/`, bundled into the offline
page `assets/game/index.html` and shown in a WebView. Flutter handles ads, saving,
haptics and settings. The page talks to the app through a `Mav` channel, and the
app talks back through `window.GulpTown`.

```bash
cd game
npm ci
npm test         # rules, plus automatic players
npm run build    # rewrites ../assets/game/index.html: commit the result
node tools/store.mjs   # store pictures and launcher icons (needs Playwright)
```

Open `assets/game/index.html` in any browser to play. Drag or use the arrow keys,
M mutes, Esc pauses. The rewarded extra only appears inside the app.

Difficulty and bonus numbers are in `game/src/core.js`, islands and models in
`game/src/models.js`. Ad IDs, including the AdMob app ID, are in `lib/ads_config.dart`.
