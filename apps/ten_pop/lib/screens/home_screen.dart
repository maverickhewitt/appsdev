import 'package:mav_ads/mav_ads.dart';
import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';

import '../game/game.dart';
import '../services/progress.dart';
import '../theme.dart';
import '../widgets/help_dialog.dart';
import '../widgets/tile_painter.dart';
import '../widgets/tool_button.dart';
import '../widgets/week_strip.dart';
import 'game_screen.dart';
import 'settings_screen.dart';

class HomeScreen extends StatefulWidget {
  const HomeScreen({super.key});

  @override
  State<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends State<HomeScreen> with WidgetsBindingObserver {
  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    super.dispose();
  }

  /// The date can change while the app is in the background.
  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.resumed) setState(() {});
  }

  Future<void> _open(Widget screen) async {
    await Navigator.of(context)
        .push(MaterialPageRoute<void>(builder: (_) => screen));
    if (mounted) setState(() {});
  }

  @override
  Widget build(BuildContext context) {
    final p = Progress.instance;
    final day = today;
    final streak = p.streakOn(day);
    final resuming = p.savedGame(GameMode.stage) != null;
    final dailyDone = p.dailyDone(day);
    return Scaffold(
      body: GameBackground(
        child: SafeArea(
          child: Column(
            children: [
              Padding(
                padding: const EdgeInsets.fromLTRB(14, 10, 14, 0),
                child: Row(
                  children: [
                    Expanded(
                      child: Align(
                        alignment: Alignment.centerLeft,
                        child: FittedBox(
                          fit: BoxFit.scaleDown,
                          child: HudChip(
                            child: Row(
                              children: [
                                const Icon(
                                  Icons.emoji_events_rounded,
                                  color: GameColors.sun,
                                  size: 22,
                                ),
                                const SizedBox(width: 6),
                                Text('Best ${p.bestScore}'),
                              ],
                            ),
                          ),
                        ),
                      ),
                    ),
                    const SizedBox(width: 8),
                    ToolButton(
                      icon: Icons.question_mark_rounded,
                      size: 46,
                      tooltip: 'How to play',
                      onPressed: () => showHelp(context),
                    ),
                    const SizedBox(width: 8),
                    ToolButton(
                      icon: Icons.settings_rounded,
                      size: 46,
                      tooltip: 'Settings',
                      onPressed: () => _open(const SettingsScreen()),
                    ),
                  ],
                ),
              ),
              Expanded(
                child: LayoutBuilder(
                  builder: (context, box) => SingleChildScrollView(
                    padding: const EdgeInsets.symmetric(horizontal: 24),
                    child: ConstrainedBox(
                      constraints: BoxConstraints(minHeight: box.maxHeight),
                      child: Center(
                        child: ConstrainedBox(
                          constraints: const BoxConstraints(maxWidth: 440),
                          child: Column(
                            mainAxisAlignment: MainAxisAlignment.center,
                            children: [
                              LogoArt(
                                size: (box.maxHeight * .27).clamp(84, 190),
                              ),
                              const SizedBox(height: 6),
                              const FittedBox(
                                fit: BoxFit.scaleDown,
                                child: OutlinedText(
                                  'TEN POP',
                                  size: 56,
                                  color: GameColors.sun,
                                ),
                              ),
                              const Text(
                                'Match pairs. Make ten. Clear the board.',
                                textAlign: TextAlign.center,
                                style: TextStyle(
                                  fontSize: 16,
                                  fontWeight: FontWeight.w700,
                                  color: AppColors.ink,
                                ),
                              ),
                              const SizedBox(height: 16),
                              ChunkyButton(
                                label: resuming
                                    ? 'Continue stage ${p.stage}'
                                    : 'Play stage ${p.stage}',
                                icon: Icons.play_arrow_rounded,
                                height: 62,
                                fontSize: 23,
                                onPressed: () => _open(
                                  const GameScreen(mode: GameMode.stage),
                                ),
                              ),
                              const SizedBox(height: 16),
                              GamePanel(
                                padding: const EdgeInsets.fromLTRB(
                                  14,
                                  12,
                                  14,
                                  14,
                                ),
                                child: Column(
                                  children: [
                                    WeekStrip(day: day),
                                    const SizedBox(height: 8),
                                    Text(
                                      streak > 0
                                          ? 'Daily streak: $streak'
                                          : 'Clear a daily board to start '
                                                'a streak',
                                      textAlign: TextAlign.center,
                                      style: const TextStyle(
                                        fontSize: 15,
                                        fontWeight: FontWeight.w600,
                                        color: Colors.white,
                                      ),
                                    ),
                                    const SizedBox(height: 8),
                                    ChunkyButton(
                                      label: dailyDone
                                          ? 'Daily board cleared'
                                          : 'Daily board',
                                      icon: dailyDone
                                          ? Icons.check_circle_rounded
                                          : Icons.calendar_month_rounded,
                                      color: GameColors.sun,
                                      height: 52,
                                      fontSize: 20,
                                      onPressed: () => _open(
                                        const GameScreen(mode: GameMode.daily),
                                      ),
                                    ),
                                  ],
                                ),
                              ),
                              const SizedBox(height: 12),
                            ],
                          ),
                        ),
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
