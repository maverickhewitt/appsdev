import 'package:mav_ads/mav_ads.dart';

// The owner's real AdMob IDs. Debug builds use test ads.
// Gradle reads this declaration for the manifest. Keep it on one line.
const admobAppId = 'ca-app-pub-6915194961936975~7054344840';
const releaseAdUnits = AdUnitIds(
  banner: 'ca-app-pub-6915194961936975/5358119791',
  interstitial: 'ca-app-pub-6915194961936975/8156719704',
  rewarded: 'ca-app-pub-6915194961936975/5166548105',
  appOpen: 'ca-app-pub-6915194961936975/1035731406',
);

/// Interstitials only between two matches, after the result card: at most every
/// second "Next match", and at least three minutes since the last full-screen ad.
const adPolicy = AdPolicy(
  interstitialEveryNCalls: 2,
  interstitialMinInterval: Duration(minutes: 3),
);

const playStoreUrl =
    'https://play.google.com/store/apps/details?id=com.mavdevelopment.pawnfall';

/// Live copy of store/privacy-policy.html in the MavDevelopment repo
/// (GitHub Pages). Use the same URL in Play Console.
const privacyPolicyUrl =
    'https://maverickhewitt.github.io/MavDevelopment/pawnfall-privacypolicy.html';
const moreAppsUrl =
    'https://play.google.com/store/apps/dev?id=8070113529350949317';
