import 'package:mav_ads/mav_ads.dart';
import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';

import '../characters/character.dart';
import '../characters/face.dart';
import '../services/progress.dart';
import 'character_screen.dart';
import 'settings_screen.dart';

class HomeScreen extends StatefulWidget {
  const HomeScreen({super.key});

  @override
  State<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends State<HomeScreen> {
  Future<void> _open(Character c) async {
    await Navigator.of(context).push(
      MaterialPageRoute<void>(builder: (_) => CharacterScreen(character: c)),
    );
    if (mounted) setState(() {}); // unlock state may have changed
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: GameBackground(
        child: SafeArea(
          child: Column(
            children: [
              Padding(
                padding: const EdgeInsets.fromLTRB(20, 12, 16, 4),
                child: Row(
                  children: [
                    const Icon(
                      Icons.videocam_rounded,
                      color: GameColors.lime,
                      size: 40,
                      shadows: [
                        Shadow(color: Color(0xFF0B0D1A), offset: Offset(0, 3)),
                      ],
                    ),
                    const SizedBox(width: 8),
                    const OutlinedText('PRANK CALL', size: 36),
                    const Spacer(),
                    ChunkyIconButton(
                      icon: Icons.settings_rounded,
                      tooltip: 'Settings',
                      onPressed: () => Navigator.of(context).push(
                        MaterialPageRoute<void>(
                          builder: (_) => const SettingsScreen(),
                        ),
                      ),
                    ),
                  ],
                ),
              ),
              const Text(
                'Who should call you?',
                style: TextStyle(
                  fontSize: 18,
                  fontWeight: FontWeight.w600,
                  color: Colors.white70,
                ),
              ),
              Expanded(
                child: GridView.builder(
                  padding: const EdgeInsets.fromLTRB(16, 14, 16, 20),
                  gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
                    crossAxisCount: 2,
                    mainAxisSpacing: 18,
                    crossAxisSpacing: 14,
                    childAspectRatio: 0.78,
                  ),
                  itemCount: characters.length,
                  itemBuilder: (_, i) => _CharacterCard(
                    character: characters[i],
                    onTap: () => _open(characters[i]),
                  ),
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

class _CharacterCard extends StatelessWidget {
  const _CharacterCard({required this.character, required this.onTap});
  final Character character;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final s = GameStyle.of(context);
    final locked =
        character.premium && !Progress.instance.isUnlocked(character.id);
    return GestureDetector(
      onTap: onTap,
      child: Container(
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(24),
          border: Border.all(color: s.outline, width: 3.5),
          boxShadow: [BoxShadow(color: s.outline, offset: const Offset(0, 6))],
        ),
        child: ClipRRect(
          borderRadius: BorderRadius.circular(20),
          child: Stack(
            children: [
              Positioned.fill(
                bottom: 40,
                child: CharacterFace(look: character.look, animate: false),
              ),
              Positioned(
                left: 0,
                right: 0,
                bottom: 0,
                height: 44,
                child: Container(
                  color: s.panel,
                  alignment: Alignment.center,
                  child: Text(
                    character.name,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(
                      fontSize: 18,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                ),
              ),
              if (locked)
                Positioned(
                  top: 8,
                  right: 8,
                  child: HudChip(
                    color: GameColors.sun,
                    child: Row(
                      children: [
                        Icon(Icons.lock_rounded, size: 18, color: s.outline),
                        const SizedBox(width: 2),
                        Icon(
                          Icons.play_arrow_rounded,
                          size: 20,
                          color: s.outline,
                        ),
                      ],
                    ),
                  ),
                )
              else if (!character.premium)
                const Positioned(
                  top: 8,
                  right: 8,
                  child: HudChip(
                    color: GameColors.lime,
                    child: Text(
                      'FREE',
                      style: TextStyle(color: Color(0xFF0B0D1A), fontSize: 14),
                    ),
                  ),
                ),
            ],
          ),
        ),
      ),
    );
  }
}
