import 'package:mav_ads/mav_ads.dart';

// The owner's real AdMob IDs (pre-seeded — DO NOT replace with Google test IDs).
// Debug builds automatically use test ads via mav_ads.
// Gradle reads dmobAppId for the manifest — keep it on one line.
const admobAppId = 'ca-app-pub-6915194961936975~5138095110';
const releaseAdUnits = AdUnitIds(
  banner: 'ca-app-pub-6915194961936975/1007278413',
  interstitial: 'ca-app-pub-6915194961936975/8694196749',
  rewarded: 'ca-app-pub-6915194961936975/8024324935',
  appOpen: 'ca-app-pub-6915194961936975/8502625059',
);

/// Interstitials only at natural breaks (between completed picross puzzles).
const adPolicy = AdPolicy(
  interstitialEveryNCalls: 2,
  interstitialMinInterval: Duration(minutes: 3),
);

const playStoreUrl =
    'https://play.google.com/store/apps/details?id=com.mavdevelopment.nonobloom';

/// Live copy of store/privacy-policy.html in the MavDevelopment repo
/// (GitHub Pages). Use the same URL in Play Console.
const privacyPolicyUrl =
    'https://maverickhewitt.github.io/MavDevelopment/nonobloom-privacypolicy.html';
const moreAppsUrl =
    'https://play.google.com/store/apps/dev?id=8070113529350949317';