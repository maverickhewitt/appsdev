import 'package:mav_ads/mav_ads.dart';
import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';

import '../game/levels.dart';
import '../services/progress.dart';
import '../theme.dart';
import '../widgets/pieces.dart';
import '../widgets/scenes.dart';
import 'game_screen.dart';

/// All chapters with their landscapes.
class ChaptersScreen extends StatefulWidget {
  const ChaptersScreen({super.key});

  @override
  State<ChaptersScreen> createState() => _ChaptersScreenState();
}

class _ChaptersScreenState extends State<ChaptersScreen> {
  static const _cardHeight = 118.0;

  late final _scroll = ScrollController(
    // Start at the chapter being played.
    initialScrollOffset:
        (Progress.instance.finished ~/ levelsPerChapter - 1).clamp(
          0,
          chapterCount - 4,
        ) *
        _cardHeight,
  );

  @override
  void dispose() {
    _scroll.dispose();
    super.dispose();
  }

  Future<void> _open(int chapter) async {
    await Navigator.of(context).push(
      MaterialPageRoute<void>(builder: (_) => LevelsScreen(chapter: chapter)),
    );
    if (mounted) setState(() {});
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    body: GameBackground(
      child: SafeArea(
        child: Column(
          children: [
            const _Header('Chapters'),
            Expanded(
              child: ListView.builder(
                controller: _scroll,
                padding: const EdgeInsets.fromLTRB(18, 6, 18, 12),
                itemExtent: _cardHeight,
                itemCount: chapterCount,
                itemBuilder: (_, i) => _card(i),
              ),
            ),
            const MavBannerAd(),
          ],
        ),
      ),
    ),
  );

