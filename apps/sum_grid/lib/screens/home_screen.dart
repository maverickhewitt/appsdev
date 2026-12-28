import 'package:mav_ads/mav_ads.dart';
import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';

import '../game/daily.dart';
import '../game/generator.dart';
import '../services/progress.dart';
import '../theme.dart';
import '../widgets/equation_art.dart';
import '../widgets/notebook.dart';
import 'calendar_screen.dart';
import 'game_screen.dart';
import 'how_to_screen.dart';
import 'settings_screen.dart';

class HomeScreen extends StatefulWidget {
  const HomeScreen({super.key});

  @override
  State<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends State<HomeScreen> with WidgetsBindingObserver {
  bool _opening = false;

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

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    // A new day may have started.
    if (state == AppLifecycleState.resumed) setState(() {});
  }

  /// Opens [page]; the first game ever shows the rules before it.
  Future<void> _open(Widget page, {bool game = false}) async {
    if (_opening) return;
    _opening = true;
    final nav = Navigator.of(context);
    if (game && !Progress.instance.seenHelp) {
      Progress.instance.seenHelp = true;
      await nav.push(
        MaterialPageRoute<void>(builder: (_) => const HowToScreen()),
      );
    }
    if (mounted) {
      await nav.push(MaterialPageRoute<void>(builder: (_) => page));
    }
    _opening = false;
    if (mounted) setState(() {});
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    body: Notebook(
      child: SafeArea(
        child: Column(
          children: [
            Padding(
              padding: const EdgeInsets.fromLTRB(16, 10, 16, 0),
              child: _topBar(),
            ),
            Expanded(
              child: LayoutBuilder(
                builder: (context, box) {
                  final roomy = box.maxHeight > 560;
                  return Padding(
                    padding: const EdgeInsets.symmetric(horizontal: 28),
                    child: Column(
                      children: [
                        Expanded(
                          child: Center(
                            child: ConstrainedBox(
                              constraints: const BoxConstraints(maxHeight: 320),
                              child: FittedBox(
                                child: Padding(
                                  padding: const EdgeInsets.all(10),
                                  child: Column(
                                    children: [
                                      SizedBox(
                                        width: 150,
                                        child: EquationArt.logo(),
                                      ),
                                      const SizedBox(height: 10),
                                      const OutlinedText(
                                        'SUM GRID',
                                        size: 52,
                                        color: Pal.tile,
                                      ),
                                    ],
                                  ),
                                ),
                              ),
                            ),
                          ),
                        ),
                        _dailyButton(roomy ? 62 : 48),
                        SizedBox(height: roomy ? 16 : 7),
                        for (final d in Difficulty.values) ...[
                          _difficultyButton(d, roomy ? 56 : 42),
                          SizedBox(height: roomy ? 11 : 5),
                        ],
                        SizedBox(height: roomy ? 14 : 2),
                      ],
                    ),
                  );
                },
              ),
            ),
            const MavBannerAd(),
          ],
        ),
      ),
    ),
  );

  Widget _topBar() {
    final streak = Progress.instance.streak;
    return Row(
      children: [
        Expanded(
          child: Align(
            alignment: Alignment.centerLeft,
            child: FittedBox(
              fit: BoxFit.scaleDown,
              child: GestureDetector(
                onTap: () => _open(const CalendarScreen()),
                child: HudChip(
                  child: Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      const Icon(
                        Icons.local_fire_department_rounded,
                        color: Pal.tile,
                        size: 24,
                      ),
                      const SizedBox(width: 6),
                      Text(streak == 1 ? '1 day' : '$streak days'),
                    ],
                  ),
                ),
              ),
            ),
          ),
        ),
        const SizedBox(width: 8),
        ChunkyIconButton(
          icon: Icons.question_mark_rounded,
          size: 46,
          tooltip: 'How to play',
          onPressed: () => _open(const HowToScreen()),
        ),
        const SizedBox(width: 8),
        ChunkyIconButton(
          icon: Icons.settings_rounded,
          size: 46,
          tooltip: 'Settings',
          onPressed: () => _open(const SettingsScreen()),
        ),
      ],
    );
  }

  Widget _dailyButton(double height) {
    final today = dayOf(clock());
    final p = Progress.instance;
    final done = p.dailyDone(today);
    return Row(
      children: [
        Expanded(
          child: ChunkyButton(
            label: done ? 'DAILY DONE' : 'DAILY',
            icon: done ? Icons.check_circle_rounded : Icons.today_rounded,
            height: height,
            fontSize: 22,
            onPressed: done
                ? () => _open(const CalendarScreen())
                : () => _open(GameScreen.daily(today), game: true),
            trailing: done
                ? null
                : _note(
                    p.hasSession(Progress.dailySlot(today))
                        ? 'Continue'
                        : dailyDifficulty(today).label,
                  ),
          ),
        ),
        const SizedBox(width: 10),
        ChunkyIconButton(
          icon: Icons.calendar_month_rounded,
          size: height + 2,
          tooltip: 'Streak calendar',
          onPressed: () => _open(const CalendarScreen()),
        ),
      ],
    );
  }

  Widget _note(String text) => Text(
    text,
    textScaler: MediaQuery.textScalerOf(context).clamp(maxScaleFactor: 1.15),
    style: const TextStyle(
      fontSize: 15,
      fontWeight: FontWeight.w600,
      color: Pal.dark,
    ),
  );

  Widget _difficultyButton(Difficulty d, double height) {
    final p = Progress.instance;
    final resume = p.hasSession(Progress.endlessSlot(d));
    return ChunkyButton(
      label: d.label.toUpperCase(),
      icon: resume ? Icons.play_circle_rounded : Icons.play_arrow_rounded,
      height: height,
      fontSize: 21,
      radius: 20,
      color: difficultyColor(d),
      trailing: _note(resume ? 'Continue' : 'No. ${p.number(d)}'),
      onPressed: () => _open(GameScreen.endless(d), game: true),
    );
  }
}
