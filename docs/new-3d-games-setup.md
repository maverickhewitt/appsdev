# Setting up the new 3D games

A checklist for the person or AI assistant who finishes these games. The games
themselves are done; what is missing needs accounts. Read `CLAUDE.md` first.

| Game | Folder | Package | Rewarded video gives |
|---|---|---|---|
| Otter Ferry: Boat Color Jam | `apps/otter_ferry` | `com.mavdevelopment.otterferry` | extra dock, sort the line, double coins |
| Satay Dash: Night Market Chef | `apps/satay_dash` | `com.mavdevelopment.sataydash` | double coins, five more customers |
| Posy Burst: Garden Rush | `apps/posy_burst` | `com.mavdevelopment.posyburst` | start a rush, double prizes |
| Big Beak Dive: Pelican Rush | `apps/big_beak_dive` | `com.mavdevelopment.bigbeakdive` | double coins, deeper next dive |
| Turnip Hollow: Farm Life 3D | `apps/turnip_hollow` | `com.mavdevelopment.turniphollow` | double the day's earnings, full energy |
| Splinter Street: POV Carpenter | `apps/splinter_street` | `com.mavdevelopment.splinterstreet` | double pay, customer who pays triple |
| Pawnfall: POV Human Chess | `apps/pawnfall` | `com.mavdevelopment.pawnfall` | more take-backs and hints, double coins |
| Gleam Bay: POV Car Wash | `apps/gleam_bay` | `com.mavdevelopment.gleambay` | double pay, free upgrade |

## 1. AdMob IDs

All of these games use Google's **test** IDs (publisher `3940256099942544`), which earn
nothing. For each game, create an Android app in AdMob with four ad units: Banner,
Interstitial, Rewarded and App open. Then change **only** `apps/<app>/lib/ads_config.dart`:

| Constant | Value | Looks like |
|---|---|---|
| `admobAppId` | App ID | `ca-app-pub-…~…` (with `~`) |
| `banner` | Banner unit | `ca-app-pub-…/…` (with `/`) |
| `interstitial` | Interstitial unit | `ca-app-pub-…/…` |
| `rewarded` | Rewarded unit | `ca-app-pub-…/…` |
| `appOpen` | App open unit | `ca-app-pub-…/…` |

- Keep `const admobAppId = '…';` on one line. Gradle reads it from that file, so there is
  nothing to change in `build.gradle.kts` for these games.
- Every game needs its own five IDs. Do not reuse those of another app.
- Debug builds keep showing test ads, so testing stays safe. Never tap real ads.
- Do not change `adPolicy`: interstitials only come at natural breaks.
- In the README table, change the status of the game when its IDs are in.

Which games still have test IDs:

```bash
grep -l 3940256099942544 apps/*/lib/ads_config.dart
```

## 2. Privacy pages: done

All eight pages are live (added to the `MavDevelopment` repository on 2026-12-28).
`ads_config.dart` already links to them, and Play Console asks for the same address:

- https://maverickhewitt.github.io/MavDevelopment/otterferry-privacypolicy.html
- https://maverickhewitt.github.io/MavDevelopment/sataydash-privacypolicy.html
- https://maverickhewitt.github.io/MavDevelopment/posyburst-privacypolicy.html
- https://maverickhewitt.github.io/MavDevelopment/bigbeakdive-privacypolicy.html
- https://maverickhewitt.github.io/MavDevelopment/turniphollow-privacypolicy.html
- https://maverickhewitt.github.io/MavDevelopment/splinterstreet-privacypolicy.html
- https://maverickhewitt.github.io/MavDevelopment/pawnfall-privacypolicy.html
- https://maverickhewitt.github.io/MavDevelopment/gleambay-privacypolicy.html

If a `store/privacy-policy.html` changes, copy it there again.

## 3. Check, build, upload

1. In each changed app: `flutter analyze` and `flutter test`.
2. GitHub → Actions → *Build Android App Bundle* → pick the app, `play_track` = `none`.
   It signs the release build and opens it on an emulator.
3. Actions → *Publish bundles to aab-builds* on `main` with the ID of that run.
   If the build warns *Artifact storage quota has been hit*, the app was built and tested
   but its bundle was not kept, so there is nothing to download or publish. The owner has
   to free Actions storage first (old bundles under Actions → a run → Artifacts); GitHub
   counts the space again after 6 to 12 hours. Then build again.
4. Upload the first bundle of each app to Play Console by hand (internal testing).
   Texts, icon and pictures for the store page are in `apps/<app>/store/`.
5. Try the game on a real phone before it goes to production: speed, sound, back button,
   banner height, a rewarded video.

Release builds opened on an emulator so far: Gleam Bay (with test IDs). The other seven
still need step 2.

## Never commit

The upload key, passwords or the Play service account file. They belong in the
repository's Actions secrets (see the README). AdMob IDs are not secret.
