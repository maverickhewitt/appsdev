import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:google_mobile_ads/google_mobile_ads.dart';

import 'ad_unit_ids.dart';

/// Tuning knobs for how aggressive full-screen ads are.
///
/// Defaults follow AdMob policy-safe practice: no interstitial on app start,
/// at most one every [interstitialMinInterval], and only every
/// [interstitialEveryNCalls]-th time the app asks for one.
class AdPolicy {
  const AdPolicy({
    this.interstitialMinInterval = const Duration(seconds: 45),
    this.interstitialEveryNCalls = 2,
    this.showAppOpenOnResume = true,
    this.appOpenMinInterval = const Duration(minutes: 3),
  });

  final Duration interstitialMinInterval;
  final int interstitialEveryNCalls;
  final bool showAppOpenOnResume;
  final Duration appOpenMinInterval;
}

/// Singleton that owns consent, SDK init and full-screen ads.
class MavAds {
  MavAds._();
  static final MavAds instance = MavAds._();

  late AdUnitIds _ids;
  AdPolicy _policy = const AdPolicy();

  /// True once consent is resolved and the SDK may request ads.
  final ValueNotifier<bool> ready = ValueNotifier(false);

  /// True when the user is in a region (EEA/UK) where the app must offer a
  /// "Privacy settings" button. Show [showPrivacyOptions] in Settings if so.
  bool privacyOptionsRequired = false;

  InterstitialAd? _interstitial;
  RewardedAd? _rewarded;
  AppOpenAd? _appOpen;
  DateTime? _appOpenLoadedAt;

  bool _fullScreenShowing = false;
  bool _initStarted = false;
  int _interstitialCalls = 0;
  DateTime _lastFullScreenAt =
      DateTime.now(); // no interstitial right at launch
  StreamSubscription<AppState>? _appStateSub;

  /// Gathers consent (UMP), initializes the Mobile Ads SDK and preloads ads.
  ///
  /// Safe to call once at startup; never throws. In debug builds Google test
  /// ad units are always used, whatever [ids] says.
  Future<void> init({
    required AdUnitIds ids,
    AdPolicy policy = const AdPolicy(),
    List<String> testDeviceIds = const [],
  }) async {
    if (_initStarted) return;
    _initStarted = true;
    _ids = kReleaseMode ? ids : AdUnitIds.googleTest;
    _policy = policy;

    try {
      await _gatherConsent();
      if (await ConsentInformation.instance.canRequestAds()) {
        await _startSdk(testDeviceIds);
      }
    } catch (e) {
      debugPrint('MavAds init failed: $e');
    }
  }

  Future<void> _gatherConsent() async {
    final done = Completer<void>();
    ConsentInformation.instance.requestConsentInfoUpdate(
      ConsentRequestParameters(),
      () async {
        await ConsentForm.loadAndShowConsentFormIfRequired((FormError? error) {
          if (error != null) debugPrint('Consent form: ${error.message}');
          if (!done.isCompleted) done.complete();
        });
      },
      (FormError error) {
        debugPrint('Consent update failed: ${error.message}');
        if (!done.isCompleted) done.complete();
      },
    );
    // Never block the app forever on a slow network.
    await done.future.timeout(const Duration(seconds: 12), onTimeout: () {});
    try {
      privacyOptionsRequired =
          await ConsentInformation.instance
              .getPrivacyOptionsRequirementStatus() ==
          PrivacyOptionsRequirementStatus.required;
    } catch (_) {}
  }

  Future<void> _startSdk(List<String> testDeviceIds) async {
    if (ready.value) return;
    if (testDeviceIds.isNotEmpty) {
      await MobileAds.instance.updateRequestConfiguration(
        RequestConfiguration(testDeviceIds: testDeviceIds),
      );
    }
    await MobileAds.instance.initialize();
    ready.value = true;
    _loadInterstitial();
    _loadRewarded();
    if (_policy.showAppOpenOnResume) {
      _loadAppOpen();
      AppStateEventNotifier.startListening();
      _appStateSub = AppStateEventNotifier.appStateStream.listen((state) {
        if (state == AppState.foreground) _maybeShowAppOpen();
      });
    }
  }

  /// Re-opens the consent form (required "Privacy settings" entry point).
  Future<void> showPrivacyOptions() async {
    await ConsentForm.showPrivacyOptionsForm((FormError? error) async {
      if (error != null) debugPrint('Privacy options: ${error.message}');
      if (!ready.value && await ConsentInformation.instance.canRequestAds()) {
        await _startSdk(const []);
      }
    });
  }

  String get bannerUnitId => _ids.banner;

  // ---------------------------------------------------------------- Interstitial

