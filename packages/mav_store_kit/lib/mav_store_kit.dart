/// Renders Play Store pictures and launcher icons from real app widgets.
///
/// Use from `tool/store_test.dart` in an app and run it with
/// `flutter test tool/store_test.dart`.
library;

import 'dart:convert';
import 'dart:io';
import 'dart:ui' as ui;

import 'package:flutter/rendering.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:image/image.dart' as img;
import 'package:material_ui/material_ui.dart';
import 'package:mav_ui/mav_ui.dart';

bool _fontsLoaded = false;

/// Loads the fonts bundled with the app (Fredoka and Material icons); tests
/// draw every letter as a box otherwise.
Future<void> loadAppFonts() async {
  if (_fontsLoaded) return;
  _fontsLoaded = true;
  final manifest =
      jsonDecode(await rootBundle.loadString('FontManifest.json')) as List;
  for (final family in manifest.cast<Map<String, dynamic>>()) {
    final loader = FontLoader(family['family'] as String);
    for (final font in (family['fonts'] as List).cast<Map<String, dynamic>>()) {
      loader.addFont(rootBundle.load(font['asset'] as String));
    }
    await loader.load();
  }
}

final _shotKey = GlobalKey();

/// Pumps [child] at [size] logical pixels, ready for [_save].
Future<void> _stage(
  WidgetTester tester,
  Widget child,
  Size size,
  double pixelRatio,
) async {
  await tester.runAsync(loadAppFonts);
  tester.view.physicalSize = size * pixelRatio;
  tester.view.devicePixelRatio = pixelRatio;
  await tester.pumpWidget(
    Directionality(
      textDirection: TextDirection.ltr,
      child: RepaintBoundary(key: _shotKey, child: child),
    ),
  );
}

Future<void> _save(
  WidgetTester tester,
  String path,
  double pixelRatio, {
  bool transparent = false,
}) async {
  // Boxes and texts are painted without shadows in tests; paint them for real.
  debugDisableShadows = false;
  void repaint(RenderObject o) {
    o.markNeedsPaint();
    o.visitChildren(repaint);
  }

  final boundary =
      _shotKey.currentContext!.findRenderObject()! as RenderRepaintBoundary;
  repaint(boundary);
  await tester.pump();
  await tester.runAsync(() async {
    final picture = await boundary.toImage(pixelRatio: pixelRatio);
    final bytes = await picture.toByteData(
      format: ui.ImageByteFormat.rawStraightRgba,
    );
    var out = img.Image.fromBytes(
      width: picture.width,
      height: picture.height,
      bytes: bytes!.buffer,
      numChannels: 4,
    );
    // Play Console rejects store pictures with an alpha channel.
    if (!transparent) out = out.convert(numChannels: 3);
    File(path)
      ..createSync(recursive: true)
      ..writeAsBytesSync(img.encodePng(out, level: 9));
    picture.dispose();
  });
  debugDisableShadows = true;
}

