import 'package:mav_ads/mav_ads.dart';
import 'package:material_ui/material_ui.dart';
import 'package:url_launcher/url_launcher.dart';

import '../ads_config.dart';
import '../services/progress.dart';
import '../theme.dart';

class SettingsScreen extends StatefulWidget {
  const SettingsScreen({super.key});

  @override
  State<SettingsScreen> createState() => _SettingsScreenState();
}

class _SettingsScreenState extends State<SettingsScreen> {
  void _open(String url) =>
      launchUrl(Uri.parse(url), mode: LaunchMode.externalApplication);

  @override
  Widget build(BuildContext context) {
    final p = Progress.instance;
    return Scaffold(
      appBar: AppBar(title: const Text('Settings'), backgroundColor: bgTop),
      body: GameBackground(
        child: ListView(
          children: [
            SwitchListTile(
              title: const Text('Vibration'),
              secondary: const Icon(Icons.vibration_rounded),
              value: p.vibration,
              onChanged: (v) => setState(() => p.vibration = v),
            ),
            ListTile(
              leading: const Icon(Icons.star_rounded),
              title: const Text('Rate Arrow Exit'),
              onTap: () => _open(playStoreUrl),
            ),
            ListTile(
              leading: const Icon(Icons.apps_rounded),
              title: const Text('More games'),
              onTap: () => _open(
                'https://play.google.com/store/apps/dev?id=8070113529350949317',
              ),
            ),
            ListTile(
              leading: const Icon(Icons.privacy_tip_rounded),
              title: const Text('Privacy policy'),
              onTap: () => _open(privacyPolicyUrl),
            ),
            if (MavAds.instance.privacyOptionsRequired)
              ListTile(
                leading: const Icon(Icons.manage_accounts_rounded),
                title: const Text('Privacy settings (ads consent)'),
                onTap: MavAds.instance.showPrivacyOptions,
              ),
            const SizedBox(height: 24),
            Center(
              child: Text(
                'Best level: ${p.bestLevel}',
                style: TextStyle(color: Colors.white.withValues(alpha: 0.5)),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
