# Next 10 2D Flutter Apps — Build Spec & Pre-Seeded AdMob IDs

A complete build brief for developing the next **10 pure-2D Flutter apps** in this
monorepo. Read `CLAUDE.md` first for all shared conventions (`mav_ui`, `mav_ads`,
Flutter 3.50 `package:material_ui/material_ui.dart`, Gradle signing, store assets).

> **CRITICAL — DO NOT OVERWRITE PRE-SEEDED FILES:**
> 1. Every app below **already has its REAL production AdMob App ID and 4 Ad Unit IDs**
>    pre-seeded in `apps/<app>/lib/ads_config.dart`. **Keep those exact IDs** — do NOT
>    replace them with Google test IDs (`3940256099942544`). Debug builds automatically
>    serve Google test ads through `packages/mav_ads`.
> 2. Every app below **already has `apps/<app>/store/privacy-policy.html`**, and the
>    exact same file is **already live on GitHub Pages** under `maverickhewitt/MavDevelopment`.
> 3. Copy the Android Gradle setup from `apps/otter_ferry/android/app/build.gradle.kts`
>    so Gradle reads `const admobAppId = '...';` directly from `../lib/ads_config.dart`
>    (keep that declaration on one line!).
> 4. When running `flutter create --org com.mavdevelopment --platforms android apps/<app>`
>    (or copying a skeleton from an existing 2D Flutter app like `apps/merge_pop` or
>    `apps/arrow_exit`), make sure you preserve `apps/<app>/lib/ads_config.dart` and
>    `apps/<app>/store/privacy-policy.html`.

---

## 1. Master Reference Table (Packages, Categories & Live Privacy Policies)

| # | Play Store App Name (≤30 chars) | Folder | Package (`applicationId`) | Category | Privacy Policy (Live) |
|---|---|---|---|---|---|
| 1 | **Flask Pour: Water Sort Puzzle** | `apps/flask_pour` | `com.mavdevelopment.flaskpour` | Games – Puzzle | https://maverickhewitt.github.io/MavDevelopment/flaskpour-privacypolicy.html |
| 2 | **Sum Grid: Crossmath Puzzle** | `apps/sum_grid` | `com.mavdevelopment.sumgrid` | Games – Puzzle | https://maverickhewitt.github.io/MavDevelopment/sumgrid-privacypolicy.html |
| 3 | **Ten Pop: Number Match Puzzle** | `apps/ten_pop` | `com.mavdevelopment.tenpop` | Games – Puzzle | https://maverickhewitt.github.io/MavDevelopment/tenpop-privacypolicy.html |
| 4 | **Crown Grid: Queens Logic** | `apps/crown_grid` | `com.mavdevelopment.crowngrid` | Games – Puzzle | https://maverickhewitt.github.io/MavDevelopment/crowngrid-privacypolicy.html |
| 5 | **Nono Bloom: Nonogram Picross** | `apps/nono_bloom` | `com.mavdevelopment.nonobloom` | Games – Puzzle | https://maverickhewitt.github.io/MavDevelopment/nonobloom-privacypolicy.html |
| 6 | **Word Hive: Word Connect Wheel** | `apps/word_hive` | `com.mavdevelopment.wordhive` | Games – Word | https://maverickhewitt.github.io/MavDevelopment/wordhive-privacypolicy.html |
| 7 | **Crate Slide: Unblock Puzzle** | `apps/crate_slide` | `com.mavdevelopment.crateslide` | Games – Puzzle | https://maverickhewitt.github.io/MavDevelopment/crateslide-privacypolicy.html |
| 8 | **Bubble Bop: Bubble Shooter** | `apps/bubble_bop` | `com.mavdevelopment.bubblebop` | Games – Arcade | https://maverickhewitt.github.io/MavDevelopment/bubblebop-privacypolicy.html |
| 9 | **Brick Zap: Bricks Ball Breaker** | `apps/brick_zap` | `com.mavdevelopment.brickzap` | Games – Arcade | https://maverickhewitt.github.io/MavDevelopment/brickzap-privacypolicy.html |
| 10 | **Spin Dare: Spin Wheel & Truth** | `apps/spin_dare` | `com.mavdevelopment.spindare` | Entertainment (App) | https://maverickhewitt.github.io/MavDevelopment/spindare-privacypolicy.html |

