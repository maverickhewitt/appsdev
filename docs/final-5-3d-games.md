# Final 5 3D Games of 2026 — Build Spec & Pre-Seeded AdMob IDs

A complete build brief for developing the **final 5 3D Three.js WebView games**
of 2026 in this monorepo. Read `CLAUDE.md` first and follow the exact 3D WebView
architecture used in `apps/otter_ferry`, `apps/satay_dash`, `apps/gulp_town`, and
`apps/gleam_bay` (Three.js bundled offline into `assets/game/index.html` via
`game/build.mjs`, hosted inside Flutter `WebViewWidget` + `packages/mav_ads` +
`packages/mav_ui`).

> **CRITICAL — DO NOT OVERWRITE PRE-SEEDED FILES:**
> 1. Every game below **already has its REAL production AdMob App ID and 4 Ad Unit IDs**
>    pre-seeded in `apps/<app>/lib/ads_config.dart`. **Keep those exact IDs** — do NOT
>    replace them with Google test IDs (`3940256099942544`). Debug builds automatically
>    show Google test ads through `packages/mav_ads`.
> 2. Every game below **already has `apps/<app>/store/privacy-policy.html`** (and the
>    exact same file is **already live on GitHub Pages** under `maverickhewitt/MavDevelopment`).
> 3. Every game below **already has a Play-ready `apps/<app>/store/listing.md`** (feel free
>    to polish minor details to match implemented features, while keeping titles ≤30 chars,
>    short descriptions ≤80 chars, and avoiding any third-party trademarks).
> 4. Copy the Android Gradle setup from `apps/otter_ferry/android/app/build.gradle.kts`
>    so Gradle reads `const admobAppId = '...';` directly from `../lib/ads_config.dart`
>    (keep that declaration on one line!).

---

## 1. Master Reference Table (Packages, Categories & Live Privacy Policies)

| # | Play Store App Name (≤30 chars) | Folder | Package (`applicationId`) | Category | Privacy Policy (Live) |
|---|---|---|---|---|---|
| 1 | **Dough Rush: Pizza Shop 3D** | `apps/dough_rush` | `com.mavdevelopment.doughrush` | Games – Simulation | https://maverickhewitt.github.io/MavDevelopment/doughrush-privacypolicy.html |
| 2 | **Shelf Sort: Goods Match 3D** | `apps/shelf_sort` | `com.mavdevelopment.shelfsort` | Games – Puzzle | https://maverickhewitt.github.io/MavDevelopment/shelfsort-privacypolicy.html |
| 3 | **Gate Swarm: Crowd Clash 3D** | `apps/gate_swarm` | `com.mavdevelopment.gateswarm` | Games – Arcade | https://maverickhewitt.github.io/MavDevelopment/gateswarm-privacypolicy.html |
| 4 | **Helix Drop: Stack Smash 3D** | `apps/helix_drop` | `com.mavdevelopment.helixdrop` | Games – Arcade | https://maverickhewitt.github.io/MavDevelopment/helixdrop-privacypolicy.html |
| 5 | **Blade Flip: Slice ASMR 3D** | `apps/blade_flip` | `com.mavdevelopment.bladeflip` | Games – Arcade | https://maverickhewitt.github.io/MavDevelopment/bladeflip-privacypolicy.html |

---

## 2. Pre-Seeded Real AdMob IDs (Publisher `ca-app-pub-6915194961936975`)

Already written into each `apps/<app>/lib/ads_config.dart`. Keep these exact values:

