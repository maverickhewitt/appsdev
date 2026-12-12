import 'package:flutter/services.dart';
import 'package:mav_ads/mav_ads.dart';
import 'package:material_ui/material_ui.dart';

import 'ads_config.dart';
import 'screens/home_screen.dart';
import 'services/progress.dart';
import 'theme.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  await SystemChrome.setPreferredOrientations([DeviceOrientation.portraitUp]);
  await Progress.load();
  runApp(const SolitaireJoyApp());
  // Consent + ads start after the first frame so the app opens instantly.
  MavAds.instance.init(ids: releaseAdUnits);
}

class SolitaireJoyApp extends StatelessWidget {
  const SolitaireJoyApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'Solitaire Joy',
      debugShowCheckedModeBanner: false,
      theme: buildTheme(),
      home: const HomeScreen(),
    );
  }
}
