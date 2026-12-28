import 'package:mav_ads/mav_ads.dart';
import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';

import '../game/hex_grid.dart';
import 'bubble_art.dart';

/// Popup in the look of `showGameDialog`, but with free content that scrolls
/// if a small screen or large text needs it.
Future<T?> showBopDialog<T>({
  required BuildContext context,
  required String title,
  required List<Widget> Function(BuildContext ctx) children,
  bool dismissible = false,
}) => showGeneralDialog<T>(
  context: context,
  barrierDismissible: dismissible,
  barrierLabel: title,
  barrierColor: Colors.black.withValues(alpha: 0.6),
  transitionDuration: const Duration(milliseconds: 260),
  pageBuilder: (ctx, _, _) => PopScope(
    canPop: dismissible,
    child: SafeArea(
      child: Center(
        child: SingleChildScrollView(
          padding: const EdgeInsets.fromLTRB(24, 12, 24, 18),
          child: Material(
            type: MaterialType.transparency,
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 400),
              child: GamePanel(
                padding: const EdgeInsets.fromLTRB(20, 18, 20, 16),
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    FittedBox(
                      fit: BoxFit.scaleDown,
                      child: OutlinedText(
                        title,
                        size: 32,
                        color: GameColors.sun,
                      ),
                    ),
                    const SizedBox(height: 10),
                    ...children(ctx),
                  ],
                ),
              ),
            ),
          ),
        ),
      ),
    ),
  ),
  transitionBuilder: (ctx, anim, _, child) => ScaleTransition(
    scale: CurvedAnimation(parent: anim, curve: Curves.easeOutBack),
    child: FadeTransition(opacity: anim, child: child),
  ),
);

/// White body text on a panel.
class DialogText extends StatelessWidget {
  const DialogText(this.text, {super.key, this.align = TextAlign.center});
  final String text;
  final TextAlign align;

  @override
  Widget build(BuildContext context) => Text(
    text,
    textAlign: align,
    style: const TextStyle(
      fontFamily: gameFont,
      fontWeight: FontWeight.w600,
      fontSize: 17,
      height: 1.2,
      color: Colors.white,
    ),
  );
}

/// Button that plays a rewarded video. If none is loaded it says so right
/// below itself, where a snack bar would be hidden behind the dialog.
class VideoButton extends StatefulWidget {
  const VideoButton({
    super.key,
    required this.label,
    required this.onReward,
    this.color = GameColors.mint,
  });
  final String label;
  final VoidCallback onReward;
  final Color color;

  @override
  State<VideoButton> createState() => _VideoButtonState();
}

class _VideoButtonState extends State<VideoButton> {
  bool _missing = false;

  void _watch() {
    final shown = MavAds.instance.showRewarded(onReward: widget.onReward);
    if (mounted) setState(() => _missing = !shown);
  }

  @override
  Widget build(BuildContext context) => Column(
    mainAxisSize: MainAxisSize.min,
    children: [
      ChunkyButton(
        label: widget.label,
        icon: Icons.ondemand_video_rounded,
        color: widget.color,
        height: 56,
        fontSize: 21,
        onPressed: _watch,
      ),
      if (_missing)
        const Padding(
          padding: EdgeInsets.only(top: 8),
          child: DialogText('No video available. Try again soon.'),
        ),
    ],
  );
}

/// Three stars, [earned] of them filled.
class StarRow extends StatelessWidget {
  const StarRow(this.earned, {super.key, this.size = 56});
  final int earned;
  final double size;

  @override
  Widget build(BuildContext context) {
    final outline = GameStyle.of(context).outline;
    return Semantics(
      label: '$earned of 3 stars',
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          for (var i = 0; i < 3; i++)
            Stack(
              alignment: Alignment.center,
              children: [
                Icon(Icons.star_rounded, size: size, color: outline),
                Icon(
                  Icons.star_rounded,
                  size: size * 0.74,
                  color: i < earned
                      ? const Color(0xFFFFD42E)
                      : const Color(0xFFB9849F),
                ),
              ],
            ),
        ],
      ),
    );
  }
}

/// How to play; also opened by the ? buttons.
Future<void> showHelp(BuildContext context) {
  Widget line(Widget icon, String text) => Padding(
    padding: const EdgeInsets.only(bottom: 12),
    child: Row(
      children: [
        SizedBox(width: 44, child: Center(child: icon)),
        const SizedBox(width: 10),
        Expanded(child: DialogText(text, align: TextAlign.left)),
      ],
    ),
  );
  Widget symbol(IconData icon) => Icon(icon, size: 36, color: GameColors.sun);

  return showBopDialog<void>(
    context: context,
    title: 'HOW TO PLAY',
    dismissible: true,
    children: (ctx) => [
      line(
        symbol(Icons.touch_app_rounded),
        'Drag to aim and let go to shoot. Shots bounce off the walls.',
      ),
      line(
        const BubbleIcon(1, size: 38),
        'Join 3 or more of one color to pop them. Whatever hangs below falls '
        'for bonus points.',
      ),
      line(
        symbol(Icons.swap_horiz_rounded),
        'Tap the launcher to swap your two bubbles.',
      ),
      line(
        const BubbleIcon(Kind.star, size: 38),
        'In star levels, pop the bubbles that hold the stars to free them.',
      ),
      line(
        const BubbleIcon(Kind.rainbow, size: 38),
        'A rainbow pops every color it touches.',
      ),
      line(
        const BubbleIcon(Kind.fireball, size: 38),
        'A fireball blasts everything around it.',
      ),
      const SizedBox(height: 4),
      ChunkyButton(
        label: 'GOT IT',
        height: 54,
        onPressed: () => Navigator.of(ctx).pop(),
      ),
    ],
  );
}
