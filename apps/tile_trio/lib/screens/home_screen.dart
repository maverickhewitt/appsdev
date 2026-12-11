import 'package:mav_ads/mav_ads.dart';
import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';

import '../game/tile_art.dart';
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
              const SizedBox(height: 14),
              const OutlinedText('TILE TRIO', size: 62, color: GameColors.sun),
              const SizedBox(height: 6),
              const Text(
                'Match 3 tiles. Clear the board!',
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
                      const SizedBox(height: 16),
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

/// Three matching tiles, drawn like the game pieces.
class _Logo extends StatelessWidget {
  const _Logo();

  @override
  Widget build(BuildContext context) {
    final outline = GameStyle.of(context).outline;
    final (icon, color) = tileArt[0];
    Widget tile(double angle, double dy) => Transform.translate(
      offset: Offset(0, dy),
      child: Transform.rotate(
        angle: angle,
        child: Container(
          width: 78,
          height: 84,
          margin: const EdgeInsets.symmetric(horizontal: 3),
          decoration: BoxDecoration(
            color: const Color(0xFFC9A46B),
            borderRadius: BorderRadius.circular(16),
            border: Border.all(color: outline, width: 3.5),
          ),
          child: Container(
            margin: const EdgeInsets.only(bottom: 8),
            decoration: BoxDecoration(
              color: const Color(0xFFFFF6E3),
              borderRadius: BorderRadius.circular(13),
            ),
            child: Icon(icon, color: color, size: 48),
          ),
        ),
      ),
    );
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [tile(-0.15, 8), tile(0, 0), tile(0.15, 8)],
    );
  }
}
