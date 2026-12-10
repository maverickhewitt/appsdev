import 'package:mav_ads/mav_ads.dart';

/// Sortify's AdMob ad units.
///
/// TODO(before release): create the "Sortify" app + 4 ad units in AdMob and
/// paste the IDs here, and the App ID in android/app/build.gradle.kts
/// (`admobAppId`). Until then release builds show Google test ads (earn $0).
/// Debug builds always use test ads regardless of these values.
const releaseAdUnits = AdUnitIds(
  banner: 'ca-app-pub-3940256099942544/9214589741',
  interstitial: 'ca-app-pub-3940256099942544/1033173712',
  rewarded: 'ca-app-pub-3940256099942544/5224354917',
  appOpen: 'ca-app-pub-3940256099942544/9257395921',
);

/// No interstitials until the player has finished this many levels.
const firstInterstitialAfterLevel = 3;

/// Free undos per level before a rewarded video is needed for more.
const freeUndosPerLevel = 5;

const playStoreUrl =
    'https://play.google.com/store/apps/details?id=com.mavdevelopment.sortify';

/// TODO(before release): host store/privacy-policy.html and put its URL here.
const privacyPolicyUrl = 'https://maverickhewitt.github.io/sortify/privacy';
