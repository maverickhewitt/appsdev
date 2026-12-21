import 'package:mav_ads/mav_ads.dart';
import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';

import '../services/progress.dart';
import '../theme.dart';
import 'game_screen.dart';
import 'settings_screen.dart';

class HomeScreen extends StatefulWidget {
  const HomeScreen({super.key});

  @override
  State<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends State<HomeScreen> {
  Future<void> _play(int size) async {
    await Navigator.of(context).push(
      MaterialPageRoute<void>(builder: (_) => GameScreen(boardSize: size)),
    );
    if (mounted) setState(() {});
  }

  @override
  Widget build(BuildContext context) {
    final p = Progress.instance;
    final best4 = p.bestScore(4);
    return Scaffold(
      body: GameBackground(
        child: SafeArea(
          child: Column(
            children: [
              Padding(
                padding: const EdgeInsets.fromLTRB(16, 12, 16, 0),
                child: Row(
                  children: [
                    Expanded(
                      child: Align(
                        alignment: Alignment.centerLeft,
                        child: FittedBox(
                          fit: BoxFit.scaleDown,
                          child: HudChip(
                            child: Row(
                              mainAxisSize: MainAxisSize.min,
                              children: [
                                const Icon(
                                  Icons.emoji_events_rounded,
                                  color: GameColors.sun,
                                  size: 22,
                                ),
                                const SizedBox(width: 6),
                                Text('Best $best4'),
                              ],
                            ),
                          ),
                        ),
                      ),
                    ),
                    const SizedBox(width: 8),
                    HudChip(
                      color: tileColorFor(p.bestTile),
                      child: Text(
                        'Max ${p.bestTile}',
                        style: TextStyle(
                          fontSize: 16,
                          color: GameStyle.of(context).outline,
                        ),
                      ),
                    ),
                    const SizedBox(width: 8),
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
              const _TileLogo(),
              const SizedBox(height: 12),
              const Padding(
                padding: EdgeInsets.symmetric(horizontal: 20),
                child: FittedBox(
                  fit: BoxFit.scaleDown,
                  child: OutlinedText(
                    'MERGE POP',
                    size: 58,
                    color: GameColors.sun,
                  ),
                ),
              ),
              const SizedBox(height: 4),
              const Text(
                'Swipe to merge & reach 2048!',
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
                  padding: const EdgeInsets.all(18),
                  child: Column(
                    children: [
                      ChunkyButton(
                        label: 'PLAY 4×4',
                        icon: Icons.play_arrow_rounded,
                        height: 70,
                        fontSize: 30,
                        color: GameColors.lime,
                        onPressed: () => _play(4),
                      ),
                      const SizedBox(height: 12),
                      ChunkyButton(
                        label: '5×5 BIG BOARD',
                        icon: Icons.grid_view_rounded,
                        height: 54,
                        fontSize: 20,
                        color: GameColors.sky,
                        onPressed: () => _play(5),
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

/// 2x2 mini rainbow tile emblem matching the board art.
class _TileLogo extends StatelessWidget {
  const _TileLogo();

  @override
  Widget build(BuildContext context) {
    final s = GameStyle.of(context);
    Widget tile(int v) => Container(
      width: 56,
      height: 56,
      alignment: Alignment.center,
      decoration: BoxDecoration(
        color: tileColorFor(v),
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: s.outline, width: 3.5),
        boxShadow: [BoxShadow(color: s.outline, offset: const Offset(0, 4))],
      ),
      child: FittedBox(
        fit: BoxFit.scaleDown,
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 4),
          child: Text(
            '$v',
            style: TextStyle(
              fontFamily: gameFont,
              fontWeight: FontWeight.w700,
              fontSize: v >= 1000 ? 18 : 24,
              color: s.outline,
            ),
          ),
        ),
      ),
    );

    return GamePanel(
      padding: const EdgeInsets.all(10),
      radius: 24,
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          Row(
            mainAxisSize: MainAxisSize.min,
            children: [tile(16), const SizedBox(width: 8), tile(64)],
          ),
          const SizedBox(height: 8),
          Row(
            mainAxisSize: MainAxisSize.min,
            children: [tile(256), const SizedBox(width: 8), tile(2048)],
          ),
        ],
      ),
    );
  }
}
