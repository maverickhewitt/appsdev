import 'package:mav_ads/mav_ads.dart';

/// Truth Buzz's AdMob ad units (AdMob app "Truth Buzz").
/// The AdMob *App ID* lives in android/app/build.gradle.kts (`admobAppId`).
/// Debug builds always use Google test ads regardless of these values.
const releaseAdUnits = AdUnitIds(
  banner: 'ca-app-pub-6915194961936975/5549665837',
  interstitial: 'ca-app-pub-6915194961936975/4608119259',
  rewarded: 'ca-app-pub-6915194961936975/3295037585',
  appOpen: 'ca-app-pub-6915194961936975/2792153905',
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
