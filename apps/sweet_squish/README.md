# Sweet Squish

Drop squishy desserts into a bowl. Two the same merge into the next one, and the
run ends when the bowl stays too full. Merges fill the Sugar Rush bar (double
points), points earn surprise gifts, and golden and rainbow sweets turn up along
the way.

Built like `apps/teacup_hop`: a Three.js game in `game/`, bundled into the offline
page `assets/game/index.html` and shown in a WebView. Flutter handles ads, saving,
haptics and settings. The page talks to the app through a `Mav` channel, and the
app talks back through `window.SweetSquish`.

```bash
cd game
npm ci
npm test         # rules, plus an automatic player
npm run build    # rewrites ../assets/game/index.html: commit the result
node tools/store.mjs   # store pictures and launcher icons (needs Playwright)
```

Open `assets/game/index.html` in any browser to play. Arrow keys aim, Space drops,
S shakes, M mutes, Esc pauses. Rewarded extras only appear inside the app.

Bonus and difficulty numbers are in `game/src/core.js`. Ad IDs, including the
AdMob app ID, are in `lib/ads_config.dart`.
