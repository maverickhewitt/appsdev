import 'package:mav_ads/mav_ads.dart';

// AdMob app "Mochi Hop" (this game's first name). Debug builds use test ads.
// Gradle reads this declaration for the manifest. Keep it on one line.
const admobAppId = 'ca-app-pub-6915194961936975~6250901234';
const releaseAdUnits = AdUnitIds(
  banner: 'ca-app-pub-6915194961936975/9986966260',
  interstitial: 'ca-app-pub-6915194961936975/6047721254',
  rewarded: 'ca-app-pub-6915194961936975/2076686650',
  appOpen: 'ca-app-pub-6915194961936975/5138973420',
);

/// Runs are short, so an interstitial needs both: every third "Play again"
/// and at least 90 seconds since the last full-screen ad. Never on launch or
/// during a run.
const adPolicy = AdPolicy(
  interstitialEveryNCalls: 3,
  interstitialMinInterval: Duration(seconds: 90),
);

const playStoreUrl =
    'https://play.google.com/store/apps/details?id=com.mavdevelopment.teacuphop';

/// Live copy of store/privacy-policy.html in the MavDevelopment repo
/// (GitHub Pages). Use the same URL in Play Console.
const privacyPolicyUrl =
    'https://maverickhewitt.github.io/MavDevelopment/teacuphop-privacypolicy.html';
const moreAppsUrl =
    'https://play.google.com/store/apps/dev?id=8070113529350949317';