---

## 2. Pre-Seeded Real AdMob IDs (Publisher `ca-app-pub-6915194961936975`)

Already written into each `apps/<app>/lib/ads_config.dart`. Keep these exact values:

| App | App ID (`~`) | Banner | Interstitial | Rewarded | App Open |
|---|---|---|---|---|---|
| `flask_pour` | `ca-app-pub-6915194961936975~7764258455` | `ca-app-pub-6915194961936975/2320360081` | `ca-app-pub-6915194961936975/9923517931` | `ca-app-pub-6915194961936975/4563380040` | `ca-app-pub-6915194961936975/3250298378` |
| `sum_grid` | `ca-app-pub-6915194961936975~3913689539` | `ca-app-pub-6915194961936975/2409036176` | `ca-app-pub-6915194961936975/1095954501` | `ca-app-pub-6915194961936975/9904382814` | `ca-app-pub-6915194961936975/7278219472` |
| `ten_pop` | `ca-app-pub-6915194961936975~4460484442` | `ca-app-pub-6915194961936975/7832753240` | `ca-app-pub-6915194961936975/8016586071` | `ca-app-pub-6915194961936975/7633442690` | `ca-app-pub-6915194961936975/3694197687` |
| `crown_grid` | `ca-app-pub-6915194961936975~3119482614` | `ca-app-pub-6915194961936975/7797094229` | `ca-app-pub-6915194961936975/6484012552` | `ca-app-pub-6915194961936975/1231685872` | `ca-app-pub-6915194961936975/3821144011` |
| `nono_bloom` | `ca-app-pub-6915194961936975~5138095110` | `ca-app-pub-6915194961936975/1007278413` | `ca-app-pub-6915194961936975/8694196749` | `ca-app-pub-6915194961936975/8024324935` | `ca-app-pub-6915194961936975/8502625059` |
| `word_hive` | `ca-app-pub-6915194961936975~4371808358` | `ca-app-pub-6915194961936975/6348281185` | `ca-app-pub-6915194961936975/1026837593` | `ca-app-pub-6915194961936975/8782872833` | `ca-app-pub-6915194961936975/8591301148` |
| `crate_slide` | `ca-app-pub-6915194961936975~1834321107` | `ca-app-pub-6915194961936975/3933036685` | `ca-app-pub-6915194961936975/5198851042` | `ca-app-pub-6915194961936975/8946524362` | `ca-app-pub-6915194961936975/6128789334` |
| `bubble_bop` | `ca-app-pub-6915194961936975~4754951733` | `ca-app-pub-6915194961936975/9185363366` | `ca-app-pub-6915194961936975/6156709490` | `ca-app-pub-6915194961936975/9712811120` | `ca-app-pub-6915194961936975/7571376283` |
| `brick_zap` | `ca-app-pub-6915194961936975~3885769374` | `ca-app-pub-6915194961936975/7250299318` | `ca-app-pub-6915194961936975/1997972633` | `ca-app-pub-6915194961936975/2927910928` | `ca-app-pub-6915194961936975/1665753961` |
| `spin_dare` | `ca-app-pub-6915194961936975~3054023102` | `ca-app-pub-6915194961936975/6328099881` | `ca-app-pub-6915194961936975/1740941436` | `ca-app-pub-6915194961936975/6726508952` | `ca-app-pub-6915194961936975/4833532309` |

---

## 3. Shared Engineering & Polish Standards (All 10 Apps)

