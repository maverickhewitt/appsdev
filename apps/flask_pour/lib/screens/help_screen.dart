import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';

import '../services/progress.dart';
import '../widgets/flask_paint.dart';

/// How to play, with pictures.
class HelpScreen extends StatelessWidget {
  const HelpScreen({super.key});

  Widget _card(String text, Widget picture) => Padding(
    padding: const EdgeInsets.only(bottom: 16),
    child: GamePanel(
      padding: const EdgeInsets.all(14),
      child: Row(
        children: [
          // Glass needs a light wall behind it.
          Container(
            width: 122,
            padding: const EdgeInsets.all(6),
            decoration: BoxDecoration(
              color: const Color(0xFFDDF4FF),
              borderRadius: BorderRadius.circular(16),
            ),
            child: FittedBox(fit: BoxFit.scaleDown, child: picture),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Text(
              text,
              style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w600),
            ),
          ),
        ],
      ),
    ),
  );

  @override
  Widget build(BuildContext context) {
    final symbols = Progress.instance.patterns;
    FlaskArt art(List<List<int>> flasks, {int lifted = -1, int hidden = 0}) =>
        FlaskArt(
          flasks: flasks,
          flaskWidth: 28,
          gap: 0.4,
          lifted: lifted,
          hidden: hidden,
          symbols: symbols,
        );
    return Scaffold(
      body: LabBackground(
        child: SafeArea(
          child: ListView(
            padding: const EdgeInsets.all(20),
            children: [
              Row(
                children: [
                  ChunkyIconButton(
                    icon: Icons.arrow_back_rounded,
                    tooltip: 'Back',
                    onPressed: () => Navigator.of(context).pop(),
                  ),
                  const SizedBox(width: 16),
                  const Expanded(
                    child: FittedBox(
                      alignment: Alignment.centerLeft,
                      fit: BoxFit.scaleDown,
                      child: OutlinedText('How to play', size: 34),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 20),
              _card(
                'Tap a flask to pick it up, then tap another to pour.',
                art([
                  [1, 2],
                  [1, 2, 2],
                ], lifted: 0),
              ),
              _card(
                'Pour onto the same color, or into an empty flask. '
                'It must have room.',
                art([
                  [3, 4, 1],
                  [2, 1],
                  [],
                ]),
              ),
              _card(
                'Fill a flask with one color to cork it. Cork every color '
                'to win.',
                art([
                  [4, 4, 4, 4],
                  [2, 2, 2, 2],
                ]),
              ),
              _card(
                'Mystery levels hide the lower layers. They show up once '
                'they reach the top.',
                art([
                  [1, 3, 2, 4],
                  [2, 4, 3, 1],
                ], hidden: 3),
              ),
              _card(
                'Fewer pours earn more stars. Stuck? Undo a pour, start '
                'over, or watch a video for one more tube.',
                art([
                  [1, 1, 3],
                  [3, 3],
                  [],
                ]),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
