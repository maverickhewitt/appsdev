import 'package:mav_ads/mav_ads.dart';
import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';

import '../game/play_view.dart';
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
              const SizedBox(height: 110, width: 280, child: _Logo()),
              const SizedBox(height: 4),
              const OutlinedText(
                'BOLT DROP',
                size: 60,
                color: GameColors.peach,
              ),
              const SizedBox(height: 6),
              const Text(
                'Unscrew it all. Drop every plate!',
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

/// A tilted plate with screws, drawn like the in-game pieces.
class _Logo extends StatelessWidget {
  const _Logo();

  @override
  Widget build(BuildContext context) {
    return CustomPaint(painter: _LogoPainter(GameStyle.of(context).outline));
  }
}

class _LogoPainter extends CustomPainter {
  _LogoPainter(this.outline);
  final Color outline;

  @override
  void paint(Canvas canvas, Size size) {
    final c = size.center(Offset.zero);
    canvas.save();
    canvas.translate(c.dx, c.dy);
    canvas.rotate(-0.12);
    final w = size.width * 0.9, h = size.height * 0.46;
    final rr = RRect.fromRectAndRadius(
      Rect.fromCenter(center: Offset.zero, width: w, height: h),
      Radius.circular(h / 2),
    );
    canvas.drawRRect(rr.shift(const Offset(0, 7)), Paint()..color = outline);
    canvas.drawRRect(rr, Paint()..color = plateTints[0]);
    canvas.drawRRect(
      rr,
      Paint()
        ..style = PaintingStyle.stroke
        ..strokeWidth = 5
        ..color = outline,
    );
    final r = h * 0.3;
    final colors = [0, 2, 1, 3];
    for (var i = 0; i < 4; i++) {
      final p = Offset(-w * 0.36 + i * w * 0.24, 0);
      canvas.drawCircle(
        p + Offset(0, r * 0.3),
        r + 3,
        Paint()..color = outline,
      );
      canvas.drawCircle(p, r + 3, Paint()..color = outline);
      final col = screwColors[colors[i]];
      canvas.drawCircle(
        p,
        r,
        Paint()
          ..shader = RadialGradient(
            center: const Alignment(-0.35, -0.45),
            colors: [Color.lerp(col, Colors.white, 0.5)!, col],
          ).createShader(Rect.fromCircle(center: p, radius: r)),
      );
      final slot = Paint()
        ..color = Color.lerp(col, Colors.black, 0.55)!
        ..strokeWidth = r * 0.26
        ..strokeCap = StrokeCap.round;
      final d = r * 0.48;
      canvas.drawLine(p + Offset(-d, -d), p + Offset(d, d), slot);
      canvas.drawLine(p + Offset(-d, d), p + Offset(d, -d), slot);
    }
    canvas.restore();
  }

  @override
  bool shouldRepaint(_LogoPainter old) => false;
}
