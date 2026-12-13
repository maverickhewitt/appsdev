import 'package:mav_ads/mav_ads.dart';

/// Solitaire Joy's AdMob ad units (AdMob app "Solitaire Joy").
/// The AdMob *App ID* lives in android/app/build.gradle.kts (`admobAppId`).
/// Debug builds always use Google test ads regardless of these values.
const releaseAdUnits = AdUnitIds(
  banner: 'ca-app-pub-6915194961936975/7956206470',
  interstitial: 'ca-app-pub-6915194961936975/2649581462',
  rewarded: 'ca-app-pub-6915194961936975/9857987648',
  appOpen: 'ca-app-pub-6915194961936975/6819926614',
);

/// No interstitials until the player has finished this many games.
const firstInterstitialAfterGames = 1;

const playStoreUrl =
    'https://play.google.com/store/apps/details?id=com.mavdevelopment.solitairejoy';

/// Live copy of store/privacy-policy.html in the MavDevelopment repo
/// (GitHub Pages). Use the same URL in Play Console.
const privacyPolicyUrl =
    'https://maverickhewitt.github.io/MavDevelopment/solitairejoy-privacypolicy.html';

const moreAppsUrl =
    'https://play.google.com/store/apps/dev?id=8070113529350949317';
