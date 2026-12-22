import 'package:mav_ads/mav_ads.dart';

// The owner's real AdMob IDs. Debug builds use test ads.
// Gradle reads this declaration for the manifest. Keep it on one line.
const admobAppId = 'ca-app-pub-6915194961936975~7199653849';
const releaseAdUnits = AdUnitIds(
  banner: 'ca-app-pub-6915194961936975/4949729175',
  interstitial: 'ca-app-pub-6915194961936975/8495745021',
  rewarded: 'ca-app-pub-6915194961936975/1048499843',
  appOpen: 'ca-app-pub-6915194961936975/6903461754',
);

/// Interstitials only between runs: at most every second "Play again", and at
/// least two minutes since the last full-screen ad. Never during a run.
const adPolicy = AdPolicy(
  interstitialEveryNCalls: 2,
  interstitialMinInterval: Duration(minutes: 2),
);

const playStoreUrl =
    'https://play.google.com/store/apps/details?id=com.mavdevelopment.sweetsquish';

/// Live copy of store/privacy-policy.html in the MavDevelopment repo
/// (GitHub Pages). Use the same URL in Play Console.
const privacyPolicyUrl =
    'https://maverickhewitt.github.io/MavDevelopment/sweetsquish-privacypolicy.html';
const moreAppsUrl =
    'https://play.google.com/store/apps/dev?id=8070113529350949317';
