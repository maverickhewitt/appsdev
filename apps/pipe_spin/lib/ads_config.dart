import 'package:mav_ads/mav_ads.dart';

/// Pipe Spin's AdMob ad units (AdMob app "Pipe Spin").
/// The AdMob *App ID* lives in android/app/build.gradle.kts (`admobAppId`).
/// Debug builds always use Google test ads regardless of these values.
const releaseAdUnits = AdUnitIds(
  banner: 'ca-app-pub-6915194961936975/9241479353',
  interstitial: 'ca-app-pub-6915194961936975/2572129228',
  rewarded: 'ca-app-pub-6915194961936975/1259047552',
  appOpen: 'ca-app-pub-6915194961936975/2693061492',
);

/// Policy-safe ad cadence: interstitial between levels at most every 2 levels
/// and at least 45 seconds apart; app open on resume capped at 3 minutes.
const adPolicy = AdPolicy(
  interstitialEveryNCalls: 2,
  interstitialMinInterval: Duration(seconds: 45),
  showAppOpenOnResume: true,
  appOpenMinInterval: Duration(minutes: 3),
);

/// No interstitials until the player has finished this many levels.
const firstInterstitialAfterLevel = 3;

const playStoreUrl =
    'https://play.google.com/store/apps/details?id=com.mavdevelopment.pipespin';

/// Live copy of store/privacy-policy.html in the MavDevelopment repo
/// (GitHub Pages). Use the same URL in Play Console.
const privacyPolicyUrl =
    'https://maverickhewitt.github.io/MavDevelopment/pipespin-privacypolicy.html';

const moreAppsUrl =
    'https://play.google.com/store/apps/dev?id=8070113529350949317';
