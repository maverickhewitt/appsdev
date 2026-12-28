import 'package:mav_ads/mav_ads.dart';

// The owner's real AdMob IDs (pre-seeded — DO NOT replace with Google test IDs).
// Debug builds automatically use test ads via mav_ads.
// Gradle reads dmobAppId for the manifest — keep it on one line.
const admobAppId = 'ca-app-pub-6915194961936975~3054023102';
const releaseAdUnits = AdUnitIds(
  banner: 'ca-app-pub-6915194961936975/6328099881',
  interstitial: 'ca-app-pub-6915194961936975/1740941436',
  rewarded: 'ca-app-pub-6915194961936975/6726508952',
  appOpen: 'ca-app-pub-6915194961936975/4833532309',
);

/// Interstitials only at natural breaks (only between party rounds or deck switches, never mid-spin).
const adPolicy = AdPolicy(
  interstitialEveryNCalls: 4,
  interstitialMinInterval: Duration(minutes: 3),
);

const playStoreUrl =
    'https://play.google.com/store/apps/details?id=com.mavdevelopment.spindare';

/// Live copy of store/privacy-policy.html in the MavDevelopment repo
/// (GitHub Pages). Use the same URL in Play Console.
const privacyPolicyUrl =
    'https://maverickhewitt.github.io/MavDevelopment/spindare-privacypolicy.html';
const moreAppsUrl =
    'https://play.google.com/store/apps/dev?id=8070113529350949317';