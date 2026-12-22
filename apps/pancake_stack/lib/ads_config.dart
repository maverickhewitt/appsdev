import 'package:mav_ads/mav_ads.dart';

// Google TEST AdMob IDs for "Pancake Stack". Swap all 5 IDs here before release.
// Gradle reads `admobAppId` for the manifest — keep it on one line.
const admobAppId = 'ca-app-pub-3940256099942544~3347511713';
const releaseAdUnits = AdUnitIds(
  banner: 'ca-app-pub-3940256099942544/9214589741',
  interstitial: 'ca-app-pub-3940256099942544/1033173712',
  rewarded: 'ca-app-pub-3940256099942544/5224354917',
  appOpen: 'ca-app-pub-3940256099942544/9257395921',
);

/// Runs are short, so an interstitial needs both: every third "Play again"
/// and at least 90 seconds since the last full-screen ad. Never on launch or
/// during a run.
const adPolicy = AdPolicy(
  interstitialEveryNCalls: 3,
  interstitialMinInterval: Duration(seconds: 90),
  showAppOpenOnResume: true,
  appOpenMinInterval: Duration(minutes: 3),
);

const playStoreUrl =
    'https://play.google.com/store/apps/details?id=com.mavdevelopment.pancakestack';

/// Live copy of store/privacy-policy.html in the MavDevelopment repo
/// (GitHub Pages). Use the same URL in Play Console.
const privacyPolicyUrl =
    'https://maverickhewitt.github.io/MavDevelopment/pancakestack-privacypolicy.html';

const moreAppsUrl =
    'https://play.google.com/store/apps/dev?id=8070113529350949317';
