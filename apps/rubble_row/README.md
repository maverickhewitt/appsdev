# Rubble Row

A demolition game in first person. You stand on a lift in front of an empty
building, throw sticky dynamite, swing a wrecking ball or fire a rocket, and the
building comes down the way its blocks allow: what has no hold falls, what stands on
one side only tips over, and what carries too much gives way. Three stars per job,
endless jobs, tools to upgrade, a replay from the air and a blast yard without limits.

Built like `apps/gulp_town`: a Three.js game in `game/`, bundled into the offline
page `assets/game/index.html` and shown in a WebView. Flutter handles ads, saving,
haptics and settings. The page talks to the app through a `Mav` channel, and the
app talks back through `window.RubbleRow`.

```bash
cd game
npm ci
npm test               # buildings stand, fall and end the same way; a bot does 48 jobs
npm run build          # rewrites ../assets/game/index.html: commit the result
node tools/check.mjs   # plays the page in a browser (needs Playwright)
node tools/store.mjs   # store pictures and launcher icons (needs Playwright)
```

Open `assets/game/index.html` in any browser to play. Tap a wall to throw or aim, tap
a stick to take it back, drag to drive round and to raise the lift, pinch or scroll to
zoom. On a keyboard, the arrows drive, Space pushes the plunger and Esc pauses.
Rewarded extras only appear inside the app.

- `game/src/core.js`: how blocks stand, tip, fall and break. No drawing in there. The
  same actions always give the same collapse; the replay depends on that, so use
  `world.random` in it and never `Math.random`.
- `game/src/build.js`: the buildings (`PLANS`), what must not be hit (`GUARDS`) and the
  list of jobs (`JOBS`: tools, goal, and how hard the feet of the building work, where
  1 would fall by itself). Run `npm test` after changing it.
- `game/src/career.js`: pay, stars and prices.
- `game/src/models.js`, `textures.js`: hands, tools, streets and surfaces, all
  calculated. There are no picture files.

Ad IDs, including the AdMob app ID, are in `lib/ads_config.dart`.
