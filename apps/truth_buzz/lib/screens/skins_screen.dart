import 'package:mav_ads/mav_ads.dart';
import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';

import '../game/scanner_widgets.dart';
import '../game/skins.dart';
import '../services/progress.dart';

/// Gallery of scanner skins: 2 free + 3 unlockable for 24h via rewarded ad.
class SkinsScreen extends StatefulWidget {
  const SkinsScreen({super.key});

  @override
  State<SkinsScreen> createState() => _SkinsScreenState();
}

class _SkinsScreenState extends State<SkinsScreen> {
  void _tapSkin(ScannerSkin skin) {
    final p = Progress.instance;
    final locked = skin.premium && !p.isUnlocked('skin_${skin.id}');
    if (locked) {
      final shown = MavAds.instance.showRewarded(
        onReward: () {
          p.unlockFor24Hours('skin_${skin.id}');
          p.activeSkin = skin.id;
          if (mounted) setState(() {});
        },
      );
      if (!shown) {
        ScaffoldMessenger.of(context)
          ..hideCurrentSnackBar()
          ..showSnackBar(
            const SnackBar(
              content: Text('No video available. Try again soon.'),
            ),
          );
      }
      return;
    }
    setState(() => p.activeSkin = skin.id);
  }

  @override
  Widget build(BuildContext context) {
    final p = Progress.instance;
    final s = GameStyle.of(context);
    return Scaffold(
      body: GameBackground(
        child: SafeArea(
          child: Column(
            children: [
              Padding(
                padding: const EdgeInsets.fromLTRB(16, 12, 16, 8),
                child: Row(
                  children: [
                    ChunkyIconButton(
                      icon: Icons.arrow_back_rounded,
                      onPressed: () => Navigator.of(context).pop(),
                    ),
                    const SizedBox(width: 14),
                    const Expanded(
                      child: FittedBox(
                        alignment: Alignment.centerLeft,
                        fit: BoxFit.scaleDown,
                        child: OutlinedText(
                          'SCANNER SKINS',
                          size: 30,
                          color: GameColors.lilac,
                        ),
                      ),
                    ),
                  ],
                ),
              ),
              Expanded(
                child: ListView.separated(
                  padding: const EdgeInsets.fromLTRB(16, 8, 16, 16),
                  itemCount: scannerSkins.length,
                  separatorBuilder: (_, _) => const SizedBox(height: 12),
                  itemBuilder: (_, i) {
                    final skin = scannerSkins[i];
                    final selected = p.activeSkin == skin.id;
                    final locked =
                        skin.premium && !p.isUnlocked('skin_${skin.id}');
                    return GestureDetector(
                      onTap: () => _tapSkin(skin),
                      child: GamePanel(
                        padding: const EdgeInsets.all(14),
                        radius: 24,
                        color: selected
                            ? Color.lerp(s.panel, skin.accentColor, 0.22)
                            : s.panel,
                        child: Row(
                          children: [
                            IgnorePointer(
                              child: FingerprintPad(
                                skin: skin,
                                progress: 0.72,
                                scanning: true,
                                size: 78,
                                showBadge: false,
                                onPressStart: () {},
                                onPressEnd: () {},
                              ),
                            ),
                            const SizedBox(width: 14),
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(
                                    skin.name,
                                    maxLines: 1,
                                    overflow: TextOverflow.ellipsis,
                                    style: const TextStyle(
                                      fontSize: 21,
                                      fontWeight: FontWeight.w700,
                                    ),
                                  ),
                                  Text(
                                    skin.tagline,
                                    maxLines: 1,
                                    overflow: TextOverflow.ellipsis,
                                    style: const TextStyle(
                                      fontSize: 14,
                                      fontWeight: FontWeight.w600,
                                      color: Colors.white70,
                                    ),
                                  ),
                                ],
                              ),
                            ),
                            const SizedBox(width: 8),
                            if (selected)
                              HudChip(
                                color: GameColors.lime,
                                child: Text(
                                  'ACTIVE',
                                  style: TextStyle(
                                    fontSize: 14,
                                    color: s.outline,
                                  ),
                                ),
                              )
                            else if (locked)
                              HudChip(
                                color: GameColors.sun,
                                child: Row(
                                  mainAxisSize: MainAxisSize.min,
                                  children: [
                                    Icon(
                                      Icons.ondemand_video_rounded,
                                      size: 18,
                                      color: s.outline,
                                    ),
                                    const SizedBox(width: 4),
                                    Text(
                                      '24h',
                                      style: TextStyle(
                                        fontSize: 14,
                                        color: s.outline,
                                      ),
                                    ),
                                  ],
                                ),
                              )
                            else
                              HudChip(
                                color: GameColors.mint,
                                child: Text(
                                  'USE',
                                  style: TextStyle(
                                    fontSize: 14,
                                    color: s.outline,
                                  ),
                                ),
                              ),
                          ],
                        ),
                      ),
                    );
                  },
                ),
              ),
              const MavBannerAd(),
            ],
          ),
        ),
      ),
    );
  }
}