  Widget _card(int i) {
    final done = (Progress.instance.finished - i * levelsPerChapter).clamp(
      0,
      levelsPerChapter,
    );
    final locked = Progress.instance.finished < i * levelsPerChapter;
    return Padding(
      padding: const EdgeInsets.only(bottom: 14),
      child: GestureDetector(
        onTap: locked ? null : () => _open(i),
        child: Container(
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(24),
            border: Border.all(color: ink, width: 3.5),
            boxShadow: const [BoxShadow(color: ink, offset: Offset(0, 5))],
          ),
          child: ClipRRect(
            borderRadius: BorderRadius.circular(20),
            child: SceneView(
              scene: scenes[i],
              child: Container(
                color: locked ? const Color(0xA8241204) : null,
                padding: const EdgeInsets.symmetric(horizontal: 16),
                child: Row(
                  children: [
                    Expanded(
                      child: Column(
                        mainAxisAlignment: MainAxisAlignment.center,
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Flexible(
                            child: FittedBox(
                              fit: BoxFit.scaleDown,
                              child: OutlinedText(scenes[i].name, size: 25),
                            ),
                          ),
                          const SizedBox(height: 6),
                          Flexible(
                            child: FittedBox(
                              fit: BoxFit.scaleDown,
                              child: OutlinedText(
                                locked
                                    ? 'Levels ${i * levelsPerChapter + 1}-${(i + 1) * levelsPerChapter}'
                                    : '$done of $levelsPerChapter done',
                                size: 17,
                                color: GameColors.sun,
                              ),
                            ),
                          ),
                        ],
                      ),
                    ),
                    Icon(
                      locked
                          ? Icons.lock_rounded
                          : done == levelsPerChapter
                          ? Icons.check_circle_rounded
                          : Icons.play_circle_fill_rounded,
                      size: 42,
                      color: locked ? cream : honeyLight,
                      shadows: const [
                        Shadow(color: ink, offset: Offset(0, 3)),
                        Shadow(color: ink, blurRadius: 3),
                      ],
                    ),
                  ],
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

/// The levels of one chapter as a honeycomb.
class LevelsScreen extends StatefulWidget {
  const LevelsScreen({super.key, required this.chapter});
  final int chapter;

  @override
  State<LevelsScreen> createState() => _LevelsScreenState();
}

class _LevelsScreenState extends State<LevelsScreen> {
  Future<void> _play(int level) async {
    await Navigator.of(
      context,
    ).push(MaterialPageRoute<void>(builder: (_) => GameScreen(level: level)));
    if (mounted) setState(() {});
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    backgroundColor: appStyle.backgroundTop,
    body: SceneView(
      scene: scenes[widget.chapter],
      child: SafeArea(
        child: Column(
          children: [
            _Header(scenes[widget.chapter].name),
            Expanded(
              child: Padding(
                padding: const EdgeInsets.all(14),
                child: Center(
                  child: FittedBox(
                    child: SizedBox(width: 340, height: 392, child: _comb()),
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

  Widget _comb() {
    const r = 41.0;
    return Stack(
      children: [
        for (var i = 0; i < levelsPerChapter; i++)
          Positioned(
            left: (i % 4 + (i ~/ 4).isOdd.toInt() * 0.5) * r * 1.8 + 6,
            top: (i ~/ 4) * r * 1.62 + (i ~/ 4) * 4,
            width: r * 1.8,
            height: r * 2.2,
            child: _cell(widget.chapter * levelsPerChapter + i, r),
          ),
      ],
    );
  }

  Widget _cell(int level, double r) {
    final finished = Progress.instance.finished;
    final state = level < finished
        ? _CellState.done
        : level == finished
        ? _CellState.next
        : _CellState.locked;
    return Semantics(
      button: true,
      label: 'Level ${level + 1}',
      child: GestureDetector(
        key: ValueKey('level ${level + 1}'),
        behavior: HitTestBehavior.opaque,
        onTap: state == _CellState.locked ? null : () => _play(level),
        child: CustomPaint(
          painter: _CellPainter('${level + 1}', r * 0.96, state),
        ),
      ),
    );
  }
}

extension on bool {
  int toInt() => this ? 1 : 0;
}

enum _CellState { done, next, locked }

class _CellPainter extends CustomPainter {
  _CellPainter(this.label, this.r, this.state);
  final String label;
  final double r;
  final _CellState state;

  @override
  void paint(Canvas canvas, Size size) {
    final c = size.center(const Offset(0, -2));
    final line = Paint()
      ..color = ink
      ..style = PaintingStyle.stroke
      ..strokeWidth = 3.5;
    final (face, lip) = switch (state) {
      _CellState.done => (honeyLight, honeyDeep),
      _CellState.next => (GameColors.lime, const Color(0xFF6B8F2A)),
      _CellState.locked => (const Color(0xFFD9CDB8), const Color(0xFF9A8B73)),
    };
    canvas
      ..drawPath(hexPath(c + const Offset(0, 5), r), Paint()..color = lip)
      ..drawPath(hexPath(c + const Offset(0, 5), r), line)
      ..drawPath(hexPath(c, r), Paint()..color = face)
      ..drawPath(hexPath(c, r), line);
    paintLetter(
      canvas,
      label,
      c,
      r * 0.62,
      state == _CellState.locked ? const Color(0xFF6B5B45) : ink,
    );
  }

  @override
  bool shouldRepaint(_CellPainter old) =>
      old.label != label || old.state != state;
}

class _Header extends StatelessWidget {
  const _Header(this.title);
  final String title;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.fromLTRB(14, 10, 14, 6),
    child: Row(
      children: [
        ChunkyIconButton(
          icon: Icons.arrow_back_rounded,
          tooltip: 'Back',
          size: 46,
          onPressed: () => Navigator.of(context).pop(),
        ),
        const SizedBox(width: 12),
        Expanded(
          child: FittedBox(
            alignment: Alignment.centerLeft,
            fit: BoxFit.scaleDown,
            child: OutlinedText(title, size: 32),
          ),
        ),
      ],
    ),
  );
}
