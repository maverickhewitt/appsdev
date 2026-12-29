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

/// Hosts the Three.js game (assets/game/index.html, built from game/) in a
/// WebView, and does what a web page cannot: ads, saving, haptics, settings.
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
      ..setBackgroundColor(const Color(0xFFFFD9A0))
      ..addJavaScriptChannel('Mav', onMessageReceived: _onMessage)
      ..setNavigationDelegate(
        NavigationDelegate(
          // The game is one offline page. It never goes anywhere else.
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
    // A rewarded video loads in the background, so look for it now and then.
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
      // The game stays on its Paused card until the player taps it.
      _call('mute(false)');
    } else {
      _call('pause()');
    }
  }

  void _call(String js) {
    if (_ready) _web.runJavaScript('DoughRush.$js');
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
        _sendAudio();
        _call('configure(${jsonEncode(p.save)})');
      case 'start':
        _setPlaying(true);
      case 'paused':
        _setPlaying(false);
      case 'failed':
        setState(() => _failed = true);
      case 'over':
        _setPlaying(false);
      case 'again':
        // Natural break: the round is over and the player asked for the next one.
        _call('mute(true)');
        MavAds.instance.showInterstitial(
          onDone: () {
            _call('mute(false)');
            _call('start()');
          },
        );
      case 'reward':
        _reward(message.text('kind'));
      case 'save':
        p.save = message.text('save');
      case 'haptic':
        if (!p.vibration) return;
        message.flag('strong')
            ? HapticFeedback.mediumImpact()
            : HapticFeedback.lightImpact();
      case 'audio':
        p
          ..sound = message.flag('sound')
          ..music = message.flag('music');
      case 'settings':
        Navigator.of(context)
            .push(
              MaterialPageRoute<void>(builder: (_) => const SettingsScreen()),
            )
            .then((_) => _sendAudio());
    }
  }

  void _sendAudio() {
    final p = Progress.instance;
    _call('setAudio(${p.sound}, ${p.music})');
  }

  /// Plays a rewarded video, then tells the game to hand over what it paid for.
  void _reward(String kind) {
    if (!const {'cash', 'turbo', 'helper'}.contains(kind)) return;
    _call('mute(true)');
    final shown = MavAds.instance.showRewarded(
      onReward: () => _call("reward('$kind')"),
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
      // Back pauses the game instead of closing the app in the middle of it.
      canPop: !_playing,
      onPopInvokedWithResult: (didPop, _) {
        if (!didPop) _call('pause()'); // a second Back leaves
      },
      child: Scaffold(
        body: Stack(
          children: [
            Positioned.fill(
              child: WebViewWidget(
                controller: _web,
                // Touches go straight to the game, with no gesture delay.
                gestureRecognizers: {
                  Factory<OneSequenceGestureRecognizer>(
                    EagerGestureRecognizer.new,
                  ),
                },
              ),
            ),
            // The page keeps the game and its buttons above this (_sendInset).
            Align(
              alignment: Alignment.bottomCenter,
              // No banner while the shop is open: the thumb drags all over the screen,
              // and a banner there would collect accidental clicks.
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

  /// The game gets the whole screen while the banner is hidden.
  void _setPlaying(bool playing) {
    setState(() => _playing = playing);
    _sendInset();
  }

  void _sendInset() {
    final height = _playing ? 0 : _bannerKey.currentContext?.size?.height ?? 0;
    // A gap keeps the buttons well away from the ad.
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
            const FittedBox(child: OutlinedText('Dough Rush', size: 52)),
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
