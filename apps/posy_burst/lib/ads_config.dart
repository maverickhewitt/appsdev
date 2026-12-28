import 'package:mav_ads/mav_ads.dart';

// The owner's real AdMob IDs. Debug builds use test ads.
// Gradle reads this declaration for the manifest. Keep it on one line.
const admobAppId = 'ca-app-pub-6915194961936975~1817019556';
const releaseAdUnits = AdUnitIds(
  banner: 'ca-app-pub-6915194961936975/3693684337',
  interstitial: 'ca-app-pub-6915194961936975/8754439329',
  rewarded: 'ca-app-pub-6915194961936975/3502112648',
  appOpen: 'ca-app-pub-6915194961936975/2189030970',
);

/// Interstitials only between levels: at most every second "Keep growing", and
/// at least two minutes since the last full-screen ad.
const adPolicy = AdPolicy(
  interstitialEveryNCalls: 2,
  interstitialMinInterval: Duration(minutes: 2),
);

const playStoreUrl =
    'https://play.google.com/store/apps/details?id=com.mavdevelopment.posyburst';

/// Live copy of store/privacy-policy.html in the MavDevelopment repo
/// (GitHub Pages). Use the same URL in Play Console.
const privacyPolicyUrl =
    'https://maverickhewitt.github.io/MavDevelopment/posyburst-privacypolicy.html';
const moreAppsUrl =
    'https://play.google.com/store/apps/dev?id=8070113529350949317';
