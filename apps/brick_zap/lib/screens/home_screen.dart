import 'package:mav_ads/mav_ads.dart';
import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';

import '../game/stage_data.dart';
import '../services/progress.dart';
import '../theme.dart';
import '../widgets/help_dialog.dart';
import '../widgets/piece_icons.dart';
import '../widgets/tool_button.dart';
import 'game_screen.dart';
import 'settings_screen.dart';
import 'skins_screen.dart';
import 'stages_screen.dart';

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
    final p = Progress.instance;
    final run = p.classicRun;
    final resume = run != null && run.score > 0;
    final cleared = [
      for (var n = 1; n <= stages.length; n++)
        if (p.starsOf(n) > 0) n,
    ].length;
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
                          child: GemChip(p.gems),
                        ),
                      ),
                    ),
                    const SizedBox(width: 8),
                    ToolButton(
                      icon: Icons.question_mark_rounded,
                      tooltip: 'How to play',
                      color: Neon.iris,
                      size: 48,
                      onPressed: () => showHelp(context),
                    ),
                    const SizedBox(width: 10),
                    ToolButton(
                      icon: Icons.settings_rounded,
                      tooltip: 'Settings',
                      color: Neon.iris,
                      size: 48,
                      onPressed: () => _open(const SettingsScreen()),
                    ),
                  ],
                ),
              ),
              const Expanded(
                flex: 5,
                child: Padding(
                  padding: EdgeInsets.symmetric(vertical: 14),
                  child: Center(
                    child: SizedBox(
                      height: 190,
                      child: FittedBox(child: ZapEmblem()),
                    ),
                  ),
                ),
              ),
              const Padding(
                padding: EdgeInsets.symmetric(horizontal: 20),
                child: FittedBox(
                  fit: BoxFit.scaleDown,
                  child: OutlinedText(
                    'BRICK ZAP',
                    size: 56,
                    color: Color(0xFFBEF264),
                  ),
                ),
              ),
              const SizedBox(height: 4),
              Padding(
                padding: const EdgeInsets.symmetric(horizontal: 20),
                child: FittedBox(
                  fit: BoxFit.scaleDown,
                  child: Text(
                    p.best > 0
                        ? 'Classic best: ${p.best}'
                        : 'Aim, bounce, break them all!',
                    style: const TextStyle(
                      fontSize: 17,
                      fontWeight: FontWeight.w600,
                      color: Colors.white,
                    ),
                  ),
                ),
              ),
              const SizedBox(height: 14),
              Padding(
                padding: const EdgeInsets.symmetric(horizontal: 28),
                child: GamePanel(
                  padding: const EdgeInsets.all(16),
                  child: Column(
                    children: [
                      ChunkyButton(
                        label: resume ? 'CONTINUE  ${run.score}' : 'CLASSIC',
                        icon: Icons.play_arrow_rounded,
                        height: 62,
                        fontSize: 26,
                        onPressed: () => _open(const GameScreen()),
                      ),
                      const SizedBox(height: 10),
                      ChunkyButton(
                        label: 'STAGES  $cleared/${stages.length}',
                        icon: Icons.star_rounded,
                        height: 50,
                        fontSize: 20,
                        color: GameColors.sun,
                        onPressed: () => _open(const StagesScreen()),
                      ),
                      const SizedBox(height: 10),
                      ChunkyButton(
                        label: 'BALL SKINS',
                        icon: Icons.palette_rounded,
                        height: 50,
                        fontSize: 20,
                        color: Neon.iris,
                        onPressed: () => _open(const SkinsScreen()),
                      ),
                    ],
                  ),
                ),
              ),
              const Flexible(child: SizedBox(height: 40)),
              const SizedBox(height: 10),
              const MavBannerAd(),
            ],
          ),
        ),
      ),
    );
  }
}
