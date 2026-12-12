import 'package:mav_ads/mav_ads.dart';
import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';

import '../theme.dart';
import '../services/progress.dart';
import 'game_screen.dart';
import 'settings_screen.dart';

class HomeScreen extends StatefulWidget {
  const HomeScreen({super.key});

  @override
  State<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends State<HomeScreen> {
  Future<void> _play() async {
    await Navigator.of(context)
        .push(MaterialPageRoute<void>(builder: (_) => const GameScreen()));
    if (mounted) setState(() {});
  }

  @override
  Widget build(BuildContext context) {
    final level = Progress.instance.level;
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
                        children: [
                          const Icon(
                            Icons.emoji_events_rounded,
                            color: GameColors.sun,
                            size: 22,
                          ),
                          const SizedBox(width: 6),
                          Text('Best ${Progress.instance.bestLevel}'),
                        ],
                      ),
                    ),
                    const Spacer(),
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
              const _Logo(),
              const SizedBox(height: 14),
              const OutlinedText('DOT LINK', size: 62, color: GameColors.mint),
              const SizedBox(height: 6),
              const Text(
                'Connect the dots. Fill the board!',
                style: TextStyle(
                  fontSize: 17,
                  fontWeight: FontWeight.w600,
                  color: Colors.white70,
                ),
              ),
              const Spacer(),
              Padding(
                padding: const EdgeInsets.symmetric(horizontal: 32),
                child: GamePanel(
                  child: Column(
                    children: [
                      OutlinedText(
                        'LEVEL $level',
                        size: 30,
                        color: GameColors.sun,
                      ),
                      const SizedBox(height: 16),
                      ChunkyButton(
                        label: 'PLAY',
                        icon: Icons.play_arrow_rounded,
                        height: 72,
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

/// A tiny solved 3×3 board, drawn like the game.
class _Logo extends StatelessWidget {
  const _Logo();

  @override
  Widget build(BuildContext context) {
    return SizedBox(
      width: 150,
      height: 158,
      child: CustomPaint(painter: _LogoPainter(GameStyle.of(context).outline)),
    );
  }
}

class _LogoPainter extends CustomPainter {
  _LogoPainter(this.outline);
  final Color outline;

  // Red: top row then down the right; blue: the rest.
  static const _lines = [
    [0, 1, 2, 5, 8],
    [3, 4, 7, 6],
  ];

  @override
  void paint(Canvas canvas, Size size) {
    const cs = 50.0;
    final r = RRect.fromRectAndRadius(
      const Rect.fromLTWH(0, 0, 150, 150),
      const Radius.circular(18),
    );
    canvas.drawRRect(r.shift(const Offset(0, 7)), Paint()..color = outline);
    canvas.drawRRect(r, Paint()..color = const Color(0xFF1A1236));
    Offset c(int i) => Offset((i % 3 + 0.5) * cs, (i ~/ 3 + 0.5) * cs);
    for (var k = 0; k < _lines.length; k++) {
      final col = dotColors[k];
      final cells = _lines[k];
      for (final i in cells) {
        canvas.drawRect(
          Rect.fromLTWH((i % 3) * cs, (i ~/ 3) * cs, cs, cs).deflate(1),
          Paint()..color = col.withValues(alpha: 0.24),
        );
      }
      final p = Path()..moveTo(c(cells[0]).dx, c(cells[0]).dy);
      for (final i in cells.skip(1)) {
        p.lineTo(c(i).dx, c(i).dy);
      }
      Paint st(Color color, double w) => Paint()
        ..style = PaintingStyle.stroke
        ..strokeWidth = w
        ..strokeCap = StrokeCap.round
        ..strokeJoin = StrokeJoin.round
        ..color = color;
      canvas.drawPath(p.shift(const Offset(0, 3.5)), st(outline, 22));
      canvas.drawPath(p, st(outline, 22));
      canvas.drawPath(p, st(col, 15));
      for (final i in [cells.first, cells.last]) {
        final o = c(i);
        canvas.drawCircle(
          o + const Offset(0, 3.5),
          17,
          Paint()..color = outline,
        );
        canvas.drawCircle(o, 17, Paint()..color = col);
        canvas.drawOval(
          Rect.fromCenter(
            center: o + const Offset(-5, -6.5),
            width: 13,
            height: 8,
          ),
          Paint()..color = Colors.white.withValues(alpha: 0.45),
        );
        canvas.drawCircle(
          o,
          17,
          Paint()
            ..style = PaintingStyle.stroke
            ..strokeWidth = 3
            ..color = outline,
        );
      }
    }
    canvas.drawRRect(
      r,
      Paint()
        ..style = PaintingStyle.stroke
        ..strokeWidth = 4
        ..color = outline,
    );
  }

  @override
  bool shouldRepaint(_LogoPainter old) => false;
}
