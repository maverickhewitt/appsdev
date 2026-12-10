import 'package:mav_ads/mav_ads.dart';
import 'package:material_ui/material_ui.dart';

import '../game/board_view.dart';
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
              Align(
                alignment: Alignment.topRight,
                child: IconButton(
                  icon: const Icon(Icons.settings_rounded, size: 30),
                  onPressed: () => Navigator.of(context).push(
                    MaterialPageRoute<void>(
                      builder: (_) => const SettingsScreen(),
                    ),
                  ),
                ),
              ),
              const Spacer(),
              Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  for (final c in [0, 2, 3, 1, 4])
                    Container(
                      width: 34,
                      height: 34,
                      margin: const EdgeInsets.all(4),
                      decoration: BoxDecoration(
                        shape: BoxShape.circle,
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
              const SizedBox(height: 12),
              const Text(
                'SORTIFY',
                style: TextStyle(
                  fontSize: 48,
                  fontWeight: FontWeight.w900,
                  letterSpacing: 4,
                ),
              ),
              Text(
                'Sort the balls. Relax your mind.',
                style: TextStyle(color: Colors.white.withValues(alpha: 0.7)),
              ),
              const Spacer(),
              FilledButton.icon(
                onPressed: _play,
                icon: const Icon(Icons.play_arrow_rounded, size: 32),
                label: Text('Level $level'),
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
