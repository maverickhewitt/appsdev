import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';

import '../game/zap_game.dart';
import '../services/progress.dart';
import '../theme.dart';
import 'piece_icons.dart';

/// Short how-to-play, shown once and again from the ? buttons.
Future<void> showHelp(BuildContext context) {
  Progress.instance.helpSeen = true;
  Widget row(Widget icon, String text) => Padding(
    padding: const EdgeInsets.only(bottom: 10),
    child: Row(
      children: [
        SizedBox(width: 36, child: Center(child: icon)),
        const SizedBox(width: 10),
        Expanded(
          child: Text(
            text,
            style: const TextStyle(
              fontFamily: gameFont,
              fontWeight: FontWeight.w600,
              fontSize: 16,
              color: Colors.white,
            ),
          ),
        ),
      ],
    ),
  );
  return showGameDialog<void>(
    context: context,
    title: 'HOW TO PLAY',
    titleColor: GameColors.sun,
    dismissible: true,
    actions: (ctx) => [
      // The kit's dialog does not scroll; big text sizes may need it.
      ConstrainedBox(
        constraints: BoxConstraints(
          maxHeight: MediaQuery.sizeOf(ctx).height * 0.56,
        ),
        child: SingleChildScrollView(
          child: Column(
            children: [
              row(
                const Icon(Icons.swipe_down_rounded, color: Neon.cyan),
                'Drag down to aim, let go to fire.',
              ),
              row(
                const Icon(Icons.looks_3_rounded, color: Color(0xFFFF77C8)),
                'Each hit takes 1 off a brick. At 0 it breaks.',
              ),
              row(
                const PickupIcon(Cell.plusBall, size: 28),
                '+1 ball from the next volley.',
              ),
              row(
                const PickupIcon(Cell.laserRow, size: 28),
                'Lasers hit a whole row or column.',
              ),
              row(
                const PickupIcon(Cell.gem, size: 28),
                'Gems buy new ball skins.',
              ),
              row(
                const Icon(Icons.warning_rounded, color: Neon.danger),
                'Bricks drop after each volley. Stay above the red line!',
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
}
