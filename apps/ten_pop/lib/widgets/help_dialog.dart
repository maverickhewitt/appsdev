import 'dart:math';

import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';

import 'tile_painter.dart';

/// How to play, with real tiles.
Future<void> showHelp(BuildContext context) => showGameDialog<void>(
  context: context,
  title: 'How to play',
  dismissible: true,
  actions: (ctx) => [
    // Scrolls on short screens and with large text.
    ConstrainedBox(
      constraints: BoxConstraints(
        maxHeight: max(120, MediaQuery.sizeOf(ctx).height - 250),
      ),
      child: const SingleChildScrollView(
        child: Column(
          spacing: 12,
          children: [
            _Rule('Tap two equal numbers, or two that make 10.', [
              (7, false),
              (7, false),
              null,
              (3, false),
              (7, false),
            ]),
            _Rule(
              'They can touch in any direction. Cleared cells do not block.',
              [(4, false), (8, true), (5, true), (6, false)],
            ),
            _Rule(
              'The end of a row connects to the start of the next one.',
              [],
            ),
            _Rule(
              'No pairs left? Add rows copies the numbers that remain.',
              [],
            ),
          ],
        ),
      ),
    ),
    ChunkyButton(
      label: 'Got it',
      height: 50,
      onPressed: () => Navigator.of(ctx).pop(),
    ),
  ],
);

class _Rule extends StatelessWidget {
  const _Rule(this.text, this.tiles);
  final String text;

  /// Digit and whether it is cleared; null is a gap.
  final List<(int, bool)?> tiles;

  @override
  Widget build(BuildContext context) => Column(
    children: [
      if (tiles.isNotEmpty)
        Padding(
          padding: const EdgeInsets.only(bottom: 4),
          child: Row(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              for (final t in tiles)
                t == null
                    ? const SizedBox(width: 24)
                    : NumberTile(t.$1, faded: t.$2, size: 38),
            ],
          ),
        ),
      Text(
        text,
        textAlign: TextAlign.center,
        textScaler: MediaQuery.textScalerOf(context)
            .clamp(maxScaleFactor: 1.15),
        style: const TextStyle(
          fontSize: 16,
          height: 1.2,
          fontWeight: FontWeight.w600,
          color: Colors.white,
        ),
      ),
    ],
  );
}
