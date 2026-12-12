import 'dart:math';

import 'package:mav_ads/mav_ads.dart';
import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';

import '../game/board_view.dart';
import '../services/progress.dart';
import 'game_screen.dart';
import 'settings_screen.dart';

class HomeScreen extends StatefulWidget {
  const HomeScreen({super.key});

  @override
  State<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends State<HomeScreen> {
  Future<void> _play({required bool resume}) async {
    if (!resume) Progress.instance.savedGame = null;
    await Navigator.of(context)
        .push(MaterialPageRoute<void>(builder: (_) => const GameScreen()));
    if (mounted) setState(() {});
  }

  @override
  Widget build(BuildContext context) {
    final saved = Progress.instance.savedGame;
    final canResume = saved != null && saved.score > 0;
    return Scaffold(
      body: GameBackground(
        child: SafeArea(
          child: Column(
            children: [
              Padding(
                padding: const EdgeInsets.fromLTRB(16, 12, 16, 0),
                child: Row(
                  children: [
                    HudChip(
                      child: Row(
                        children: [
                          const Icon(
                            Icons.emoji_events_rounded,
                            color: GameColors.sun,
                            size: 22,
                          ),
                          const SizedBox(width: 6),
                          Text('Best ${Progress.instance.best}'),
                        ],
                      ),
                    ),
                    const Spacer(),
                    ChunkyIconButton(
                      icon: Icons.settings_rounded,
                      tooltip: 'Settings',
                      onPressed: () => Navigator.of(context).push(
                        MaterialPageRoute<void>(
                          builder: (_) => const SettingsScreen(),
                        ),
                      ),
                    ),
                  ],
                ),
              ),
              const Spacer(),
              const SizedBox(width: 200, height: 130, child: _Logo()),
              const SizedBox(height: 10),
              const OutlinedText('BLOCK FIT', size: 62, color: GameColors.sky),
              const SizedBox(height: 6),
              const Text(
                'Fill the lines. Clear the board!',
                style: TextStyle(
                  fontSize: 17,
                  fontWeight: FontWeight.w600,
                  color: Colors.white70,
                ),
              ),
              const Spacer(),
              Padding(
                padding: const EdgeInsets.symmetric(horizontal: 32),
                child: GamePanel(
                  child: Column(
                    children: [
                      if (canResume) ...[
                        OutlinedText(
                          'SCORE ${saved.score}',
                          size: 26,
                          color: GameColors.sun,
                        ),
                        const SizedBox(height: 14),
                      ],
                      ChunkyButton(
                        label: canResume ? 'CONTINUE' : 'PLAY',
                        icon: Icons.play_arrow_rounded,
                        height: 72,
                        fontSize: 30,
                        color: GameColors.lime,
                        onPressed: () => _play(resume: true),
                      ),
                      if (canResume) ...[
                        const SizedBox(height: 12),
                        ChunkyButton(
                          label: 'NEW GAME',
                          icon: Icons.refresh_rounded,
                          height: 54,
                          fontSize: 21,
                          color: GameColors.sky,
                          onPressed: () => _play(resume: false),
                        ),
                      ],
                    ],
                  ),
                ),
              ),
              const Spacer(flex: 2),
              const MavBannerAd(),
            ],
          ),
        ),
      ),
    );
  }
}

/// A little stack of blocks, drawn like the in-game pieces.
class _Logo extends StatelessWidget {
  const _Logo();

  @override
  Widget build(BuildContext context) {
    final outline = GameStyle.of(context).outline;
    const cells = [
      (0, 1, 2),
      (1, 0, 5),
      (1, 1, 5),
      (1, 2, 0),
      (2, 0, 3),
      (2, 1, 3),
      (2, 2, 1),
      (2, 3, 1),
      (1, 3, 6),
      (0, 3, 6),
    ];
    return LayoutBuilder(
      builder: (context, c) {
        final s = min(c.maxWidth / 4, c.maxHeight / 3);
        return Stack(
          children: [
            for (final (r, col, color) in cells)
              Positioned(
                left: (c.maxWidth - s * 4) / 2 + col * s,
                top: r * s,
                child: Container(
                  width: s - 4,
                  height: s - 4,
                  decoration: BoxDecoration(
                    color: blockColors[color],
                    borderRadius: BorderRadius.circular(s * 0.2),
                    border: Border.all(color: outline, width: 3),
                    boxShadow: [
                      BoxShadow(color: outline, offset: Offset(0, s * 0.09)),
                    ],
                  ),
                ),
              ),
          ],
        );
      },
    );
  }
}
