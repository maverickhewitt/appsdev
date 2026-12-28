import 'package:mav_ads/mav_ads.dart';

// The owner's real AdMob IDs (pre-seeded — DO NOT replace with Google test IDs).
// Debug builds automatically use test ads via mav_ads.
// Gradle reads dmobAppId for the manifest — keep it on one line.
const admobAppId = 'ca-app-pub-6915194961936975~4371808358';
const releaseAdUnits = AdUnitIds(
  banner: 'ca-app-pub-6915194961936975/6348281185',
  interstitial: 'ca-app-pub-6915194961936975/1026837593',
  rewarded: 'ca-app-pub-6915194961936975/8782872833',
  appOpen: 'ca-app-pub-6915194961936975/8591301148',
);

/// Interstitials only at natural breaks (between completed word levels).
const adPolicy = AdPolicy(
  interstitialEveryNCalls: 3,
  interstitialMinInterval: Duration(minutes: 2),
);

const playStoreUrl =
    'https://play.google.com/store/apps/details?id=com.mavdevelopment.wordhive';

/// Live copy of store/privacy-policy.html in the MavDevelopment repo
/// (GitHub Pages). Use the same URL in Play Console.
const privacyPolicyUrl =
    'https://maverickhewitt.github.io/MavDevelopment/wordhive-privacypolicy.html';
const moreAppsUrl =
    'https://play.google.com/store/apps/dev?id=8070113529350949317';