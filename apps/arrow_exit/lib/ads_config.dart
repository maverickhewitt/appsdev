import 'package:mav_ads/mav_ads.dart';

/// Arrow Exit's AdMob ad units.
///
/// TODO(before release): create the app + 4 ad units in AdMob and paste the
/// IDs here, and put the AdMob *App ID* in android/app/build.gradle.kts
/// (`admobAppId`). Until then release builds show Google test ads (earn $0).
/// Debug builds always use test ads regardless of these values.
const releaseAdUnits = AdUnitIds(
  banner: 'ca-app-pub-3940256099942544/9214589741',
  interstitial: 'ca-app-pub-3940256099942544/1033173712',
  rewarded: 'ca-app-pub-3940256099942544/5224354917',
  appOpen: 'ca-app-pub-3940256099942544/9257395921',
);

/// Don't show interstitials until the player has finished this many levels,
/// so new players get hooked before seeing full-screen ads.
const firstInterstitialAfterLevel = 3;

const playStoreUrl =
    'https://play.google.com/store/apps/details?id=com.mavdevelopment.arrowexit';

/// TODO(before release): host store/privacy-policy.html (e.g. on your
/// maverickhewitt.github.io site) and put its URL here and in Play Console.
const privacyPolicyUrl = 'https://maverickhewitt.github.io/arrow-exit/privacy';
