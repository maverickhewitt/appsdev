import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';

import '../game/crown_game.dart';
import '../widgets/board_painter.dart';
import '../widgets/board_view.dart';

/// How to play, with small real boards. Shown once before the first board
/// and from every ? button.
class HelpScreen extends StatelessWidget {
  const HelpScreen({super.key});

  static const _regions = [0, 0, 1, 1, 2, 0, 1, 1, 2, 2, 3, 3, 2, 3, 3, 3];

  static Widget _board(String drawing) => StillBoard(
    BoardScene(size: 4, regions: _regions, marks: marksFrom(drawing)),
  );

  static Widget _cell(Mark mark) => Expanded(
    child: StillBoard(
      BoardScene(
        size: 1,
        regions: const [1],
        marks: {if (mark != Mark.empty) 0: mark},
      ),
    ),
  );

  Widget _step(Widget picture, String title, String text) => Padding(
    padding: const EdgeInsets.only(bottom: 18),
    child: GamePanel(
      padding: const EdgeInsets.all(14),
      child: Row(
        children: [
          SizedBox(width: 104, child: picture),
          const SizedBox(width: 14),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  title,
                  style: const TextStyle(
                    fontSize: 19,
                    fontWeight: FontWeight.w700,
                    color: GameColors.sun,
                  ),
                ),
                const SizedBox(height: 4),
                Text(
                  text,
                  style: const TextStyle(
                    fontSize: 15,
                    fontWeight: FontWeight.w500,
                    height: 1.25,
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    ),
  );

  @override
  Widget build(BuildContext context) => Scaffold(
    body: GameBackground(
      child: SafeArea(
        child: Column(
          children: [
            const Padding(
              padding: EdgeInsets.fromLTRB(20, 14, 20, 10),
              child: FittedBox(
                fit: BoxFit.scaleDown,
                child: OutlinedText(
                  'HOW TO PLAY',
                  size: 34,
                  color: GameColors.sun,
                ),
              ),
            ),
            Expanded(
              child: ListView(
                padding: const EdgeInsets.fromLTRB(16, 4, 16, 0),
                children: [
                  _step(
                    _board('.o.....oo.....o.'),
                    'One crown each',
                    'Every row, every column and every colored region holds '
                        'exactly one crown.',
                  ),
                  _step(
                    _board('xxx.xoxxxxx..x..'),
                    'Never touching',
                    'Two crowns may not be neighbors, not even diagonally.',
                  ),
                  _step(
                    Row(
                      children: [
                        _cell(Mark.empty),
                        const SizedBox(width: 3),
                        _cell(Mark.cross),
                        const SizedBox(width: 3),
                        _cell(Mark.crown),
                      ],
                    ),
                    'Tap to mark',
                    'One tap puts an × where no crown can be. A second tap '
                        'makes it a crown, a third clears it.',
                  ),
                  _step(
                    _board('xxxx............'),
                    'Drag for many ×',
                    'Slide over cells to cross them all out. Start on an × '
                        'to rub them out again.',
                  ),
                  _step(
                    const Icon(
                      Icons.lightbulb_rounded,
                      size: 76,
                      color: GameColors.sun,
                    ),
                    'No guessing',
                    'Every board has one answer that logic can find. Stuck? '
                        'A hint shows the next step and explains why.',
                  ),
                ],
              ),
            ),
            Padding(
              padding: const EdgeInsets.fromLTRB(28, 10, 28, 14),
              child: ChunkyButton(
                label: 'GOT IT',
                icon: Icons.check_rounded,
                height: 56,
                onPressed: () => Navigator.of(context).pop(),
              ),
            ),
          ],
        ),
      ),
    ),
  );
}
