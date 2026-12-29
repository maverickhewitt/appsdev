# mav_store_kit

Dev-only helpers (never shipped in an app) that draw the store pictures and
launcher icons from the app's own widgets, so they always match the real app.

Each app has `tool/store_test.dart`. Run it from the app folder:

```bash
flutter test tool/store_test.dart
```

It rewrites `store/icon-512.png`, `store/feature-graphic-1024x500.png`,
`store/screenshot-1..4.png` and the `mipmap-*` launcher icons.
