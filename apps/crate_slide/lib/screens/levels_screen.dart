import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';

import '../game/packs.dart';
import '../services/feedback.dart';
import '../services/progress.dart';
import '../theme.dart';
import '../widgets/star_row.dart';
import '../widgets/tool_button.dart';
import '../widgets/warehouse_background.dart';
import 'game_screen.dart';
import 'home_screen.dart';

/// Pack tabs above the levels of the chosen pack.
class LevelsScreen extends StatefulWidget {
  const LevelsScreen({super.key, required this.pack});
  final LevelPack pack;

  @override
  State<LevelsScreen> createState() => _LevelsScreenState();
}

class _LevelsScreenState extends State<LevelsScreen> {
  static const _columns = 5;
  late LevelPack _pack = widget.pack;
  late ScrollController _scroll = _controller();

  /// Opens at the first unsolved level.
  ScrollController _controller() {
    final p = Progress.instance;
    var first = 0;
    while (first < _pack.levels.length && p.bestMoves(_pack, first) > 0) {
      first++;
    }
    final row = first < _pack.levels.length ? first ~/ _columns : 0;
    return ScrollController(initialScrollOffset: row > 2 ? (row - 1) * 60 : 0);
  }

  @override
  void dispose() {
    _scroll.dispose();
    super.dispose();
  }

  void _show(LevelPack pack) {
    if (pack == _pack) return;
    Fx.play(Sfx.tap);
    final old = _scroll;
    setState(() {
      _pack = pack;
      _scroll = _controller();
    });
    WidgetsBinding.instance.addPostFrameCallback((_) => old.dispose());
  }

  Future<void> _play(int index) async {
    Fx.play(Sfx.tap);
    await Navigator.of(context).push(
      MaterialPageRoute<void>(
        builder: (_) => GameScreen(pack: _pack, index: index, fromLevels: true),
      ),
    );
    if (mounted) setState(() {});
  }

