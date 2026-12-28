import 'package:flutter/services.dart';
import 'package:mav_ads/mav_ads.dart';
import 'package:material_ui/material_ui.dart';

import 'ads_config.dart';
import 'screens/game_screen.dart';
import 'services/progress.dart';
import 'theme.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  await SystemChrome.setPreferredOrientations([DeviceOrientation.portraitUp]);
  await Progress.load();
  runApp(const SplinterStreetApp());
  // Consent + ads start after the first frame so the app opens instantly.
  MavAds.instance.init(ids: releaseAdUnits, policy: adPolicy);
}

class SplinterStreetApp extends StatelessWidget {
  const SplinterStreetApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'Splinter Street',
      debugShowCheckedModeBanner: false,
      theme: buildTheme(),
      home: const GameScreen(),
    );
  }
}
