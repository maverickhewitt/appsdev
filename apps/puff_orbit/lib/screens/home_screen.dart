import 'package:mav_ads/mav_ads.dart';
import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';

import '../game/art.dart';
import '../services/progress.dart';
import 'game_screen.dart';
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

  @override
  Widget build(BuildContext context) {
    final progress = Progress.instance;
    return Scaffold(
      body: GameBackground(
        child: SafeArea(
          child: Column(
            children: [
              Padding(
                padding: const EdgeInsets.all(16),
                child: Row(
                  children: [
                    HudChip(child: Text('Level ${progress.level}')),
                    const Spacer(),
                    ChunkyIconButton(
                      icon: Icons.settings_rounded,
                      tooltip: 'Settings',
                      onPressed: () => _open(const SettingsScreen()),
                    ),
                  ],
                ),
              ),
              Expanded(
                child: Padding(
                  padding: const EdgeInsets.symmetric(horizontal: 20),
                  child: FittedBox(
                    fit: BoxFit.scaleDown,
                    child: SizedBox(
                      width: 320,
                      child: Column(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          const CustomPaint(
                            size: Size(300, 210),
                            painter: OrbitArt(),
                          ),
                          const OutlinedText(
                            'PUFF ORBIT',
                            size: 51,
                            color: GameColors.sun,
                          ),
                          const SizedBox(height: 14),
                          const Text(
                            'Spin four. Match the pattern!',
                            style: TextStyle(
                              fontSize: 20,
                              fontWeight: FontWeight.w600,
                            ),
                          ),
                          const SizedBox(height: 46),
                          ChunkyButton(
                            label: 'PLAY',
                            icon: Icons.play_arrow_rounded,
                            height: 72,
                            fontSize: 32,
                            color: GameColors.mint,
                            onPressed: () => _open(const GameScreen()),
                          ),
                          const SizedBox(height: 64),
                        ],
                      ),
                    ),
                  ),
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
