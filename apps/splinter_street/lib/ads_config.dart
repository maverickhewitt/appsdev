import 'package:mav_ads/mav_ads.dart';

// The owner's real AdMob IDs. Debug builds use test ads.
// Gradle reads this declaration for the manifest. Keep it on one line.
const admobAppId = 'ca-app-pub-6915194961936975~1621578439';
const releaseAdUnits = AdUnitIds(
  banner: 'ca-app-pub-6915194961936975/6104225255',
  interstitial: 'ca-app-pub-6915194961936975/4791143581',
  rewarded: 'ca-app-pub-6915194961936975/4792189761',
  appOpen: 'ca-app-pub-6915194961936975/8012203293',
);

/// Interstitials only between two customers, after the result card: at most every
/// third "Next customer", and at least two minutes since the last full-screen ad.
const adPolicy = AdPolicy(
  interstitialEveryNCalls: 3,
  interstitialMinInterval: Duration(minutes: 2),
);

const playStoreUrl =
    'https://play.google.com/store/apps/details?id=com.mavdevelopment.splinterstreet';

/// Live copy of store/privacy-policy.html in the MavDevelopment repo
/// (GitHub Pages). Use the same URL in Play Console.
const privacyPolicyUrl =
    'https://maverickhewitt.github.io/MavDevelopment/splinterstreet-privacypolicy.html';
const moreAppsUrl =
    'https://play.google.com/store/apps/dev?id=8070113529350949317';
