# MavDevelopment apps

Monorepo for all MavDevelopment Android apps and games (Flutter).

```
apps/<app_name>/        one Flutter app per folder (package com.mavdevelopment.<name>)
  lib/ads_config.dart   that app's AdMob ad unit IDs + URLs
  store/                Play listing text, icon, feature graphic, privacy policy
packages/mav_ads/       shared AdMob + GDPR consent (UMP) code used by every app
packages/mav_store_kit/ dev-only: draws store pictures and icons from the real app
scripts/                helper scripts (keystore creation, sound effects, music)
.github/scripts/        emulator crash test + Play Console upload used by CI
.github/workflows/      CI: "Check" on every push, "Build Android App Bundle" on demand
```

| App | Folder | Package | Status |
|---|---|---|---|
| Arrow Exit: Tap Escape Puzzle | `apps/arrow_exit` | `com.mavdevelopment.arrowexit` | v1.0.1 — ready (AdMob IDs set) |
| Sortify: Ball Sort Puzzle | `apps/sortify` | `com.mavdevelopment.sortify` | v1.0.1 — ready (AdMob IDs set) |
| Prank Call: Fake Video Call | `apps/prank_call` | `com.mavdevelopment.prankcall` | v1.1.0 — ready (AdMob IDs set) |
| Bolt Drop: Screw Puzzle | `apps/bolt_drop` | `com.mavdevelopment.boltdrop` | v1.0.1 — ready (AdMob IDs set) |
| Block Fit: Block Puzzle Game | `apps/block_fit` | `com.mavdevelopment.blockfit` | v1.0.1 — ready (AdMob IDs set) |
| Word Seek: Word Search Puzzle | `apps/word_seek` | `com.mavdevelopment.wordseek` | v1.0.1 — ready (AdMob IDs set) |
| Tile Trio: Triple Match | `apps/tile_trio` | `com.mavdevelopment.tiletrio` | v1.0.1 — ready (AdMob IDs set) |
| Sudoku Pop: Classic Sudoku | `apps/sudoku_pop` | `com.mavdevelopment.sudokupop` | v1.0.1 — ready (AdMob IDs set) |
| Solitaire Joy: Classic Klondike | `apps/solitaire_joy` | `com.mavdevelopment.solitairejoy` | v1.0.1 — ready (AdMob IDs set) |
| Dot Link: Connect Lines | `apps/dot_link` | `com.mavdevelopment.dotlink` | v1.0.1 — ready (AdMob IDs set) |
| Puff Orbit: Spin Puzzle | `apps/puff_orbit` | `com.mavdevelopment.pufforbit` | v1.0.1 — AdMob IDs set in ads_config.dart |
| Truth Buzz: Lie Detector Prank | `apps/truth_buzz` | `com.mavdevelopment.truthbuzz` | v1.0.1 — ready (AdMob IDs set) |
| Pipe Spin: Flow Connect Puzzle | `apps/pipe_spin` | `com.mavdevelopment.pipespin` | v1.0.1 — ready (AdMob IDs set) |
| Gag Pop: Hair Clipper & Pranks | `apps/gag_pop` | `com.mavdevelopment.gagpop` | v1.0.1 — ready (AdMob IDs set) |
| Merge Pop: 2048 Number Puzzle | `apps/merge_pop` | `com.mavdevelopment.mergepop` | v1.0.1 — ready (AdMob IDs set) |
| Teacup Hop: Mochi Sky Garden | `apps/teacup_hop` | `com.mavdevelopment.teacuphop` | v1.0.1 — AdMob IDs set in ads_config.dart |
| Sweet Squish: Dessert Merge | `apps/sweet_squish` | `com.mavdevelopment.sweetsquish` | v1.0.1 — AdMob IDs set in ads_config.dart |
| Gulp Town: Hungry Hole | `apps/gulp_town` | `com.mavdevelopment.gulptown` | v1.0.1 — AdMob IDs set in ads_config.dart |
| Skyfire Drake: Dragon Rush | `apps/skyfire_drake` | `com.mavdevelopment.skyfiredrake` | v1.0.0 — AdMob IDs set in ads_config.dart |
| Otter Ferry: Boat Color Jam | `apps/otter_ferry` | `com.mavdevelopment.otterferry` | v1.0.0 — AdMob IDs set in ads_config.dart |
| Satay Dash: Night Market Chef | `apps/satay_dash` | `com.mavdevelopment.sataydash` | v1.0.0 — AdMob IDs set in ads_config.dart |
| Posy Burst: Garden Rush | `apps/posy_burst` | `com.mavdevelopment.posyburst` | v1.0.0 — AdMob IDs set in ads_config.dart |
| Big Beak Dive: Pelican Rush | `apps/big_beak_dive` | `com.mavdevelopment.bigbeakdive` | v1.0.0 — AdMob IDs set in ads_config.dart |
| Turnip Hollow: Farm Life 3D | `apps/turnip_hollow` | `com.mavdevelopment.turniphollow` | v1.0.0 — AdMob IDs set in ads_config.dart |
| Splinter Street: POV Carpenter | `apps/splinter_street` | `com.mavdevelopment.splinterstreet` | v1.0.0 — AdMob IDs set in ads_config.dart |
| Pawnfall: POV Human Chess | `apps/pawnfall` | `com.mavdevelopment.pawnfall` | v1.0.0 — AdMob IDs set in ads_config.dart |
| Gleam Bay: POV Car Wash | `apps/gleam_bay` | `com.mavdevelopment.gleambay` | v1.0.0 — AdMob IDs set in ads_config.dart |
| Flask Pour: Water Sort Puzzle | `apps/flask_pour` | `com.mavdevelopment.flaskpour` | v1.0.0 — AdMob IDs set in ads_config.dart |
| Sum Grid: Crossmath Puzzle | `apps/sum_grid` | `com.mavdevelopment.sumgrid` | v1.0.0 — AdMob IDs set in ads_config.dart |
| Ten Pop: Number Match Puzzle | `apps/ten_pop` | `com.mavdevelopment.tenpop` | v1.0.0 — AdMob IDs set in ads_config.dart |
| Crown Grid: Queens Logic | `apps/crown_grid` | `com.mavdevelopment.crowngrid` | v1.0.0 — AdMob IDs set in ads_config.dart |
| Nono Bloom: Nonogram Puzzle | `apps/nono_bloom` | `com.mavdevelopment.nonobloom` | v1.0.0 — AdMob IDs set in ads_config.dart |
| Word Hive: Word Connect Wheel | `apps/word_hive` | `com.mavdevelopment.wordhive` | v1.0.0 — AdMob IDs set in ads_config.dart |
| Crate Slide: Unblock Puzzle | `apps/crate_slide` | `com.mavdevelopment.crateslide` | v1.0.0 — AdMob IDs set in ads_config.dart |
| Bubble Bop: Bubble Shooter | `apps/bubble_bop` | `com.mavdevelopment.bubblebop` | v1.0.0 — AdMob IDs set in ads_config.dart |
| Brick Zap: Bricks Ball Breaker | `apps/brick_zap` | `com.mavdevelopment.brickzap` | v1.0.0 — AdMob IDs set in ads_config.dart |
| Spin Dare: Spin Wheel & Truth | `apps/spin_dare` | `com.mavdevelopment.spindare` | v1.0.0 — AdMob IDs set in ads_config.dart |
| Dough Rush: Pizza Shop 3D | `apps/dough_rush` | `com.mavdevelopment.doughrush` | planned — AdMob IDs, listing & privacy policy ready |
| Shelf Sort: Goods Match 3D | `apps/shelf_sort` | `com.mavdevelopment.shelfsort` | planned — AdMob IDs, listing & privacy policy ready |
| Gate Swarm: Crowd Clash 3D | `apps/gate_swarm` | `com.mavdevelopment.gateswarm` | planned — AdMob IDs, listing & privacy policy ready |
| Helix Drop: Stack Smash 3D | `apps/helix_drop` | `com.mavdevelopment.helixdrop` | planned — AdMob IDs, listing & privacy policy ready |
| Blade Flip: Slice ASMR 3D | `apps/blade_flip` | `com.mavdevelopment.bladeflip` | planned — AdMob IDs, listing & privacy policy ready |