  @override
  Widget build(BuildContext context) {
    final p = Progress.instance;
    return Scaffold(
      body: WarehouseBackground(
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
                        child: OutlinedText('Levels', size: 34),
                      ),
                    ),
                    const SizedBox(width: 8),
                    Flexible(
                      child: FittedBox(
                        fit: BoxFit.scaleDown,
                        child: HudChip(child: StarCount(p.totalStars)),
                      ),
                    ),
                  ],
                ),
              ),
              for (final pair in [packs.sublist(0, 2), packs.sublist(2)])
                Padding(
                  padding: const EdgeInsets.fromLTRB(14, 0, 14, 10),
                  child: Row(
                    children: [
                      Expanded(child: _tab(pair[0])),
                      const SizedBox(width: 10),
                      Expanded(child: _tab(pair[1])),
                    ],
                  ),
                ),
              Expanded(child: p.isPackOpen(_pack) ? _grid() : _locked()),
            ],
          ),
        ),
      ),
    );
  }

  Widget _tab(LevelPack pack) {
    final p = Progress.instance;
    final chosen = pack == _pack;
    final ink = chosen ? YardColors.ink : Colors.white;
    return Semantics(
      button: true,
      selected: chosen,
      child: GestureDetector(
        onTap: () => _show(pack),
        child: GamePanel(
          radius: 16,
          padding: const EdgeInsets.fromLTRB(10, 5, 10, 7),
          color: chosen ? YardColors.gold : null,
          child: Column(
            children: [
              SizedBox(
                height: 22,
                child: FittedBox(
                  child: Row(
                    children: [
                      if (!p.isPackOpen(pack)) ...[
                        Icon(Icons.lock_rounded, size: 17, color: ink),
                        const SizedBox(width: 4),
                      ],
                      Text(
                        pack.name,
                        style: TextStyle(
                          fontSize: 17,
                          fontWeight: FontWeight.w700,
                          color: ink,
                        ),
                      ),
                    ],
                  ),
                ),
              ),
              const SizedBox(height: 4),
              _Bar(p.solvedIn(pack) / pack.levels.length),
            ],
          ),
        ),
      ),
    );
  }

  Widget _grid() {
    final p = Progress.instance;
    return LayoutBuilder(
      builder: (context, box) => GridView.builder(
        key: ValueKey(_pack.id),
        controller: _scroll,
        padding: EdgeInsets.fromLTRB(
          14 + (box.maxWidth > 560 ? (box.maxWidth - 560) / 2 : 0),
          4,
          14 + (box.maxWidth > 560 ? (box.maxWidth - 560) / 2 : 0),
          20,
        ),
        gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
          crossAxisCount: _columns,
          mainAxisSpacing: 10,
          crossAxisSpacing: 8,
          childAspectRatio: 0.95,
        ),
        itemCount: _pack.levels.length,
        itemBuilder: (_, i) => _LevelTile(
          number: i + 1,
          stars: p.starsOf(_pack, i),
          open: p.isLevelOpen(_pack, i),
          onTap: () => _play(i),
        ),
      ),
    );
  }

  Widget _locked() {
    final p = Progress.instance;
    return Center(
      child: SingleChildScrollView(
        padding: const EdgeInsets.fromLTRB(28, 0, 28, 20),
        child: GamePanel(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              const Icon(Icons.lock_rounded, size: 64, color: GameColors.sun),
              const SizedBox(height: 8),
              Text(
                'Earn ${_pack.starsNeeded} stars to open\n'
                'the ${_pack.name} pack',
                textAlign: TextAlign.center,
                style: const TextStyle(
                  fontSize: 19,
                  fontWeight: FontWeight.w700,
                ),
              ),
              const SizedBox(height: 14),
              _Bar(p.totalStars / _pack.starsNeeded, height: 16),
              const SizedBox(height: 8),
              Text(
                '${p.totalStars} / ${_pack.starsNeeded}',
                style: const TextStyle(
                  fontSize: 17,
                  fontWeight: FontWeight.w700,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _Bar extends StatelessWidget {
  const _Bar(this.value, {this.height = 9});
  final double value;
  final double height;

  @override
  Widget build(BuildContext context) => Container(
    height: height,
    decoration: BoxDecoration(
      color: YardColors.ink,
      borderRadius: BorderRadius.circular(height),
    ),
    padding: const EdgeInsets.all(2),
    alignment: Alignment.centerLeft,
    child: FractionallySizedBox(
      widthFactor: value.clamp(0.0, 1.0),
      heightFactor: 1,
      child: DecoratedBox(
        decoration: BoxDecoration(
          color: const Color(0xFF5EEAD4),
          borderRadius: BorderRadius.circular(height),
        ),
      ),
    ),
  );
}

/// A little crate with the level number and its stars.
class _LevelTile extends StatelessWidget {
  const _LevelTile({
    required this.number,
    required this.stars,
    required this.open,
    required this.onTap,
  });

  final int number;
  final int stars;
  final bool open;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final color = !open
        ? const Color(0xFFB39A80)
        : stars > 0
        ? const Color(0xFFE9B872)
        : YardColors.gold;
    return Semantics(
      button: true,
      enabled: open,
      label: 'Level $number',
      excludeSemantics: true,
      onTap: open ? onTap : null,
      child: GestureDetector(
        onTap: open ? onTap : null,
        child: Container(
          decoration: BoxDecoration(
            color: color,
            borderRadius: BorderRadius.circular(14),
            border: Border.all(color: YardColors.ink, width: 3),
            boxShadow: const [
              BoxShadow(color: YardColors.ink, offset: Offset(0, 4)),
            ],
          ),
          padding: const EdgeInsets.all(4),
          child: FittedBox(
            fit: BoxFit.scaleDown,
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                Text(
                  '$number',
                  style: const TextStyle(
                    fontSize: 21,
                    height: 1.1,
                    fontWeight: FontWeight.w700,
                    color: YardColors.ink,
                  ),
                ),
                const SizedBox(height: 2),
                open
                    ? StarRow(count: stars, size: 14)
                    : const Icon(
                        Icons.lock_rounded,
                        size: 16,
                        color: YardColors.ink,
                      ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
