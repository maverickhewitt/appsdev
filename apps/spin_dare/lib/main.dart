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
  runApp(const SpinDareApp());
  // Consent + ads start after the first frame so the app opens instantly.
  MavAds.instance.init(ids: releaseAdUnits, policy: adPolicy);
}

class SpinDareApp extends StatelessWidget {
  const SpinDareApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'Spin Dare',
      debugShowCheckedModeBanner: false,
      theme: buildTheme(),
      // Everything is laid out for up to 130% text.
      builder: (_, child) =>
          MediaQuery.withClampedTextScaling(maxScaleFactor: 1.3, child: child!),
      home: const HomeScreen(),
    );
  }
}
