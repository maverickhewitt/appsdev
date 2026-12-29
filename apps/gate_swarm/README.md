# Gate Swarm

A 3D crowd arcade game. Hold to fire runners, slide to aim them through moving gates:
×, + are good, − and ÷ are not. Runners and rivals cancel each other out, and the
stage is won when the tower's number is zero. Firing charges the Champion bar; let go
to launch a giant worth many runners. Coins buy fire rate, squad power and Champion.

Built like `apps/otter_ferry`: a Three.js game in `game/`, bundled into the offline
page `assets/game/index.html` and shown in a WebView. Flutter handles ads, saving,
haptics and settings. The page talks to the app through a `Mav` channel, and the
app talks back through `window.GateSwarm`.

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

Lanes are made from the stage number, and `spec` in `game/src/core.js` sets the tower
and the rivals from what a good player can get out of the gates. A test wins 100
stages in a row with the coins they pay. A stage that was lost gets a little easier.
At 300 runners a gate makes them stronger instead of more. Models are in
`game/src/models.js`.

`game/src/kit.js`, `game/src/synth.js` and `game/tools/studio.mjs` are the same files in
Dough Rush, Shelf Sort, Gate Swarm, Helix Drop and Blade Flip: change them together.
Ad IDs, including the AdMob app ID, are in `lib/ads_config.dart`.
