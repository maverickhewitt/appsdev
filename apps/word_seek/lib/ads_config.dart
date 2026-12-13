import 'package:mav_ads/mav_ads.dart';

/// Word Seek's AdMob ad units (AdMob app "Word Seek").
/// The AdMob *App ID* lives in android/app/build.gradle.kts (`admobAppId`).
/// Debug builds always use Google test ads regardless of these values.
const releaseAdUnits = AdUnitIds(
  banner: 'ca-app-pub-6915194961936975/1149843718',
  interstitial: 'ca-app-pub-6915194961936975/5986403279',
  rewarded: 'ca-app-pub-6915194961936975/2872767733',
  appOpen: 'ca-app-pub-6915194961936975/4185849409',
);

/// No interstitials until the player has finished this many levels.
const firstInterstitialAfterLevel = 3;

const playStoreUrl =
    'https://play.google.com/store/apps/details?id=com.mavdevelopment.wordseek';

/// Live copy of store/privacy-policy.html in the MavDevelopment repo
/// (GitHub Pages). Use the same URL in Play Console.
const privacyPolicyUrl =
    'https://maverickhewitt.github.io/MavDevelopment/wordseek-privacypolicy.html';

const moreAppsUrl =
    'https://play.google.com/store/apps/dev?id=8070113529350949317';
