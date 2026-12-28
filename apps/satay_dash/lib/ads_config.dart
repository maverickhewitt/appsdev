import 'package:mav_ads/mav_ads.dart';

// The owner's real AdMob IDs. Debug builds use test ads.
// Gradle reads this declaration for the manifest. Keep it on one line.
const admobAppId = 'ca-app-pub-6915194961936975~3810280589';
const releaseAdUnits = AdUnitIds(
  banner: 'ca-app-pub-6915194961936975/1985016844',
  interstitial: 'ca-app-pub-6915194961936975/3618708898',
  rewarded: 'ca-app-pub-6915194961936975/7045771838',
  appOpen: 'ca-app-pub-6915194961936975/8679463888',
);

/// Interstitials only between nights: at most every second "Next night" or "Try
/// again", and at least two minutes since the last full-screen ad.
const adPolicy = AdPolicy(
  interstitialEveryNCalls: 2,
  interstitialMinInterval: Duration(minutes: 2),
);


const playStoreUrl =
    'https://play.google.com/store/apps/details?id=com.mavdevelopment.sataydash';

/// Live copy of store/privacy-policy.html in the MavDevelopment repo
/// (GitHub Pages). Use the same URL in Play Console.
const privacyPolicyUrl =
    'https://maverickhewitt.github.io/MavDevelopment/sataydash-privacypolicy.html';
const moreAppsUrl =
    'https://play.google.com/store/apps/dev?id=8070113529350949317';
