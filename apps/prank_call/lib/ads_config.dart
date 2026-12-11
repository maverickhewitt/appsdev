import 'package:mav_ads/mav_ads.dart';

/// Prank Call's AdMob ad units.
///
/// TODO(before release): create the "Prank Call" app + 4 ad units in AdMob
/// and paste the IDs here, and the App ID in android/app/build.gradle.kts
/// (`admobAppId`). Until then release builds show Google test ads (earn $0).
const releaseAdUnits = AdUnitIds(
  banner: 'ca-app-pub-3940256099942544/9214589741',
  interstitial: 'ca-app-pub-3940256099942544/1033173712',
  rewarded: 'ca-app-pub-3940256099942544/5224354917',
  appOpen: 'ca-app-pub-3940256099942544/9257395921',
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

/// TODO(before release): host store/privacy-policy.html and put its URL here.
const privacyPolicyUrl = 'https://maverickhewitt.github.io/prank-call/privacy';
