import 'dart:math';

import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';

import '../theme.dart';
import 'art.dart';

/// How to play, with a small solved line as example.
Future<void> showHelp(BuildContext context) => showGameDialog<void>(
  context: context,
  title: 'HOW TO PLAY',
  titleColor: GameColors.sun,
  dismissible: true,
  actions: (ctx) => [
    SizedBox(
      height: min(360, MediaQuery.sizeOf(ctx).height - 325),
      child: const SingleChildScrollView(
        child: Column(
          children: [
            _Example(),
            SizedBox(height: 14),
            _Step(
              Icons.grid_on_rounded,
              'Numbers are groups of filled squares, in order, with at least '
              'one gap between them.',
            ),
            _Step(
              Icons.brush_rounded,
              'Pick Fill or Cross, then tap a square or drag along a line.',
            ),
            _Step(
              Icons.favorite_rounded,
              'A wrong fill costs a heart. Crosses are free notes for squares '
              'that stay empty.',
            ),
            _Step(
              Icons.search_rounded,
              'Small squares? Press and hold to aim, then lift your finger.',
            ),
            _Step(
              Icons.local_florist_rounded,
              'Fill every right square and the picture blooms in color. No '
              'guessing needed!',
            ),
          ],
        ),
      ),
    ),
    ChunkyButton(
      label: 'GOT IT',
      height: 54,
      onPressed: () => Navigator.of(ctx).pop(),
    ),
  ],
);

class _Step extends StatelessWidget {
  const _Step(this.icon, this.text);
  final IconData icon;
  final String text;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.only(bottom: 12),
    child: Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Icon(icon, color: GameColors.sun, size: 26),
        const SizedBox(width: 10),
        Expanded(
          child: Text(
            text,
            style: const TextStyle(
              fontSize: 16,
              height: 1.25,
              fontWeight: FontWeight.w600,
            ),
          ),
        ),
      ],
    ),
  );
}

class _Example extends StatelessWidget {
  const _Example();

  @override
  Widget build(BuildContext context) => const AspectRatio(
    aspectRatio: 6.6,
    child: CustomPaint(painter: _ExamplePainter()),
  );
}

/// The clue "3 1" beside its solved row.
class _ExamplePainter extends CustomPainter {
  const _ExamplePainter();

  @override
  void paint(Canvas canvas, Size size) {
    final c = min(size.height - 4, size.width / 6.7);
    final left = (size.width - c * 6.7) / 2 + c * 1.6;
    final clue = RRect.fromRectAndRadius(
      Rect.fromLTWH(left - c * 1.6, 0, c * 1.5, c),
      Radius.circular(c * .22),
    );
    canvas.drawRRect(clue, Paint()..color = Bloom.strip);
    final text = TextPainter(
      text: TextSpan(
        text: '3 1',
        style: TextStyle(
          fontFamily: gameFont,
          fontWeight: FontWeight.w700,
          fontSize: c * .62,
          color: Bloom.ink,
        ),
      ),
      textDirection: TextDirection.ltr,
    )..layout();
    text.paint(canvas, clue.center - Offset(text.width / 2, text.height / 2));
    text.dispose();
    for (var i = 0; i < 5; i++) {
      final r = Rect.fromLTWH(left + i * c, 0, c, c);
      canvas.drawRect(r.deflate(1), Paint()..color = Bloom.cream);
      if (i != 3) {
        paintBlock(canvas, r, Bloom.leaf);
        continue;
      }
      paintCross(canvas, r, const Color(0xFF9DB58B));
    }
  }

  @override
  bool shouldRepaint(_ExamplePainter old) => false;
}
