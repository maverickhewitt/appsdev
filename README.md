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
3. **Privacy policy:** host `apps/<app>/store/privacy-policy.html` (e.g. on
   maverickhewitt.github.io) and put the URL in `ads_config.dart` + Play Console.
4. **Build:** GitHub → Actions → *Build Android App Bundle* → Run workflow →
   pick the app. Download the `<app>-aab-N` artifact (zip) → upload the `.aab`
   to Play Console (internal testing first). Turn on **Play App Signing** (default).
5. **Updates:** bump `version:` in `pubspec.yaml` (e.g. `1.0.1+1`) and run the
   workflow again — the versionCode comes from the workflow run number, so it
   always increases.

## Automatic upload to Google Play (updates only)

Google requires each app's **first** bundle to be uploaded by hand in Play
Console. After that, the build workflow can upload new builds for you: tick
**upload_to_play** when you run it, and the bundle goes to the chosen track
(default: internal testing) as a **draft** release. You then review and roll
it out in Play Console. Setup, once for all apps:

1. **Google Cloud project:** go to console.cloud.google.com → create (or pick)
   a project → *APIs & Services → Library* → enable **Google Play Android
   Developer API**.
2. **Service account:** *IAM & Admin → Service accounts → Create service
   account* (e.g. `play-uploader`). No project roles are needed. Open it →
   *Keys → Add key → Create new key → JSON* and download the file. Treat it
   like a password.
3. **Play Console access:** Play Console → *Users and permissions → Invite new
   users* → paste the service account's email (`...@...iam.gserviceaccount.com`).
   Under *App permissions* add the apps (or use account permissions for all
   apps) and allow **Release apps to testing tracks** (plus **Release to
   production...** only if you will use the production track), and **View app
   information**. Send the invite; it is accepted automatically. New
   permissions can take up to a day to start working.
4. **GitHub secret:** repository → *Settings → Secrets and variables →
   Actions → New repository secret* → name `PLAY_SERVICE_ACCOUNT_JSON`, value:
   the whole contents of the JSON key file. Then delete the downloaded file.

Remember to raise `version:` in `pubspec.yaml` for a new release name; the
versionCode is the workflow run number, so it always goes up.

Debug builds always show Google test ads, so you can test safely.

## Local development

```bash
cd apps/arrow_exit
flutter pub get
flutter run            # on a phone/emulator
flutter test
```
