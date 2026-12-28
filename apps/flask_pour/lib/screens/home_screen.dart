import 'package:mav_ads/mav_ads.dart';
import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';

import '../game/levels.dart';
import '../services/progress.dart';
import '../theme.dart';
import '../widgets/flask_paint.dart';
import 'game_screen.dart';
import 'help_screen.dart';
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

  @override
  Widget build(BuildContext context) {
    final p = Progress.instance;
    final level = p.unlocked;
    final started = p.savedGame(level) != null;
    return Scaffold(
      body: LabBackground(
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
                                  Icons.star_rounded,
                                  color: GameColors.sun,
                                  size: 24,
                                ),
                                const SizedBox(width: 6),
                                Text('${p.totalStars}'),
                              ],
                            ),
                          ),
                        ),
                      ),
                    ),
                    ChunkyIconButton(
                      icon: Icons.question_mark_rounded,
                      tooltip: 'How to play',
                      onPressed: () => _open(const HelpScreen()),
                    ),
                    const SizedBox(width: 10),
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
                  padding: const EdgeInsets.fromLTRB(20, 12, 20, 12),
                  child: FittedBox(
                    fit: BoxFit.scaleDown,
                    child: Column(
                      children: [
                        const OutlinedText('FLASK', size: 66),
                        const OutlinedText(
                          'POUR',
                          size: 66,
                          color: GameColors.sun,
                        ),
                        const SizedBox(height: 10),
                        FlaskArt(
                          flaskWidth: 44,
                          symbols: p.patterns,
                          flasks: const [
                            [2, 1, 6, 3],
                            [8, 8, 8, 8],
                            [5, 4, 7],
                            [1, 1, 1, 1],
                          ],
                        ),
                        const SizedBox(height: 10),
                        const Text(
                          'Sort the colors, cork the flasks',
                          style: TextStyle(
                            fontSize: 17,
                            fontWeight: FontWeight.w600,
                            color: ink,
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
              ),
              Padding(
                padding: const EdgeInsets.fromLTRB(28, 0, 28, 16),
                child: GamePanel(
                  padding: const EdgeInsets.all(16),
                  child: Column(
                    children: [
                      ChunkyButton(
                        label: 'LEVEL $level',
                        icon: Icons.play_arrow_rounded,
                        height: 66,
                        fontSize: 28,
                        onPressed: () => _open(GameScreen(level: level)),
                      ),
                      const SizedBox(height: 8),
                      FittedBox(
                        fit: BoxFit.scaleDown,
                        child: Text(
                          [
                            if (started) 'In progress' else 'New',
                            '${levelFor(level).colors} colors',
                            if (isMystery(level)) 'Mystery',
                          ].join('  ·  '),
                          style: const TextStyle(
                            fontSize: 16,
                            fontWeight: FontWeight.w600,
                          ),
                        ),
                      ),
                      const SizedBox(height: 10),
                      ChunkyButton(
                        label: 'All levels',
                        icon: Icons.grid_view_rounded,
                        height: 50,
                        fontSize: 20,
                        color: GameColors.sky,
                        onPressed: () => _open(const LevelsScreen()),
                      ),
                    ],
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
