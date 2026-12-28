import 'package:mav_ads/mav_ads.dart';

// The owner's real AdMob IDs. Debug builds use test ads.
// Gradle reads this declaration for the manifest. Keep it on one line.
const admobAppId = 'ca-app-pub-6915194961936975~6662628459';
const releaseAdUnits = AdUnitIds(
  banner: 'ca-app-pub-6915194961936975/1805887593',
  interstitial: 'ca-app-pub-6915194961936975/8179724258',
  rewarded: 'ca-app-pub-6915194961936975/7988152562',
  appOpen: 'ca-app-pub-6915194961936975/6675070892',
);

/// Interstitials only between dives: at most every third "Dive again", and at
/// least two minutes since the last full-screen ad.
const adPolicy = AdPolicy(
  interstitialEveryNCalls: 3,
  interstitialMinInterval: Duration(minutes: 2),
);

const playStoreUrl =
    'https://play.google.com/store/apps/details?id=com.mavdevelopment.bigbeakdive';

/// Live copy of store/privacy-policy.html in the MavDevelopment repo
/// (GitHub Pages). Use the same URL in Play Console.
const privacyPolicyUrl =
    'https://maverickhewitt.github.io/MavDevelopment/bigbeakdive-privacypolicy.html';
const moreAppsUrl =
    'https://play.google.com/store/apps/dev?id=8070113529350949317';
