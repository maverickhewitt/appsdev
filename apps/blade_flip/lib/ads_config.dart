import 'package:mav_ads/mav_ads.dart';

// The owner's real AdMob IDs (pre-seeded — DO NOT replace with Google test IDs).
// Debug builds automatically use test ads via mav_ads.
// Gradle reads dmobAppId for the manifest — keep it on one line.
const admobAppId = 'ca-app-pub-6915194961936975~9013741461';
const releaseAdUnits = AdUnitIds(
  banner: 'ca-app-pub-6915194961936975/3242540034',
  interstitial: 'ca-app-pub-6915194961936975/1135251445',
  rewarded: 'ca-app-pub-6915194961936975/1468770850',
  appOpen: 'ca-app-pub-6915194961936975/4364050019',
);

/// Interstitials only at natural breaks (between levels or on Retry).
const adPolicy = AdPolicy(
  interstitialEveryNCalls: 2,
  interstitialMinInterval: Duration(minutes: 2),
);

const playStoreUrl =
    'https://play.google.com/store/apps/details?id=com.mavdevelopment.bladeflip';

/// Live copy of store/privacy-policy.html in the MavDevelopment repo
/// (GitHub Pages). Use the same URL in Play Console.
const privacyPolicyUrl =
    'https://maverickhewitt.github.io/MavDevelopment/bladeflip-privacypolicy.html';
const moreAppsUrl =
    'https://play.google.com/store/apps/dev?id=8070113529350949317';