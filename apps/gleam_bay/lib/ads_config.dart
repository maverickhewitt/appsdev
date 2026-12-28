import 'package:mav_ads/mav_ads.dart';

// The owner's real AdMob IDs. Debug builds use test ads.
// Gradle reads this declaration for the manifest. Keep it on one line.
const admobAppId = 'ca-app-pub-6915194961936975~4591833037';
const releaseAdUnits = AdUnitIds(
  banner: 'ca-app-pub-6915194961936975/2895607986',
  interstitial: 'ca-app-pub-6915194961936975/6260137925',
  rewarded: 'ca-app-pub-6915194961936975/8503157882',
  appOpen: 'ca-app-pub-6915194961936975/7928442814',
);

/// Interstitials only between two cars, after the pay card: at most every second
/// "Next car", and at least three minutes since the last full-screen ad.
const adPolicy = AdPolicy(
  interstitialEveryNCalls: 2,
  interstitialMinInterval: Duration(minutes: 3),
);

const playStoreUrl =
    'https://play.google.com/store/apps/details?id=com.mavdevelopment.gleambay';

/// Live copy of store/privacy-policy.html in the MavDevelopment repo
/// (GitHub Pages). Use the same URL in Play Console.
const privacyPolicyUrl =
    'https://maverickhewitt.github.io/MavDevelopment/gleambay-privacypolicy.html';
const moreAppsUrl =
    'https://play.google.com/store/apps/dev?id=8070113529350949317';