| App | App ID (`~`) | Banner | Interstitial | Rewarded | App Open |
|---|---|---|---|---|---|
| `dough_rush` | `ca-app-pub-6915194961936975~3625683417` | `ca-app-pub-6915194961936975/1989168117` | `ca-app-pub-6915194961936975/7892231485` | `ca-app-pub-6915194961936975/3434111726` | `ca-app-pub-6915194961936975/9807948381` |
| `shelf_sort` | `ca-app-pub-6915194961936975~4555621700` | `ca-app-pub-6915194961936975/6196006436` | `ca-app-pub-6915194961936975/6990213354` | `ca-app-pub-6915194961936975/9943679754` | `ca-app-pub-6915194961936975/7317516415` |
| `gate_swarm` | `ca-app-pub-6915194961936975~4450633748` | `ca-app-pub-6915194961936975/6885225395` | `ca-app-pub-6915194961936975/6529525847` | `ca-app-pub-6915194961936975/2945980387` | `ca-app-pub-6915194961936975/5216444177` |
| `helix_drop` | `ca-app-pub-6915194961936975~8878010099` | `ca-app-pub-6915194961936975/9999520071` | `ca-app-pub-6915194961936975/3712267146` | `ca-app-pub-6915194961936975/9205313152` | `ca-app-pub-6915194961936975/6579149813` |
| `blade_flip` | `ca-app-pub-6915194961936975~9013741461` | `ca-app-pub-6915194961936975/3242540034` | `ca-app-pub-6915194961936975/1135251445` | `ca-app-pub-6915194961936975/1468770850` | `ca-app-pub-6915194961936975/4364050019` |

---

## 3. Shared 3D Architecture & Quality Standards

- **Three.js Offline Bundle (`apps/<app>/game/`):** Build with Vite/esbuild (`npm run build`) into one self-contained offline `apps/<app>/assets/game/index.html` (zero external CDN requests!).
- **60fps Mobile Feel:** Low-poly stylized chunky 3D meshes with crisp lighting, soft shadows/blob shadows, squash-and-stretch animations, particle bursts, floating `+score` popups, Web Audio procedural sound effects + cheerful toggleable music, and subtle screen-shake on big hits.
- **Flutter Shell:** Same clean pattern as `apps/otter_ferry` / `apps/gleam_bay` — `WebViewWidget` + JS bridge for `showInterstitial`, `showRewarded`, `openSettings`, and `saveProgress`, with `MavBannerAd` anchored safely outside the WebView touch area.
- **Settings Screen (`mav_ui`):** Sound toggle, Music toggle, Privacy policy (`privacyPolicyUrl`), More Apps (`moreAppsUrl`), and Ad privacy settings when `MavAds.instance.privacyOptionsRequired`.
- **Tests & Store Assets:**
  - `game/test/*.test.mjs` (`npm test`) for pure core logic & physics invariants
  - `flutter analyze` and `flutter test` (`test/app_test.dart`)
  - `store/icon-512.png`, `store/feature-graphic-1024x500.png`, `store/screenshot-1.png`–`screenshot-4.png` (1080×1920), plus Android launcher icons (`mipmap-*`).

---

## 4. Detailed 3D Game Specifications (5 Proven 100M+ Genres)

