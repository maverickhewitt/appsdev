import 'dart:async';
import 'dart:math';

import 'package:flutter/services.dart';
import 'package:mav_ads/mav_ads.dart';
import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';

import '../ads_config.dart';
import '../game/scanner_engine.dart';
import '../game/scanner_widgets.dart';
import '../game/skins.dart';
import '../services/progress.dart';
import '../services/sound_fx.dart';
import '../theme.dart';

/// Endless 5-question Party Rounds with themed levels and rank certificates.
class PartyScreen extends StatefulWidget {
  const PartyScreen({super.key});

  @override
  State<PartyScreen> createState() => _PartyScreenState();
}

class _PartyScreenState extends State<PartyScreen>
    with TickerProviderStateMixin {
  final _engine = ScannerEngine();
  final _rnd = Random();

  late final AnimationController _scanCtrl =
      AnimationController(
          vsync: this,
          duration: const Duration(milliseconds: 2000),
        )
        ..addListener(_onScanTick)
        ..addStatusListener((s) {
          if (s == AnimationStatus.completed && _scanning) _finishQuestion();
        });

  late final AnimationController _waveCtrl = AnimationController(
    vsync: this,
    duration: const Duration(milliseconds: 1500),
  )..repeat();

  late int _roundNumber;
  late PartyRoundData _round;
  final List<ScanVerdict> _results = [];
  bool _scanning = false;
  bool _locked = false;
  int _liveBpm = 74;
  String? _lastBanner;
  Color _lastBannerColor = GameColors.mint;
  Timer? _hapticTimer;

  @override
  void initState() {
    super.initState();
    _startRound(Progress.instance.partyRound);
  }

  @override
  void dispose() {
    _hapticTimer?.cancel();
    SoundFx.instance.stopScanLoop();
    _scanCtrl.dispose();
    _waveCtrl.dispose();
    super.dispose();
  }

  void _startRound(int number) {
    _roundNumber = number;
    _round = ScannerEngine.generatePartyRound(number);
    _results.clear();
    _scanning = false;
    _locked = false;
    _liveBpm = 74;
    _lastBanner = null;
    _scanCtrl.reset();
  }

  void _haptic(Future<void> Function() f) {
    if (Progress.instance.vibration) f();
  }

  void _onScanTick() {
    if (!_scanning) return;
    final next = 78 + (_scanCtrl.value * 54).round() + _rnd.nextInt(5);
    if ((next - _liveBpm).abs() >= 4) {
      setState(() => _liveBpm = next);
    }
  }

  void _startScan() {
    if (_locked) return;
    setState(() => _scanning = true);
    _haptic(HapticFeedback.mediumImpact);
    SoundFx.instance.startScanLoop();
    _hapticTimer?.cancel();
    _hapticTimer = Timer.periodic(
      const Duration(milliseconds: 240),
      (_) => _haptic(HapticFeedback.selectionClick),
    );
    _scanCtrl.forward(from: 0);
  }

  void _cancelScan() {
    if (!_scanning) return;
    _hapticTimer?.cancel();
    SoundFx.instance.stopScanLoop();
    _scanCtrl.reset();
    setState(() {
      _scanning = false;
      _liveBpm = 74;
    });
  }

  Future<void> _finishQuestion() async {
    _hapticTimer?.cancel();
    await SoundFx.instance.stopScanLoop();
    final res = _engine.evaluateScan();
    Progress.instance.recordScan(
      isTruth: res.verdict == ScanVerdict.truth,
      isLie: res.verdict == ScanVerdict.lie,
    );

    final Color col;
    switch (res.verdict) {
      case ScanVerdict.truth:
        col = truthGreen;
        _haptic(HapticFeedback.mediumImpact);
        SoundFx.instance.playTruth();
      case ScanVerdict.lie:
        col = lieRed;
        _haptic(HapticFeedback.heavyImpact);
        SoundFx.instance.playLie();
      case ScanVerdict.suspicious:
        col = susAmber;
        _haptic(HapticFeedback.mediumImpact);
        SoundFx.instance.playSuspicious();
    }

    setState(() {
      _scanning = false;
      _locked = true;
      _results.add(res.verdict);
      _liveBpm = res.bpm;
      _lastBanner = '${res.headline} (${res.confidencePercent}%)';
      _lastBannerColor = col;
    });

    await Future<void>.delayed(const Duration(milliseconds: 1100));
    if (!mounted) return;
    _scanCtrl.reset();

    if (_results.length >= _round.questions.length) {
      Progress.instance.partyRound = _roundNumber + 1;
      await _showRoundSummary();
    } else {
      setState(() {
        _locked = false;
        _liveBpm = 74;
      });
    }
  }

  Future<void> _showRoundSummary() async {
    final truths = _results.where((v) => v == ScanVerdict.truth).length;
    final lies = _results.where((v) => v == ScanVerdict.lie).length;
    final rank = ScannerEngine.rankForRound(
      truths: truths,
      lies: lies,
      total: _round.questions.length,
    );

    await showGameDialog<void>(
      context: context,
      icon: Icons.emoji_events_rounded,
      iconColor: GameColors.sun,
      title: 'ROUND $_roundNumber\nCOMPLETE!',
      titleColor: GameColors.sun,
      message:
          'Rank: ${rank.title}\n${rank.subtitle}\n\n'
          'Truths: $truths  ·  Lies: $lies',
      actions: (ctx) => [
        ChunkyButton(
          label: 'NEXT ROUND',
          icon: Icons.play_arrow_rounded,
          color: GameColors.lime,
          onPressed: () => Navigator.of(ctx).pop(),
        ),
      ],
    );
    if (!mounted) return;
    void next() => setState(() => _startRound(_roundNumber + 1));
    if (Progress.instance.totalScans > firstInterstitialAfterScans) {
      MavAds.instance.showInterstitial(onDone: next);
    } else {
      next();
    }
  }

  @override
  Widget build(BuildContext context) {
    final skin = skinById(Progress.instance.activeSkin);
    final style = GameStyle.of(context);
    final qIdx = _results.length.clamp(0, _round.questions.length - 1);
    return Scaffold(
      body: GameBackground(
        child: SafeArea(
          child: Column(
            children: [
              Padding(
                padding: const EdgeInsets.fromLTRB(14, 10, 14, 0),
                child: Row(
                  children: [
                    ChunkyIconButton(
                      icon: Icons.arrow_back_rounded,
                      size: 46,
                      onPressed: () => Navigator.of(context).pop(),
                    ),
                    const SizedBox(width: 10),
                    Expanded(
                      child: Align(
                        alignment: Alignment.centerLeft,
                        child: FittedBox(
                          fit: BoxFit.scaleDown,
                          child: HudChip(child: Text('Round $_roundNumber')),
                        ),
                      ),
                    ),
                    const SizedBox(width: 8),
                    HudChip(
                      color: GameColors.sun,
                      child: Text(
                        '${qIdx + 1}/${_round.questions.length}',
                        style: TextStyle(color: style.outline),
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 6),
              Padding(
                padding: const EdgeInsets.symmetric(horizontal: 16),
                child: FittedBox(
                  fit: BoxFit.scaleDown,
                  child: OutlinedText(
                    _round.title.toUpperCase(),
                    size: 30,
                    color: GameColors.sun,
                  ),
                ),
              ),
              const SizedBox(height: 8),
              // 5-slot verdict progress tracker
              Row(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  for (var i = 0; i < _round.questions.length; i++)
                    Padding(
                      padding: const EdgeInsets.symmetric(horizontal: 5),
                      child: _SlotBadge(
                        verdict: i < _results.length ? _results[i] : null,
                        current: i == _results.length,
                        outline: style.outline,
                      ),
                    ),
                ],
              ),
              const SizedBox(height: 10),
              Padding(
                padding: const EdgeInsets.symmetric(horizontal: 16),
                child: GamePanel(
                  padding: const EdgeInsets.all(14),
                  radius: 22,
                  child: Text(
                    '"${_round.questions[qIdx]}"',
                    textAlign: TextAlign.center,
                    style: const TextStyle(
                      fontSize: 17,
                      fontWeight: FontWeight.w700,
                      height: 1.25,
                    ),
                  ),
                ),
              ),
              const SizedBox(height: 10),
              Padding(
                padding: const EdgeInsets.symmetric(horizontal: 16),
                child: AnimatedBuilder(
                  animation: _waveCtrl,
                  builder: (_, _) => PolygraphWave(
                    skin: skin,
                    phase: _waveCtrl.value,
                    active: _scanning,
                    bpm: _liveBpm,
                    height: 70,
                  ),
                ),
              ),
              Expanded(
                child: LayoutBuilder(
                  builder: (_, constraints) {
                    final extra = _lastBanner != null ? 44.0 : 12.0;
                    final padSize = (constraints.maxHeight - extra).clamp(
                      120.0,
                      184.0,
                    );
                    return Column(
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: [
                        if (_lastBanner != null)
                          Padding(
                            padding: const EdgeInsets.fromLTRB(16, 0, 16, 6),
                            child: FittedBox(
                              fit: BoxFit.scaleDown,
                              child: OutlinedText(
                                _lastBanner!,
                                size: 26,
                                color: _lastBannerColor,
                              ),
                            ),
                          ),
                        AnimatedBuilder(
                          animation: _scanCtrl,
                          builder: (_, _) => FingerprintPad(
                            skin: skin,
                            progress: _scanCtrl.value,
                            scanning: _scanning,
                            size: padSize,
                            onPressStart: _startScan,
                            onPressEnd: _cancelScan,
                          ),
                        ),
                      ],
                    );
                  },
                ),
              ),
              const MavBannerAd(),
            ],
          ),
        ),
      ),
    );
  }
}

class _SlotBadge extends StatelessWidget {
  const _SlotBadge({
    required this.verdict,
    required this.current,
    required this.outline,
  });

  final ScanVerdict? verdict;
  final bool current;
  final Color outline;

  @override
  Widget build(BuildContext context) {
    final Color bg;
    final IconData? icon;
    if (verdict == ScanVerdict.truth) {
      bg = truthGreen;
      icon = Icons.check_rounded;
    } else if (verdict == ScanVerdict.lie) {
      bg = lieRed;
      icon = Icons.close_rounded;
    } else if (verdict == ScanVerdict.suspicious) {
      bg = susAmber;
      icon = Icons.question_mark_rounded;
    } else {
      bg = current ? Colors.white24 : Colors.white10;
      icon = null;
    }
    return Container(
      width: 36,
      height: 36,
      decoration: BoxDecoration(
        color: bg,
        shape: BoxShape.circle,
        border: Border.all(
          color: current ? GameColors.mint : outline,
          width: 3,
        ),
      ),
      child: icon == null
          ? null
          : Icon(icon, size: 20, color: outline),
    );
  }
}
