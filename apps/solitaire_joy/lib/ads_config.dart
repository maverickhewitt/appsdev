import 'package:mav_ads/mav_ads.dart';

/// Solitaire Joy's AdMob ad units.
/// The AdMob *App ID* lives in android/app/build.gradle.kts (`admobAppId`).
/// Debug builds always use Google test ads regardless of these values.
/// TODO(before release): replace with the real units from AdMob.
const releaseAdUnits = AdUnitIds.googleTest;

/// No interstitials until the player has finished this many games.
const firstInterstitialAfterGames = 1;

const playStoreUrl =
    'https://play.google.com/store/apps/details?id=com.mavdevelopment.solitairejoy';

/// TODO(before release): host store/privacy-policy.html and put its URL here.
const privacyPolicyUrl =
    'https://maverickhewitt.github.io/solitaire-joy/privacy';

const moreAppsUrl =
    'https://play.google.com/store/apps/dev?id=8070113529350949317';
