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
| Arrow Exit: Tap Escape Puzzle | `apps/arrow_exit` | `com.mavdevelopment.arrowexit` | v1.0.0 — AdMob IDs set, needs signing secrets |
| Sortify: Ball Sort Puzzle | `apps/sortify` | `com.mavdevelopment.sortify` | v1.0.0 — AdMob IDs set, needs signing secrets |
| Prank Call: Fake Video Call | `apps/prank_call` | `com.mavdevelopment.prankcall` | v1.0.0 — AdMob IDs set, needs signing secrets |

## Releasing an app (once per app)

1. **Create the upload key + GitHub secrets** (on your PC, needs Java; `gh` optional):
   ```bash
   scripts/new-keystore.sh arrow_exit
   ```
   Back up the `.jks` and password it prints. It sets (or tells you to set)
   `ARROW_EXIT_KEYSTORE_BASE64`, `ARROW_EXIT_KEYSTORE_PASSWORD`,
   `ARROW_EXIT_KEY_ALIAS`, `ARROW_EXIT_KEY_PASSWORD` in
   GitHub → Settings → Secrets and variables → Actions.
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

Debug builds always show Google test ads, so you can test safely.

## Local development

```bash
cd apps/arrow_exit
flutter pub get
flutter run            # on a phone/emulator
flutter test
```
