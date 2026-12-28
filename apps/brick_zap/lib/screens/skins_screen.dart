import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';

import '../game/skins.dart';
import '../game/zap_game.dart';
import '../services/feedback.dart';
import '../services/progress.dart';
import '../theme.dart';
import '../widgets/piece_icons.dart';
import '../widgets/screen_header.dart';

/// Ball looks, bought with gems from the board.
class SkinsScreen extends StatefulWidget {
  const SkinsScreen({super.key});

  @override
  State<SkinsScreen> createState() => _SkinsScreenState();
}

class _SkinsScreenState extends State<SkinsScreen> {
  void _choose(int i) {
    final p = Progress.instance;
    final isNew = !p.ownsSkin(i);
    final messenger = ScaffoldMessenger.of(context)..hideCurrentSnackBar();
    if (!p.chooseSkin(i)) {
      Fx.play(Sfx.error);
      messenger.showSnackBar(
        SnackBar(
          content: Text(
            'You need ${ballSkins[i].price - p.gems} more gems for '
            '${ballSkins[i].name}.',
          ),
        ),
      );
      return;
    }
    Fx.play(isNew ? Sfx.bonus : Sfx.tap);
    setState(() {});
  }

  @override
  Widget build(BuildContext context) {
    final p = Progress.instance;
    return Scaffold(
      body: GameBackground(
        child: SafeArea(
          child: Column(
            children: [
              ScreenHeader('BALL SKINS', trailing: GemChip(p.gems)),
              Expanded(
                child: GridView.builder(
                  padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
                  gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
                    crossAxisCount: 2,
                    mainAxisExtent: 182,
                    crossAxisSpacing: 14,
                    mainAxisSpacing: 16,
                  ),
                  itemCount: ballSkins.length,
                  itemBuilder: (_, i) => _tile(p, i),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _tile(Progress p, int i) {
    final skin = ballSkins[i];
    final owned = p.ownsSkin(i), used = p.skin == i;
    return GamePanel(
      padding: const EdgeInsets.fromLTRB(10, 10, 10, 10),
      radius: 22,
      child: Column(
        children: [
          Expanded(child: FittedBox(child: BallIcon(skin, size: 72))),
          FittedBox(
            fit: BoxFit.scaleDown,
            child: Text(
              skin.name,
              style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w700),
            ),
          ),
          const SizedBox(height: 6),
          ChunkyButton(
            label: used
                ? 'IN USE'
                : owned
                ? 'USE'
                : '${skin.price}',
            trailing: owned ? null : const PickupIcon(Cell.gem, size: 22),
            color: used
                ? Neon.lime
                : owned
                ? Neon.iris
                : p.gems >= skin.price
                ? GameColors.sun
                : const Color(0xFFA6AAC9),
            height: 42,
            fontSize: 17,
            depth: 5,
            radius: 16,
            onPressed: () => _choose(i),
          ),
        ],
      ),
    );
  }
}
