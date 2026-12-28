import 'package:mav_ads/mav_ads.dart';

// The owner's real AdMob IDs (pre-seeded — DO NOT replace with Google test IDs).
// Debug builds automatically use test ads via mav_ads.
// Gradle reads dmobAppId for the manifest — keep it on one line.
const admobAppId = 'ca-app-pub-6915194961936975~4754951733';
const releaseAdUnits = AdUnitIds(
  banner: 'ca-app-pub-6915194961936975/9185363366',
  interstitial: 'ca-app-pub-6915194961936975/6156709490',
  rewarded: 'ca-app-pub-6915194961936975/9712811120',
  appOpen: 'ca-app-pub-6915194961936975/7571376283',
);

/// Interstitials only at natural breaks (between levels or Play again).
const adPolicy = AdPolicy(
  interstitialEveryNCalls: 2,
  interstitialMinInterval: Duration(minutes: 2),
);

const playStoreUrl =
    'https://play.google.com/store/apps/details?id=com.mavdevelopment.bubblebop';

/// Live copy of store/privacy-policy.html in the MavDevelopment repo
/// (GitHub Pages). Use the same URL in Play Console.
const privacyPolicyUrl =
    'https://maverickhewitt.github.io/MavDevelopment/bubblebop-privacypolicy.html';
const moreAppsUrl =
    'https://play.google.com/store/apps/dev?id=8070113529350949317';