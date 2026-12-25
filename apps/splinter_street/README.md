# Splinter Street

A first-person 3D carpentry game in a dim evening workshop. A customer asks for
something, and you build it with your own hands: saw along the line, plane, sand,
nail, drill, turn on the lathe, burn a drawing and paint. The cut, the turned shape
and the drawing you made are the ones on the finished piece. Up to three stars per
order, 14 products, six tools to upgrade and five kinds of wood. No way to lose.

Built like `apps/gulp_town`: a Three.js game in `game/`, bundled into the offline
page `assets/game/index.html` and shown in a WebView. Flutter handles ads, saving,
haptics and settings. The page talks to the app through a `Mav` channel, and the
app talks back through `window.SplinterStreet`.

```bash
cd game
npm ci
npm test               # rules, plus a careful and a clumsy automatic carpenter
npm run build          # rewrites ../assets/game/index.html: commit the result
node tools/check.mjs   # plays the page in a browser (needs Playwright)
node tools/store.mjs   # store pictures and launcher icons (needs Playwright)
```

Open `assets/game/index.html` in any browser to play with a finger or the mouse. On a
keyboard, M mutes and Esc pauses. Rewarded extras only appear inside the app.

Products, prices, woods and tools are lists in `game/src/data.js`; the rules of the
eight jobs are in `game/src/core.js`. Run `npm test` after changing them: it prints how
both carpenters do. Hands, tools, customers and products are in `game/src/models.js`,
wood grain and brick in `game/src/textures.js`. There are no picture files. Ad IDs,
including the AdMob app ID, are in `lib/ads_config.dart`.
