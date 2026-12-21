import 'package:mav_ads/mav_ads.dart';

// Gradle reads this declaration for the manifest. Keep it on one line.
const admobAppId = 'ca-app-pub-6915194961936975~9247394385';
const releaseAdUnits = AdUnitIds(
  banner: 'ca-app-pub-6915194961936975/3274323454',
  interstitial: 'ca-app-pub-6915194961936975/2547565149',
  rewarded: 'ca-app-pub-6915194961936975/3878984808',
  appOpen: 'ca-app-pub-6915194961936975/2839209183',
);
const adPolicy = AdPolicy(
  interstitialEveryNCalls: 4,
  interstitialMinInterval: Duration(seconds: 90),
);

const playStoreUrl =
    'https://play.google.com/store/apps/details?id=com.mavdevelopment.pufforbit';
const privacyPolicyUrl =
    'https://maverickhewitt.github.io/MavDevelopment/pufforbit-privacypolicy.html';
const moreAppsUrl =
    'https://play.google.com/store/apps/dev?id=8070113529350949317';
