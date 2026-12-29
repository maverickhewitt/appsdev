import 'package:mav_ads/mav_ads.dart';

// The owner's real AdMob IDs (pre-seeded — DO NOT replace with Google test IDs).
// Debug builds automatically use test ads via mav_ads.
// Gradle reads dmobAppId for the manifest — keep it on one line.
const admobAppId = 'ca-app-pub-6915194961936975~3625683417';
const releaseAdUnits = AdUnitIds(
  banner: 'ca-app-pub-6915194961936975/1989168117',
  interstitial: 'ca-app-pub-6915194961936975/7892231485',
  rewarded: 'ca-app-pub-6915194961936975/3434111726',
  appOpen: 'ca-app-pub-6915194961936975/9807948381',
);

/// Interstitials only at natural breaks (between shop days or unlocking a new pizzeria, never mid-service).
const adPolicy = AdPolicy(
  interstitialEveryNCalls: 3,
  interstitialMinInterval: Duration(minutes: 3),
);

const playStoreUrl =
    'https://play.google.com/store/apps/details?id=com.mavdevelopment.doughrush';

/// Live copy of store/privacy-policy.html in the MavDevelopment repo
/// (GitHub Pages). Use the same URL in Play Console.
const privacyPolicyUrl =
    'https://maverickhewitt.github.io/MavDevelopment/doughrush-privacypolicy.html';
const moreAppsUrl =
    'https://play.google.com/store/apps/dev?id=8070113529350949317';