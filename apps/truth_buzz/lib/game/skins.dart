import 'package:material_ui/material_ui.dart';

/// Visual skin for the fingerprint scanner pad and waveform oscilloscope.
class ScannerSkin {
  const ScannerSkin({
    required this.id,
    required this.name,
    required this.tagline,
    required this.premium,
    required this.padColor,
    required this.ridgeColor,
    required this.beamColor,
    required this.waveColor,
    required this.accentColor,
  });

  final String id;
  final String name;
  final String tagline;
  final bool premium;
  final Color padColor;
  final Color ridgeColor;
  final Color beamColor;
  final Color waveColor;
  final Color accentColor;
}

const scannerSkins = <ScannerSkin>[
  ScannerSkin(
    id: 'classic',
    name: 'Mint Lab',
    tagline: 'Crisp neon polygraph',
    premium: false,
    padColor: Color(0xFF1A3A47),
    ridgeColor: Color(0xFF7BF2C8),
    beamColor: Color(0xFFA8F0D1),
    waveColor: Color(0xFF56F0A8),
    accentColor: Color(0xFFA8F0D1),
  ),
  ScannerSkin(
    id: 'arcade',
    name: 'Solar Retro',
    tagline: 'Warm arcade gold beam',
    premium: false,
    padColor: Color(0xFF3E2218),
    ridgeColor: Color(0xFFFFD166),
    beamColor: Color(0xFFFFE27A),
    waveColor: Color(0xFFFFB74D),
    accentColor: Color(0xFFFFE27A),
  ),
  ScannerSkin(
    id: 'cyber',
    name: 'Cyber Volt',
    tagline: 'Electric sky-blue laser',
    premium: true,
    padColor: Color(0xFF14244E),
    ridgeColor: Color(0xFF66D9FF),
    beamColor: Color(0xFF9FD8FF),
    waveColor: Color(0xFF4CC9F0),
    accentColor: Color(0xFF9FD8FF),
  ),
  ScannerSkin(
    id: 'alien',
    name: 'Alien Probe',
    tagline: 'Radioactive lime radar',
    premium: true,
    padColor: Color(0xFF19391F),
    ridgeColor: Color(0xFFA8FF60),
    beamColor: Color(0xFFD4EE8C),
    waveColor: Color(0xFF8CFF4D),
    accentColor: Color(0xFFD4EE8C),
  ),
  ScannerSkin(
    id: 'spooky',
    name: 'Phantom Pulse',
    tagline: 'Ghostly lilac scanner',
    premium: true,
    padColor: Color(0xFF2B184B),
    ridgeColor: Color(0xFFD9B8FF),
    beamColor: Color(0xFFCDB4FF),
    waveColor: Color(0xFFC77DFF),
    accentColor: Color(0xFFCDB4FF),
  ),
];

ScannerSkin skinById(String id) => scannerSkins.firstWhere(
  (s) => s.id == id,
  orElse: () => scannerSkins.first,
);
