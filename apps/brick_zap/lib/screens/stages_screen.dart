import 'dart:math';

import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';

import '../game/stage.dart';
import '../game/stage_data.dart';
import '../game/zap_game.dart';
import '../services/progress.dart';
import '../theme.dart';
import '../widgets/screen_header.dart';
import 'game_screen.dart';

/// All 100 stages with a small picture of each formation.
class StagesScreen extends StatefulWidget {
  const StagesScreen({super.key});

  @override
  State<StagesScreen> createState() => _StagesScreenState();
}

class _StagesScreenState extends State<StagesScreen> {
  static const _tileHeight = 118.0, _gap = 12.0;
  late final _scroll = ScrollController(
    // Start one line above the stage to play.
    initialScrollOffset: max(
      0,
      ((Progress.instance.nextStage - 1) ~/ 3 - 1) * (_tileHeight + _gap),
    ),
  );

  @override
  void dispose() {
    _scroll.dispose();
    super.dispose();
  }

  Future<void> _play(int number) async {
    await Navigator.of(
      context,
    ).push(MaterialPageRoute<void>(builder: (_) => GameScreen(stage: number)));
    if (mounted) setState(() {});
  }

  @override
  Widget build(BuildContext context) {
    final p = Progress.instance;
    return Scaffold(
      body: GameBackground(
        child: SafeArea(
          child: Column(
            children: [
              ScreenHeader(
                'STAGES',
                trailing: HudChip(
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
              ),
              Expanded(
                child: GridView.builder(
                  controller: _scroll,
                  padding: const EdgeInsets.fromLTRB(16, 4, 16, 20),
                  gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
                    crossAxisCount: 3,
                    mainAxisExtent: _tileHeight,
                    crossAxisSpacing: _gap,
                    mainAxisSpacing: _gap,
                  ),
                  itemCount: stages.length,
                  itemBuilder: (_, i) => _StageTile(
                    stage: stages[i],
                    stars: p.starsOf(i + 1),
                    open: p.isUnlocked(i + 1),
                    current: i + 1 == p.nextStage,
                    onTap: () => _play(i + 1),
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _StageTile extends StatelessWidget {
  const _StageTile({
    required this.stage,
    required this.stars,
    required this.open,
    required this.current,
    required this.onTap,
  });

  final Stage stage;
  final int stars;
  final bool open, current;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) => Semantics(
    button: true,
    enabled: open,
    label: 'Stage ${stage.number}, ${stage.name}, $stars stars',
    excludeSemantics: true,
    child: GestureDetector(
      onTap: open ? onTap : null,
      child: DecoratedBox(
        decoration: BoxDecoration(
          color: open ? const Color(0xFF232759) : const Color(0xFF171B38),
          borderRadius: BorderRadius.circular(18),
          border: Border.all(
            color: current ? Neon.lime : Neon.ink,
            width: current ? 3.5 : 3,
          ),
          boxShadow: const [BoxShadow(color: Neon.ink, offset: Offset(0, 5))],
        ),
        child: Padding(
          padding: const EdgeInsets.fromLTRB(8, 8, 8, 6),
          child: Column(
            children: [
              Expanded(
                child: open
                    ? CustomPaint(
                        size: Size.infinite,
                        painter: _FormationPainter(stage),
                      )
                    : const Center(
                        child: Icon(
                          Icons.lock_rounded,
                          size: 30,
                          color: Color(0xFF7C82BD),
                        ),
                      ),
              ),
              const SizedBox(height: 4),
              SizedBox(
                height: 22,
                child: FittedBox(
                  child: Row(
                    children: [
                      Text(
                        '${stage.number}',
                        style: TextStyle(
                          fontSize: 18,
                          fontWeight: FontWeight.w700,
                          color: open ? Colors.white : const Color(0xFFA0A5D8),
                        ),
                      ),
                      if (open) ...[
                        const SizedBox(width: 6),
                        for (var i = 0; i < 3; i++)
                          Icon(
                            Icons.star_rounded,
                            size: 17,
                            color: i < stars
                                ? GameColors.sun
                                : const Color(0xFF565C98),
                          ),
                      ],
                    ],
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    ),
  );
}

class _FormationPainter extends CustomPainter {
  const _FormationPainter(this.stage);
  final Stage stage;

  @override
  void paint(Canvas canvas, Size size) {
    final rows = stage.rows;
    final u = min(size.width / ZapGame.cols, size.height / rows.length);
    final left = (size.width - u * ZapGame.cols) / 2;
    final top = (size.height - u * rows.length) / 2;
    final paint = Paint();
    for (final (r, row) in rows.indexed) {
      for (final (c, v) in row.indexed) {
        if (v <= 0) continue;
        canvas.drawRRect(
          RRect.fromRectAndRadius(
            Rect.fromLTWH(left + c * u, top + r * u, u, u).deflate(u * 0.08),
            Radius.circular(u * 0.2),
          ),
          paint..color = Neon.brick(v),
        );
      }
    }
  }

  @override
  bool shouldRepaint(_FormationPainter old) => old.stage != stage;
}
