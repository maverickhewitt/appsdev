import 'package:mav_ads/mav_ads.dart';
import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';
import 'package:url_launcher/url_launcher.dart';

import '../ads_config.dart';
import '../services/music.dart';
import '../services/progress.dart';

class SettingsScreen extends StatefulWidget {
  const SettingsScreen({super.key});

  @override
  State<SettingsScreen> createState() => _SettingsScreenState();
}

class _SettingsScreenState extends State<SettingsScreen> {
  void _open(String url) =>
      launchUrl(Uri.parse(url), mode: LaunchMode.externalApplication);

  void _credits() => showGameDialog<void>(
    context: context,
    icon: Icons.menu_book_rounded,
    title: 'WORD LISTS',
    dismissible: true,
    message:
        'Our words are a hand-checked selection from SCOWL, '
        'copyright 2000-2016 by Kevin Atkinson, used with thanks '
        'under its free license.',
    actions: (ctx) => [
      ChunkyButton(label: 'OK', onPressed: () => Navigator.of(ctx).pop()),
    ],
  );

  Widget _toggle(
    String label,
    IconData icon,
    bool value,
    ValueChanged<bool> onChanged,
  ) => SwitchListTile(
    title: Text(
      label,
      style: const TextStyle(fontSize: 20, fontWeight: FontWeight.w700),
    ),
    secondary: Icon(icon, size: 28),
    value: value,
    onChanged: (v) => setState(() => onChanged(v)),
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
                    tooltip: 'Back',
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
                      _toggle(
                        'Sound',
                        Icons.volume_up_rounded,
                        p.sound,
                        (v) => p.sound = v,
                      ),
                      _toggle('Music', Icons.music_note_rounded, p.music, (v) {
                        p.music = v;
                        Music.instance?.refresh();
                      }),
                      _toggle(
                        'Vibration',
                        Icons.vibration_rounded,
                        p.vibration,
                        (v) => p.vibration = v,
                      ),
                    ],
                  ),
                ),
              ),
              const SizedBox(height: 20),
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
              const SizedBox(height: 12),
              ChunkyButton(
                label: 'Word list credits',
                icon: Icons.menu_book_rounded,
                color: GameColors.sky,
                onPressed: _credits,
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
