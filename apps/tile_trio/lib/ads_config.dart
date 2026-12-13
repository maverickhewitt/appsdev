import 'package:mav_ads/mav_ads.dart';

/// Tile Trio's AdMob ad units (AdMob app "Tile Trio").
/// The AdMob *App ID* lives in android/app/build.gradle.kts (`admobAppId`).
/// Debug builds always use Google test ads regardless of these values.
const releaseAdUnits = AdUnitIds(
  banner: 'ca-app-pub-6915194961936975/8055831713',
  interstitial: 'ca-app-pub-6915194961936975/2320289304',
  rewarded: 'ca-app-pub-6915194961936975/2376963776',
  appOpen: 'ca-app-pub-6915194961936975/5516077091',
);

/// No interstitials until the player has finished this many levels.
const firstInterstitialAfterLevel = 3;

/// Free undos per level before a rewarded video is needed for more.
const freeUndosPerLevel = 1;

const playStoreUrl =
    'https://play.google.com/store/apps/details?id=com.mavdevelopment.tiletrio';

/// Live copy of store/privacy-policy.html in the MavDevelopment repo
/// (GitHub Pages). Use the same URL in Play Console.
const privacyPolicyUrl =
    'https://maverickhewitt.github.io/MavDevelopment/tiletrio-privacypolicy.html';

const moreAppsUrl =
    'https://play.google.com/store/apps/dev?id=8070113529350949317';
