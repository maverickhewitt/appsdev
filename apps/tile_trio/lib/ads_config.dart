import 'package:mav_ads/mav_ads.dart';

/// Tile Trio's AdMob ad units.
/// TODO(before release): create the AdMob app "Tile Trio" and replace these
/// Google test IDs (and `admobAppId` in android/app/build.gradle.kts).
/// Debug builds always use Google test ads regardless of these values.
const releaseAdUnits = AdUnitIds.googleTest;

/// No interstitials until the player has finished this many levels.
const firstInterstitialAfterLevel = 3;

/// Free undos per level before a rewarded video is needed for more.
const freeUndosPerLevel = 1;

const playStoreUrl =
    'https://play.google.com/store/apps/details?id=com.mavdevelopment.tiletrio';

/// TODO(before release): host store/privacy-policy.html and put its URL here.
const privacyPolicyUrl = 'https://maverickhewitt.github.io/tile-trio/privacy';

const moreAppsUrl =
    'https://play.google.com/store/apps/dev?id=8070113529350949317';
