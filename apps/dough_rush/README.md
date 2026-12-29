# Dough Rush

A 3D pizza shop. Drag anywhere to walk the chef: boxes jump from the oven onto the
stack, and from the stack onto the counter or the drive-thru window. Guests pay on
the floor, sit down if a table is clean, and leave boxes that go into the chute.
Stand on a pad to buy ovens, tables, upgrades and staff. The last pad opens the next
shop: Corner Slice, Beach Boardwalk, Rooftop Oven, then around again for more money.

Built like `apps/otter_ferry`: a Three.js game in `game/`, bundled into the offline
page `assets/game/index.html` and shown in a WebView. Flutter handles ads, saving,
haptics and settings. The page talks to the app through a `Mav` channel, and the
app talks back through `window.DoughRush`.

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

Everything for sale is `PLAN` in `game/src/core.js`, in the order it is offered, and
the automatic player must finish a shop in 4 to 25 minutes. People, furniture and the
three places are in `game/src/models.js`. The shop is saved after every purchase and
every few seconds. The only break for an interstitial is when a shop is complete.

`game/src/kit.js`, `game/src/synth.js` and `game/tools/studio.mjs` are the same files in
Dough Rush, Shelf Sort, Gate Swarm, Helix Drop and Blade Flip: change them together.
Ad IDs, including the AdMob app ID, are in `lib/ads_config.dart`.
