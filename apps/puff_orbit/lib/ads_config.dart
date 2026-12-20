import 'package:mav_ads/mav_ads.dart';

// Gradle reads this declaration for the manifest. Keep it on one line.
const admobAppId = 'ca-app-pub-3940256099942544~3347511713';
const releaseAdUnits = AdUnitIds(
  banner: 'ca-app-pub-3940256099942544/9214589741',
  interstitial: 'ca-app-pub-3940256099942544/1033173712',
  rewarded: 'ca-app-pub-3940256099942544/5224354917',
  appOpen: 'ca-app-pub-3940256099942544/9257395921',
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
