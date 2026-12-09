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
    if (mounted) setState(() {}); // refresh level number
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
              const _Logo(),
              const SizedBox(height: 12),
              Text(
                'Tap the arrows. Clear the board.',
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

class _Logo extends StatelessWidget {
  const _Logo();

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            for (final (i, icon) in [
              Icons.arrow_upward_rounded,
              Icons.arrow_forward_rounded,
              Icons.arrow_downward_rounded,
              Icons.arrow_back_rounded,
            ].indexed)
              Icon(icon, size: 44, color: arrowPalette[(i * 2 + 1) % 8]),
          ],
        ),
        const SizedBox(height: 8),
        const Text(
          'ARROW EXIT',
          style: TextStyle(
            fontSize: 44,
            fontWeight: FontWeight.w900,
            letterSpacing: 3,
          ),
        ),
      ],
    );
  }
}
