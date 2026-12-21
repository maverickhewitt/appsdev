import 'package:flutter/services.dart';
import 'package:mav_ads/mav_ads.dart';
import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';

import '../pranks/prank_catalog.dart';
import '../services/progress.dart';
import '../services/sound_player.dart';
import '../theme.dart';
import 'clipper_screen.dart';
import 'settings_screen.dart';
import 'trap_screen.dart';

class HomeScreen extends StatefulWidget {
  const HomeScreen({super.key});

  @override
  State<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends State<HomeScreen> {
  bool _loop = false;
  String? _activeId;

  @override
  void dispose() {
    SoundPlayer.instance.stop();
    super.dispose();
  }

  void _haptic(Future<void> Function() f) {
    if (Progress.instance.vibration) f();
  }

  void _snack(String msg) => ScaffoldMessenger.of(context)
    ..hideCurrentSnackBar()
    ..showSnackBar(SnackBar(content: Text(msg)));

  Future<void> _open(Widget screen) async {
    await SoundPlayer.instance.stop();
    if (!mounted) return;
    setState(() => _activeId = null);
    await Navigator.of(
      context,
    ).push(MaterialPageRoute<void>(builder: (_) => screen));
    if (mounted) setState(() {});
  }

  Future<void> _tapSound(PrankSound sound) async {
    final p = Progress.instance;
    final locked = sound.premium && !p.isUnlocked('sound_${sound.id}');
    if (locked) {
      final shown = MavAds.instance.showRewarded(
        onReward: () {
          p.unlockFor24Hours('sound_${sound.id}');
          if (mounted) {
            setState(() {});
            _snack('${sound.name} unlocked for 24h!');
          }
        },
      );
      if (!shown) _snack('No video available. Try again soon.');
      return;
    }

    if (_loop && _activeId == sound.id) {
      await SoundPlayer.instance.stop();
      setState(() => _activeId = null);
      return;
    }

    _haptic(HapticFeedback.heavyImpact);
    p.addPrank();
    setState(() => _activeId = sound.id);
    await SoundPlayer.instance.play(sound.asset, loop: _loop);
  }

  Future<void> _stopAll() async {
    await SoundPlayer.instance.stop();
    if (mounted) setState(() => _activeId = null);
  }

  @override
  Widget build(BuildContext context) {
    final p = Progress.instance;
    final s = GameStyle.of(context);
    return Scaffold(
      body: GameBackground(
        child: SafeArea(
          child: Column(
            children: [
              // Top header bar
              Padding(
                padding: const EdgeInsets.fromLTRB(16, 10, 16, 4),
                child: Row(
                  children: [
                    const Expanded(
                      child: FittedBox(
                        alignment: Alignment.centerLeft,
                        fit: BoxFit.scaleDown,
                        child: OutlinedText(
                          'GAG POP',
                          size: 38,
                          color: GameColors.sun,
                        ),
                      ),
                    ),
                    const SizedBox(width: 8),
                    HudChip(
                      child: Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          const Icon(
                            Icons.bolt_rounded,
                            color: GameColors.sun,
                            size: 20,
                          ),
                          const SizedBox(width: 3),
                          Text('${p.prankCount}'),
                        ],
                      ),
                    ),
                    const SizedBox(width: 8),
                    ChunkyIconButton(
                      icon: Icons.settings_rounded,
                      size: 46,
                      tooltip: 'Settings',
                      onPressed: () => _open(const SettingsScreen()),
                    ),
                  ],
                ),
              ),
              // Quick-launch featured modes: Hair Clipper & Countdown Trap
              Padding(
                padding: const EdgeInsets.fromLTRB(16, 6, 16, 6),
                child: Row(
                  children: [
                    Expanded(
                      child: ChunkyButton(
                        label: 'CLIPPER',
                        icon: Icons.content_cut_rounded,
                        height: 54,
                        fontSize: 19,
                        color: GameColors.sun,
                        onPressed: () => _open(const ClipperScreen()),
                      ),
                    ),
                    const SizedBox(width: 10),
                    Expanded(
                      child: ChunkyButton(
                        label: 'TRAP',
                        icon: Icons.timer_rounded,
                        height: 54,
                        fontSize: 19,
                        color: hazardOrange,
                        onPressed: () => _open(const TrapScreen()),
                      ),
                    ),
                  ],
                ),
              ),
              // Loop toggle & Stop bar
              Padding(
                padding: const EdgeInsets.fromLTRB(16, 2, 16, 6),
                child: Row(
                  children: [
                    GestureDetector(
                      onTap: () {
                        _haptic(HapticFeedback.selectionClick);
                        setState(() => _loop = !_loop);
                        if (!_loop) _stopAll();
                      },
                      child: HudChip(
                        color: _loop ? GameColors.lime : null,
                        child: Row(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            Icon(
                              Icons.repeat_rounded,
                              size: 18,
                              color: _loop ? s.outline : Colors.white,
                            ),
                            const SizedBox(width: 5),
                            Text(
                              _loop ? 'Loop ON' : 'Loop OFF',
                              style: TextStyle(
                                fontSize: 14,
                                color: _loop ? s.outline : Colors.white,
                              ),
                            ),
                          ],
                        ),
                      ),
                    ),
                    if (_activeId != null) ...[
                      const Spacer(),
                      GestureDetector(
                        onTap: _stopAll,
                        child: HudChip(
                          color: sirenRed,
                          child: const Row(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              Icon(
                                Icons.stop_rounded,
                                size: 20,
                                color: Colors.white,
                              ),
                              SizedBox(width: 2),
                              Text('STOP', style: TextStyle(fontSize: 14)),
                            ],
                          ),
                        ),
                      ),
                    ] else ...[
                      const SizedBox(width: 10),
                      Expanded(
                        child: Text(
                          pranksterRank(p.prankCount),
                          textAlign: TextAlign.right,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: const TextStyle(
                            fontSize: 14,
                            fontWeight: FontWeight.w700,
                            color: Colors.white70,
                          ),
                        ),
                      ),
                    ],
                  ],
                ),
              ),
              // 12-button chunky prank soundboard grid
              Expanded(
                child: GridView.builder(
                  padding: const EdgeInsets.fromLTRB(16, 4, 16, 12),
                  gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
                    crossAxisCount: 2,
                    mainAxisSpacing: 12,
                    crossAxisSpacing: 12,
                    childAspectRatio: 1.42,
                  ),
                  itemCount: prankSounds.length,
                  itemBuilder: (_, i) {
                    final sound = prankSounds[i];
                    final locked =
                        sound.premium && !p.isUnlocked('sound_${sound.id}');
                    return _SoundTile(
                      sound: sound,
                      locked: locked,
                      playing: _activeId == sound.id,
                      onTap: () => _tapSound(sound),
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

class _SoundTile extends StatefulWidget {
  const _SoundTile({
    required this.sound,
    required this.locked,
    required this.playing,
    required this.onTap,
  });

  final PrankSound sound;
  final bool locked;
  final bool playing;
  final VoidCallback onTap;

  @override
  State<_SoundTile> createState() => _SoundTileState();
}

class _SoundTileState extends State<_SoundTile> {
  bool _down = false;

  @override
  Widget build(BuildContext context) {
    final s = GameStyle.of(context);
    final face = widget.locked
        ? Color.lerp(widget.sound.color, s.panel, 0.55)!
        : widget.sound.color;
    final lip = Color.lerp(face, Colors.black, 0.36)!;
    final ink = widget.locked ? Colors.white : s.outline;
    final sink = _down ? 5.0 : 0.0;

    return GestureDetector(
      onTapDown: (_) => setState(() => _down = true),
      onTapUp: (_) => setState(() => _down = false),
      onTapCancel: () => setState(() => _down = false),
      onTap: widget.onTap,
      child: Stack(
        children: [
          Positioned.fill(
            top: 6,
            child: DecoratedBox(
              decoration: BoxDecoration(
                color: lip,
                borderRadius: BorderRadius.circular(22),
                border: Border.all(color: s.outline, width: 3.5),
              ),
            ),
          ),
          AnimatedPositioned(
            duration: const Duration(milliseconds: 55),
            left: 0,
            right: 0,
            top: sink,
            bottom: 6 - sink,
            child: Container(
              padding: const EdgeInsets.all(10),
              decoration: BoxDecoration(
                color: face,
                borderRadius: BorderRadius.circular(22),
                border: Border.all(
                  color: widget.playing ? Colors.white : s.outline,
                  width: 3.5,
                ),
              ),
              child: Stack(
                children: [
                  Center(
                    child: Column(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Icon(widget.sound.icon, size: 34, color: ink),
                        const SizedBox(height: 4),
                        Text(
                          widget.sound.name,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: TextStyle(
                            fontFamily: gameFont,
                            fontWeight: FontWeight.w700,
                            fontSize: 17,
                            color: ink,
                          ),
                        ),
                      ],
                    ),
                  ),
                  if (widget.locked)
                    Positioned(
                      right: 0,
                      top: 0,
                      child: Container(
                        padding: const EdgeInsets.symmetric(
                          horizontal: 6,
                          vertical: 2,
                        ),
                        decoration: BoxDecoration(
                          color: GameColors.sun,
                          borderRadius: BorderRadius.circular(10),
                          border: Border.all(color: s.outline, width: 2),
                        ),
                        child: Row(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            Icon(
                              Icons.ondemand_video_rounded,
                              size: 13,
                              color: s.outline,
                            ),
                            const SizedBox(width: 2),
                            Text(
                              '24h',
                              style: TextStyle(
                                fontSize: 11,
                                fontWeight: FontWeight.w700,
                                color: s.outline,
                              ),
                            ),
                          ],
                        ),
                      ),
                    ),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }
}
