import 'package:mav_ads/mav_ads.dart';
import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';

import '../game/packs.dart';
import '../game/slide_game.dart';
import '../services/progress.dart';
import '../theme.dart';
import '../widgets/tool_button.dart';
import '../widgets/warehouse_background.dart';
import '../widgets/yard_preview.dart';
import 'game_screen.dart';
import 'help.dart';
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
    final (pack, index) = p.nextUp;
    final level = pack.levels[index];
    final game = SlideGame.restore(level, p.savedGame(pack, index));
    final started = game.moves > 0;
    return Scaffold(
      body: WarehouseBackground(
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
                          child: HudChip(child: StarCount(p.totalStars)),
                        ),
                      ),
                    ),
                    const SizedBox(width: 8),
                    ToolButton(
                      icon: Icons.question_mark_rounded,
                      tooltip: 'How to play',
                      onPressed: () => showHelp(context),
                    ),
                    const SizedBox(width: 8),
                    ToolButton(
                      icon: Icons.settings_rounded,
                      tooltip: 'Settings',
                      onPressed: () => _open(const SettingsScreen()),
                    ),
                  ],
                ),
              ),
              const Spacer(),
              const Padding(
                padding: EdgeInsets.symmetric(horizontal: 20),
                child: FittedBox(
                  fit: BoxFit.scaleDown,
                  child: OutlinedText(
                    'CRATE SLIDE',
                    size: 54,
                    color: YardColors.gold,
                  ),
                ),
              ),
              const SizedBox(height: 10),
              // The yard the Play button opens, just as it was left.
              Expanded(
                flex: 14,
                child: Padding(
                  padding: const EdgeInsets.symmetric(horizontal: 24),
                  child: Center(
                    child: ConstrainedBox(
                      constraints: const BoxConstraints(maxWidth: 380),
                      child: GestureDetector(
                        onTap: () =>
                            _open(GameScreen(pack: pack, index: index)),
                        child: YardPreview(
                          level: level,
                          positions: game.positions,
                          seed: yardSeed(pack, index),
                        ),
                      ),
                    ),
                  ),
                ),
              ),
              const Spacer(),
              Padding(
                padding: const EdgeInsets.symmetric(horizontal: 28),
                child: ConstrainedBox(
                  constraints: const BoxConstraints(maxWidth: 420),
                  child: Column(
                    children: [
                      Text(
                        '${pack.name} ${index + 1}  ·  Par ${level.par}',
                        textAlign: TextAlign.center,
                        style: const TextStyle(
                          fontSize: 18,
                          fontWeight: FontWeight.w700,
                          color: YardColors.ink,
                        ),
                      ),
                      const SizedBox(height: 6),
                      ChunkyButton(
                        label: started ? 'CONTINUE' : 'PLAY',
                        icon: Icons.play_arrow_rounded,
                        height: 64,
                        fontSize: 28,
                        onPressed: () =>
                            _open(GameScreen(pack: pack, index: index)),
                      ),
                      const SizedBox(height: 8),
                      ChunkyButton(
                        label: 'ALL LEVELS',
                        icon: Icons.grid_view_rounded,
                        height: 50,
                        fontSize: 20,
                        color: const Color(0xFF5EEAD4),
                        onPressed: () => _open(LevelsScreen(pack: pack)),
                      ),
                    ],
                  ),
                ),
              ),
              const SizedBox(height: 14),
              const MavBannerAd(),
            ],
          ),
        ),
      ),
    );
  }
}

/// "12 / 840" with a star.
class StarCount extends StatelessWidget {
  const StarCount(this.stars, {super.key});
  final int stars;

  @override
  Widget build(BuildContext context) {
    final all = packs.fold(0, (sum, p) => sum + p.levels.length * 3);
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        const Icon(Icons.star_rounded, color: GameColors.sun, size: 24),
        const SizedBox(width: 6),
        Text('$stars / $all'),
      ],
    );
  }
}