- **Pure 2D Flutter** (`CustomPainter` + smooth `AnimationController`s + `packages/mav_ui` + `packages/mav_ads`) — **no WebView / Three.js** needed. Fast startup, tiny footprint, 60fps, 100% offline.
- **Visual identity:** Distinct vibrant palette per app in `lib/theme.dart` using `buildGameTheme(GameStyle(...))`. Canvas pieces should have crisp dark outlines, glossy highlights, subtle drop lips, juicy particle bursts, and optional sound/haptic toggles in Settings.
- **Settings screen:** Sound toggle, Haptics toggle, Privacy policy link (`privacyPolicyUrl`), More Apps link (`moreAppsUrl`), and **Ad privacy settings** when `MavAds.instance.privacyOptionsRequired`.
- **Guaranteed solvability & unit tests:** Every puzzle generator must be backed by deterministic unit tests (`test/`) verifying valid boards, solvable levels, and clean UI smoke tests.
- **Store assets per app (`apps/<app>/store/`):**
  - `listing.md` (App name ≤30 chars, Short description ≤80 chars, Full description, Category, Tags, Content rating notes, Data safety notes)
  - `icon-512.png` (512×512 PNG, no transparency issues, bold readable emblem)
  - `feature-graphic-1024x500.png` (1024×500 PNG)
  - `screenshot-1.png` to `screenshot-4.png` (1080×1920 PNG portrait)
  - Launcher icons (`mipmap-*`) matching `icon-512.png`
  - Keep existing `privacy-policy.html`!

---

## 4. Detailed App-by-App 2D Specifications

### 1. Flask Pour: Water Sort Puzzle (`apps/flask_pour`)
- **Palette:** Crisp turquoise laboratory / tropical glass (`#0EA5E9` / `#FEF9C3` warm lab background, vibrant distinct liquid hues with colorblind-friendly pattern/icon option in Settings).
- **Gameplay:** Tap a flask to lift it and tap another to smoothly pour matching-color top liquid layers with animated tilt, stream arc, bubbles, and ripple fill. Complete a flask to cork it with confetti!
- **Progression:** 500+ procedural guaranteed-solvable levels (generated by reverse-shuffling from solved flasks), scaling from 3 colors + 2 empty flasks up to 11 colors, plus Mystery Flask (`?` hidden layers) levels every 5th stage.
- **Rewarded ad hooks:** Add an extra temporary empty flask (`+1 Tube`), or refill 3 Undo moves.
- **Interstitials:** Between completed levels (capped by `adPolicy`: every 3rd level, ≥2 min).

### 2. Sum Grid: Crossmath Puzzle (`apps/sum_grid`)
- **Palette:** Warm notebook cream + indigo & amber tiles (`#4F46E5` / `#F59E0B` / `#FFFBEB`).
- **Gameplay:** Intersecting horizontal and vertical math equations (`+`, `−`, `×`, `÷`) where players drag or tap chunky number tiles from the tray into blank cells. Equations light up green when balanced and shake softly on wrong check.
- **Progression:** Four difficulties (**Easy**, **Medium**, **Hard**, **Expert**) with endless generated unique-solution grids + **Daily Challenge** streak calendar.
- **Rewarded ad hooks:** Smart Hint (places one correct tile with explanation highlight) or Check & Highlight Errors.
- **Interstitials:** Between completed puzzles (every 3rd, ≥2 min).

### 3. Ten Pop: Number Match Puzzle (`apps/ten_pop`)
- **Palette:** Fresh mint & coral card table (`#10B981` / `#FB7185` / `#F0FDF4`).
- **Gameplay:** Classic *Number Match* (Take Ten): tap two numbers that are **identical** (`7` & `7`) OR **sum to 10** (`3` & `7`) when adjacent horizontally, vertically, diagonally, or across the end of one row to the start of the next (ignoring cleared cells). Cleared rows collapse smoothly with combo pop effects! Includes an "Add More Rows" (`+`) button that copies remaining numbers downward.
- **Progression:** Endless **Stage Mode** (clear the board to advance stages with escalating score multipliers) + **Daily Board** mode.
- **Rewarded ad hooks:** Reveal a valid pair (`Hint` ×3) or add extra `+` row charges.
- **Interstitials:** Between stages or on Play Again (every 2nd, ≥2 min).

