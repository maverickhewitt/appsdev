import 'package:mav_ads/mav_ads.dart';
import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';

import '../game/cards.dart';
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
  Future<void> _open(bool? draw3) async {
    await Navigator.of(context).push(
      MaterialPageRoute<void>(builder: (_) => GameScreen(newGameDraw3: draw3)),
    );
    if (mounted) setState(() {});
  }

  Widget _best(bool draw3) {
    final b = Progress.instance.bestTime(draw3);
    return Text(
      b == null ? '' : 'Best ${formatTime(b)}',
      style: const TextStyle(fontSize: 14),
    );
  }

  @override
  Widget build(BuildContext context) {
    final p = Progress.instance;
    final saved = p.savedGame;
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
                          Text('Wins ${p.totalWins}'),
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
              const OutlinedText('SOLITAIRE', size: 50, color: GameColors.sun),
              const OutlinedText('JOY', size: 40, color: Colors.white),
              const SizedBox(height: 4),
              const Text(
                'Classic Klondike card game',
                style: TextStyle(
                  fontSize: 17,
                  fontWeight: FontWeight.w600,
                  color: Colors.white70,
                ),
              ),
              const Spacer(),
              Padding(
                padding: const EdgeInsets.symmetric(horizontal: 28),
                child: GamePanel(
                  child: Column(
                    children: [
                      if (saved != null && !saved.won) ...[
                        ChunkyButton(
                          label: 'CONTINUE',
                          icon: Icons.play_arrow_rounded,
                          height: 64,
                          fontSize: 26,
                          color: GameColors.sun,
                          trailing: Text(
                            '${saved.draw3 ? 'Draw 3' : 'Draw 1'} · '
                            '${formatTime(saved.seconds)}',
                            style: const TextStyle(fontSize: 14),
                          ),
                          onPressed: () => _open(null),
                        ),
                        const SizedBox(height: 14),
                        const OutlinedText('NEW GAME', size: 20),
                        const SizedBox(height: 10),
                      ],
                      ChunkyButton(
                        label: 'Draw 1',
                        height: 54,
                        fontSize: 22,
                        color: GameColors.lime,
                        trailing: _best(false),
                        onPressed: () => _open(false),
                      ),
                      const SizedBox(height: 10),
                      ChunkyButton(
                        label: 'Draw 3',
                        height: 54,
                        fontSize: 22,
                        color: GameColors.peach,
                        trailing: _best(true),
                        onPressed: () => _open(true),
                      ),
                    ],
                  ),
                ),
              ),
              const SizedBox(height: 10),
              Text(
                'Played ${p.played} · Won ${p.totalWins}',
                style: const TextStyle(
                  fontSize: 15,
                  fontWeight: FontWeight.w600,
                  color: Colors.white70,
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

/// A fanned hand of three cards.
class _Logo extends StatelessWidget {
  const _Logo();

  @override
  Widget build(BuildContext context) {
    final outline = GameStyle.of(context).outline;
    return SizedBox(
      width: 190,
      height: 130,
      child: CustomPaint(painter: _LogoPainter(outline)),
    );
  }
}

class _LogoPainter extends CustomPainter {
  _LogoPainter(this.outline);
  final Color outline;

  @override
  void paint(Canvas canvas, Size size) {
    const w = 72.0, h = w * 1.42;
    // King of diamonds, queen of hearts, ace of spades on top.
    const cards = [(-0.32, 38), (0.32, 24), (0.0, 0)];
    for (final (angle, card) in cards) {
      canvas.save();
      canvas.translate(size.width / 2, size.height + 10);
      canvas.rotate(angle);
      paintCard(
        canvas,
        Rect.fromLTWH(-w / 2, -h - 10, w, h),
        card,
        faceUp: true,
        outline: outline,
        back: cardBackColor,
      );
      canvas.restore();
    }
  }

  @override
  bool shouldRepaint(_LogoPainter old) => false;
}
