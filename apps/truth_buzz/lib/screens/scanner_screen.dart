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

/// Main fingerprint lie detector prank scanner with secret bezel prank LEDs.
class ScannerScreen extends StatefulWidget {
  const ScannerScreen({super.key});

  @override
  State<ScannerScreen> createState() => _ScannerScreenState();
}

class _ScannerScreenState extends State<ScannerScreen>
    with TickerProviderStateMixin {
  final _engine = ScannerEngine();
  final _rnd = Random();

  late final AnimationController _scanCtrl =
      AnimationController(
          vsync: this,
          duration: const Duration(milliseconds: 2400),
        )
        ..addListener(_onScanTick)
        ..addStatusListener(_onScanStatus);

  late final AnimationController _waveCtrl = AnimationController(
    vsync: this,
    duration: const Duration(milliseconds: 1600),
  )..repeat();

  String _packId = questionPacks.first.id;
  int _questionIdx = 0;
  PrankOverride _override = PrankOverride.auto;
  bool _scanning = false;
  bool _showingResult = false;
  int _liveBpm = 72;
  String? _statusHint;
  Timer? _hapticTimer;

  List<String> get _questions => questionsForPack(_packId);
  QuestionPack get _pack => questionPacks.firstWhere((p) => p.id == _packId);

  @override
  void initState() {
    super.initState();
    _questionIdx = _rnd.nextInt(_questions.length);
  }

  @override
  void dispose() {
    _hapticTimer?.cancel();
    SoundFx.instance.stopScanLoop();
    _scanCtrl.dispose();
    _waveCtrl.dispose();
    super.dispose();
  }

  void _haptic(Future<void> Function() f) {
    if (Progress.instance.vibration) f();
  }

  void _snack(String msg) => ScaffoldMessenger.of(context)
    ..hideCurrentSnackBar()
    ..showSnackBar(SnackBar(content: Text(msg)));

  void _onScanTick() {
    if (!_scanning) return;
    final nextBpm = 76 + (_scanCtrl.value * 58).round() + _rnd.nextInt(7) - 3;
    if ((nextBpm - _liveBpm).abs() >= 3) {
      setState(() => _liveBpm = nextBpm);
    }
  }

  void _onScanStatus(AnimationStatus status) {
    if (status == AnimationStatus.completed && _scanning) {
      _finishScan();
    }
  }

  void _startScan() {
    if (_showingResult) return;
    setState(() {
      _scanning = true;
      _statusHint = null;
    });
    _haptic(HapticFeedback.mediumImpact);
    SoundFx.instance.startScanLoop();
    _hapticTimer?.cancel();
    _hapticTimer = Timer.periodic(
      const Duration(milliseconds: 260),
      (_) => _haptic(HapticFeedback.selectionClick),
    );
    _scanCtrl.forward(from: 0);
  }

  void _cancelScan() {
    if (!_scanning) return;
    _hapticTimer?.cancel();
    SoundFx.instance.stopScanLoop();
    final liftedEarly = _scanCtrl.value < 0.98;
    _scanCtrl.reset();
    setState(() {
      _scanning = false;
      _liveBpm = 72;
      if (liftedEarly) _statusHint = 'Hold your finger until 100%!';
    });
  }

  Future<void> _finishScan() async {
    _hapticTimer?.cancel();
    await SoundFx.instance.stopScanLoop();
    final result = _engine.evaluateScan(override: _override);
    Progress.instance.recordScan(
      isTruth: result.verdict == ScanVerdict.truth,
      isLie: result.verdict == ScanVerdict.lie,
    );
    setState(() {
      _scanning = false;
      _showingResult = true;
      _liveBpm = result.bpm;
      // Reset secret override after one prank so normal play stays fun.
      _override = PrankOverride.auto;
    });

    switch (result.verdict) {
      case ScanVerdict.truth:
        _haptic(HapticFeedback.mediumImpact);
        SoundFx.instance.playTruth();
      case ScanVerdict.lie:
        _haptic(HapticFeedback.heavyImpact);
        SoundFx.instance.playLie();
      case ScanVerdict.suspicious:
        _haptic(HapticFeedback.mediumImpact);
        SoundFx.instance.playSuspicious();
    }

    if (!mounted) return;
    await _showVerdictDialog(result);
    if (!mounted) return;
    _scanCtrl.reset();
    setState(() {
      _showingResult = false;
      _liveBpm = 72;
      _nextQuestion();
    });
    if (Progress.instance.totalScans > firstInterstitialAfterScans) {
      MavAds.instance.showInterstitial();
    }
  }

  Future<void> _showVerdictDialog(ScanResult result) {
    final Color color;
    final IconData icon;
    switch (result.verdict) {
      case ScanVerdict.truth:
        color = truthGreen;
        icon = Icons.verified_rounded;
      case ScanVerdict.lie:
        color = lieRed;
        icon = Icons.warning_rounded;
      case ScanVerdict.suspicious:
        color = susAmber;
        icon = Icons.help_rounded;
    }

    return showGameDialog<void>(
      context: context,
      icon: icon,
      iconColor: color,
      title: result.headline,
      titleColor: color,
      message:
          '${result.funnyNote}\n\nConfidence: ${result.confidencePercent}%  ·  Pulse: ${result.bpm} BPM',
      actions: (ctx) => [
        ChunkyButton(
          label: 'SCAN AGAIN',
          icon: Icons.fingerprint_rounded,
          color: GameColors.lime,
          onPressed: () => Navigator.of(ctx).pop(),
        ),
      ],
    );
  }

  void _nextQuestion() {
    final list = _questions;
    if (list.length <= 1) return;
    int next;
    do {
      next = _rnd.nextInt(list.length);
    } while (next == _questionIdx);
    _questionIdx = next;
  }

  void _selectPack(QuestionPack pack) {
    if (pack.premium && !Progress.instance.isUnlocked('pack_${pack.id}')) {
      final shown = MavAds.instance.showRewarded(
        onReward: () {
          Progress.instance.unlockFor24Hours('pack_${pack.id}');
          if (mounted) {
            setState(() {
              _packId = pack.id;
              _questionIdx = _rnd.nextInt(pack.questions.length);
            });
          }
        },
      );
      if (!shown) _snack('No video available. Try again soon.');
      return;
    }
    setState(() {
      _packId = pack.id;
      _questionIdx = _rnd.nextInt(pack.questions.length);
    });
  }

  Future<void> _showPrankGuide() {
    Progress.instance.prankTipSeen = true;
    return showGameDialog<void>(
      context: context,
      icon: Icons.auto_awesome_rounded,
      iconColor: GameColors.sun,
      title: 'SECRET PRANK\nCONTROL',
      titleColor: GameColors.sun,
      message:
          'Before handing the phone to a friend, discreetly tap the 3 tiny '
          'scanner dots under the pad:\n\n'
          '• Left dot = Force TRUTH\n'
          '• Center dot = Random mode\n'
          '• Right dot = Force LIE!\n\n'
          'It resets to Random right after the prank.',
      dismissible: true,
      actions: (ctx) => [
        ChunkyButton(
          label: 'GOT IT!',
          color: GameColors.mint,
          onPressed: () => Navigator.of(ctx).pop(),
        ),
      ],
    );
  }

  @override
  Widget build(BuildContext context) {
    final skin = skinById(Progress.instance.activeSkin);
    final style = GameStyle.of(context);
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
                          child: HudChip(
                            child: Text('${_pack.emoji} ${_pack.name}'),
                          ),
                        ),
                      ),
                    ),
                    const SizedBox(width: 10),
                    ChunkyIconButton(
                      icon: Icons.lightbulb_rounded,
                      size: 46,
                      color: GameColors.sun,
                      tooltip: 'Secret prank trick',
                      onPressed: _showPrankGuide,
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 10),
              // Question Pack Selector strip
              SizedBox(
                height: 44,
                child: ListView.separated(
                  padding: const EdgeInsets.symmetric(horizontal: 14),
                  scrollDirection: Axis.horizontal,
                  itemCount: questionPacks.length,
                  separatorBuilder: (_, _) => const SizedBox(width: 8),
                  itemBuilder: (_, i) {
                    final pack = questionPacks[i];
                    final selected = pack.id == _packId;
                    final locked =
                        pack.premium &&
                        !Progress.instance.isUnlocked('pack_${pack.id}');
                    return GestureDetector(
                      onTap: () => _selectPack(pack),
                      child: HudChip(
                        color: selected
                            ? GameColors.mint
                            : locked
                            ? GameColors.sun.withValues(alpha: 0.9)
                            : null,
                        child: Row(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            Text(
                              '${pack.emoji} ${pack.name}',
                              style: TextStyle(
                                fontSize: 14,
                                color: selected || locked
                                    ? style.outline
                                    : Colors.white,
                              ),
                            ),
                            if (locked) ...[
                              const SizedBox(width: 4),
                              Icon(
                                Icons.ondemand_video_rounded,
                                size: 16,
                                color: style.outline,
                              ),
                            ],
                          ],
                        ),
                      ),
                    );
                  },
                ),
              ),
              const SizedBox(height: 10),
              // Question prompt panel
              Padding(
                padding: const EdgeInsets.symmetric(horizontal: 16),
                child: GamePanel(
                  padding: const EdgeInsets.fromLTRB(16, 12, 10, 12),
                  radius: 22,
                  child: Row(
                    children: [
                      Expanded(
                        child: Text(
                          '"${_questions[_questionIdx]}"',
                          style: const TextStyle(
                            fontSize: 16,
                            fontWeight: FontWeight.w700,
                            height: 1.25,
                          ),
                        ),
                      ),
                      const SizedBox(width: 8),
                      ChunkyIconButton(
                        icon: Icons.refresh_rounded,
                        size: 42,
                        color: GameColors.sky,
                        tooltip: 'New question',
                        onPressed: () {
                          _haptic(HapticFeedback.selectionClick);
                          setState(_nextQuestion);
                        },
                      ),
                    ],
                  ),
                ),
              ),
              const SizedBox(height: 10),
              // Live ECG / Polygraph waveform
              Padding(
                padding: const EdgeInsets.symmetric(horizontal: 16),
                child: AnimatedBuilder(
                  animation: _waveCtrl,
                  builder: (_, _) => PolygraphWave(
                    skin: skin,
                    phase: _waveCtrl.value,
                    active: _scanning,
                    bpm: _liveBpm,
                    height: 74,
                  ),
                ),
              ),
              Expanded(
                child: LayoutBuilder(
                  builder: (_, constraints) {
                    final padSize = (constraints.maxHeight - 76).clamp(
                      128.0,
                      196.0,
                    );
                    return Column(
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: [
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
                        const SizedBox(height: 6),
                        Padding(
                          padding: const EdgeInsets.symmetric(horizontal: 16),
                          child: Text(
                            _statusHint ??
                                (_scanning
                                    ? 'Analyzing pulse & micro-tremors...'
                                    : 'Ask the question, then hold your finger'),
                            textAlign: TextAlign.center,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: TextStyle(
                              fontSize: 14,
                              fontWeight: FontWeight.w700,
                              color: _statusHint != null
                                  ? GameColors.sun
                                  : Colors.white70,
                            ),
                          ),
                        ),
                        const SizedBox(height: 4),
                        // Discreet hardware-style sensor LEDs (secret prank control)
                        _SecretBezelBar(
                          mode: _override,
                          onSelect: (next) {
                            _haptic(HapticFeedback.selectionClick);
                            setState(() => _override = next);
                          },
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

/// Three tiny scanner status dots that secretly arm Truth / Auto / Lie.
class _SecretBezelBar extends StatelessWidget {
  const _SecretBezelBar({required this.mode, required this.onSelect});

  final PrankOverride mode;
  final ValueChanged<PrankOverride> onSelect;

  @override
  Widget build(BuildContext context) {
    Widget dot(PrankOverride target, Color glow) {
      final active = mode == target;
      return GestureDetector(
        behavior: HitTestBehavior.opaque,
        onTap: () => onSelect(target),
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 18, vertical: 8),
          child: AnimatedContainer(
            duration: const Duration(milliseconds: 180),
            width: active ? 11 : 8,
            height: active ? 11 : 8,
            decoration: BoxDecoration(
              shape: BoxShape.circle,
              color: active ? glow : Colors.white.withValues(alpha: 0.22),
              boxShadow: active
                  ? [BoxShadow(color: glow.withValues(alpha: 0.6), blurRadius: 8)]
                  : null,
            ),
          ),
        ),
      );
    }

    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        dot(PrankOverride.forceTruth, truthGreen),
        dot(PrankOverride.auto, Colors.white70),
        dot(PrankOverride.forceLie, lieRed),
      ],
    );
  }
}