## Releasing an app (once per app)

The final 5 3D games of 2026 already have real AdMob IDs, Play Store descriptions, and live privacy policies pre-seeded: follow [docs/final-5-3d-games.md](docs/final-5-3d-games.md).

1. **Signing (once for ALL apps):** every app is signed with one shared
   upload key, stored as 4 repository secrets in GitHub → Settings → Secrets
   and variables → Actions: `UPLOAD_KEYSTORE_BASE64`, `UPLOAD_KEYSTORE_PASSWORD`,
   `UPLOAD_KEY_ALIAS`, `UPLOAD_KEY_PASSWORD`. New apps need nothing extra.
   (`scripts/new-keystore.sh` can create a new key if ever needed; an app can
   override with `<APP_UPPER>_*` secrets.) Keep a backup of the `.jks` and
   password; with Play App Signing a lost upload key can be reset by Google.
2. **AdMob:** create the app in AdMob + 4 ad units (Banner, Interstitial,
   Rewarded, App open). Put the unit IDs in `apps/<app>/lib/ads_config.dart` and
   the **App ID** in `apps/<app>/android/app/build.gradle.kts` (`admobAppId`).
3. **Privacy policy:** add `apps/<app>/store/privacy-policy.html` to the
   MavDevelopment repo as `<appname>-privacypolicy.html` (live at
   `https://maverickhewitt.github.io/MavDevelopment/<appname>-privacypolicy.html`)
   and put that URL in `ads_config.dart` + Play Console.
