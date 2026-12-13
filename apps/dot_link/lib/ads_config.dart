import 'package:mav_ads/mav_ads.dart';

/// Dot Link's AdMob ad units (AdMob app "Dot Link").
/// The AdMob *App ID* lives in android/app/build.gradle.kts (`admobAppId`).
/// Debug builds always use Google test ads regardless of these values.
const releaseAdUnits = AdUnitIds(
  banner: 'ca-app-pub-6915194961936975/4414089278',
  interstitial: 'ca-app-pub-6915194961936975/3101007603',
  rewarded: 'ca-app-pub-6915194961936975/1136868444',
  appOpen: 'ca-app-pub-6915194961936975/2027599083',
);

/// No interstitials until the player has finished this many levels.
const firstInterstitialAfterLevel = 4;

const playStoreUrl =
    'https://play.google.com/store/apps/details?id=com.mavdevelopment.dotlink';

/// Live copy of store/privacy-policy.html in the MavDevelopment repo
/// (GitHub Pages). Use the same URL in Play Console.
const privacyPolicyUrl =
    'https://maverickhewitt.github.io/MavDevelopment/dotlink-privacypolicy.html';

const moreAppsUrl =
    'https://play.google.com/store/apps/dev?id=8070113529350949317';
