import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';

/// A single playable prank sound card.
class PrankSound {
  const PrankSound({
    required this.id,
    required this.name,
    required this.asset,
    required this.icon,
    required this.color,
    required this.premium,
    this.tagline = '',
  });

  final String id;
  final String name;
  final String asset;
  final IconData icon;
  final Color color;
  final bool premium;
  final String tagline;
}

/// Visual style for the Hair Clipper prank screen.
class ClipperStyle {
  const ClipperStyle({
    required this.id,
    required this.name,
    required this.bodyColor,
    required this.accentColor,
    required this.premium,
  });

  final String id;
  final String name;
  final Color bodyColor;
  final Color accentColor;
  final bool premium;
}

/// Prankster rank title unlocked as total pranks climb.
String pranksterRank(int pranks) {
  if (pranks >= 60) return 'Legend of Laughs';
  if (pranks >= 35) return 'Master Joker';
  if (pranks >= 18) return 'Prank Captain';
  if (pranks >= 6) return 'Giggle Gremlin';
  return 'Rookie Prankster';
}

const prankSounds = <PrankSound>[
  PrankSound(
    id: 'air_horn',
    name: 'Air Horn',
    asset: 'sounds/air_horn.wav',
    icon: Icons.campaign_rounded,
    color: GameColors.coral,
    premium: false,
    tagline: 'Stadium blast!',
  ),
  PrankSound(
    id: 'fart_pop',
    name: 'Fart Pop',
    asset: 'sounds/fart_pop.wav',
    icon: Icons.air_rounded,
    color: GameColors.lime,
    premium: false,
    tagline: 'Quick whoopee',
  ),
  PrankSound(
    id: 'fart_long',
    name: 'Mega Toot',
    asset: 'sounds/fart_long.wav',
    icon: Icons.cloud_rounded,
    color: GameColors.mint,
    premium: false,
    tagline: 'Sputtering classic',
  ),
  PrankSound(
    id: 'siren',
    name: 'Police Siren',
    asset: 'sounds/siren.wav',
    icon: Icons.local_police_rounded,
    color: GameColors.sky,
    premium: false,
    tagline: 'Whoop-whoop!',
  ),
  PrankSound(
    id: 'doorbell',
    name: 'Doorbell',
    asset: 'sounds/doorbell.wav',
    icon: Icons.notifications_active_rounded,
    color: GameColors.sun,
    premium: false,
    tagline: 'Who is there?',
  ),
  PrankSound(
    id: 'glass_smash',
    name: 'Glass Smash',
    asset: 'sounds/glass_smash.wav',
    icon: Icons.broken_image_rounded,
    color: GameColors.peach,
    premium: false,
    tagline: 'Oops! Crash!',
  ),
  PrankSound(
    id: 'fail_horn',
    name: 'Fail Horn',
    asset: 'sounds/fail_horn.wav',
    icon: Icons.sentiment_very_dissatisfied_rounded,
    color: GameColors.lilac,
    premium: false,
    tagline: 'Wah-wah-waaah',
  ),
  PrankSound(
    id: 'boing',
    name: 'Boing!',
    asset: 'sounds/boing.wav',
    icon: Icons.sports_volleyball_rounded,
    color: GameColors.mint,
    premium: false,
    tagline: 'Cartoon spring',
  ),
  PrankSound(
    id: 'ghost_wail',
    name: 'Ghost Boo',
    asset: 'sounds/ghost_wail.wav',
    icon: Icons.nights_stay_rounded,
    color: GameColors.lilac,
    premium: true,
    tagline: 'Spooky wobble',
  ),
  PrankSound(
    id: 'car_alarm',
    name: 'Car Alarm',
    asset: 'sounds/car_alarm.wav',
    icon: Icons.directions_car_rounded,
    color: GameColors.coral,
    premium: true,
    tagline: 'Parking panic!',
  ),
  PrankSound(
    id: 'laser_zap',
    name: 'Laser Zap',
    asset: 'sounds/laser_zap.wav',
    icon: Icons.flash_on_rounded,
    color: GameColors.sky,
    premium: true,
    tagline: 'Sci-fi pew!',
  ),
  PrankSound(
    id: 'rimshot',
    name: 'Rimshot',
    asset: 'sounds/rimshot.wav',
    icon: Icons.music_note_rounded,
    color: GameColors.sun,
    premium: true,
    tagline: 'Ba-dum-tss!',
  ),
];

const clipperStyles = <ClipperStyle>[
  ClipperStyle(
    id: 'gold',
    name: 'Hazard Gold',
    bodyColor: Color(0xFFFFCA45),
    accentColor: Color(0xFF2B230E),
    premium: false,
  ),
  ClipperStyle(
    id: 'neon',
    name: 'Cyber Mint',
    bodyColor: Color(0xFF6FEFC4),
    accentColor: Color(0xFF15363B),
    premium: false,
  ),
  ClipperStyle(
    id: 'turbo',
    name: 'Turbo Red',
    bodyColor: Color(0xFFFF596D),
    accentColor: Color(0xFF2E121A),
    premium: true,
  ),
];