  void _loadInterstitial() {
    if (!ready.value) return;
    InterstitialAd.load(
      adUnitId: _ids.interstitial,
      request: const AdRequest(),
      adLoadCallback: InterstitialAdLoadCallback(
        onAdLoaded: (ad) => _interstitial = ad,
        onAdFailedToLoad: (e) {
          _interstitial = null;
          Future.delayed(const Duration(seconds: 30), _loadInterstitial);
        },
      ),
    );
  }

  /// Asks to show an interstitial at a natural break (e.g. level complete).
  ///
  /// Frequency-capped by [AdPolicy]. [onDone] always runs exactly once,
  /// whether or not an ad was shown, so put navigation there.
  void showInterstitial({VoidCallback? onDone}) {
    _interstitialCalls++;
    final ad = _interstitial;
    final sinceLast = DateTime.now().difference(_lastFullScreenAt);
    final allowed =
        ad != null &&
        !_fullScreenShowing &&
        _interstitialCalls % _policy.interstitialEveryNCalls == 0 &&
        sinceLast >= _policy.interstitialMinInterval;
    if (!allowed) {
      onDone?.call();
      return;
    }
    _interstitial = null;
    ad.fullScreenContentCallback = _callbacks<InterstitialAd>(
      onDone: onDone,
      reload: _loadInterstitial,
    );
    ad.show();
  }

  // ------------------------------------------------------------------ Rewarded

  void _loadRewarded() {
    if (!ready.value) return;
    RewardedAd.load(
      adUnitId: _ids.rewarded,
      request: const AdRequest(),
      rewardedAdLoadCallback: RewardedAdLoadCallback(
        onAdLoaded: (ad) => _rewarded = ad,
        onAdFailedToLoad: (e) {
          _rewarded = null;
          Future.delayed(const Duration(seconds: 30), _loadRewarded);
        },
      ),
    );
  }

  bool get isRewardedReady => _rewarded != null;

  /// Shows a rewarded ad. [onReward] runs only if the user earned it.
  /// Returns false (and does nothing) if no ad is loaded yet.
  bool showRewarded({required VoidCallback onReward, VoidCallback? onClosed}) {
    final ad = _rewarded;
    if (ad == null || _fullScreenShowing) {
      _loadRewarded();
      return false;
    }
    _rewarded = null;
    var earned = false;
    ad.fullScreenContentCallback = FullScreenContentCallback(
      onAdShowedFullScreenContent: (_) => _fullScreenShowing = true,
      onAdDismissedFullScreenContent: (ad) {
        ad.dispose();
        _afterFullScreen();
        _loadRewarded();
        if (earned) onReward();
        onClosed?.call();
      },
      onAdFailedToShowFullScreenContent: (ad, e) {
        ad.dispose();
        _afterFullScreen();
        _loadRewarded();
        onClosed?.call();
      },
    );
    ad.show(onUserEarnedReward: (_, _) => earned = true);
    return true;
  }

  // ------------------------------------------------------------------ App open

  void _loadAppOpen() {
    if (!ready.value) return;
    AppOpenAd.load(
      adUnitId: _ids.appOpen,
      request: const AdRequest(),
      adLoadCallback: AppOpenAdLoadCallback(
        onAdLoaded: (ad) {
          _appOpen = ad;
          _appOpenLoadedAt = DateTime.now();
        },
        onAdFailedToLoad: (e) => _appOpen = null,
      ),
    );
  }

  void _maybeShowAppOpen() {
    final ad = _appOpen;
    if (ad == null) return _loadAppOpen();
    if (_fullScreenShowing) return;
    // App open ads expire after 4 hours.
    if (DateTime.now().difference(_appOpenLoadedAt!) >
        const Duration(hours: 4)) {
      ad.dispose();
      _appOpen = null;
      return _loadAppOpen();
    }
    if (DateTime.now().difference(_lastFullScreenAt) <
        _policy.appOpenMinInterval) {
      return;
    }
    _appOpen = null;
    ad.fullScreenContentCallback = _callbacks<AppOpenAd>(reload: _loadAppOpen);
    ad.show();
  }

  // ------------------------------------------------------------------- helpers

  FullScreenContentCallback<T> _callbacks<T extends Ad>({
    VoidCallback? onDone,
    required VoidCallback reload,
  }) {
    void finish(Ad ad) {
      ad.dispose();
      _afterFullScreen();
      reload();
      onDone?.call();
    }

    return FullScreenContentCallback<T>(
      onAdShowedFullScreenContent: (_) => _fullScreenShowing = true,
      onAdDismissedFullScreenContent: finish,
      onAdFailedToShowFullScreenContent: (ad, _) => finish(ad),
    );
  }

  void _afterFullScreen() {
    _fullScreenShowing = false;
    _lastFullScreenAt = DateTime.now();
  }

  /// For tests / hot restart.
  @visibleForTesting
  Future<void> dispose() async {
    await _appStateSub?.cancel();
    _interstitial?.dispose();
    _rewarded?.dispose();
    _appOpen?.dispose();
  }
}
