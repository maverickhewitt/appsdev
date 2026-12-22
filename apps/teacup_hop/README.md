# Teacup Hop

Tap to hop Mochi to the next teacup; hold longer for a bigger hop. Cups sink if
Mochi waits, land in the middle for a "Perfect!" combo, and collect sugar stars.

The game itself is Three.js, in `game/`. It is bundled into one offline page,
`assets/game/index.html`, which `lib/screens/game_screen.dart` shows in a
WebView. Flutter handles ads, saving, haptics and settings, and the two talk
through a `Mav` channel (page to app) and `window.TeacupHop` (app to page).

```bash
cd game
npm ci
npm test         # rules, plus an automatic player that must pass every cup
npm run build    # rewrites ../assets/game/index.html: commit the result
node tools/store.mjs   # store pictures and launcher icons (needs Playwright)
```

Open `assets/game/index.html` in any browser to play. Space, Enter or Up hops, M
mutes, Esc pauses. Add `?bot` to watch the automatic player, or `?seed=4` for the
same cups every time.

Difficulty is set at the top of `game/src/core.js`. Ad IDs, including the AdMob
app ID, are in `lib/ads_config.dart`.
