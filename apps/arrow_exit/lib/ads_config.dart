import 'package:mav_ads/mav_ads.dart';

/// Arrow Exit's AdMob ad units (AdMob app "Arrow Exit").
/// The AdMob *App ID* lives in android/app/build.gradle.kts (`admobAppId`).
/// Debug builds always use Google test ads regardless of these values.
const releaseAdUnits = AdUnitIds(
  banner: 'ca-app-pub-6915194961936975/3209795180',
  interstitial: 'ca-app-pub-6915194961936975/5284072998',
  rewarded: 'ca-app-pub-6915194961936975/9031746315',
  appOpen: 'ca-app-pub-6915194961936975/8625773396',
);

/// Don't show interstitials until the player has finished this many levels,
/// so new players get hooked before seeing full-screen ads.
const firstInterstitialAfterLevel = 3;

const playStoreUrl =
    'https://play.google.com/store/apps/details?id=com.mavdevelopment.arrowexit';

/// Live copy of store/privacy-policy.html in the MavDevelopment repo
/// (GitHub Pages). Use the same URL in Play Console.
const privacyPolicyUrl =
    'https://maverickhewitt.github.io/MavDevelopment/arrowexit-privacypolicy.html';

const moreAppsUrl =
    'https://play.google.com/store/apps/dev?id=8070113529350949317';
