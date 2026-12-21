import 'package:mav_ads/mav_ads.dart';
import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';
import 'package:url_launcher/url_launcher.dart';

import '../ads_config.dart';
import '../services/progress.dart';

class SettingsScreen extends StatefulWidget {
  const SettingsScreen({super.key});

  @override
  State<SettingsScreen> createState() => _SettingsScreenState();
}

class _SettingsScreenState extends State<SettingsScreen> {
  void _open(String url) =>
      launchUrl(Uri.parse(url), mode: LaunchMode.externalApplication);

  Future<void> _showPrankTip() => showGameDialog<void>(
    context: context,
    icon: Icons.auto_awesome_rounded,
    iconColor: GameColors.sun,
    title: 'SECRET PRANK\nCONTROL',
    titleColor: GameColors.sun,
    message:
        'On the Fingerprint Scanner screen, discreetly tap the 3 tiny dots '
        'below the pad before your friend scans:\n\n'
        '• Left dot = Force TRUTH\n'
        '• Center dot = Random\n'
        '• Right dot = Force LIE!',
    dismissible: true,
    actions: (ctx) => [
      ChunkyButton(
        label: 'GOT IT!',
        color: GameColors.mint,
        onPressed: () => Navigator.of(ctx).pop(),
      ),
    ],
  );

  @override
  Widget build(BuildContext context) {
    final p = Progress.instance;
    return Scaffold(
      body: GameBackground(
        child: SafeArea(
          child: ListView(
            padding: const EdgeInsets.all(20),
            children: [
              Row(
                children: [
                  ChunkyIconButton(
                    icon: Icons.arrow_back_rounded,
                    onPressed: () => Navigator.of(context).pop(),
                  ),
                  const SizedBox(width: 16),
                  const Expanded(
                    child: FittedBox(
                      alignment: Alignment.centerLeft,
                      fit: BoxFit.scaleDown,
                      child: OutlinedText('Settings', size: 36),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 24),
              GamePanel(
                padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                child: Material(
                  type: MaterialType.transparency,
                  child: Column(
                    children: [
                      SwitchListTile(
                        title: const Text(
                          'Sound effects',
                          style: TextStyle(
                            fontSize: 20,
                            fontWeight: FontWeight.w700,
                          ),
                        ),
                        secondary: const Icon(
                          Icons.volume_up_rounded,
                          size: 28,
                        ),
                        value: p.sound,
                        onChanged: (v) => setState(() => p.sound = v),
                      ),
                      SwitchListTile(
                        title: const Text(
                          'Vibration',
                          style: TextStyle(
                            fontSize: 20,
                            fontWeight: FontWeight.w700,
                          ),
                        ),
                        secondary: const Icon(
                          Icons.vibration_rounded,
                          size: 28,
                        ),
                        value: p.vibration,
                        onChanged: (v) => setState(() => p.vibration = v),
                      ),
                    ],
                  ),
                ),
              ),
              const SizedBox(height: 20),
              ChunkyButton(
                label: 'How to prank',
                icon: Icons.lightbulb_rounded,
                color: GameColors.sky,
                onPressed: _showPrankTip,
              ),
              const SizedBox(height: 12),
              ChunkyButton(
                label: 'Rate us',
                icon: Icons.star_rounded,
                color: GameColors.sun,
                onPressed: () => _open(playStoreUrl),
              ),
              const SizedBox(height: 12),
              ChunkyButton(
                label: 'More games',
                icon: Icons.sports_esports_rounded,
                color: GameColors.mint,
                onPressed: () => _open(moreAppsUrl),
              ),
              const SizedBox(height: 12),
              ChunkyButton(
                label: 'Privacy policy',
                icon: Icons.privacy_tip_rounded,
                color: GameColors.lilac,
                onPressed: () => _open(privacyPolicyUrl),
              ),
              if (MavAds.instance.privacyOptionsRequired) ...[
                const SizedBox(height: 12),
                ChunkyButton(
                  label: 'Ad privacy settings',
                  icon: Icons.manage_accounts_rounded,
                  color: GameColors.peach,
                  fontSize: 20,
                  onPressed: MavAds.instance.showPrivacyOptions,
                ),
              ],
            ],
          ),
        ),
      ),
    );
  }
}
