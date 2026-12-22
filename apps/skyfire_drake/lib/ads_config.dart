import 'package:mav_ads/mav_ads.dart';

// The owner's real AdMob IDs. Debug builds use test ads.
// Gradle reads this declaration for the manifest. Keep it on one line.
const admobAppId = 'ca-app-pub-6915194961936975~2311599722';
const releaseAdUnits = AdUnitIds(
  banner: 'ca-app-pub-6915194961936975/7508086086',
  interstitial: 'ca-app-pub-6915194961936975/7180783026',
  rewarded: 'ca-app-pub-6915194961936975/4363047998',
  appOpen: 'ca-app-pub-6915194961936975/4210829748',
);

/// Interstitials only between runs: at most every second "Fly again", and at
/// least two minutes since the last full-screen ad. Never during a run.
const adPolicy = AdPolicy(
  interstitialEveryNCalls: 2,
  interstitialMinInterval: Duration(minutes: 2),
);

const playStoreUrl =
    'https://play.google.com/store/apps/details?id=com.mavdevelopment.skyfiredrake';

/// Live copy of store/privacy-policy.html in the MavDevelopment repo
/// (GitHub Pages). Use the same URL in Play Console.
const privacyPolicyUrl =
    'https://maverickhewitt.github.io/MavDevelopment/skyfiredrake-privacypolicy.html';
const moreAppsUrl =
    'https://play.google.com/store/apps/dev?id=8070113529350949317';
