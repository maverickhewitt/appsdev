import 'package:mav_ads/mav_ads.dart';

// The owner's real AdMob IDs. Debug builds use test ads.
// Gradle reads this declaration for the manifest. Keep it on one line.
const admobAppId = 'ca-app-pub-6915194961936975~2855717178';
const releaseAdUnits = AdUnitIds(
  banner: 'ca-app-pub-6915194961936975/9237292696',
  interstitial: 'ca-app-pub-6915194961936975/6220247117',
  rewarded: 'ca-app-pub-6915194961936975/9357721357',
  appOpen: 'ca-app-pub-6915194961936975/8612963395',
);

/// Interstitials only between runs: at most every second "Play again", and at
/// least two minutes since the last full-screen ad. Never during a run.
const adPolicy = AdPolicy(
  interstitialEveryNCalls: 2,
  interstitialMinInterval: Duration(minutes: 2),
);

const playStoreUrl =
    'https://play.google.com/store/apps/details?id=com.mavdevelopment.gulptown';

/// Live copy of store/privacy-policy.html in the MavDevelopment repo
/// (GitHub Pages). Use the same URL in Play Console.
const privacyPolicyUrl =
    'https://maverickhewitt.github.io/MavDevelopment/gulptown-privacypolicy.html';
const moreAppsUrl =
    'https://play.google.com/store/apps/dev?id=8070113529350949317';
