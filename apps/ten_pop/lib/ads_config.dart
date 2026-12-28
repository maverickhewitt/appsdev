import 'package:mav_ads/mav_ads.dart';

// The owner's real AdMob IDs (pre-seeded — DO NOT replace with Google test IDs).
// Debug builds automatically use test ads via mav_ads.
// Gradle reads dmobAppId for the manifest — keep it on one line.
const admobAppId = 'ca-app-pub-6915194961936975~4460484442';
const releaseAdUnits = AdUnitIds(
  banner: 'ca-app-pub-6915194961936975/7832753240',
  interstitial: 'ca-app-pub-6915194961936975/8016586071',
  rewarded: 'ca-app-pub-6915194961936975/7633442690',
  appOpen: 'ca-app-pub-6915194961936975/3694197687',
);

/// Interstitials only at natural breaks (between stages or game-over restarts).
const adPolicy = AdPolicy(
  interstitialEveryNCalls: 2,
  interstitialMinInterval: Duration(minutes: 2),
);

const playStoreUrl =
    'https://play.google.com/store/apps/details?id=com.mavdevelopment.tenpop';

/// Live copy of store/privacy-policy.html in the MavDevelopment repo
/// (GitHub Pages). Use the same URL in Play Console.
const privacyPolicyUrl =
    'https://maverickhewitt.github.io/MavDevelopment/tenpop-privacypolicy.html';
const moreAppsUrl =
    'https://play.google.com/store/apps/dev?id=8070113529350949317';