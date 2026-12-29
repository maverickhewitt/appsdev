import 'dart:math' as math;

import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';

import '../game/level.dart';
import '../game/levels.dart';
import '../services/progress.dart';
import '../theme.dart';
import '../widgets/tool_button.dart';
import 'game_screen.dart';

/// All levels, in groups of 20 with a name and color each.
class LevelsScreen extends StatefulWidget {
  const LevelsScreen({super.key});

  @override
  State<LevelsScreen> createState() => _LevelsScreenState();
}

const worldSize = 20;
const _worlds = [
  'Berry Beach',
  'Lagoon Reef',
  'Sunny Pier',
  'Palm Cay',
  'Violet Bay',
  'Mango Harbor',
  'Pearl Cove',
  'Rainbow Falls',
];

class _LevelsScreenState extends State<LevelsScreen> {
  static const _columns = 5;
  static const _side = 16.0;
  static const _gap = 10.0;
  static const _header = 58.0;

  ScrollController? _scroll;

  @override
  void dispose() {
    _scroll?.dispose();
    super.dispose();
  }

  Future<void> _open(int level) async {
    await Navigator.of(
      context,
    ).push(MaterialPageRoute<void>(builder: (_) => GameScreen(level: level)));
    if (mounted) setState(() {});
  }

  /// Opens the list at the row of the current level.
  ScrollController _startAt(double cell) {
    final level = Progress.instance.currentLevel;
    final rows = level ~/ _columns;
    final offset =
        (level ~/ worldSize + 1) * _header + rows * (cell + _gap) - cell * 2;
    return ScrollController(initialScrollOffset: math.max(0, offset));
  }

  @override
  Widget build(BuildContext context) {
    final p = Progress.instance;
    return Scaffold(
      body: GameBackground(
        child: SafeArea(
          child: Column(
            children: [
              Padding(
                padding: const EdgeInsets.fromLTRB(14, 10, 14, 8),
                child: Row(
                  children: [
                    ToolButton(
                      icon: Icons.arrow_back_rounded,
                      tooltip: 'Back',
                      onPressed: () => Navigator.of(context).pop(),
                    ),
                    const SizedBox(width: 12),
                    const Expanded(
                      child: FittedBox(
                        alignment: Alignment.centerLeft,
                        fit: BoxFit.scaleDown,
                        child: OutlinedText('LEVELS', size: 32),
                      ),
                    ),
                    HudChip(
                      child: Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          const Icon(
                            Icons.star_rounded,
                            color: GameColors.sun,
                            size: 24,
                          ),
                          const SizedBox(width: 4),
                          Text('${p.totalStars}'),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
              Expanded(
                child: LayoutBuilder(
                  builder: (context, box) {
                    final cell =
                        (box.maxWidth - 2 * _side - (_columns - 1) * _gap) /
                        _columns;
                    return CustomScrollView(
                      controller: _scroll ??= _startAt(cell),
                      slivers: [
                        for (var w = 0; w * worldSize < levels.length; w++) ...[
                          SliverToBoxAdapter(
                            child: SizedBox(
                              height: _header,
                              child: Center(
                                child: FittedBox(
                                  child: OutlinedText(
                                    _worlds[w % _worlds.length],
                                    size: 24,
                                    color: GameColors.sun,
                                  ),
                                ),
                              ),
                            ),
                          ),
                          SliverPadding(
                            padding: const EdgeInsets.fromLTRB(
                              _side,
                              0,
                              _side,
                              _gap,
                            ),
                            sliver: SliverGrid.builder(
                              itemCount: math.min(
                                worldSize,
                                levels.length - w * worldSize,
                              ),
                              gridDelegate:
                                  const SliverGridDelegateWithFixedCrossAxisCount(
                                    crossAxisCount: _columns,
                                    mainAxisSpacing: _gap,
                                    crossAxisSpacing: _gap,
                                  ),
                              itemBuilder: (_, i) {
                                final level = w * worldSize + i;
                                return _LevelTile(
                                  level: level,
                                  color: bubbleColors[w % bubbleColors.length],
                                  onTap: p.isUnlocked(level)
                                      ? () => _open(level)
                                      : null,
                                );
                              },
                            ),
                          ),
                        ],
                      ],
                    );
                  },
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _LevelTile extends StatelessWidget {
  const _LevelTile({
    required this.level,
    required this.color,
    required this.onTap,
  });

  final int level;
  final Color color;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    final stars = Progress.instance.starsOf(level);
    final open = onTap != null;
    final isCurrent = open && stars == 0;
    final isStarLevel = levels[level].goal == Goal.stars;
    final face = !open
        ? const Color(0xFFC79DB8)
        : isCurrent
        ? const Color(0xFFFFE27A)
        : Color.lerp(color, Colors.white, 0.3)!;
    return Semantics(
      button: true,
      enabled: open,
      excludeSemantics: true,
      label: open
          ? 'Level ${level + 1}, $stars of 3 stars'
          : 'Level ${level + 1}, locked',
      onTap: onTap,
      child: GestureDetector(
        onTap: onTap,
        child: Container(
          margin: const EdgeInsets.only(bottom: 4),
          decoration: BoxDecoration(
            color: face,
            borderRadius: BorderRadius.circular(18),
            border: Border.all(color: ink, width: 3),
            boxShadow: const [BoxShadow(color: ink, offset: Offset(0, 4))],
          ),
          child: FittedBox(
            child: SizedBox(
              width: 60,
              height: 58,
              child: Column(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  Text(
                    '${level + 1}',
                    textScaler: TextScaler.noScaling,
                    style: TextStyle(
                      fontSize: 24,
                      height: 1.1,
                      fontWeight: FontWeight.w700,
                      color: open ? ink : ink.withValues(alpha: 0.6),
                    ),
                  ),
                  SizedBox(
                    height: 20,
                    child: !open
                        ? Icon(
                            Icons.lock_rounded,
                            size: 17,
                            color: ink.withValues(alpha: 0.6),
                          )
                        : isCurrent
                        ? Icon(
                            isStarLevel
                                ? Icons.star_outline_rounded
                                : Icons.play_arrow_rounded,
                            size: 20,
                            color: ink,
                          )
                        : FittedBox(child: StarStrip(stars)),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}

/// Small flat stars in dark ink, for light tiles.
class StarStrip extends StatelessWidget {
  const StarStrip(this.earned, {super.key});
  final int earned;

  @override
  Widget build(BuildContext context) => Row(
    mainAxisSize: MainAxisSize.min,
    children: [
      for (var i = 0; i < 3; i++)
        Icon(
          Icons.star_rounded,
          size: 18,
          color: i < earned ? ink : ink.withValues(alpha: 0.22),
        ),
    ],
  );
}