### 4. Crown Grid: Queens Logic (`apps/crown_grid`)
- **Palette:** Royal violet & gold parchment (`#7C3AED` / `#FACC15` / `#FAF5FF`).
- **Gameplay:** Viral *Queens / Star Battle* pure deduction puzzle: place **one Crown per row, column, and colored region** so that **no two crowns touch** (not even diagonally!). Tap once to place an `×` mark, tap twice to place a Crown, or drag to auto-mark `×`s. Optional auto-`×` assist toggle in Settings.
- **Progression:** Grid sizes `5×5`, `6×6`, `7×7`, `8×8`, `9×9` with generator verified to have a **unique solution**, plus **Daily Crown** streak & best solve times.
- **Rewarded ad hooks:** Smart Logic Hint (highlights a deducible cell and explains why) or Undo Mistake / Reveal Conflict.
- **Interstitials:** Between solved boards (every 3rd, ≥2 min).

### 5. Nono Bloom: Nonogram Picross (`apps/nono_bloom`)
- **Palette:** Cozy botanical sage & terracotta (`#16A34A` / `#EA580C` / `#F7FEE7`).
- **Gameplay:** Classic Picross / Nonogram pixel-art deduction: row and column number clues tell players which squares to fill to reveal colorful 2D pixel-art icons (flowers, animals, food, objects). Toggle between **Fill** and **Cross (`×`)** mode with drag-painting and 3-heart mistake protection.
- **Progression:** Curated + procedurally verified pixel-art packs across `5×5`, `10×10`, and `15×15` grids, unlocked gallery of completed colored artworks, and **Daily Picture**.
- **Rewarded ad hooks:** Restore hearts on 3 mistakes (continue puzzle) or Reveal 1 Cell Hint.
- **Interstitials:** Between completed puzzles (every 2nd, ≥3 min).

### 6. Word Hive: Word Connect Wheel (`apps/word_hive`)
- **Palette:** Warm honey gold & sky blue (`#D97706` / `#0284C7` / `#FFFBEB`).
- **Gameplay:** Classic *Wordscapes*-style letter wheel: swipe across 4–7 letters arranged on a honeycomb circle to form intersecting crossword words above. Valid extra dictionary words fill a **Bonus Honey Jar** for extra coins!
- **Progression:** 300+ curated English word levels (bundled offline compact word list — zero internet needed) scaling from 3-letter beginner boards to 7-letter brain teasers, across themed scenic backgrounds.
- **Rewarded ad hooks:** Reveal a specific crossword letter, multi-letter Rocket Hint, or double Honey Jar coins.
- **Interstitials:** Between completed levels (every 3rd, ≥2 min).

### 7. Crate Slide: Unblock Puzzle (`apps/crate_slide`)
- **Palette:** Warm timber warehouse & golden cargo (`#B45309` / `#0D9488` / `#FEF3C7`).
- **Gameplay:** Classic 6×6 sliding block unblock puzzle (*Rush Hour / Unblock Me*): drag horizontal and vertical wooden crates smoothly along tracks to slide the **Golden Master Crate** out the right-side exit gate. Earn 1–3 stars based on optimal move par!
- **Progression:** 250+ BFS-verified solvable levels across **Beginner**, **Intermediate**, **Advanced**, and **Master** packs, with move counter, best moves, and instant undo.
- **Rewarded ad hooks:** BFS Optimal Next-Move Hint (animates the exact next slide arrow) or Undo pack.
- **Interstitials:** Between completed levels (every 3rd, ≥2 min).

