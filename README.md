# MavDevelopment apps

Monorepo for all MavDevelopment Android apps and games (Flutter).

```
apps/<app_name>/        one Flutter app per folder (package com.mavdevelopment.<name>)
  lib/ads_config.dart   that app's AdMob ad unit IDs + URLs
  store/                Play listing text, icon, feature graphic, privacy policy
packages/mav_ads/       shared AdMob + GDPR consent (UMP) code used by every app
scripts/                helper scripts (keystore creation)
.github/workflows/      CI: "Check" on every push, "Build Android App Bundle" on demand
```

| App | Folder | Package | Status |
|---|---|---|---|
| Arrow Exit: Tap Escape Puzzle | `apps/arrow_exit` | `com.mavdevelopment.arrowexit` | v1.0.0 — ready (AdMob IDs set) |
| Sortify: Ball Sort Puzzle | `apps/sortify` | `com.mavdevelopment.sortify` | v1.0.0 — ready (AdMob IDs set) |
| Prank Call: Fake Video Call | `apps/prank_call` | `com.mavdevelopment.prankcall` | v1.0.0 — ready (AdMob IDs set) |
| Bolt Drop: Screw Puzzle | `apps/bolt_drop` | `com.mavdevelopment.boltdrop` | v1.0.0 — ready (AdMob IDs set) |
| Block Fit: Block Puzzle Game | `apps/block_fit` | `com.mavdevelopment.blockfit` | v1.0.0 — ready (AdMob IDs set) |
| Word Seek: Word Search Puzzle | `apps/word_seek` | `com.mavdevelopment.wordseek` | v1.0.0 — ready (AdMob IDs set) |
| Tile Trio: Triple Match | `apps/tile_trio` | `com.mavdevelopment.tiletrio` | v1.0.0 — ready (AdMob IDs set) |
| Sudoku Pop: Classic Sudoku | `apps/sudoku_pop` | `com.mavdevelopment.sudokupop` | v1.0.0 — ready (AdMob IDs set) |
| Solitaire Joy: Classic Klondike | `apps/solitaire_joy` | `com.mavdevelopment.solitairejoy` | v1.0.0 — ready (AdMob IDs set) |
| Dot Link: Connect Lines | `apps/dot_link` | `com.mavdevelopment.dotlink` | v1.0.0 — ready (AdMob IDs set) |
| Puff Orbit: Spin Puzzle | `apps/puff_orbit` | `com.mavdevelopment.pufforbit` | v1.0.0 — AdMob IDs set in ads_config.dart |
| Truth Buzz: Lie Detector Prank | `apps/truth_buzz` | `com.mavdevelopment.truthbuzz` | v1.0.0 — ready (AdMob IDs set) |
| Pipe Spin: Flow Connect Puzzle | `apps/pipe_spin` | `com.mavdevelopment.pipespin` | v1.0.0 — ready (AdMob IDs set) |
| Gag Pop: Hair Clipper & Pranks | `apps/gag_pop` | `com.mavdevelopment.gagpop` | v1.0.0 — ready (AdMob IDs set) |
| Merge Pop: 2048 Number Puzzle | `apps/merge_pop` | `com.mavdevelopment.mergepop` | v1.0.0 — ready (AdMob IDs set) |
| Teacup Hop: Mochi Sky Garden | `apps/teacup_hop` | `com.mavdevelopment.teacuphop` | v1.0.0 — AdMob IDs set in ads_config.dart |
| Sweet Squish: Dessert Merge | `apps/sweet_squish` | `com.mavdevelopment.sweetsquish` | v1.0.0 — AdMob IDs set in ads_config.dart |
| Gulp Town: Hungry Hole | `apps/gulp_town` | `com.mavdevelopment.gulptown` | v1.0.0 — AdMob IDs set in ads_config.dart |

## Releasing an app (once per app)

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
4. **Build:** GitHub → Actions → *Build Android App Bundle* → Run workflow →
   pick the app. Download the `<app>-aab-N` artifact (zip) → upload the `.aab`
   to Play Console (internal testing first). Turn on **Play App Signing** (default).
5. **Updates:** bump `version:` in `pubspec.yaml` (e.g. `1.0.1+1`) and run the
   workflow again — the versionCode comes from the workflow run number, so it
   always increases.

Debug builds always show Google test ads, so you can test safely.

## Local development

```bash
cd apps/arrow_exit
flutter pub get
flutter run            # on a phone/emulator
flutter test
```
