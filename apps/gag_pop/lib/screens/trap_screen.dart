import 'dart:async';

import 'package:flutter/services.dart';
import 'package:mav_ads/mav_ads.dart';
import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';

import '../ads_config.dart';
import '../pranks/prank_catalog.dart';
import '../services/progress.dart';
import '../services/sound_player.dart';
import '../theme.dart';

/// Countdown Prank Trap: pick a sound & delay, optionally hide the screen,
/// place phone near a friend, and watch them jump when it blasts!
class TrapScreen extends StatefulWidget {
  const TrapScreen({super.key});

  @override
  State<TrapScreen> createState() => _TrapScreenState();
}

class _TrapScreenState extends State<TrapScreen> {
  static const _delays = [5, 10, 30, 60];

  int _soundIdx = 0;
  int _delay = 10;
  Timer? _timer;
  int _left = 0;
  bool _hidden = false;

  bool get _armed => _timer != null;

  List<PrankSound> get _available => prankSounds
      .where(
        (s) => !s.premium || Progress.instance.isUnlocked('sound_${s.id}'),
      )
      .toList();

  @override
  void dispose() {
    _timer?.cancel();
    SoundPlayer.instance.stop();
    super.dispose();
  }

  void _arm() {
    final sounds = _available;
    final chosen = sounds[_soundIdx % sounds.length];
    setState(() {
      _left = _delay;
      _hidden = false;
    });
    _timer?.cancel();
    _timer = Timer.periodic(const Duration(seconds: 1), (t) {
      if (_left <= 1) {
        t.cancel();
        _timer = null;
        _triggerTrap(chosen);
      } else {
        setState(() => _left--);
      }
    });
  }

  void _cancel() {
    _timer?.cancel();
    _timer = null;
    setState(() {
      _left = 0;
      _hidden = false;
    });
  }

  Future<void> _triggerTrap(PrankSound sound) async {
    if (Progress.instance.vibration) HapticFeedback.heavyImpact();
    Progress.instance.addPrank();
    setState(() {
      _hidden = false;
      _left = 0;
    });
    await SoundPlayer.instance.play(sound.asset);
    if (!mounted) return;
    await showGameDialog<void>(
      context: context,
      icon: sound.icon,
      iconColor: sound.color,
      title: 'GOTCHA!!',
      titleColor: GameColors.sun,
      message: '${sound.name} blasted at full volume!',
      actions: (ctx) => [
        ChunkyButton(
          label: 'PRANK AGAIN',
          icon: Icons.replay_rounded,
          color: GameColors.lime,
          onPressed: () => Navigator.of(ctx).pop(),
        ),
      ],
    );
    await SoundPlayer.instance.stop();
    if (!mounted) return;
    if (Progress.instance.prankCount > firstInterstitialAfterPranks) {
      MavAds.instance.showInterstitial();
    }
  }

  @override
  Widget build(BuildContext context) {
    if (_armed && _hidden) {
      return GestureDetector(
        onDoubleTap: () => setState(() => _hidden = false),
        child: const ColoredBox(color: Colors.black, child: SizedBox.expand()),
      );
    }

    final s = GameStyle.of(context);
    final sounds = _available;
    final chosen = sounds[_soundIdx % sounds.length];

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
                      onPressed: () {
                        _cancel();
                        Navigator.of(context).pop();
                      },
                    ),
                    const SizedBox(width: 12),
                    const Expanded(
                      child: FittedBox(
                        alignment: Alignment.centerLeft,
                        fit: BoxFit.scaleDown,
                        child: OutlinedText(
                          'PRANK TRAP',
                          size: 30,
                          color: hazardOrange,
                        ),
                      ),
                    ),
                  ],
                ),
              ),
              Expanded(
                child: Center(
                  child: SingleChildScrollView(
                    padding: const EdgeInsets.all(20),
                    child: _armed
                        ? GamePanel(
                            child: Column(
                              mainAxisSize: MainAxisSize.min,
                              children: [
                                Text(
                                  '${chosen.name} blasts in',
                                  style: const TextStyle(
                                    fontSize: 20,
                                    fontWeight: FontWeight.w700,
                                  ),
                                ),
                                const SizedBox(height: 8),
                                OutlinedText(
                                  '${_left}s',
                                  size: 74,
                                  color: GameColors.sun,
                                ),
                                const SizedBox(height: 12),
                                const Text(
                                  'Tap Hide screen so the phone looks off!\n'
                                  'Double-tap the black screen to return.',
                                  textAlign: TextAlign.center,
                                  style: TextStyle(
                                    color: Colors.white70,
                                    fontSize: 15,
                                  ),
                                ),
                                const SizedBox(height: 18),
                                ChunkyButton(
                                  label: 'Hide screen',
                                  icon: Icons.visibility_off_rounded,
                                  color: GameColors.lilac,
                                  onPressed: () =>
                                      setState(() => _hidden = true),
                                ),
                                const SizedBox(height: 10),
                                ChunkyButton(
                                  label: 'Cancel',
                                  color: GameColors.coral,
                                  height: 50,
                                  fontSize: 20,
                                  onPressed: _cancel,
                                ),
                              ],
                            ),
                          )
                        : GamePanel(
                            child: Column(
                              mainAxisSize: MainAxisSize.min,
                              children: [
                                const Text(
                                  '1. Pick a prank sound',
                                  style: TextStyle(
                                    fontSize: 18,
                                    fontWeight: FontWeight.w700,
                                    color: Colors.white70,
                                  ),
                                ),
                                const SizedBox(height: 10),
                                Wrap(
                                  spacing: 8,
                                  runSpacing: 8,
                                  alignment: WrapAlignment.center,
                                  children: [
                                    for (var i = 0; i < sounds.length; i++)
                                      GestureDetector(
                                        onTap: () =>
                                            setState(() => _soundIdx = i),
                                        child: HudChip(
                                          color: i == _soundIdx % sounds.length
                                              ? sounds[i].color
                                              : null,
                                          child: Text(
                                            sounds[i].name,
                                            style: TextStyle(
                                              fontSize: 14,
                                              color:
                                                  i ==
                                                      _soundIdx % sounds.length
                                                  ? s.outline
                                                  : Colors.white,
                                            ),
                                          ),
                                        ),
                                      ),
                                  ],
                                ),
                                const SizedBox(height: 18),
                                const Text(
                                  '2. Set delay timer',
                                  style: TextStyle(
                                    fontSize: 18,
                                    fontWeight: FontWeight.w700,
                                    color: Colors.white70,
                                  ),
                                ),
                                const SizedBox(height: 10),
                                Wrap(
                                  spacing: 8,
                                  runSpacing: 8,
                                  alignment: WrapAlignment.center,
                                  children: [
                                    for (final d in _delays)
                                      GestureDetector(
                                        onTap: () => setState(() => _delay = d),
                                        child: HudChip(
                                          color: d == _delay
                                              ? GameColors.sky
                                              : null,
                                          child: Text(
                                            '${d}s',
                                            style: TextStyle(
                                              fontSize: 16,
                                              color: d == _delay
                                                  ? s.outline
                                                  : Colors.white,
                                            ),
                                          ),
                                        ),
                                      ),
                                  ],
                                ),
                                const SizedBox(height: 22),
                                ChunkyButton(
                                  label: 'ARM TRAP',
                                  icon: Icons.timer_rounded,
                                  color: GameColors.lime,
                                  height: 64,
                                  fontSize: 26,
                                  onPressed: _arm,
                                ),
                              ],
                            ),
                          ),
                  ),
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
