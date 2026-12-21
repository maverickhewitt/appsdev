import 'dart:async';

import 'package:flutter/services.dart';
import 'package:mav_ads/mav_ads.dart';
import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';

import '../ads_config.dart';
import '../pranks/clipper_art.dart';
import '../pranks/prank_catalog.dart';
import '../services/progress.dart';
import '../services/sound_player.dart';
import '../theme.dart';

/// Interactive realistic buzzing Hair Clipper prank with Turbo Trim hold mode.
class ClipperScreen extends StatefulWidget {
  const ClipperScreen({super.key});

  @override
  State<ClipperScreen> createState() => _ClipperScreenState();
}

class _ClipperScreenState extends State<ClipperScreen>
    with SingleTickerProviderStateMixin {
  late final AnimationController _anim = AnimationController(
    vsync: this,
    duration: const Duration(milliseconds: 900),
  );

  int _styleIdx = 0;
  bool _running = false;
  bool _turbo = false;
  bool _usedClipper = false;
  Timer? _buzzTimer;

  ClipperStyle get _style => clipperStyles[_styleIdx];

  @override
  void dispose() {
    _stopClipper();
    _anim.dispose();
    super.dispose();
  }

  void _haptic(Future<void> Function() f) {
    if (Progress.instance.vibration) f();
  }

  Future<void> _toggle() async {
    if (_running) {
      await _stopClipper();
    } else {
      _usedClipper = true;
      Progress.instance.addPrank();
      setState(() => _running = true);
      _anim.repeat();
      _startHaptics();
      await SoundPlayer.instance.play(
        _turbo ? 'sounds/clipper_turbo.wav' : 'sounds/clipper_buzz.wav',
        loop: true,
      );
    }
  }

  void _startHaptics() {
    _buzzTimer?.cancel();
    if (!Progress.instance.vibration) return;
    HapticFeedback.heavyImpact();
    _buzzTimer = Timer.periodic(
      Duration(milliseconds: _turbo ? 85 : 140),
      (_) => _haptic(
        _turbo ? HapticFeedback.heavyImpact : HapticFeedback.mediumImpact,
      ),
    );
  }

  Future<void> _setTurbo(bool on) async {
    if (!_running || _turbo == on) return;
    setState(() => _turbo = on);
    _startHaptics();
    await SoundPlayer.instance.play(
      on ? 'sounds/clipper_turbo.wav' : 'sounds/clipper_buzz.wav',
      loop: true,
    );
  }

  Future<void> _stopClipper() async {
    _buzzTimer?.cancel();
    _buzzTimer = null;
    _anim.stop();
    await SoundPlayer.instance.stop();
    if (mounted) {
      setState(() {
        _running = false;
        _turbo = false;
      });
    }
  }

  void _selectStyle(int idx) {
    final chosen = clipperStyles[idx];
    final p = Progress.instance;
    if (chosen.premium && !p.isUnlocked('clipper_${chosen.id}')) {
      final shown = MavAds.instance.showRewarded(
        onReward: () {
          p.unlockFor24Hours('clipper_${chosen.id}');
          if (mounted) setState(() => _styleIdx = idx);
        },
      );
      if (!shown) {
        ScaffoldMessenger.of(context)
          ..hideCurrentSnackBar()
          ..showSnackBar(
            const SnackBar(
              content: Text('No video available. Try again soon.'),
            ),
          );
      }
      return;
    }
    setState(() => _styleIdx = idx);
  }

  Future<void> _exit() async {
    await _stopClipper();
    if (!mounted) return;
    void pop() {
      if (mounted) Navigator.of(context).pop();
    }

    if (_usedClipper &&
        Progress.instance.prankCount > firstInterstitialAfterPranks) {
      MavAds.instance.showInterstitial(onDone: pop);
    } else {
      pop();
    }
  }

  @override
  Widget build(BuildContext context) {
    final s = GameStyle.of(context);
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
                      onPressed: _exit,
                    ),
                    const SizedBox(width: 12),
                    const Expanded(
                      child: FittedBox(
                        alignment: Alignment.centerLeft,
                        fit: BoxFit.scaleDown,
                        child: OutlinedText(
                          'HAIR CLIPPER',
                          size: 30,
                          color: GameColors.sun,
                        ),
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 10),
              // Clipper color/style switcher
              SizedBox(
                height: 44,
                child: ListView.separated(
                  padding: const EdgeInsets.symmetric(horizontal: 14),
                  scrollDirection: Axis.horizontal,
                  itemCount: clipperStyles.length,
                  separatorBuilder: (_, _) => const SizedBox(width: 8),
                  itemBuilder: (_, i) {
                    final st = clipperStyles[i];
                    final selected = i == _styleIdx;
                    final locked =
                        st.premium &&
                        !Progress.instance.isUnlocked('clipper_${st.id}');
                    return GestureDetector(
                      onTap: () => _selectStyle(i),
                      child: HudChip(
                        color: selected
                            ? st.bodyColor
                            : locked
                            ? GameColors.sun.withValues(alpha: 0.9)
                            : null,
                        child: Row(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            Text(
                              st.name,
                              style: TextStyle(
                                fontSize: 14,
                                color: selected || locked
                                    ? s.outline
                                    : Colors.white,
                              ),
                            ),
                            if (locked) ...[
                              const SizedBox(width: 4),
                              Icon(
                                Icons.ondemand_video_rounded,
                                size: 15,
                                color: s.outline,
                              ),
                            ],
                          ],
                        ),
                      ),
                    );
                  },
                ),
              ),
              Expanded(
                child: LayoutBuilder(
                  builder: (_, constraints) {
                    final clipperH = (constraints.maxHeight - 24).clamp(
                      165.0,
                      290.0,
                    );
                    final clipperW = clipperH * 0.62;
                    return Center(
                      child: AnimatedBuilder(
                        animation: _anim,
                        builder: (_, _) => HairClipperArt(
                          style: _style,
                          running: _running,
                          turbo: _turbo,
                          phase: _anim.value,
                          width: clipperW,
                          height: clipperH,
                          onToggle: _toggle,
                        ),
                      ),
                    );
                  },
                ),
              ),
              Padding(
                padding: const EdgeInsets.symmetric(horizontal: 22),
                child: Column(
                  children: [
                    ChunkyButton(
                      label: _running ? 'TURN OFF' : 'TURN ON BUZZ!',
                      icon: _running
                          ? Icons.power_settings_new_rounded
                          : Icons.bolt_rounded,
                      color: _running ? sirenRed : GameColors.lime,
                      textColor: _running ? Colors.white : s.outline,
                      height: 60,
                      fontSize: 22,
                      onPressed: _toggle,
                    ),
                    const SizedBox(height: 10),
                    Listener(
                      onPointerDown: (_) => _setTurbo(true),
                      onPointerUp: (_) => _setTurbo(false),
                      onPointerCancel: (_) => _setTurbo(false),
                      child: ChunkyButton(
                        label: _turbo
                            ? 'TRIMMING TURBO!!'
                            : 'HOLD FOR HAIR TRIM BUZZ',
                        icon: Icons.vibration_rounded,
                        color: _running ? hazardOrange : GameColors.disabled,
                        height: 52,
                        fontSize: 17,
                        onPressed: _running ? () {} : null,
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 10),
              const MavBannerAd(),
            ],
          ),
        ),
      ),
    );
  }
}
