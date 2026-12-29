import 'dart:math';

import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';

import '../game/levels.dart';
import '../services/progress.dart';
import '../theme.dart';
import '../widgets/flask_paint.dart';
import '../widgets/stars_row.dart';
import 'game_screen.dart';

/// Pick any unlocked level to play again.
class LevelsScreen extends StatefulWidget {
  const LevelsScreen({super.key});

  @override
  State<LevelsScreen> createState() => _LevelsScreenState();
}

class _LevelsScreenState extends State<LevelsScreen> {
  static const _columns = 4;
  ScrollController? _scroll;

  @override
  void dispose() {
    _scroll?.dispose();
    super.dispose();
  }

  Future<void> _play(int level) async {
    await Navigator.of(
      context,
    ).push(MaterialPageRoute<void>(builder: (_) => GameScreen(level: level)));
    if (mounted) setState(() {});
  }

  Widget _tile(int level) {
    final p = Progress.instance;
    final open = level <= p.unlocked;
    final current = level == p.unlocked;
    final mystery = isMystery(level);
    final face = !open
        ? const Color(0xFFB9D3E0)
        : current
        ? GameColors.sun
        : mystery
        ? GameColors.lilac
        : Colors.white;
    return Semantics(
      button: open,
      label: 'Level $level${open ? '' : ', locked'}',
      excludeSemantics: true,
      onTap: open ? () => _play(level) : null,
      child: GestureDetector(
        onTap: open ? () => _play(level) : null,
        child: Container(
          margin: const EdgeInsets.fromLTRB(5, 4, 5, 8),
          padding: const EdgeInsets.all(5),
          decoration: BoxDecoration(
            color: face,
            borderRadius: BorderRadius.circular(18),
            border: Border.all(
              color: open ? ink : const Color(0xFF6E93A6),
              width: 3,
            ),
            boxShadow: [
              BoxShadow(
                color: open ? ink : const Color(0xFF6E93A6),
                offset: const Offset(0, 4),
              ),
            ],
          ),
          child: FittedBox(
            fit: BoxFit.scaleDown,
            child: Column(
              children: [
                Text(
                  '$level',
                  style: TextStyle(
                    fontSize: 24,
                    height: 1.15,
                    fontWeight: FontWeight.w700,
                    color: open ? ink : const Color(0xFF436779),
                  ),
                ),
                if (!open)
                  const Icon(
                    Icons.lock_rounded,
                    size: 20,
                    color: Color(0xFF436779),
                  )
                else if (current)
                  const Icon(Icons.play_arrow_rounded, size: 20, color: ink)
                else
                  // Dark pill: yellow stars vanish on white.
                  DecoratedBox(
                    decoration: BoxDecoration(
                      color: appStyle.panel,
                      borderRadius: BorderRadius.circular(10),
                    ),
                    child: Padding(
                      padding: const EdgeInsets.symmetric(horizontal: 4),
                      child: StarsRow(p.starsOf(level), size: 17),
                    ),
                  ),
              ],
            ),
          ),
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final p = Progress.instance;
    // Levels never end: always show some more to look forward to.
    final count = max(storedLevels, p.unlocked + 40) ~/ _columns * _columns;
    return Scaffold(
      body: LabBackground(
        child: SafeArea(
          child: Column(
            children: [
              Padding(
                padding: const EdgeInsets.fromLTRB(20, 16, 20, 10),
                child: Row(
                  children: [
                    ChunkyIconButton(
                      icon: Icons.arrow_back_rounded,
                      tooltip: 'Back',
                      onPressed: () => Navigator.of(context).pop(),
                    ),
                    const SizedBox(width: 14),
                    const Expanded(
                      child: FittedBox(
                        alignment: Alignment.centerLeft,
                        fit: BoxFit.scaleDown,
                        child: OutlinedText('Levels', size: 36),
                      ),
                    ),
                    const SizedBox(width: 10),
                    HudChip(
                      child: Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          const Icon(
                            Icons.star_rounded,
                            color: GameColors.sun,
                            size: 22,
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
                    final cell = (box.maxWidth - 24) / _columns;
                    // Opens with the current level in view.
                    final row = (p.unlocked - 1) ~/ _columns;
                    _scroll ??= ScrollController(
                      initialScrollOffset: max(0, (row - 2) * cell),
                    );
                    return GridView.builder(
                      controller: _scroll,
                      padding: const EdgeInsets.fromLTRB(12, 4, 12, 24),
                      gridDelegate:
                          const SliverGridDelegateWithFixedCrossAxisCount(
                            crossAxisCount: _columns,
                          ),
                      itemCount: count,
                      itemBuilder: (_, i) => _tile(i + 1),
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
