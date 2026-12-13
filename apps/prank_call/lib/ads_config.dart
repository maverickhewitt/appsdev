import 'package:mav_ads/mav_ads.dart';

/// Prank Call's AdMob ad units (AdMob app "Prank Call").
/// The AdMob *App ID* lives in android/app/build.gradle.kts (`admobAppId`).
/// Debug builds always use Google test ads regardless of these values.
const releaseAdUnits = AdUnitIds(
  banner: 'ca-app-pub-6915194961936975/3941704184',
  interstitial: 'ca-app-pub-6915194961936975/8978408441',
  rewarded: 'ca-app-pub-6915194961936975/6623707849',
  appOpen: 'ca-app-pub-6915194961936975/3997544502',
);

/// Calls are short, so allow an interstitial after every finished call,
/// but never more than one per 40 seconds.
const adPolicy = AdPolicy(
  interstitialEveryNCalls: 1,
  interstitialMinInterval: Duration(seconds: 40),
);

const playStoreUrl =
    'https://play.google.com/store/apps/details?id=com.mavdevelopment.prankcall';

const moreAppsUrl =
    'https://play.google.com/store/apps/dev?id=8070113529350949317';

/// Live copy of store/privacy-policy.html in the MavDevelopment repo
/// (GitHub Pages). Use the same URL in Play Console.
const privacyPolicyUrl =
    'https://maverickhewitt.github.io/MavDevelopment/prankcall-privacypolicy.html';
