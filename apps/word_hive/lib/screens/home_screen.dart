import 'dart:math';

import 'package:mav_ads/mav_ads.dart';
import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';

import '../game/levels.dart';
import '../services/progress.dart';
import '../theme.dart';
import '../widgets/pieces.dart';
import '../widgets/scenes.dart';
import 'chapters_screen.dart';
import 'game_screen.dart';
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
    final chapter = min(p.finished ~/ levelsPerChapter, chapterCount - 1);
    return Scaffold(
      backgroundColor: appStyle.backgroundTop,
      body: SceneView(
        scene: scenes[chapter],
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
                        child: CoinChip(p.coins),
                      ),
                    ),
                    const SizedBox(width: 8),
                    ChunkyIconButton(
                      icon: Icons.question_mark_rounded,
                      tooltip: 'How to play',
                      size: 46,
                      onPressed: () => showHelp(context),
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
              Expanded(
                child: Padding(
                  padding: const EdgeInsets.fromLTRB(20, 8, 20, 8),
                  child: LayoutBuilder(
                    builder: (_, box) => Center(
                      child: FittedBox(
                        fit: BoxFit.scaleDown,
                        child: SizedBox(
                          width: min(box.maxWidth, 340),
                          child: const HiveLogo(),
                        ),
                      ),
                    ),
                  ),
                ),
              ),
              Padding(
                padding: const EdgeInsets.symmetric(horizontal: 32),
                child: Column(
                  children: [
                    ChunkyButton(
                      label: p.allDone
                          ? 'PLAY AGAIN'
                          : 'LEVEL ${p.finished + 1}',
                      icon: Icons.play_arrow_rounded,
                      height: 72,
                      fontSize: 30,
                      onPressed: () => _open(
                        p.allDone
                            ? const ChaptersScreen()
                            : GameScreen(level: p.finished),
                      ),
                    ),
                    const SizedBox(height: 14),
                    ChunkyButton(
                      label: 'CHAPTERS',
                      icon: Icons.landscape_rounded,
                      height: 54,
                      fontSize: 20,
                      color: GameColors.sky,
                      onPressed: () => _open(const ChaptersScreen()),
                    ),
                    const SizedBox(height: 14),
                    FittedBox(
                      fit: BoxFit.scaleDown,
                      child: HudChip(
                        child: Text(
                          '${scenes[chapter].name}  ·  ${p.wordsFound} words found',
                          style: const TextStyle(fontSize: 16),
                        ),
                      ),
                    ),
                    const SizedBox(height: 24),
                  ],
                ),
              ),
              const MavBannerAd(),
            ],
          ),
        ),
      ),
    );
  }
}

/// Beehive with the game's name spelled in honeycomb cells.
class HiveLogo extends StatelessWidget {
  const HiveLogo({super.key});

  @override
  Widget build(BuildContext context) => const AspectRatio(
    aspectRatio: 0.92,
    child: CustomPaint(painter: _LogoPainter()),
  );
}

class _LogoPainter extends CustomPainter {
  const _LogoPainter();

  @override
  void paint(Canvas canvas, Size size) {
    final w = size.width;
    paintHive(canvas, Offset(w * 0.5, w * 0.47), w * 0.22, w * 0.014);
    paintBee(canvas, Offset(w * 0.17, w * 0.24), w * 0.075, -0.25);
    paintBee(canvas, Offset(w * 0.85, w * 0.14), w * 0.06, 0.2, flip: true);
    final r = w * 0.128;
    for (final (row, word) in const ['word', 'hive'].indexed) {
      for (var i = 0; i < 4; i++) {
        // Second row sits half a cell further, like real honeycomb.
        final x = w * 0.5 + (i - 1.75 + (row == 0 ? 0 : 0.5)) * r * 1.76;
        paintHexLetter(
          canvas,
          word[i],
          Offset(x, w * 0.65 + row * r * 1.55),
          r,
          lit: row == 0,
        );
      }
    }
  }

  @override
  bool shouldRepaint(_LogoPainter old) => false;
}

/// A round little bee, [r] being half its body length.
void paintBee(
  Canvas canvas,
  Offset c,
  double r,
  double angle, {
  bool flip = false,
}) {
  final line = Paint()
    ..color = ink
    ..style = PaintingStyle.stroke
    ..strokeCap = StrokeCap.round
    ..strokeWidth = r * 0.16;
  canvas
    ..save()
    ..translate(c.dx, c.dy)
    ..scale(flip ? -1 : 1, 1)
    ..rotate(angle);
  for (final (x, a) in const [(-0.25, -0.5), (0.15, 0.25)]) {
    canvas
      ..save()
      ..translate(r * x, -r * 0.6)
      ..rotate(a);
    final wing = Rect.fromCenter(
      center: Offset(0, -r * 0.5),
      width: r * 0.7,
      height: r * 1.15,
    );
    canvas
      ..drawOval(wing, Paint()..color = const Color(0xFFE0F2FE))
      ..drawOval(wing, line)
      ..restore();
  }
  final body = Rect.fromCenter(
    center: Offset.zero,
    width: r * 2,
    height: r * 1.45,
  );
  canvas
    ..drawLine(Offset(-r, 0), Offset(-r * 1.3, 0), line)
    ..save()
    ..clipPath(Path()..addOval(body))
    ..drawOval(body, Paint()..color = honeyLight);
  for (final x in [-0.62, -0.08]) {
    canvas.drawRect(
      Rect.fromLTWH(r * x, -r, r * 0.28, r * 2),
      Paint()..color = ink,
    );
  }
  canvas
    ..restore()
    ..drawOval(body, line)
    ..drawCircle(Offset(r * 0.58, -r * 0.12), r * 0.13, Paint()..color = ink)
    ..drawArc(
      Rect.fromCircle(center: Offset(r * 0.6, r * 0.12), radius: r * 0.2),
      0.3,
      2,
      false,
      line,
    )
    ..drawLine(Offset(r * 0.55, -r * 0.62), Offset(r * 0.85, -r * 1.05), line)
    ..restore();
}