### 1. Dough Rush: Pizza Shop 3D (`apps/dough_rush`)
- **Genre:** Top-down 3D Idle-Arcade Restaurant Tycoon (*Pizza Ready!* style — one of the #1 downloaded 3D hyper-casual loops on Google Play).
- **Visual Style:** Warm Italian trattoria terracotta, sunny checkered floors, chunky rounded 3D chef & guests, glowing brick oven, tall wobbling stacks of pizza boxes, green cash stacks flying into the player with magnet arcs.
- **Core Loop:**
  - Floating one-thumb virtual joystick moves your 3D chef smoothly around the floor.
  - Stand by the **Pizza Oven** to auto-pick up a towering, wobbling stack of hot pizza boxes.
  - Walk to the **Front Counter** or **Drive-Thru Window** to auto-serve queuing customers & cars, dropping stacks of cash bills on the floor.
  - Walk over **Cash Stacks** to vacuum them up, then step onto glowing floor **Unlock Pads** to buy: Oven #2, Dining Tables, Drive-Thru lane, Cash Register Speed, Carry Capacity, Move Speed, and autonomous **Staff Helpers** (delivery runner & table cleaner!).
  - Clean empty pizza boxes off dining tables into the trash chute so new diners sit down immediately.
  - Expand across **3 themed pizzerias**: *Corner Slice*, *Beach Boardwalk*, and *Rooftop Oven*.
- **Rewarded Ad Hooks:** `2× Cash Rush` (60s double cash), `Turbo Sneakers` (60s speed + carry boost), or `Free Helper Shift` (extra autonomous waiter for 90s).
- **Interstitials:** Only when completing a shop expansion milestone or switching pizzerias (capped by `adPolicy`: every 3rd call, ≥3 min; **never** mid-service!).

### 2. Shelf Sort: Goods Match 3D (`apps/shelf_sort`)
- **Genre:** 3D Shelf Triple-Match Sorting Puzzle (*Goods Puzzle / Match Factory!* style — top-grossing high-eCPM casual 3D hit).
- **Visual Style:** Bright cozy miniature store aisles rendered in crisp 3D perspective — multi-tier wooden/pastel shelves filled with adorable procedural 3D items (milk cartons, soda cans, donuts, ramen cups, jam jars, cupcakes, juice boxes, coffee mugs, plush cubes, cereal boxes, honey pots, oranges).
- **Core Loop:**
  - Shelves have **3 front slots** per compartment, plus **semi-darkened back-row layers** peeking behind them!
  - Drag any front 3D item smoothly (with gentle tilt & shadow lift) into any empty slot on another shelf.
  - When **3 identical 3D items** share a shelf compartment, they bounce together, burst into sparkling stars, and the hidden back-row items slide forward with a bouncy spring!
  - Chain matches within 4 seconds to ignite **Fever Combo** (`×2` → `×5` score & coins).
  - **300+ generated guaranteed-solvable levels** across 4 themed aisles: *Supermarket*, *Sweet Bakery*, *Toy Corner*, and *Night Market*, with generous timers and relaxing audio pops.
- **Rewarded Ad Hooks:** `Magnet Match` (auto-completes one triplet), `Shuffle Shelves`, or `+45s Extra Time` on timeout.
- **Interstitials:** Between completed levels (every 3rd, ≥2 min).

### 3. Gate Swarm: Crowd Clash 3D (`apps/gate_swarm`)
- **Genre:** 3D Multiplier-Gate Crowd Cannon Runner (*Mob Control* style — 200M+ download viral 3D visual dopamine loop).
- **Visual Style:** Bright toy-block arena tracks suspended over sunny clouds, glossy rounded jelly-bean runners (blue player squad vs. coral rival squad — friendly toy aesthetic, zero weapons/blood!), gleaming glass multiplier gates (`×2`, `×3`, `×4`, `+15`, `+30`), and a chunky castle tower at the end.
- **Core Loop:**
  - Hold anywhere and slide left/right to aim your 3D cannon along the lane — continuous stream of bouncy jelly runners launches forward.
  - Aim through moving **blue multiplier gates** (`×2`, `×3`, `+20`) while dodging red `-10` / `÷2` gates and rotating bumper paddles.
  - Watch 5 runners multiply into a **200+ instanced-mesh stampede** (use `THREE.InstancedMesh` so 300 runners render at rock-solid 60fps!) that bumps rival jelly runners off the board and floods into the enemy tower to drop its counter to `0`!
  - Firing charges a **Mega-Champion** bar — release or tap to launch a giant golden runner worth 15 normal runners!
  - Between runs, spend earned coins on **Fire Rate**, **Squad Power**, and **Champion Size**, plus unlock fun cannon & squad themes.
- **Rewarded Ad Hooks:** `3× End-of-Run Coins`, `Start Stage with Mega-Champion`, or `Turbo Cannon` boost.
- **Interstitials:** Between completed stages or retries (every 2nd, ≥2 min).

### 4. Helix Drop: Stack Smash 3D (`apps/helix_drop`)
- **Genre:** 3D Spinning Tower Smash Arcade (*Stack Ball / Helix Jump* style — 500M+ combined download timeless 3D tactile hit).
- **Visual Style:** Vibrant vertical 3D central pillar wrapped in stacked rotating colorful ring-slices (candy coral, mint, electric cyan, gold) contrasted against unmistakable charcoal-black hazard wedges, with glowing ball trails, ink splatters on bounce, and explosive 3D wedge shards flying outward on every smash!
- **Core Loop:**
  - Bouncy glowing 3D ball hops rhythmically on top of the spinning tower.
  - **Press & Hold** anywhere to dive-smash continuously through colored ring layers — every smashed layer shatters into spinning 3D wedges with rising musical pitch!
  - **Release** just before a solid dark hazard wedge rotates beneath the ball — hitting a dark wedge while smashing shatters the ball (game over / revive).
  - Smash **6+ layers continuously** to fill the radial **Fireball Meter** — once ignited, your flaming ball obliterates even dark hazard wedges for 3 seconds!
  - Endless procedural stages with themed palettes (Neon Pulse, Candy Pop, Lava Core, Ocean Glass, Sunset Gold) + **12 unlockable ball skins & trails**.
- **Rewarded Ad Hooks:** `Second Chance Revive` (continue from exact tower height with brief shield) or `Start with Fireball Charged`.
- **Interstitials:** Between towers or on Play Again (every 2nd, ≥2 min).

### 5. Blade Flip: Slice ASMR 3D (`apps/blade_flip`)
- **Genre:** 3D Physics Knife-Flipping Slicer (*Slice It All!* style — 100M+ viral TikTok/Shorts ASMR physics loop).
- **Visual Style:** Crisp bright workshop/pastel course with a gleaming stylized 3D blade (Chef Cleaver, Rainbow Knife, Crystal Edge, Pixel Blade, Golden Katana — strictly slicing inanimate objects: watermelons, pineapples, wooden logs, ice cubes, stacked pencils, candy bars, rubber ducks, cake slices — never people or animals!).
- **Core Loop:**
  - **Tap** to flip the 3D blade forward in a juicy ballistic arc with rotational spin.
  - When the **sharp edge** hits an object, it cleanly **splits the 3D mesh into two tumbling halves** with juicy particles, gentle slow-mo hitstop, and crisp ASMR crunch/slice audio!
  - Hitting the **wooden table** with the sharp tip sticks the blade cleanly upright so you can line up the next flip; hitting with the blunt spine bounces safely backward; falling into the floor gap between tables ends the run.
  - At the end of each stage, flip into the towering **Multiplier Pillar** (`×2`, `×3`, `×5`, `×8`, `×10`) with dramatic slow-motion zoom!
  - 100+ handcrafted/procedural obstacle courses + **12 unlockable 3D blades** earned with coins.
- **Rewarded Ad Hooks:** `Revive on Last Table`, `2× Stage Coins`, or `Try Premium Blade` for the stage.
- **Interstitials:** Between completed stages or retries (every 2nd, ≥2 min).

---

## 5. Finishing Checklist for the Implementing AI

For each of the 5 3D games:
1. Preserve `apps/<app>/lib/ads_config.dart` (real AdMob IDs!), `apps/<app>/store/privacy-policy.html`, and `apps/<app>/store/listing.md`.
2. Copy `android/app/build.gradle.kts` signing + `admobAppId` regex reader from `apps/otter_ferry/android/app/build.gradle.kts`.
3. Build the Three.js game under `apps/<app>/game/`, run `npm test && npm run build`, and commit the offline `assets/game/index.html`.
4. Generate `store/icon-512.png`, `store/feature-graphic-1024x500.png`, `store/screenshot-1.png`–`screenshot-4.png` (1080×1920), and Android launcher icons.
5. Update `README.md` status from `planned` to `v1.0.0 — AdMob IDs set in ads_config.dart`.
6. Run `flutter analyze` and `flutter test` in `apps/<app>` and verify zero `3940256099942544` test IDs remain.
