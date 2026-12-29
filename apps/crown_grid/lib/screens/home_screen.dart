import 'package:mav_ads/mav_ads.dart';
import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';

import '../game/boards.dart';
import '../game/puzzle.dart';
import '../services/feedback.dart';
import '../services/progress.dart';
import '../theme.dart';
import '../widgets/board_painter.dart';
import '../widgets/board_view.dart';
import '../widgets/pieces.dart';
import 'boards_screen.dart';
import 'daily_screen.dart';
import 'game_screen.dart';
import 'help_screen.dart';
import 'settings_screen.dart';

class HomeScreen extends StatefulWidget {
  const HomeScreen({super.key});

  @override
  State<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends State<HomeScreen> {
  int _size = Progress.instance.lastSize;

  Future<void> _open(Widget screen) async {
    await Navigator.of(context)
        .push(MaterialPageRoute<void>(builder: (_) => screen));
    if (mounted) setState(() {});
  }

  void _pick(int step) {
    Fx.play(Sfx.tap);
    setState(() => _size = (_size - 5 + step) % 5 + 5);
    Progress.instance.lastSize = _size;
  }

  void _play() {
    final next = Progress.instance.nextBoard(_size);
    _open(
      next == null
          ? BoardsScreen(size: _size)
          : GameScreen.board(size: _size, index: next),
    );
  }

  @override
  Widget build(BuildContext context) {
    final p = Progress.instance;
    final best = p.bestTime(_size);
    final next = p.nextBoard(_size);
    final resume = next != null && p.hasGame(Progress.boardKey(_size, next));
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
                                const CrownIcon(size: 24),
                                const SizedBox(width: 7),
                                Text('${p.totalSolved} solved'),
                              ],
                            ),
                          ),
                        ),
                      ),
                    ),
                    const SizedBox(width: 8),
                    ChunkyIconButton(
                      icon: Icons.question_mark_rounded,
                      tooltip: 'How to play',
                      size: 46,
                      onPressed: () => _open(const HelpScreen()),
                    ),
                    const SizedBox(width: 8),
                    ChunkyIconButton(
                      icon: Icons.settings_rounded,
                      tooltip: 'Settings',
                      size: 46,
                      onPressed: () => _open(const SettingsScreen()),
                    ),
                  ],
                ),
              ),
              const Expanded(
                child: Padding(
                  padding: EdgeInsets.fromLTRB(28, 10, 28, 14),
                  child: FittedBox(child: HomeLogo()),
                ),
              ),
              Padding(
                padding: const EdgeInsets.symmetric(horizontal: 24),
                child: ChunkyButton(
                  label: 'DAILY CROWN',
                  icon: Icons.calendar_month_rounded,
                  color: GameColors.lilac,
                  height: 54,
                  fontSize: 21,
                  trailing: p.dailyDone
                      ? Icon(
                          Icons.check_circle_rounded,
                          color: appStyle.outline,
                          size: 24,
                        )
                      : null,
                  onPressed: () => _open(const DailyScreen()),
                ),
              ),
              const SizedBox(height: 14),
              Padding(
                padding: const EdgeInsets.symmetric(horizontal: 24),
                child: GamePanel(
                  padding: const EdgeInsets.fromLTRB(14, 14, 14, 12),
                  child: Column(
                    children: [
                      Row(
                        children: [
                          ChunkyIconButton(
                            icon: Icons.chevron_left_rounded,
                            tooltip: 'Smaller board',
                            color: GameColors.lilac,
                            size: 46,
                            onPressed: () => _pick(-1),
                          ),
                          const SizedBox(width: 8),
                          Expanded(
                            child: SizedBox(
                              height: 56,
                              child: FittedBox(
                                fit: BoxFit.scaleDown,
                                child: Column(
                                  children: [
                                    OutlinedText(
                                      '$_size×$_size',
                                      size: 30,
                                      color: GameColors.sun,
                                    ),
                                    const SizedBox(height: 3),
                                    Text(
                                      '${p.solvedCount(_size)} of '
                                      '${boardPacks[_size]!.length} solved'
                                      '${best == null ? '' : '  ·  best '
                                                '${formatTime(best)}'}',
                                      style: const TextStyle(
                                        fontSize: 15,
                                        fontWeight: FontWeight.w600,
                                      ),
                                    ),
                                  ],
                                ),
                              ),
                            ),
                          ),
                          const SizedBox(width: 8),
                          ChunkyIconButton(
                            icon: Icons.chevron_right_rounded,
                            tooltip: 'Bigger board',
                            color: GameColors.lilac,
                            size: 46,
                            onPressed: () => _pick(1),
                          ),
                        ],
                      ),
                      const SizedBox(height: 10),
                      Row(
                        children: [
                          Expanded(
                            child: ChunkyButton(
                              label: resume ? 'CONTINUE' : 'PLAY',
                              icon: Icons.play_arrow_rounded,
                              height: 60,
                              fontSize: resume ? 23 : 28,
                              onPressed: _play,
                            ),
                          ),
                          const SizedBox(width: 10),
                          ChunkyIconButton(
                            icon: Icons.apps_rounded,
                            tooltip: 'All boards',
                            color: GameColors.sky,
                            size: 60,
                            onPressed: () => _open(BoardsScreen(size: _size)),
                          ),
                        ],
                      ),
                    ],
                  ),
                ),
              ),
              const SizedBox(height: 18),
              const MavBannerAd(),
            ],
          ),
        ),
      ),
    );
  }
}

/// A small solved board above the app name.
class HomeLogo extends StatelessWidget {
  const HomeLogo({super.key});

  static final _puzzle = CrownPuzzle.parse(boardPacks[5]!.last);

  /// The logo board, solved.
  static final scene = BoardScene(
    size: 5,
    regions: _puzzle.regions,
    marks: marksFrom(
      [for (var i = 0; i < 25; i++) _puzzle.isCrown(i) ? 'o' : '.'].join(),
    ),
  );

  @override
  Widget build(BuildContext context) => Column(
    children: [
      SizedBox(width: 210, child: StillBoard(scene)),
      const SizedBox(height: 14),
      const OutlinedText('CROWN GRID', size: 50, color: GameColors.sun),
    ],
  );
}
