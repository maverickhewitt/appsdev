import 'package:mav_ads/mav_ads.dart';
import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';

import '../services/feedback.dart';
import '../services/progress.dart';
import 'common.dart';

/// Offers a premium item: a video opens it until the app closes, streak stars
/// open it forever. [onUnlocked] says whether a video was watched.
Future<void> offerUnlock(
  BuildContext context, {
  required String id,
  required String name,
  required int cost,
  required void Function(bool viaVideo) onUnlocked,
}) async {
  final p = Progress.instance;
  final stars = p.streak.stars;
  final choice = await showPartyDialog<String>(
    context: context,
    icon: Icons.lock_open_rounded,
    title: name,
    titleColor: GameColors.sun,
    message:
        'You have $stars streak ${stars == 1 ? 'star' : 'stars'}. '
        'Open the app each day to earn more.',
    dismissible: true,
    actions: (ctx) => [
      ChunkyButton(
        label: 'Open for now',
        icon: Icons.ondemand_video_rounded,
        color: GameColors.sun,
        height: 54,
        fontSize: 20,
        onPressed: () => Navigator.of(ctx).pop('video'),
      ),
      ChunkyButton(
        label: 'Keep: $cost stars',
        icon: Icons.star_rounded,
        color: GameColors.mint,
        height: 54,
        fontSize: 20,
        onPressed: stars < cost ? null : () => Navigator.of(ctx).pop('stars'),
      ),
      ChunkyButton(
        label: 'Not now',
        color: GameColors.lilac,
        height: 46,
        fontSize: 18,
        onPressed: () => Navigator.of(ctx).pop(),
      ),
    ],
  );
  if (!context.mounted) return;
  if (choice == 'stars' && p.buy(id, cost)) {
    Fx.play(Sfx.bonus);
    onUnlocked(false);
  } else if (choice == 'video') {
    final shown = MavAds.instance.showRewarded(
      onReward: () {
        p.unlockForSession(id);
        onUnlocked(true);
      },
    );
    if (!shown) showSnack(context, 'No video available. Try again soon.');
  }
}

class LockBadge extends StatelessWidget {
  const LockBadge({super.key});

  @override
  Widget build(BuildContext context) => Container(
    width: 34,
    height: 34,
    decoration: BoxDecoration(
      color: GameColors.sun,
      shape: BoxShape.circle,
      border: Border.all(color: GameStyle.of(context).outline, width: 3),
    ),
    child: Icon(
      Icons.lock_rounded,
      size: 18,
      color: GameStyle.of(context).outline,
    ),
  );
}
