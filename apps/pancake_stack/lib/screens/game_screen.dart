import 'dart:async';
import 'dart:convert';

import 'package:flutter/foundation.dart';
import 'package:flutter/gestures.dart';
import 'package:flutter/services.dart';
import 'package:mav_ads/mav_ads.dart';
import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';
import 'package:webview_flutter/webview_flutter.dart';
import 'package:webview_flutter_android/webview_flutter_android.dart';

import '../services/game_message.dart';
import '../services/progress.dart';
import 'settings_screen.dart';

/// Hosts the bundled offline 3D WebGL game in a WebView and bridges native
/// features: AdMob ads, UMP consent, persistence, haptics, and settings.
class GameScreen extends StatefulWidget {
  const GameScreen({super.key});

  @override
  State<GameScreen> createState() => _GameScreenState();
}

class _GameScreenState extends State<GameScreen> with WidgetsBindingObserver {
  late final WebViewController _web;
  Timer? _rewardedCheck;
  bool _ready = false;
  bool _failed = false;
  bool _playing = false;
  bool _rewardedReady = false;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    _web = WebViewController()
      ..setJavaScriptMode(JavaScriptMode.unrestricted)
      ..setBackgroundColor(const Color(0xFFFFBE8F))
      ..addJavaScriptChannel('Mav', onMessageReceived: _onMessage)
      ..setNavigationDelegate(
        NavigationDelegate(
          // The game is one offline page. It never navigates anywhere else.
          onNavigationRequest: (request) => request.url.startsWith('file:')
              ? NavigationDecision.navigate
              : NavigationDecision.prevent,
        ),
      );
    final platform = _web.platform;
    if (platform is AndroidWebViewController) {
      platform
        ..setMediaPlaybackRequiresUserGesture(false)
        ..setTextZoom(100);
      AndroidWebViewController.enableDebugging(kDebugMode);
    }
    _web.loadFlutterAsset('assets/game/index.html');
    _rewardedCheck = Timer.periodic(
      const Duration(seconds: 1),
      (_) => _syncRewarded(),
    );
  }

  @override
  void dispose() {
    _rewardedCheck?.cancel();
    WidgetsBinding.instance.removeObserver(this);
    super.dispose();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.resumed) {
      _call('mute(false)');
    } else {
      _call('pause()');
    }
  }

  void _call(String js) {
    if (_ready) _web.runJavaScript('PancakeStack.$js');
  }

  void _syncRewarded() {
    final ready = MavAds.instance.isRewardedReady;
    if (!_ready || ready == _rewardedReady) return;
    _rewardedReady = ready;
    _call('setRewarded($ready)');
  }

  void _onMessage(JavaScriptMessage raw) {
    final message = GameMessage.parse(raw.message);
    if (message == null || !mounted) return;
    final p = Progress.instance;
    switch (message.type) {
      case 'ready':
        setState(() {
          _ready = true;
          _playing = false;
          _rewardedReady = false;
        });
        _sendInset();
        _call('configure(${jsonEncode({'best': p.best, 'sound': p.sound})})');
      case 'start':
        setState(() => _playing = true);
      case 'paused':
        setState(() => _playing = false);
      case 'failed':
        setState(() => _failed = true);
      case 'over':
        p.submit(message.number('score'));
        setState(() => _playing = false);
      case 'again':
        _call('mute(true)');
        MavAds.instance.showInterstitial(
          onDone: () {
            _call('mute(false)');
            _call('start()');
          },
        );
      case 'revive':
        _revive();
      case 'sound':
        p.sound = message.flag('on');
      case 'haptic':
        if (!p.vibration) return;
        message.flag('strong')
            ? HapticFeedback.mediumImpact()
            : HapticFeedback.lightImpact();
      case 'settings':
        Navigator.of(
          context,
        ).push(MaterialPageRoute<void>(builder: (_) => const SettingsScreen()));
    }
  }

  void _revive() {
    _call('mute(true)');
    final shown = MavAds.instance.showRewarded(
      onReward: () {
        _call('revive()');
        if (mounted) setState(() => _playing = true);
      },
      onClosed: () {
        _call('mute(false)');
        _syncRewarded();
      },
    );
    if (shown) return;
    _call('mute(false)');
    ScaffoldMessenger.of(context)
      ..hideCurrentSnackBar()
      ..showSnackBar(
        const SnackBar(content: Text('No video available. Try again soon.')),
      );
  }

  @override
  Widget build(BuildContext context) {
    return PopScope(
      canPop: !_playing,
      onPopInvokedWithResult: (didPop, _) {
        if (!didPop) _call('pause()');
      },
      child: Scaffold(
        body: Stack(
          children: [
            Positioned.fill(
              child: WebViewWidget(
                controller: _web,
                gestureRecognizers: {
                  Factory<OneSequenceGestureRecognizer>(
                    EagerGestureRecognizer.new,
                  ),
                },
              ),
            ),
            // Hidden during active play so one-tap drops never click the banner.
            Align(
              alignment: Alignment.bottomCenter,
              child: Offstage(
                offstage: _playing,
                child: NotificationListener<SizeChangedLayoutNotification>(
                  onNotification: (_) {
                    WidgetsBinding.instance.addPostFrameCallback(
                      (_) => _sendInset(),
                    );
                    return true;
                  },
                  child: SizeChangedLayoutNotifier(
                    child: MavBannerAd(key: _bannerKey),
                  ),
                ),
              ),
            ),
            if (!_ready) _Loading(failed: _failed),
          ],
        ),
      ),
    );
  }

  final _bannerKey = GlobalKey();

  void _sendInset() {
    final height = _bannerKey.currentContext?.size?.height ?? 0;
    _call('setInset(${height > 0 ? height + 12 : 0})');
  }
}

class _Loading extends StatelessWidget {
  const _Loading({required this.failed});

  final bool failed;

  @override
  Widget build(BuildContext context) => Positioned.fill(
    child: GameBackground(
      child: Padding(
        padding: const EdgeInsets.all(28),
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            const FittedBox(child: OutlinedText('Pancake Stack', size: 52)),
            if (failed) ...[
              const SizedBox(height: 24),
              const GamePanel(
                child: Text(
                  'The 3D game could not start. Update "Android System '
                  'WebView" in the Play Store, then open the game again.',
                  textAlign: TextAlign.center,
                  style: TextStyle(fontSize: 18, fontWeight: FontWeight.w600),
                ),
              ),
            ],
          ],
        ),
      ),
    ),
  );
}
