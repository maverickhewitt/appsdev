/// Shared AdMob + consent (UMP) helpers used by every MavDevelopment app.
///
/// Usage (in main):
/// ```dart
/// await MavAds.instance.init(ids: myReleaseIds);
/// ```
/// Then use [MavBannerAd], `MavAds.instance.showInterstitial()` and
/// `MavAds.instance.showRewarded(...)` anywhere in the app.
library;

export 'src/ad_unit_ids.dart';
export 'src/banner_ad_widget.dart';
export 'src/mav_ads_manager.dart';
