import 'package:mav_ads/mav_ads.dart';

/// Truth Buzz's AdMob ad units.
/// The AdMob *App ID* lives in android/app/build.gradle.kts (`admobAppId`).
/// Debug builds always use Google test ads regardless of these values.
/// TODO(before release): replace these Google TEST ad unit IDs with your real
/// AdMob ad unit IDs for "Truth Buzz".
const releaseAdUnits = AdUnitIds(
  banner: 'ca-app-pub-3940256099942544/9214589741',
  interstitial: 'ca-app-pub-3940256099942544/1033173712',
  rewarded: 'ca-app-pub-3940256099942544/5224354917',
  appOpen: 'ca-app-pub-3940256099942544/9257395921',
);

/// Keep interstitials comfortable: never on launch, at least 50 seconds apart,
/// and only every 2nd natural break (after scans or party rounds).
const adPolicy = AdPolicy(
  interstitialEveryNCalls: 2,
  interstitialMinInterval: Duration(seconds: 50),
  showAppOpenOnResume: true,
  appOpenMinInterval: Duration(minutes: 3),
);

/// No interstitials until the player has completed this many scans.
const firstInterstitialAfterScans = 3;

const playStoreUrl =
    'https://play.google.com/store/apps/details?id=com.mavdevelopment.truthbuzz';

/// Live copy of store/privacy-policy.html in the MavDevelopment repo
/// (GitHub Pages). Use the same URL in Play Console.
const privacyPolicyUrl =
    'https://maverickhewitt.github.io/MavDevelopment/truthbuzz-privacypolicy.html';

const moreAppsUrl =
    'https://play.google.com/store/apps/dev?id=8070113529350949317';
