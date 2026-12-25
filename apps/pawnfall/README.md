# Pawnfall

Real chess with human fighters, in first person. You see the court through the eyes
of one piece, can jump to any other piece before you move, and every kind takes in
its own way: pawns punch, knights leap and slash, bishops call lightning, rooks swing
a war hammer, queens fire two pistols and kings kick. When the rival takes one of
yours, you see it from the victim's eyes. Every kind has three finishing moves, and
winning, losing and a draw each have their own closing scene. Eight rivals, three
arenas and army colours to buy. Two players share one phone: they pass it on after
every move, or split the screen (face to face or side by side), each half with its
own camera, map and finger. No blood: the fallen turn into embers.

Built like `apps/gulp_town`: a Three.js game in `game/`, bundled into the offline
page `assets/game/index.html` and shown in a WebView. Flutter handles ads, saving,
haptics and settings. The page talks to the app through a `Mav` channel, and the
app talks back through `window.Pawnfall`.

```bash
cd game
npm ci
npm test               # chess rules (move counts of known positions) and the rivals
npm run build          # rewrites ../assets/game/index.html: commit the result
node tools/check.mjs   # plays the page in a browser (needs Playwright)
node tools/store.mjs   # store pictures and launcher icons (needs Playwright)
```

Open `assets/game/index.html` in any browser to play. Swipe to look, tap a glowing
square to move, tap a fighter or use the arrows to change bodies, tap the map to
enlarge it. On a keyboard, the left and right arrows change bodies, M mutes and Esc
pauses. Rewarded extras only appear inside the app.

Rules, rivals and prices are in `game/src/core.js`; run `npm test` after changing
them. Fighters, weapons and arenas are in `game/src/models.js`, stone and dirt in
`game/src/textures.js`, poses in `game/src/poses.js`, the finishing moves (`HOW`), closing
scenes (`mate`, `draw2`) and what one player sees (`View`) in `game/src/main.js`.
There are no picture files. Ad IDs, including the AdMob app ID, are in
`lib/ads_config.dart`.
