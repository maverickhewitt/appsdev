import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';

import '../game/level.dart';
import '../widgets/yard_preview.dart';

final _example = Level.parse('2:ch9V');

/// How to play; shown before the first level and by the ? buttons.
Future<void> showHelp(BuildContext context) => showGameDialog<void>(
  context: context,
  title: 'HOW TO PLAY',
  titleColor: GameColors.sun,
  dismissible: true,
  actions: (ctx) => [
    // The kit's dialog does not scroll; with big letters on a small phone
    // this part has to.
    ConstrainedBox(
      constraints: BoxConstraints(
        maxHeight: MediaQuery.sizeOf(ctx).height - 310,
      ),
      child: SingleChildScrollView(
        child: Column(
          children: [
            SizedBox(
              height: MediaQuery.sizeOf(ctx).height < 620 ? 84 : 140,
              child: YardPreview(
                level: _example,
                positions: [for (final c in _example.crates) c.start],
                seed: 4,
              ),
            ),
            const SizedBox(height: 12),
            const _Tip(
              Icons.swap_horiz_rounded,
              'Drag crates to clear a path. They only slide along their length.',
            ),
            const SizedBox(height: 10),
            const _Tip(
              Icons.logout_rounded,
              'Get the golden crate out through the gate on the right.',
            ),
            const SizedBox(height: 10),
            const _Tip(
              Icons.star_rounded,
              'A slide is one move, however far. Stay close to par for 3 stars.',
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

class _Tip extends StatelessWidget {
  const _Tip(this.icon, this.text);
  final IconData icon;
  final String text;

  @override
  Widget build(BuildContext context) => Row(
    children: [
      Icon(icon, color: GameColors.sun, size: 28),
      const SizedBox(width: 10),
      Expanded(
        child: Text(
          text,
          style: const TextStyle(
            fontSize: 15,
            height: 1.2,
            fontWeight: FontWeight.w600,
          ),
        ),
      ),
    ],
  );
}
