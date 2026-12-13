import 'package:mav_ads/mav_ads.dart';

/// Sortify's AdMob ad units (AdMob app "Sortify").
/// The AdMob *App ID* lives in android/app/build.gradle.kts (`admobAppId`).
/// Debug builds always use Google test ads regardless of these values.
const releaseAdUnits = AdUnitIds(
  banner: 'ca-app-pub-6915194961936975/3912949870',
  interstitial: 'ca-app-pub-6915194961936975/6093611841',
  rewarded: 'ca-app-pub-6915194961936975/3021880899',
  appOpen: 'ca-app-pub-6915194961936975/3467448501',
);

/// No interstitials until the player has finished this many levels.
const firstInterstitialAfterLevel = 3;

/// Free undos per level before a rewarded video is needed for more.
const freeUndosPerLevel = 5;

const playStoreUrl =
    'https://play.google.com/store/apps/details?id=com.mavdevelopment.sortify';

/// Live copy of store/privacy-policy.html in the MavDevelopment repo
/// (GitHub Pages). Use the same URL in Play Console.
const privacyPolicyUrl =
    'https://maverickhewitt.github.io/MavDevelopment/sortify-privacypolicy.html';

const moreAppsUrl =
    'https://play.google.com/store/apps/dev?id=8070113529350949317';
