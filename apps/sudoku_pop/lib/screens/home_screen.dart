import 'package:mav_ads/mav_ads.dart';
import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';

import '../game/sudoku.dart';
import '../services/progress.dart';
import 'game_screen.dart';
import 'settings_screen.dart';

class HomeScreen extends StatefulWidget {
  const HomeScreen({super.key});

  @override
  State<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends State<HomeScreen> {
  Future<void> _open(Difficulty? newGame) async {
    await Navigator.of(context).push(
      MaterialPageRoute<void>(builder: (_) => GameScreen(newGame: newGame)),
    );
    if (mounted) setState(() {});
  }

  static const _colors = {
    Difficulty.easy: GameColors.lime,
    Difficulty.medium: GameColors.sky,
    Difficulty.hard: GameColors.peach,
    Difficulty.expert: GameColors.coral,
  };

  @override
  Widget build(BuildContext context) {
    final p = Progress.instance;
    final saved = p.savedGame;
    final totalWins = Difficulty.values.fold(0, (a, d) => a + p.wins(d));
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
                          Text('Wins $totalWins'),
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
              const OutlinedText('SUDOKU POP', size: 54, color: GameColors.sky),
              const SizedBox(height: 4),
              const Text(
                'Classic number puzzles',
                style: TextStyle(
                  fontSize: 17,
                  fontWeight: FontWeight.w600,
                  color: Colors.white70,
                ),
              ),
              const Spacer(),
              Padding(
                padding: const EdgeInsets.symmetric(horizontal: 28),
                child: GamePanel(
                  child: Column(
                    children: [
                      if (saved != null && !saved.won && !saved.lost) ...[
                        ChunkyButton(
                          label: 'CONTINUE',
                          icon: Icons.play_arrow_rounded,
                          height: 64,
                          fontSize: 26,
                          color: GameColors.sun,
                          trailing: Text(
                            '${saved.difficulty.label} · ${formatTime(saved.seconds)}',
                            style: const TextStyle(fontSize: 14),
                          ),
                          onPressed: () => _open(null),
                        ),
                        const SizedBox(height: 14),
                        const OutlinedText('NEW GAME', size: 20),
                        const SizedBox(height: 10),
                      ],
                      for (final d in Difficulty.values) ...[
                        ChunkyButton(
                          label: d.label,
                          height: 52,
                          fontSize: 22,
                          color: _colors[d],
                          trailing: p.bestTime(d) == null
                              ? null
                              : Text(
                                  'Best ${formatTime(p.bestTime(d)!)}',
                                  style: const TextStyle(fontSize: 14),
                                ),
                          onPressed: () => _open(d),
                        ),
                        if (d != Difficulty.expert) const SizedBox(height: 10),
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

/// A tiny 3×3 board piece, like the game grid.
class _Logo extends StatelessWidget {
  const _Logo();

  @override
  Widget build(BuildContext context) {
    final outline = GameStyle.of(context).outline;
    const digits = ['5', '', '9', '', '2', '', '7', '', '4'];
    return Container(
      width: 132,
      height: 132,
      clipBehavior: Clip.antiAlias,
      decoration: BoxDecoration(
        color: const Color(0xFFFDF8EE),
        borderRadius: BorderRadius.circular(18),
        border: Border.all(color: outline, width: 4),
        boxShadow: [BoxShadow(color: outline, offset: const Offset(0, 7))],
      ),
      child: GridView.count(
        crossAxisCount: 3,
        physics: const NeverScrollableScrollPhysics(),
        padding: EdgeInsets.zero,
        children: [
          for (var i = 0; i < 9; i++)
            Container(
              decoration: BoxDecoration(
                color: i == 4 ? const Color(0xFF9FC1FF) : null,
                border: Border.all(color: const Color(0xFFB9C2D6), width: 0.8),
              ),
              alignment: Alignment.center,
              child: Text(
                digits[i],
                style: TextStyle(
                  fontSize: 30,
                  fontWeight: FontWeight.w700,
                  color: i == 4
                      ? const Color(0xFF2F6FED)
                      : const Color(0xFF1B2440),
                ),
              ),
            ),
        ],
      ),
    );
  }
}
