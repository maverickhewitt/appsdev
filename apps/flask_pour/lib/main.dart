import 'package:flutter/services.dart';
import 'package:mav_ads/mav_ads.dart';
import 'package:material_ui/material_ui.dart';

import 'ads_config.dart';
import 'screens/home_screen.dart';
import 'services/music.dart';
import 'services/progress.dart';
import 'theme.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  await SystemChrome.setPreferredOrientations([DeviceOrientation.portraitUp]);
  await Progress.load();
  runApp(const FlaskPourApp());
  Music.instance?.start();
  // Consent + ads start after the first frame so the app opens instantly.
  MavAds.instance.init(ids: releaseAdUnits, policy: adPolicy);
}

class FlaskPourApp extends StatelessWidget {
  const FlaskPourApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'Flask Pour',
      debugShowCheckedModeBanner: false,
      theme: buildTheme(),
      home: const HomeScreen(),
    );
  }
}
