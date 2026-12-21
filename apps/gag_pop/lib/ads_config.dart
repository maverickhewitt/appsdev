import 'package:mav_ads/mav_ads.dart';

/// Gag Pop's AdMob ad units (AdMob app "Gag Pop").
/// The AdMob *App ID* lives in android/app/build.gradle.kts (`admobAppId`).
/// Debug builds always use Google test ads regardless of these values.
const releaseAdUnits = AdUnitIds(
  banner: 'ca-app-pub-6915194961936975/2157196259',
  interstitial: 'ca-app-pub-6915194961936975/6277917432',
  rewarded: 'ca-app-pub-6915194961936975/8165714178',
  appOpen: 'ca-app-pub-6915194961936975/2314621698',
);

/// Policy-safe cadence: interstitial only at natural breaks (after a trap or
/// clipper prank session), never on launch, at most every 50 seconds.
const adPolicy = AdPolicy(
  interstitialEveryNCalls: 2,
  interstitialMinInterval: Duration(seconds: 50),
  showAppOpenOnResume: true,
  appOpenMinInterval: Duration(minutes: 3),
);

/// No interstitials until the player has triggered this many pranks.
const firstInterstitialAfterPranks = 4;

const playStoreUrl =
    'https://play.google.com/store/apps/details?id=com.mavdevelopment.gagpop';

/// Live copy of store/privacy-policy.html in the MavDevelopment repo
/// (GitHub Pages). Use the same URL in Play Console.
const privacyPolicyUrl =
    'https://maverickhewitt.github.io/MavDevelopment/gagpop-privacypolicy.html';

const moreAppsUrl =
    'https://play.google.com/store/apps/dev?id=8070113529350949317';
