# Puff Orbit

Tap an arrow to rotate its four neighboring puffs clockwise. Match the target
in the fewest turns. The game saves the next level, hint count and vibration
preference on the device.

Run `flutter pub get`, `flutter analyze`, and `flutter test` here.
Release IDs live in `lib/ads_config.dart`. Debug builds use Google test units.
Gradle reads the app ID from that file for the manifest. Use the shared
Build Android App Bundle workflow with `puff_orbit`.