### 8. Bubble Bop: Bubble Shooter (`apps/bubble_bop`)
- **Palette:** Bright arcade berry & lagoon (`#EC4899` / `#06B6D4` / `#FDF2F8`).
- **Gameplay:** Classic 2D hexagonal-grid bubble shooter: drag to aim with dotted wall-ricochet trajectory line, tap the launcher to swap current/next bubble, match 3+ same-color bubbles to pop them, and detach floating clusters for cascading bonus points!
- **Progression:** **Level Mode** (150+ handcrafted/procedural patterns — clear all bubbles or rescue trapped stars within shot budget) + **Endless Arcade Mode** (ceiling descends periodically).
- **Rewarded ad hooks:** `+5 Extra Shots` when out of moves, or charge a **Rainbow / Fireball** power bubble.
- **Interstitials:** Between levels or on Play Again (every 2nd, ≥2 min).

### 9. Brick Zap: Bricks Ball Breaker (`apps/brick_zap`)
- **Palette:** Electric neon arcade indigo & lime (`#6366F1` / `#84CC16` / `#0F172A` sleek dark arcade contrast with chunky `mav_ui` controls).
- **Gameplay:** Drag downward to aim a crisp dotted bounce preview and unleash a stream of glowing balls that ricochet off walls and numbered bricks. Hit `+1` circles to grow your volley to 50+ balls, trigger laser-row/column pickups, and fast-forward long volleys with a `2×` recall button!
- **Progression:** **Endless Classic Mode** (bricks descend 1 row per volley) + **100 Stage Mode** with geometric formations and unlockable ball skins (earned with in-game gems).
- **Rewarded ad hooks:** Second Chance (clear bottom 3 rows when bricks reach the danger line) or start a run with `+10 Bonus Balls`.
- **Interstitials:** Between runs on Play Again (every 2nd, ≥2 min).

### 10. Spin Dare: Spin Wheel & Truth (`apps/spin_dare`)
- **Palette:** Festive carnival magenta & sunshine yellow (`#E11D48` / `#F59E0B` / `#FFF1F2`).
- **Category note:** Play Store **App → Entertainment** (not Game), Target audience **13+**, **strictly clean / Play-safe** party prompts (no explicit sexual, alcohol/drug, or dangerous dares!).
- **Gameplay:** Three smooth 2D party tools in one lively app:
  1. **Custom Spin Wheel:** Physics-driven spinning wheel with clickable ticks, confetti pop, editable slices, presets (*What to Eat*, *Movie Night*, *Who Pays*, *Chores*, *Custom*).
  2. **Truth or Dare Party:** Add 2–10 player names, spin the wheel to pick the next player, choose **Truth** or **Dare** from clean curated decks (*Classic Fun*, *Friends*, *Funny*, *Icebreakers*).
  3. **Spin the Bottle / Finger Chooser:** Touch-and-hold multi-touch chooser (supports up to 5 simultaneous fingers on screen!) or tap-to-spin bottle pointer for instant group picks.
- **Rewarded ad hooks:** Unlock premium wheel color themes & extra prompt decks for the session (or permanently with streak stars).
- **Interstitials:** Very light — at most every 4th deck switch or round completion, ≥3 min apart, **never** mid-spin.

---

## 5. Finishing Checklist for the Implementing AI

For each app implemented (recommended: 1 PR per app or small batches on feature branches):
1. Preserve `apps/<app>/lib/ads_config.dart` (real AdMob IDs!) and `apps/<app>/store/privacy-policy.html`.
2. Ensure `apps/<app>/android/app/build.gradle.kts` reads `admobAppId` from `../lib/ads_config.dart`.
3. Add `apps/<app>/store/listing.md`, `icon-512.png`, `feature-graphic-1024x500.png`, `screenshot-1.png`–`screenshot-4.png`, and Android launcher icons.
4. Update the app's status in `README.md` from `planned` to `v1.0.0 — AdMob IDs set in ads_config.dart`.
5. Run `flutter analyze` and `flutter test` in `apps/<app>`.
6. Confirm zero `3940256099942544` test IDs exist in `apps/<app>/lib/ads_config.dart`.
7. Once merged to `main`, run **Build Android App Bundle** (`play_track: none` for the first release) and **Publish bundles to aab-builds**; then hand off to set up Play Console and upload the first `.aab`!
