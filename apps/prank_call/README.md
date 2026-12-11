# Prank Call

Fake incoming video/voice call from original animated characters. Package `com.mavdevelopment.prankcall`.

- `lib/characters/character.dart` – the 8 characters: look, voice pitch/rate, script lines (`scare: true` = jump-scare).
- `lib/characters/face.dart` – animated cartoon face painter (blink, bob, talking mouth, scare zoom).
- `lib/screens/` – home grid, character screen (+ countdown/hide), incoming call, in-call (video/voice).
- `lib/services/` – TTS voice, ringtone + vibration, unlocks.
- `assets/sounds/ringtone.wav` – original synthesized ringtone.

Monetization: banner on home/character screens; interstitial after every finished/declined call (max 1 per 40 s); rewarded video unlocks a premium character for 24 h; app-open ad.

Adding a character: add an entry to `characters` (reuse a `HeadShape`/`Extra` or add a new `Extra` in face.dart).
