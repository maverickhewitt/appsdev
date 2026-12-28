import 'package:mav_ads/mav_ads.dart';

// The owner's real AdMob IDs. Debug builds use test ads.
// Gradle reads this declaration for the manifest. Keep it on one line.
const admobAppId = 'ca-app-pub-6915194961936975~8921960289';
const releaseAdUnits = AdUnitIds(
  banner: 'ca-app-pub-6915194961936975/2962580260',
  interstitial: 'ca-app-pub-6915194961936975/8522505030',
  rewarded: 'ca-app-pub-6915194961936975/5943966823',
  appOpen: 'ca-app-pub-6915194961936975/2004721819',
);

/// Interstitials only between two days, after the summary: at most every second
/// "Good morning!", and at least three minutes since the last full-screen ad.
const adPolicy = AdPolicy(
  interstitialEveryNCalls: 2,
  interstitialMinInterval: Duration(minutes: 3),
);

const playStoreUrl =
    'https://play.google.com/store/apps/details?id=com.mavdevelopment.turniphollow';

/// Live copy of store/privacy-policy.html in the MavDevelopment repo
/// (GitHub Pages). Use the same URL in Play Console.
const privacyPolicyUrl =
    'https://maverickhewitt.github.io/MavDevelopment/turniphollow-privacypolicy.html';
const moreAppsUrl =
    'https://play.google.com/store/apps/dev?id=8070113529350949317';
