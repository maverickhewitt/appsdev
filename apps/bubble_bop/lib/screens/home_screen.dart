import 'package:mav_ads/mav_ads.dart';
import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';

import '../game/levels.dart';
import '../services/progress.dart';
import '../theme.dart';
import '../widgets/bop_dialog.dart';
import '../widgets/bubble_art.dart';
import '../widgets/tool_button.dart';
import 'game_screen.dart';
import 'levels_screen.dart';
import 'settings_screen.dart';

class HomeScreen extends StatefulWidget {
  const HomeScreen({super.key});

  @override
  State<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends State<HomeScreen> {
  Future<void> _open(Widget screen) async {
    await Navigator.of(context)
        .push(MaterialPageRoute<void>(builder: (_) => screen));
    if (mounted) setState(() {});
  }

  void _play() {
    final p = Progress.instance;
    // Go on with a started level, else with the next one to clear.
    final saved = p.savedGame(endless: false)?.levelIndex;
    _open(GameScreen(level: saved ?? p.currentLevel));
  }

  @override
  Widget build(BuildContext context) {
    final p = Progress.instance;
    final level = p.savedGame(endless: false)?.levelIndex ?? p.currentLevel;
    return Scaffold(
      body: GameBackground(
        child: SafeArea(
          child: Column(
            children: [
              Padding(
                padding: const EdgeInsets.fromLTRB(14, 10, 14, 0),
                child: Row(
                  children: [
                    ToolButton(
                      icon: Icons.question_mark_rounded,
                      tooltip: 'How to play',
                      color: GameColors.sky,
                      onPressed: () => showHelp(context),
                    ),
                    const Spacer(),
                    HudChip(
                      child: Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          const Icon(
                            Icons.star_rounded,
                            color: GameColors.sun,
                            size: 24,
                          ),
                          const SizedBox(width: 4),
                          Text('${p.totalStars}/${levels.length * 3}'),
                        ],
                      ),
                    ),
                    const Spacer(),
                    ToolButton(
                      icon: Icons.settings_rounded,
                      tooltip: 'Settings',
                      color: GameColors.sky,
                      onPressed: () => _open(const SettingsScreen()),
                    ),
                  ],
                ),
              ),
              const Expanded(
                child: Padding(
                  padding: EdgeInsets.fromLTRB(24, 6, 24, 10),
                  child: BopLogo(),
                ),
              ),
              Padding(
                padding: const EdgeInsets.symmetric(horizontal: 26),
                child: Column(
                  children: [
                    ChunkyButton(
                      label: 'LEVEL ${level + 1}',
                      icon: Icons.play_arrow_rounded,
                      height: 66,
                      fontSize: 30,
                      onPressed: _play,
                    ),
                    const SizedBox(height: 10),
                    ChunkyButton(
                      label: 'ENDLESS',
                      icon: Icons.all_inclusive_rounded,
                      height: 54,
                      fontSize: 23,
                      color: const Color(0xFFFF9BCB),
                      trailing: p.bestScore == 0
                          ? null
                          : _BestBadge(p.bestScore),
                      onPressed: () => _open(const GameScreen()),
                    ),
                    const SizedBox(height: 10),
                    ChunkyButton(
                      label: 'ALL LEVELS',
                      icon: Icons.grid_view_rounded,
                      height: 54,
                      fontSize: 23,
                      color: GameColors.mint,
                      onPressed: () => _open(const LevelsScreen()),
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 16),
              const MavBannerAd(),
            ],
          ),
        ),
      ),
    );
  }
}

class _BestBadge extends StatelessWidget {
  const _BestBadge(this.score);
  final int score;

  @override
  Widget build(BuildContext context) => Container(
    padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 3),
    decoration: BoxDecoration(
      color: ink,
      borderRadius: BorderRadius.circular(12),
    ),
    child: Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        const Icon(Icons.emoji_events_rounded, size: 16, color: GameColors.sun),
        const SizedBox(width: 3),
        Text(
          '$score',
          style: const TextStyle(
            fontSize: 15,
            fontWeight: FontWeight.w700,
            color: Colors.white,
          ),
        ),
      ],
    ),
  );
}

/// Game name under a hanging bunch of bubbles.
class BopLogo extends StatelessWidget {
  const BopLogo({super.key});

  @override
  Widget build(BuildContext context) => const Column(
    children: [
      Expanded(
        flex: 5,
        child: BubbleBunch(
          '.eebbccffb./ebbaccffbb/.eba*adffb./..baaddf../...da*dd.../....dd....',
        ),
      ),
      SizedBox(height: 4),
      Expanded(
        flex: 5,
        child: FittedBox(
          child: Column(
            children: [
              OutlinedText('BUBBLE', size: 60, color: Color(0xFFFFE27A)),
              SizedBox(height: 2),
              OutlinedText('BOP', size: 76, color: Color(0xFFFF7DBB)),
            ],
          ),
        ),
      ),
    ],
  );
}
