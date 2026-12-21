import 'package:mav_ads/mav_ads.dart';
import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';

import '../game/scanner_widgets.dart';
import '../game/skins.dart';
import '../services/progress.dart';
import 'duel_screen.dart';
import 'party_screen.dart';
import 'scanner_screen.dart';
import 'settings_screen.dart';
import 'skins_screen.dart';

class HomeScreen extends StatefulWidget {
  const HomeScreen({super.key});

  @override
  State<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends State<HomeScreen>
    with SingleTickerProviderStateMixin {
  late final AnimationController _pulse = AnimationController(
    vsync: this,
    duration: const Duration(milliseconds: 2200),
  )..repeat();

  @override
  void dispose() {
    _pulse.dispose();
    super.dispose();
  }

  Future<void> _open(Widget screen) async {
    await Navigator.of(
      context,
    ).push(MaterialPageRoute<void>(builder: (_) => screen));
    if (mounted) setState(() {});
  }

  @override
  Widget build(BuildContext context) {
    final p = Progress.instance;
    final skin = skinById(p.activeSkin);
    return Scaffold(
      body: GameBackground(
        child: SafeArea(
          child: Column(
            children: [
              Padding(
                padding: const EdgeInsets.fromLTRB(16, 12, 16, 0),
                child: Row(
                  children: [
                    HudChip(
                      child: Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          const Icon(
                            Icons.bolt_rounded,
                            color: GameColors.sun,
                            size: 22,
                          ),
                          const SizedBox(width: 4),
                          Text('Scans ${p.totalScans}'),
                        ],
                      ),
                    ),
                    const Spacer(),
                    ChunkyIconButton(
                      icon: Icons.palette_rounded,
                      color: GameColors.lilac,
                      tooltip: 'Scanner skins',
                      onPressed: () => _open(const SkinsScreen()),
                    ),
                    const SizedBox(width: 10),
                    ChunkyIconButton(
                      icon: Icons.settings_rounded,
                      tooltip: 'Settings',
                      onPressed: () => _open(const SettingsScreen()),
                    ),
                  ],
                ),
              ),
              const Spacer(),
              AnimatedBuilder(
                animation: _pulse,
                builder: (_, _) => FingerprintPad(
                  skin: skin,
                  progress: _pulse.value,
                  scanning: true,
                  size: 132,
                  label: 'LIVE',
                  onPressStart: () => _open(const ScannerScreen()),
                  onPressEnd: () {},
                ),
              ),
              const SizedBox(height: 10),
              const Padding(
                padding: EdgeInsets.symmetric(horizontal: 20),
                child: FittedBox(
                  fit: BoxFit.scaleDown,
                  child: OutlinedText(
                    'TRUTH BUZZ',
                    size: 54,
                    color: GameColors.mint,
                  ),
                ),
              ),
              const SizedBox(height: 4),
              const Text(
                'Lie Detector Prank & Party Scanner',
                style: TextStyle(
                  fontSize: 16,
                  fontWeight: FontWeight.w600,
                  color: Colors.white70,
                ),
              ),
              const Spacer(),
              Padding(
                padding: const EdgeInsets.symmetric(horizontal: 24),
                child: GamePanel(
                  padding: const EdgeInsets.all(18),
                  child: Column(
                    children: [
                      ChunkyButton(
                        label: 'SCAN NOW',
                        icon: Icons.fingerprint_rounded,
                        height: 68,
                        fontSize: 28,
                        color: GameColors.lime,
                        onPressed: () => _open(const ScannerScreen()),
                      ),
                      const SizedBox(height: 12),
                      Row(
                        children: [
                          Expanded(
                            child: ChunkyButton(
                              label: '2P DUEL',
                              icon: Icons.groups_rounded,
                              height: 54,
                              fontSize: 18,
                              color: GameColors.sky,
                              onPressed: () => _open(const DuelScreen()),
                            ),
                          ),
                          const SizedBox(width: 10),
                          Expanded(
                            child: ChunkyButton(
                              label: 'PARTY ${p.partyRound}',
                              icon: Icons.celebration_rounded,
                              height: 54,
                              fontSize: 18,
                              color: GameColors.sun,
                              onPressed: () => _open(const PartyScreen()),
                            ),
                          ),
                        ],
                      ),
                    ],
                  ),
                ),
              ),
              const SizedBox(height: 10),
              const Text(
                'For fun & pranks only · Simulated scanner',
                style: TextStyle(
                  fontSize: 13,
                  fontWeight: FontWeight.w600,
                  color: Colors.white54,
                ),
              ),
              const Spacer(),
              const MavBannerAd(),
            ],
          ),
        ),
      ),
    );
  }
}
