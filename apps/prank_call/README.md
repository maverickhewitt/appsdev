# Prank Call

Fake incoming video/voice call from original animated characters. Package `com.mavdevelopment.prankcall`.

- `lib/characters/character.dart` – the 8 characters: look, script lines (`scare: true` = jump-scare, `answer:` = what they say back), general replies.
- `lib/characters/face.dart` – animated cartoon face painter (blink, bob, talking mouth, scare zoom).
- `lib/screens/` – home grid, character screen (+ countdown/hide), `call_screen.dart` = the whole call (incoming, then in-call video/voice). It is one route, so it pops, and the ad shows, only after the call.
- `lib/services/` – recorded voice (phone text-to-speech as fallback), music and effects, ringtone + vibration, unlocks.
- `lib/services/conversation.dart` – talk, listen, answer. `ear.dart` + `speech_detector.dart` hear *that* the friend talks (loudness only), not what they say. Nothing is recorded or sent; without microphone access the character leaves a pause and answers anyway.
- `assets/voices/` – made by `scripts/make_voices.py` (Gemini text-to-speech, key only needed there, never in the app).
- `assets/music/`, `assets/sounds/scare.ogg`, `hangup.ogg` – made by `scripts/make_call_audio.py`. `ringtone.wav` – original synthesized ringtone.

Monetization: banner on home/character screens; interstitial after every finished/declined call (max 1 per 40 s); rewarded video unlocks a premium character for 24 h; app-open ad.

Adding a character: add an entry to `characters` (reuse a `HeadShape`/`Extra` or add a new `Extra` in face.dart), a voice in `scripts/make_voices.py`, a loop in `scripts/make_call_audio.py`, and run both.

Changing any spoken text: run `scripts/make_voices.py <id>` again, or the voice and the script no longer match.
