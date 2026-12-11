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
  Future<void> _play() async {
    await Navigator.of(context)
        .push(MaterialPageRoute<void>(builder: (_) => const GameScreen()));
    if (mounted) setState(() {});
  }

  @override
  Widget build(BuildContext context) {
    final level = Progress.instance.level;
    final outline = GameStyle.of(context).outline;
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
              Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  for (final c in [0, 2, 3, 1, 4])
                    Container(
                      width: 40,
                      height: 40,
                      margin: const EdgeInsets.all(3),
                      decoration: BoxDecoration(
                        shape: BoxShape.circle,
                        border: Border.all(color: outline, width: 3),
                        boxShadow: [
                          BoxShadow(color: outline, offset: const Offset(0, 4)),
                        ],
                        gradient: RadialGradient(
                          center: const Alignment(-0.35, -0.4),
                          colors: [
                            Color.lerp(ballColors[c], Colors.white, 0.45)!,
                            ballColors[c],
                          ],
                        ),
                      ),
                    ),
                ],
              ),
              const SizedBox(height: 10),
              const OutlinedText('SORTIFY', size: 66, color: GameColors.mint),
              const SizedBox(height: 6),
              const Text(
                'Sort the balls. Relax your mind!',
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
