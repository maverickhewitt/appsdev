import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';

import '../game/decks.dart';
import '../services/progress.dart';
import '../theme.dart';
import '../widgets/common.dart';
import '../widgets/unlock.dart';

typedef DeckChoice = ({Deck deck, bool viaVideo});

IconData deckIcon(Deck d) => switch (d.id) {
  'friends' => Icons.groups_rounded,
  'funny' => Icons.sentiment_very_satisfied_rounded,
  'icebreakers' => Icons.ac_unit_rounded,
  'cozy' => Icons.local_fire_department_rounded,
  'showtime' => Icons.theater_comedy_rounded,
  _ => Icons.celebration_rounded,
};

Color deckColor(Deck d) => switch (d.id) {
  'friends' => GameColors.mint,
  'funny' => GameColors.sun,
  'icebreakers' => GameColors.sky,
  'cozy' => GameColors.peach,
  'showtime' => GameColors.lilac,
  _ => GameColors.coral,
};

/// Picks a prompt deck; pops with a [DeckChoice].
class DeckScreen extends StatefulWidget {
  const DeckScreen({super.key, required this.current});
  final Deck current;

  @override
  State<DeckScreen> createState() => _DeckScreenState();
}

class _DeckScreenState extends State<DeckScreen> {
  void _tap(Deck d) {
    void done(bool viaVideo) {
      if (mounted) {
        Navigator.of(context).pop<DeckChoice>((deck: d, viaVideo: viaVideo));
      }
    }

    if (Progress.instance.deckOpen(d)) {
      done(false);
    } else {
      offerUnlock(
        context,
        id: Progress.deckKey(d),
        name: d.name,
        cost: Progress.deckCost,
        onUnlocked: done,
      );
    }
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    body: CarnivalBackground(
      child: SafeArea(
        child: Column(
          children: [
            const ScreenHeader(title: 'Prompt Decks'),
            Expanded(
              child: ListView(
                padding: const EdgeInsets.fromLTRB(18, 10, 18, 24),
                children: [
                  for (final d in decks)
                    Padding(
                      padding: const EdgeInsets.only(bottom: 16),
                      child: DeckTile(
                        deck: d,
                        onTap: () => _tap(d),
                        trailing: !Progress.instance.deckOpen(d)
                            ? const LockBadge()
                            : d.id == widget.current.id
                            ? const Icon(
                                Icons.check_circle_rounded,
                                color: AppColors.ink,
                                size: 32,
                              )
                            : null,
                      ),
                    ),
                ],
              ),
            ),
          ],
        ),
      ),
    ),
  );
}

class DeckTile extends StatelessWidget {
  const DeckTile({
    super.key,
    required this.deck,
    required this.onTap,
    this.trailing,
  });
  final Deck deck;
  final VoidCallback onTap;
  final Widget? trailing;

  @override
  Widget build(BuildContext context) => Semantics(
    button: true,
    child: GestureDetector(
      onTap: onTap,
      child: GamePanel(
        color: deckColor(deck),
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
        radius: 22,
        child: Row(
          children: [
            Icon(deckIcon(deck), size: 40, color: AppColors.ink),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  FittedBox(
                    fit: BoxFit.scaleDown,
                    child: Text(
                      deck.name,
                      style: const TextStyle(
                        fontSize: 21,
                        fontWeight: FontWeight.w700,
                        color: AppColors.ink,
                      ),
                    ),
                  ),
                  Text(
                    '${deck.blurb}\n${deck.size} prompts',
                    style: const TextStyle(
                      fontSize: 15,
                      fontWeight: FontWeight.w500,
                      color: AppColors.ink,
                    ),
                  ),
                ],
              ),
            ),
            if (trailing != null) ...[const SizedBox(width: 8), trailing!],
          ],
        ),
      ),
    ),
  );
}
