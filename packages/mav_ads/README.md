# mav_ads

Shared AdMob + UMP consent helpers for MavDevelopment apps. See the library doc in `lib/mav_ads.dart`.

`android/` holds the WorkManager version and R8 keep rules that the ads SDK
needs in release builds. Without them every app crashes at launch (debug builds
do not show it). Apps get them just by depending on `mav_ads`.
