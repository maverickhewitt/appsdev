import 'package:mav_ads/mav_ads.dart';

/// Merge Pop's AdMob ad units (AdMob app "Merge Pop").
/// The AdMob *App ID* lives in android/app/build.gradle.kts (`admobAppId`).
/// Debug builds always use Google test ads regardless of these values.
const releaseAdUnits = AdUnitIds(
  banner: 'ca-app-pub-6915194961936975/8578601546',
  interstitial: 'ca-app-pub-6915194961936975/1709940864',
  rewarded: 'ca-app-pub-6915194961936975/9205287501',
  appOpen: 'ca-app-pub-6915194961936975/8502579927',
);

/// Policy-safe cadence: interstitial only at natural breaks (new game after
/// game over or high milestones), never on launch, at most every 50 seconds.
const adPolicy = AdPolicy(
  interstitialEveryNCalls: 2,
  interstitialMinInterval: Duration(seconds: 50),
  showAppOpenOnResume: true,
  appOpenMinInterval: Duration(minutes: 3),
);

const playStoreUrl =
    'https://play.google.com/store/apps/details?id=com.mavdevelopment.mergepop';

/// Live copy of store/privacy-policy.html in the MavDevelopment repo
/// (GitHub Pages). Use the same URL in Play Console.
const privacyPolicyUrl =
    'https://maverickhewitt.github.io/MavDevelopment/mergepop-privacypolicy.html';

const moreAppsUrl =
    'https://play.google.com/store/apps/dev?id=8070113529350949317';
