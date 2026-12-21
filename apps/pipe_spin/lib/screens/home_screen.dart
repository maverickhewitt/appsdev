import 'package:mav_ads/mav_ads.dart';
import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';

import '../game/pipe_puzzle.dart';
import '../services/progress.dart';
import '../theme.dart';
import 'game_screen.dart';
import 'settings_screen.dart';

class HomeScreen extends StatefulWidget {
  const HomeScreen({super.key});

  @override
  State<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends State<HomeScreen> {
  Future<void> _play() async {
    await Navigator.of(
      context,
    ).push(MaterialPageRoute<void>(builder: (_) => const GameScreen()));
    if (mounted) setState(() {});
  }

  @override
  Widget build(BuildContext context) {
    final p = Progress.instance;
    final level = p.level;
    final size = gridSizeForLevel(level);
    return Scaffold(
      body: GameBackground(
        child: SafeArea(
          child: Column(
            children: [
              Padding(
                padding: const EdgeInsets.fromLTRB(16, 12, 16, 0),
                child: Row(
                  children: [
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
                    const SizedBox(width: 8),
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
                                  Icons.emoji_events_rounded,
                                  color: GameColors.sky,
                                  size: 20,
                                ),
                                const SizedBox(width: 4),
                                Text('Best ${p.bestLevel}'),
                              ],
                            ),
                          ),
                        ),
                      ),
                    ),
                    const SizedBox(width: 8),
                    ChunkyIconButton(
                      icon: Icons.settings_rounded,
                      tooltip: 'Settings',
                      onPressed: () => Navigator.of(context).push(
                        MaterialPageRoute<void>(
                          builder: (_) => const SettingsScreen(),
                        ),
                      ),
                    ),
                  ],
                ),
              ),
              const Spacer(),
              const _PipeLogo(),
              const SizedBox(height: 12),
              const Padding(
                padding: EdgeInsets.symmetric(horizontal: 20),
                child: FittedBox(
                  fit: BoxFit.scaleDown,
                  child: OutlinedText(
                    'PIPE SPIN',
                    size: 60,
                    color: GameColors.sky,
                  ),
                ),
              ),
              const SizedBox(height: 6),
              const Text(
                'Tap pipes to connect the flow!',
                style: TextStyle(
                  fontSize: 17,
                  fontWeight: FontWeight.w600,
                  color: Colors.white70,
                ),
              ),
              const Spacer(),
              Padding(
                padding: const EdgeInsets.symmetric(horizontal: 30),
                child: GamePanel(
                  child: Column(
                    children: [
                      OutlinedText(
                        'LEVEL $level',
                        size: 30,
                        color: GameColors.sun,
                      ),
                      const SizedBox(height: 4),
                      Text(
                        '$size×$size Pipe Network',
                        style: const TextStyle(
                          fontSize: 17,
                          fontWeight: FontWeight.w700,
                          color: Colors.white70,
                        ),
                      ),
                      const SizedBox(height: 14),
                      ChunkyButton(
                        label: 'PLAY',
                        icon: Icons.play_arrow_rounded,
                        height: 70,
                        fontSize: 32,
                        color: GameColors.lime,
                        onPressed: _play,
                      ),
                    ],
                  ),
                ),
              ),
              const Spacer(flex: 2),
              const MavBannerAd(),
            ],
          ),
        ),
      ),
    );
  }
}

/// Chunky glowing pipe junction emblem matching the in-game board art.
class _PipeLogo extends StatelessWidget {
  const _PipeLogo();

  @override
  Widget build(BuildContext context) {
    final style = GameStyle.of(context);
    return SizedBox(
      width: 118,
      height: 118,
      child: CustomPaint(
        painter: _PipeLogoPainter(outline: style.outline, panel: style.panel),
      ),
    );
  }
}

class _PipeLogoPainter extends CustomPainter {
  const _PipeLogoPainter({required this.outline, required this.panel});

  final Color outline;
  final Color panel;

  @override
  void paint(Canvas canvas, Size size) {
    final rrect = RRect.fromRectAndRadius(
      Offset.zero & Size(size.width, size.height - 6),
      const Radius.circular(28),
    );
    // Drop shadow lip
    canvas.drawRRect(
      rrect.shift(const Offset(0, 6)),
      Paint()..color = outline,
    );
    // Card face
    canvas.drawRRect(rrect, Paint()..color = panel);
    canvas.drawRRect(
      rrect,
      Paint()
        ..color = outline
        ..style = PaintingStyle.stroke
        ..strokeWidth = 4.5,
    );

    final cx = size.width / 2;
    final cy = (size.height - 6) / 2;
    final path = Path()
      ..moveTo(14, cy)
      ..lineTo(cx, cy)
      ..lineTo(cx, 16)
      ..moveTo(cx, cy)
      ..lineTo(size.width - 14, cy);

    void stroke(Color c, double w) {
      canvas.drawPath(
        path,
        Paint()
          ..color = c
          ..style = PaintingStyle.stroke
          ..strokeWidth = w
          ..strokeCap = StrokeCap.round
          ..strokeJoin = StrokeJoin.round,
      );
    }

    stroke(outline, 28);
    stroke(waterGlow, 19);
    stroke(waterCore, 9);

    // Center valve hub
    canvas.drawCircle(Offset(cx, cy), 17, Paint()..color = outline);
    canvas.drawCircle(Offset(cx, cy), 13, Paint()..color = bulbLit);
    canvas.drawCircle(Offset(cx - 3.5, cy - 3.5), 4, Paint()..color = Colors.white);
  }

  @override
  bool shouldRepaint(_PipeLogoPainter old) => false;
}
