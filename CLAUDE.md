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
