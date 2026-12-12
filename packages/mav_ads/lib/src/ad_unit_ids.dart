/// AdMob ad unit IDs for one app.
///
/// Ad unit IDs are not secrets, so each app keeps its real IDs in code
/// (see `lib/ads_config.dart` in the app). Debug builds always use
/// [AdUnitIds.googleTest] so you never click your own live ads.
class AdUnitIds {
  const AdUnitIds({
    required this.banner,
    required this.interstitial,
    required this.rewarded,
    required this.appOpen,
  });

  final String banner;
  final String interstitial;
  final String rewarded;
  final String appOpen;

  /// Google's official Android demo ad units. Safe to click; earn nothing.
  static const googleTest = AdUnitIds(
    banner: 'ca-app-pub-3940256099942544/9214589741',
    interstitial: 'ca-app-pub-3940256099942544/1033173712',
    rewarded: 'ca-app-pub-3940256099942544/5224354917',
    appOpen: 'ca-app-pub-3940256099942544/9257395921',
  );

  bool get isTest => banner.startsWith('ca-app-pub-3940256099942544');
}
