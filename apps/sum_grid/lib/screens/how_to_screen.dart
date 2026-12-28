import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';

import '../theme.dart';
import '../widgets/equation_art.dart';
import '../widgets/notebook.dart';

class HowToScreen extends StatelessWidget {
  const HowToScreen({super.key});

  static const _across = [(0, 0), (0, 1), (0, 2)];

  static Widget _row(String? a, String c, Color strip, Color tile) =>
      EquationArt(
        rows: 1,
        cols: 3,
        equations: const [(_across, '+')],
        faces: {
          (0, 0): ('6', Pal.paper),
          (0, 1): (a, tile),
          (0, 2): (c, Pal.paper),
        },
        stripColors: {0: strip},
      );

  Widget _step(String title, String text, Widget art) => Padding(
    padding: const EdgeInsets.only(bottom: 18),
    child: GamePanel(
      padding: const EdgeInsets.all(16),
      child: Column(
        children: [
          SizedBox(height: 60, child: Center(child: art)),
          const SizedBox(height: 12),
          Text(
            title,
            textAlign: TextAlign.center,
            style: const TextStyle(
              fontSize: 20,
              fontWeight: FontWeight.w700,
              color: GameColors.sun,
            ),
          ),
          const SizedBox(height: 4),
          Text(
            text,
            textAlign: TextAlign.center,
            style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w600),
          ),
        ],
      ),
    ),
  );

  @override
  Widget build(BuildContext context) => Scaffold(
    body: Notebook(
      child: SafeArea(
        child: Column(
          children: [
            const Padding(
              padding: EdgeInsets.fromLTRB(16, 12, 16, 8),
              child: PageHeader('How to play'),
            ),
            Expanded(
              child: ListView(
                padding: const EdgeInsets.fromLTRB(20, 8, 20, 12),
                children: [
                  _step(
                    'Fill the blanks',
                    'Drag a tile onto a blank, or tap the tile and then the '
                        'blank.',
                    _row(null, '10', Pal.indigo, Pal.tile),
                  ),
                  _step(
                    'Make it true',
                    'Every equation, across and down, must be true. A right '
                        'one turns green.',
                    _row('4', '10', Pal.right, Pal.rightTile),
                  ),
                  _step(
                    'Fix mistakes',
                    'A wrong equation shakes and turns red. Tap a placed tile '
                        'to take it back.',
                    _row('5', '10', Pal.wrong, Pal.tile),
                  ),
                  _step(
                    'One answer',
                    'Each tile is used once and there is only one solution. '
                        'You never have to guess.',
                    const Icon(
                      Icons.lightbulb_rounded,
                      size: 56,
                      color: Pal.tile,
                    ),
                  ),
                ],
              ),
            ),
            Padding(
              padding: const EdgeInsets.fromLTRB(28, 4, 28, 14),
              child: ChunkyButton(
                label: 'GOT IT',
                height: 54,
                onPressed: () => Navigator.of(context).pop(),
              ),
            ),
          ],
        ),
      ),
    ),
  );
}
