import 'package:mav_ads/mav_ads.dart';
import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';
import 'package:url_launcher/url_launcher.dart';

import '../ads_config.dart';
import '../services/ear.dart';
import '../services/progress.dart';

class SettingsScreen extends StatefulWidget {
  const SettingsScreen({super.key});

  @override
  State<SettingsScreen> createState() => _SettingsScreenState();
}

class _SettingsScreenState extends State<SettingsScreen> {
  void _open(String url) =>
      launchUrl(Uri.parse(url), mode: LaunchMode.externalApplication);

  Future<void> _setTalkBack(bool on) async {
    final p = Progress.instance;
    setState(() => p.talkBack = on);
    if (!on) return;
    p.micAsked = true;
    if (await Ear.allowed(ask: true) || !mounted) return;
    setState(() => p.talkBack = false);
    ScaffoldMessenger.of(context).showSnackBar(
      const SnackBar(
        content: Text('Allow the microphone for Prank Call in phone settings.'),
      ),
    );
  }

  Widget _switch(
    String title,
    IconData icon,
    bool value,
    ValueChanged<bool> onChanged, {
    String? subtitle,
  }) => SwitchListTile(
    title: Text(
      title,
      style: const TextStyle(fontSize: 20, fontWeight: FontWeight.w700),
    ),
    subtitle: subtitle == null ? null : Text(subtitle),
    secondary: Icon(icon, size: 28),
    value: value,
    onChanged: onChanged,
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
                  const OutlinedText('Settings', size: 36),
                ],
              ),
              const SizedBox(height: 24),
              GamePanel(
                padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                child: Material(
                  type: MaterialType.transparency,
                  child: Column(
                    children: [
                      _switch(
                        'Callers answer back',
                        Icons.mic_rounded,
                        p.talkBack,
                        _setTalkBack,
                        subtitle: 'Uses the microphone. Nothing is recorded.',
                      ),
                      _switch(
                        'Call music',
                        Icons.music_note_rounded,
                        p.music,
                        (v) => setState(() => p.music = v),
                      ),
                      _switch(
                        'Vibration',
                        Icons.vibration_rounded,
                        p.vibration,
                        (v) => setState(() => p.vibration = v),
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
