# Conventions for this repo

- Every app is a Flutter app in `apps/<snake_name>/`, Android only, created with
  `flutter create --org com.mavdevelopment --platforms android`. Set
  `applicationId = "com.mavdevelopment.<nameNoUnderscores>"`.
- Flutter 3.50 stable: import `package:material_ui/material_ui.dart`
  (not the deprecated `package:flutter/material.dart`).
- All ads go through `packages/mav_ads` (`MavAds.instance.init`, `MavBannerAd`,
  `showInterstitial(onDone:)`, `showRewarded(onReward:)`). Never call
  google_mobile_ads directly from an app. Keep AdMob policy-safe: interstitials
  only at natural breaks, never on launch or mid-gameplay, frequency capped.
- `packages/mav_ads/android` pins WorkManager and holds the R8 keep rules that
  stop release builds crashing at launch. Keep both. Debug builds do not run R8,
  so test the release build: *Build Android App Bundle* opens it on an emulator.
- All UI uses `packages/mav_ui` (game look: `ChunkyButton`, `ChunkyIconButton`,
  `OutlinedText`, `GamePanel`, `HudChip`, `showGameDialog`, `GameBackground`,
  Fredoka font via `buildGameTheme(GameStyle(...))`). No plain Material
  buttons/AppBars/dialogs; each app only picks its colors in `lib/theme.dart`.
  Game pieces drawn on canvas get the same dark outline + drop "lip".
- Each app has `lib/ads_config.dart` (ad unit IDs, URLs) and
  `android/app/build.gradle.kts` `admobAppId`; test IDs until the owner
  supplies real ones.
- Signing: `build.gradle.kts` reads `android/key.properties` or
  `ANDROID_KEYSTORE_*` env vars; CI writes key.properties from the shared
  secrets `UPLOAD_KEYSTORE_BASE64/_KEYSTORE_PASSWORD/_KEY_ALIAS/_KEY_PASSWORD`
  (one upload key for all apps; `<APP_UPPER>_*` secrets override per app).
  When adding an app, add its folder to the `app` choice list in
  `.github/workflows/build-android.yml` and to the README table.
- Each app needs `store/` with listing.md, icon-512.png,
  feature-graphic-1024x500.png and privacy-policy.html.
- Originality: copy genres/mechanics, never another app's name, art,
  characters, or real people's names/likenesses (Play impersonation policy).
- Before committing: `flutter analyze` and `flutter test` in each changed
  app/package.

# New app, step by step

1. Check the name on Google Play and against the README table. Rename if taken.
2. Work on a branch. `flutter create` as above, then copy the Android Gradle
   files, manifest and signing setup from the newest app and change the name.
3. Build the app on `mav_ads` + `mav_ui`, with Google TEST ad IDs in
   `lib/ads_config.dart` (new apps keep `admobAppId` there too; Gradle reads it).
   Settings needs Privacy policy, and Ad privacy settings when
   `privacyOptionsRequired`.
4. Add `store/` with four 1080x1920 screenshots, launcher icons, an app README,
   the README table row and the `build-android.yml` choice.
5. Add `store/privacy-policy.html` to the `MavDevelopment` repo root as
   `<nameNoUnderscores>-privacypolicy.html`.
6. Run `flutter analyze` and `flutter test`, push, and open a PR into `main`.
   The owner merges.
7. Run *Build Android App Bundle* on the branch with `play_track` = `none`
   (versionCode = run number; the owner uploads an app's first bundle by hand), then
   *Publish bundles to aab-builds* on `main` with that run's ID.

3D games: write them in Three.js under `apps/<app>/game/`, bundled into one
offline `assets/game/index.html` and shown in a WebView (see `apps/teacup_hop`).
In-game screens are HTML styled like `mav_ui`; everything else stays Flutter. Run
`npm test` and `npm run build` in `game/` and commit the built page.
