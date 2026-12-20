import 'dart:async';
import 'dart:math';

import 'package:flutter/services.dart';
import 'package:mav_ads/mav_ads.dart';
import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';

import '../ads_config.dart';
import '../game/questions.dart';
import '../game/scanner_engine.dart';
import '../game/scanner_widgets.dart';
import '../game/skins.dart';
import '../services/progress.dart';
import '../services/sound_fx.dart';
import '../theme.dart';

/// Two-player simultaneous lie & sync duel ("Who's Lying?").
class DuelScreen extends StatefulWidget {
  const DuelScreen({super.key});

  @override
  State<DuelScreen> createState() => _DuelScreenState();
}

class _DuelScreenState extends State<DuelScreen>
    with SingleTickerProviderStateMixin {
  final _engine = ScannerEngine();
  final _rnd = Random();
  late final List<String> _allQuestions = [
    for (final p in questionPacks) ...p.questions,
  ];

  late final AnimationController _scanCtrl =
      AnimationController(
          vsync: this,
          duration: const Duration(milliseconds: 2200),
        )
        ..addStatusListener((s) {
          if (s == AnimationStatus.completed && _bothHolding) _finishDuel();
        });

  int _qIndex = 0;
  bool _p1Down = false;
  bool _p2Down = false;
  bool _showingResult = false;
  Timer? _hapticTimer;

  bool get _bothHolding => _p1Down && _p2Down;

  @override
  void initState() {
    super.initState();
    _qIndex = _rnd.nextInt(_allQuestions.length);
  }

  @override
  void dispose() {
    _hapticTimer?.cancel();
    SoundFx.instance.stopScanLoop();
    _scanCtrl.dispose();
    super.dispose();
  }

  void _haptic(Future<void> Function() f) {
    if (Progress.instance.vibration) f();
  }

  void _updateHold({bool? p1, bool? p2}) {
    if (_showingResult) return;
    final wasBoth = _bothHolding;
    setState(() {
      if (p1 != null) _p1Down = p1;
      if (p2 != null) _p2Down = p2;
    });
    if (_bothHolding && !wasBoth) {
      _haptic(HapticFeedback.mediumImpact);
      SoundFx.instance.startScanLoop();
      _hapticTimer?.cancel();
      _hapticTimer = Timer.periodic(
        const Duration(milliseconds: 260),
        (_) => _haptic(HapticFeedback.selectionClick),
      );
      _scanCtrl.forward(from: 0);
    } else if (!_bothHolding && wasBoth) {
      _hapticTimer?.cancel();
      SoundFx.instance.stopScanLoop();
      _scanCtrl.reset();
    }
  }

  Future<void> _finishDuel() async {
    _hapticTimer?.cancel();
    await SoundFx.instance.stopScanLoop();
    final res = _engine.evaluateDuel();
    Progress.instance.recordScan(
      isTruth:
          res.p1Verdict == ScanVerdict.truth &&
          res.p2Verdict == ScanVerdict.truth,
      isLie:
          res.p1Verdict == ScanVerdict.lie || res.p2Verdict == ScanVerdict.lie,
    );
    setState(() {
      _showingResult = true;
      _p1Down = false;
      _p2Down = false;
    });

    if (res.p1Verdict == ScanVerdict.lie || res.p2Verdict == ScanVerdict.lie) {
      _haptic(HapticFeedback.heavyImpact);
      SoundFx.instance.playLie();
    } else {
      _haptic(HapticFeedback.mediumImpact);
      SoundFx.instance.playTruth();
    }

    if (!mounted) return;
    String tag(ScanVerdict v) => switch (v) {
      ScanVerdict.truth => 'TRUTH',
      ScanVerdict.lie => 'LIE!',
      ScanVerdict.suspicious => 'SHADY',
    };

    await showGameDialog<void>(
      context: context,
      icon: Icons.groups_rounded,
      iconColor: GameColors.sky,
      title: res.headline,
      titleColor: GameColors.sun,
      message:
          '${res.summary}\n\n'
          'Player 1: ${tag(res.p1Verdict)}   ·   Player 2: ${tag(res.p2Verdict)}\n'
          'Bestie Sync: ${res.syncPercent}%',
      actions: (ctx) => [
        ChunkyButton(
          label: 'REMATCH',
          icon: Icons.replay_rounded,
          color: GameColors.lime,
          onPressed: () => Navigator.of(ctx).pop(),
        ),
      ],
    );
    if (!mounted) return;
    _scanCtrl.reset();
    setState(() {
      _showingResult = false;
      _qIndex = (_qIndex + 1 + _rnd.nextInt(5)) % _allQuestions.length;
    });
    if (Progress.instance.totalScans > firstInterstitialAfterScans) {
      MavAds.instance.showInterstitial();
    }
  }

  @override
  Widget build(BuildContext context) {
    final skin = skinById(Progress.instance.activeSkin);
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
                    const SizedBox(width: 12),
                    const Expanded(
                      child: FittedBox(
                        alignment: Alignment.centerLeft,
                        fit: BoxFit.scaleDown,
                        child: OutlinedText(
                          '2P DUEL',
                          size: 30,
                          color: GameColors.sky,
                        ),
                      ),
                    ),
                    const SizedBox(width: 8),
                    ChunkyIconButton(
                      icon: Icons.refresh_rounded,
                      size: 46,
                      color: GameColors.sun,
                      tooltip: 'Next question',
                      onPressed: () => setState(
                        () => _qIndex = (_qIndex + 1) % _allQuestions.length,
                      ),
                    ),
                  ],
                ),
              ),
              Expanded(
                child: LayoutBuilder(
                  builder: (ctx, constraints) {
                    final padSize = ((constraints.maxHeight - 230) / 2).clamp(
                      104.0,
                      156.0,
                    );
                    return Column(
                      mainAxisAlignment: MainAxisAlignment.spaceEvenly,
                      children: [
                        // Player 2 (upside down for face-to-face phone play)
                        RotatedBox(
                          quarterTurns: 2,
                          child: Column(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              HudChip(
                                color: _p2Down ? truthGreen : null,
                                child: Text(
                                  _p2Down
                                      ? 'PLAYER 2 · LOCKED'
                                      : 'PLAYER 2 · HOLD',
                                  style: TextStyle(
                                    fontSize: 15,
                                    color: _p2Down
                                        ? GameStyle.of(ctx).outline
                                        : Colors.white,
                                  ),
                                ),
                              ),
                              const SizedBox(height: 6),
                              AnimatedBuilder(
                                animation: _scanCtrl,
                                builder: (_, _) => FingerprintPad(
                                  skin: skin,
                                  progress: _scanCtrl.value,
                                  scanning: _bothHolding || _p2Down,
                                  size: padSize,
                                  label: 'P2 HOLD',
                                  onPressStart: () => _updateHold(p2: true),
                                  onPressEnd: () => _updateHold(p2: false),
                                ),
                              ),
                            ],
                          ),
                        ),
                        Padding(
                          padding: const EdgeInsets.symmetric(horizontal: 18),
                          child: GamePanel(
                            padding: const EdgeInsets.symmetric(
                              horizontal: 14,
                              vertical: 10,
                            ),
                            radius: 20,
                            child: Column(
                              mainAxisSize: MainAxisSize.min,
                              children: [
                                Text(
                                  '"${_allQuestions[_qIndex]}"',
                                  textAlign: TextAlign.center,
                                  maxLines: 2,
                                  overflow: TextOverflow.ellipsis,
                                  style: const TextStyle(
                                    fontSize: 15,
                                    fontWeight: FontWeight.w700,
                                  ),
                                ),
                                const SizedBox(height: 4),
                                Text(
                                  _bothHolding
                                      ? 'Scanning both players...'
                                      : 'Both players hold at the same time!',
                                  textAlign: TextAlign.center,
                                  maxLines: 1,
                                  overflow: TextOverflow.ellipsis,
                                  style: const TextStyle(
                                    fontSize: 13,
                                    fontWeight: FontWeight.w600,
                                    color: GameColors.mint,
                                  ),
                                ),
                              ],
                            ),
                          ),
                        ),
                        // Player 1
                        Column(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            AnimatedBuilder(
                              animation: _scanCtrl,
                              builder: (_, _) => FingerprintPad(
                                skin: skin,
                                progress: _scanCtrl.value,
                                scanning: _bothHolding || _p1Down,
                                size: padSize,
                                label: 'P1 HOLD',
                                onPressStart: () => _updateHold(p1: true),
                                onPressEnd: () => _updateHold(p1: false),
                              ),
                            ),
                            const SizedBox(height: 6),
                            HudChip(
                              color: _p1Down ? truthGreen : null,
                              child: Text(
                                _p1Down
                                    ? 'PLAYER 1 · LOCKED'
                                    : 'PLAYER 1 · HOLD',
                                style: TextStyle(
                                  fontSize: 15,
                                  color: _p1Down
                                      ? GameStyle.of(ctx).outline
                                      : Colors.white,
                                ),
                              ),
                            ),
                          ],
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
