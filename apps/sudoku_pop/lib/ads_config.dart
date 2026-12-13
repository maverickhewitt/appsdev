import 'package:mav_ads/mav_ads.dart';

/// Sudoku Pop's AdMob ad units (AdMob app "Sudoku Pop").
/// The AdMob *App ID* lives in android/app/build.gradle.kts (`admobAppId`).
/// Debug builds always use Google test ads regardless of these values.
const releaseAdUnits = AdUnitIds(
  banner: 'ca-app-pub-6915194961936975/2907767616',
  interstitial: 'ca-app-pub-6915194961936975/4167336409',
  rewarded: 'ca-app-pub-6915194961936975/6637587075',
  appOpen: 'ca-app-pub-6915194961936975/5429668378',
);

/// No interstitials until the player has finished this many games.
const firstInterstitialAfterGames = 1;

const playStoreUrl =
    'https://play.google.com/store/apps/details?id=com.mavdevelopment.sudokupop';

/// Live copy of store/privacy-policy.html in the MavDevelopment repo
/// (GitHub Pages). Use the same URL in Play Console.
const privacyPolicyUrl =
    'https://maverickhewitt.github.io/MavDevelopment/sudokupop-privacypolicy.html';

const moreAppsUrl =
    'https://play.google.com/store/apps/dev?id=8070113529350949317';