4. **First build (by hand):** GitHub → Actions → *Build Android App Bundle* →
   Run workflow → pick the app, track `none`. Download the `<app>-aab-N`
   artifact (zip) → upload the `.aab` to Play Console (internal testing first).
   Google only accepts automatic uploads after this first one. Turn on
   **Play App Signing** (default).
5. **Updates:** raise `version:` in `pubspec.yaml` (e.g. `1.0.2+1`) and run the
   workflow again with the Play track you want. The versionCode comes from the
   workflow run number, so it always increases.

Every build is opened on an Android emulator before it is uploaded, and the run
fails if the app crashes. Screenshots and logs are in the `<app>-smoke-N` artifact.

## Automatic upload to Play Console

*Build Android App Bundle* uploads the signed bundle to the **play_track** you
pick (default `internal`) as a **draft** release. It never rolls out and never
sends anything for review: open the draft in Play Console and do that yourself.
If the app has changes in review, the upload stops with an error and leaves the
review alone.

Set up once for all apps:

1. **Google Cloud** (console.cloud.google.com): create or pick a project →
   *APIs & Services → Library* → enable **Google Play Android Developer API**.
2. **Service account:** *IAM & Admin → Service Accounts → Create service
   account* (e.g. `play-uploader`), no project roles. Open it → *Keys → Add key
   → Create new key → JSON*. Treat the downloaded file like a password.
3. **Play Console:** *Users and permissions → Invite new users* → the service
   account's email (`...@....iam.gserviceaccount.com`) → *Account permissions*:
   **View app information**, **Release apps to testing tracks**, and **Release
   to production** only if you will pick the `production` track.
4. **GitHub:** *Settings → Secrets and variables → Actions → New repository
   secret* → name `PLAY_SERVICE_ACCOUNT_JSON`, value: the whole JSON file. Then
   delete the downloaded file.

Without the secret, builds still work and show a "NOT uploaded" warning.

Debug builds always show Google test ads, so you can test safely.

## Local development

```bash
cd apps/arrow_exit
flutter pub get
flutter run            # on a phone/emulator
flutter test
```
