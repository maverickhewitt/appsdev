import 'package:mav_ads/mav_ads.dart';

/// Bolt Drop's AdMob ad units (AdMob app "Bolt Drop").
/// The AdMob *App ID* lives in android/app/build.gradle.kts (`admobAppId`).
/// Debug builds always use Google test ads regardless of these values.
const releaseAdUnits = AdUnitIds(
  banner: 'ca-app-pub-6915194961936975/5084229615',
  interstitial: 'ca-app-pub-6915194961936975/2458066270',
  rewarded: 'ca-app-pub-6915194961936975/7105109483',
  appOpen: 'ca-app-pub-6915194961936975/5380964272',
);

/// No interstitials until the player has finished this many levels.
const firstInterstitialAfterLevel = 3;

const playStoreUrl =
    'https://play.google.com/store/apps/details?id=com.mavdevelopment.boltdrop';

/// Live copy of store/privacy-policy.html in the MavDevelopment repo
/// (GitHub Pages). Use the same URL in Play Console.
const privacyPolicyUrl =
    'https://maverickhewitt.github.io/MavDevelopment/boltdrop-privacypolicy.html';

const moreAppsUrl =
    'https://play.google.com/store/apps/dev?id=8070113529350949317';