/// Writes `store/icon-512.png` and all launcher icons.
///
/// [emblem] is laid out in a 100x100 box on top of a vertical gradient from
/// [top] to [bottom]. Keep it bold: it is also shown at 48 px. Also set
/// `ic_launcher_background` in `res/values/colors.xml` to match.
Future<void> writeIcons(
  WidgetTester tester, {
  required ThemeData theme,
  required Widget emblem,
  required Color top,
  required Color bottom,
}) async {
  Widget art(double share, {required bool background}) => Theme(
    data: theme,
    child: DecoratedBox(
      decoration: BoxDecoration(
        gradient: background
            ? LinearGradient(
                begin: Alignment.topCenter,
                end: Alignment.bottomCenter,
                colors: [top, bottom],
              )
            : null,
      ),
      child: Center(
        child: FractionallySizedBox(
          widthFactor: share,
          heightFactor: share,
          child: FittedBox(
            child: SizedBox.square(
              dimension: 100,
              child: Material(type: MaterialType.transparency, child: emblem),
            ),
          ),
        ),
      ),
    ),
  );

  const size = Size.square(128);
  await _stage(tester, art(0.82, background: true), size, 4);
  await _save(tester, 'store/icon-512.png', 4);
  const res = 'android/app/src/main/res';
  const densities = {
    'mdpi': 1.0,
    'hdpi': 1.5,
    'xhdpi': 2.0,
    'xxhdpi': 3.0,
    'xxxhdpi': 4.0,
  };
  for (final d in densities.entries) {
    await _save(
      tester,
      '$res/mipmap-${d.key}/ic_launcher.png',
      48 * d.value / size.width,
    );
  }
  // Adaptive icon: 108 dp, of which only the middle 66 dp is always visible.
  await _stage(tester, art(0.58, background: false), size, 4);
  for (final d in densities.entries) {
    await _save(
      tester,
      '$res/mipmap-${d.key}/ic_launcher_foreground.png',
      108 * d.value / size.width,
      transparent: true,
    );
  }
}

/// Writes `store/feature-graphic-1024x500.png`. [child] fills 1024x500.
Future<void> writeFeatureGraphic(
  WidgetTester tester, {
  required ThemeData theme,
  required Widget child,
}) async {
  await _stage(
    tester,
    Theme(
      data: theme,
      child: Material(type: MaterialType.transparency, child: child),
    ),
    const Size(1024, 500),
    1,
  );
  await tester.pump(const Duration(milliseconds: 100));
  await _save(tester, 'store/feature-graphic-1024x500.png', 1);
}

/// Writes `store/screenshot-[number].png` (1080x1920): a caption above the
/// real, running [app] in a phone frame.
///
/// [drive] taps through the app to the moment worth showing. The app is laid
/// out at 360x640 like a small phone; finders and taps work as usual. Never
/// use `pumpAndSettle` in it if the screen has an endless animation.
Future<void> writeScreenshot(
  WidgetTester tester, {
  required int number,
  required ThemeData theme,
  required String title,
  required String subtitle,
  required Widget app,
  Future<void> Function(WidgetTester tester)? drive,
}) async {
  const ink = Color(0xFF0B0D1A);
  const phone = Size(360, 640);
  await _stage(
    tester,
    Theme(
      data: theme,
      child: GameBackground(
        child: Column(
          children: [
            const SizedBox(height: 18),
            SizedBox(
              height: 44,
              width: 330,
              child: FittedBox(
                child: OutlinedText(title, size: 32, color: GameColors.sun),
              ),
            ),
            SizedBox(
              height: 26,
              width: 320,
              child: FittedBox(
                fit: BoxFit.scaleDown,
                child: OutlinedText(subtitle, size: 17),
              ),
            ),
            const SizedBox(height: 10),
            Expanded(
              child: Center(
                child: FittedBox(
                  child: Container(
                    decoration: BoxDecoration(
                      color: ink,
                      borderRadius: BorderRadius.circular(38),
                      boxShadow: const [
                        BoxShadow(color: ink, offset: Offset(0, 8)),
                      ],
                    ),
                    padding: const EdgeInsets.all(8),
                    child: ClipRRect(
                      borderRadius: BorderRadius.circular(30),
                      child: SizedBox.fromSize(
                        size: phone,
                        child: MediaQuery(
                          data: const MediaQueryData(
                            size: phone,
                            devicePixelRatio: 3,
                          ),
                          child: app,
                        ),
                      ),
                    ),
                  ),
                ),
              ),
            ),
            const SizedBox(height: 18),
          ],
        ),
      ),
    ),
    const Size(360, 640),
    3,
  );
  await tester.pump(const Duration(milliseconds: 600));
  await drive?.call(tester);
  await _save(tester, 'store/screenshot-$number.png', 3);
  // Let the app cancel its timers before the test ends.
  await tester.pumpWidget(const SizedBox());
  await tester.pump(const Duration(seconds: 5));
}
