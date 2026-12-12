import 'dart:async';

import 'package:mav_ads/mav_ads.dart';
import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';
import 'package:wakelock_plus/wakelock_plus.dart';

import '../characters/character.dart';
import '../characters/face.dart';
import '../services/progress.dart';
import 'incoming_call_screen.dart';

/// Character details: preview, call type and "call me in..." delay.
class CharacterScreen extends StatefulWidget {
  const CharacterScreen({super.key, required this.character});
  final Character character;

  @override
  State<CharacterScreen> createState() => _CharacterScreenState();
}

class _CharacterScreenState extends State<CharacterScreen> {
  static const _delays = [0, 10, 30, 60, 300];
  int _delay = 0;

  Character get c => widget.character;
  bool get _locked => c.premium && !Progress.instance.isUnlocked(c.id);

  void _unlock() {
    final shown = MavAds.instance.showRewarded(
      onReward: () {
        Progress.instance.unlock(c.id);
        if (mounted) setState(() {});
      },
    );
    if (!shown) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('No video available. Try again soon.')),
      );
    }
  }

  Future<void> _call({required bool video}) async {
    if (_delay > 0) {
      final ok = await Navigator.of(context).push<bool>(
        MaterialPageRoute(builder: (_) => _CountdownScreen(seconds: _delay)),
      );
      if (ok != true || !mounted) return;
    }
    final answered = await Navigator.of(context).push<bool>(
      PageRouteBuilder(
        pageBuilder: (_, _, _) =>
            IncomingCallScreen(character: c, video: video),
        transitionDuration: Duration.zero,
      ),
    );
    if (!mounted) return;
    if (answered == true) Progress.instance.addCall();
    // A call (or declined call) just ended: natural break for an ad.
    MavAds.instance.showInterstitial();
  }

  String _label(int s) => s == 0
      ? 'Now'
      : s < 60
      ? '${s}s'
      : '${s ~/ 60} min';

  @override
  Widget build(BuildContext context) {
    final s = GameStyle.of(context);
    return Scaffold(
      body: GameBackground(
        child: SafeArea(
          child: Column(
            children: [
              Padding(
                padding: const EdgeInsets.fromLTRB(16, 12, 16, 0),
                child: Row(
                  children: [
                    ChunkyIconButton(
                      icon: Icons.arrow_back_rounded,
                      onPressed: () => Navigator.of(context).pop(),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: FittedBox(
                        alignment: Alignment.centerLeft,
                        fit: BoxFit.scaleDown,
                        child: OutlinedText(c.name, size: 32),
                      ),
                    ),
                  ],
                ),
              ),
              Expanded(
                child: Padding(
                  padding: const EdgeInsets.fromLTRB(28, 16, 28, 8),
                  child: Container(
                    decoration: BoxDecoration(
                      borderRadius: BorderRadius.circular(28),
                      border: Border.all(color: s.outline, width: 4),
                      boxShadow: [
                        BoxShadow(color: s.outline, offset: const Offset(0, 7)),
                      ],
                    ),
                    child: ClipRRect(
                      borderRadius: BorderRadius.circular(24),
                      child: CharacterFace(look: c.look, speaking: true),
                    ),
                  ),
                ),
              ),
              Text(
                c.tagline,
                style: const TextStyle(
                  fontSize: 18,
                  fontWeight: FontWeight.w600,
                  color: Colors.white70,
                ),
              ),
              const SizedBox(height: 12),
              Padding(
                padding: const EdgeInsets.symmetric(horizontal: 24),
                child: _locked
                    ? Column(
                        children: [
                          ChunkyButton(
                            label: 'Unlock for 24h',
                            icon: Icons.ondemand_video_rounded,
                            color: GameColors.sun,
                            onPressed: _unlock,
                          ),
                          const SizedBox(height: 6),
                          const Text(
                            'Watch a short video to unlock',
                            style: TextStyle(color: Colors.white60),
                          ),
                        ],
                      )
                    : Column(
                        children: [
                          Wrap(
                            spacing: 8,
                            runSpacing: 8,
                            alignment: WrapAlignment.center,
                            crossAxisAlignment: WrapCrossAlignment.center,
                            children: [
                              const Icon(
                                Icons.timer_rounded,
                                color: Colors.white70,
                              ),
                              for (final d in _delays)
                                GestureDetector(
                                  onTap: () => setState(() => _delay = d),
                                  child: HudChip(
                                    color: d == _delay ? GameColors.sky : null,
                                    child: Text(
                                      _label(d),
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
                          const SizedBox(height: 16),
                          ChunkyButton(
                            label: 'Video Call',
                            icon: Icons.videocam_rounded,
                            color: GameColors.lime,
                            onPressed: () => _call(video: true),
                          ),
                          const SizedBox(height: 10),
                          ChunkyButton(
                            label: 'Voice Call',
                            icon: Icons.call_rounded,
                            color: GameColors.sky,
                            height: 54,
                            fontSize: 21,
                            onPressed: () => _call(video: false),
                          ),
                        ],
                      ),
              ),
              const SizedBox(height: 12),
              const MavBannerAd(),
            ],
          ),
        ),
      ),
    );
  }
}

/// Counts down before the fake call rings. "Hide" blacks out the screen so
/// the phone looks idle; tap twice to show the countdown again.
class _CountdownScreen extends StatefulWidget {
  const _CountdownScreen({required this.seconds});
  final int seconds;

  @override
  State<_CountdownScreen> createState() => _CountdownScreenState();
}

class _CountdownScreenState extends State<_CountdownScreen> {
  late int _left = widget.seconds;
  Timer? _timer;
  bool _hidden = false;

  @override
  void initState() {
    super.initState();
    WakelockPlus.enable();
    _timer = Timer.periodic(const Duration(seconds: 1), (t) {
      if (_left <= 1) {
        t.cancel();
        Navigator.of(context).pop(true);
      } else {
        setState(() => _left--);
      }
    });
  }

  @override
  void dispose() {
    _timer?.cancel();
    WakelockPlus.disable();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    if (_hidden) {
      return GestureDetector(
        onDoubleTap: () => setState(() => _hidden = false),
        child: const ColoredBox(color: Colors.black, child: SizedBox.expand()),
      );
    }
    final m = _left ~/ 60, s = _left % 60;
    return Scaffold(
      body: GameBackground(
        child: SafeArea(
          child: Center(
            child: Padding(
              padding: const EdgeInsets.all(28),
              child: GamePanel(
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    const Text(
                      'Incoming call in',
                      style: TextStyle(
                        fontSize: 20,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                    const SizedBox(height: 8),
                    OutlinedText(
                      '$m:${s.toString().padLeft(2, '0')}',
                      size: 72,
                      color: GameColors.sun,
                    ),
                    const SizedBox(height: 16),
                    const Text(
                      'Hide the screen and hand your phone to a friend!\n'
                      'Double-tap the black screen to come back.',
                      textAlign: TextAlign.center,
                      style: TextStyle(color: Colors.white70, fontSize: 15),
                    ),
                    const SizedBox(height: 18),
                    ChunkyButton(
                      label: 'Hide screen',
                      icon: Icons.visibility_off_rounded,
                      color: GameColors.lilac,
                      onPressed: () => setState(() => _hidden = true),
                    ),
                    const SizedBox(height: 10),
                    ChunkyButton(
                      label: 'Cancel',
                      color: GameColors.coral,
                      height: 50,
                      fontSize: 20,
                      onPressed: () => Navigator.of(context).pop(false),
                    ),
                  ],
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}
