import 'package:google_mobile_ads/google_mobile_ads.dart';
import 'package:material_ui/material_ui.dart';

import 'mav_ads_manager.dart';

/// Full-width adaptive anchored banner. Place it at the bottom of a screen.
///
/// Takes no space until an ad has loaded, and stays empty if consent or the
/// network does not allow ads.
class MavBannerAd extends StatefulWidget {
  const MavBannerAd({super.key});

  @override
  State<MavBannerAd> createState() => _MavBannerAdState();
}

class _MavBannerAdState extends State<MavBannerAd> {
  BannerAd? _ad;
  bool _loaded = false;
  bool _loading = false;

  @override
  void initState() {
    super.initState();
    MavAds.instance.ready.addListener(_onReady);
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    _load();
  }

  void _onReady() => _load();

  Future<void> _load() async {
    if (_loading || _ad != null || !MavAds.instance.ready.value) return;
    _loading = true;
    final width = MediaQuery.sizeOf(context).width.truncate();
    final size = await AdSize.getLargeAnchoredAdaptiveBannerAdSize(width);
    if (!mounted || size == null) {
      _loading = false;
      return;
    }
    _ad = BannerAd(
      adUnitId: MavAds.instance.bannerUnitId,
      size: size,
      request: const AdRequest(),
      listener: BannerAdListener(
        onAdLoaded: (_) {
          if (mounted) setState(() => _loaded = true);
        },
        onAdFailedToLoad: (ad, error) {
          ad.dispose();
          _ad = null;
          _loading = false;
        },
      ),
    )..load();
  }

  @override
  void dispose() {
    MavAds.instance.ready.removeListener(_onReady);
    _ad?.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final ad = _ad;
    if (!_loaded || ad == null) return const SizedBox.shrink();
    return SafeArea(
      top: false,
      child: SizedBox(
        width: ad.size.width.toDouble(),
        height: ad.size.height.toDouble(),
        child: AdWidget(ad: ad),
      ),
    );
  }
}
