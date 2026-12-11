import 'package:mav_ads/mav_ads.dart';
import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';

import '../game/themes.dart';
import '../game/word_grid.dart';
import '../services/progress.dart';
import 'game_screen.dart';
import 'settings_screen.dart';

class HomeScreen extends StatefulWidget {
  const HomeScreen({super.key});

  @override
  State<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends State<HomeScreen> {
  Future<void> _play() async {
    await Navigator.of(context)
        .push(MaterialPageRoute<void>(builder: (_) => const GameScreen()));
    if (mounted) setState(() {});
  }

  @override
  Widget build(BuildContext context) {
    final level = Progress.instance.level;
    final theme = themes[(level - 1) % themes.length].name;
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
                          Text('Best ${Progress.instance.bestLevel}'),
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
              const _Logo(),
              const SizedBox(height: 12),
              const OutlinedText('WORD SEEK', size: 60, color: GameColors.sun),
              const SizedBox(height: 6),
              const Text(
                'Find every hidden word!',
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
                      OutlinedText(
                        'LEVEL $level',
                        size: 30,
                        color: GameColors.sun,
                      ),
                      const SizedBox(height: 4),
                      Text(
                        theme,
                        style: const TextStyle(
                          fontSize: 18,
                          fontWeight: FontWeight.w700,
                          color: Colors.white70,
                        ),
                      ),
                      const SizedBox(height: 14),
                      ChunkyButton(
                        label: 'PLAY',
                        icon: Icons.play_arrow_rounded,
                        height: 72,
                        fontSize: 32,
                        color: GameColors.lime,
                        onPressed: _play,
                      ),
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

/// Letter tiles with a found-word highlight, like the game board.
class _Logo extends StatelessWidget {
  const _Logo();

  @override
  Widget build(BuildContext context) {
    final style = GameStyle.of(context);
    const letters = 'SEEK';
    return Stack(
      alignment: Alignment.center,
      children: [
        Container(
          width: 4 * 56 + 6,
          height: 54,
          decoration: BoxDecoration(
            color: wordColors[1].withValues(alpha: 0.9),
            borderRadius: BorderRadius.circular(27),
            border: Border.all(color: style.outline, width: 3),
          ),
        ),
        Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            for (final l in letters.split(''))
              SizedBox(
                width: 56,
                child: Center(
                  child: OutlinedText(l, size: 36, color: Colors.white),
                ),
              ),
          ],
        ),
      ],
    );
  }
}
