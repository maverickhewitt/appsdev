/// Color sets for the wheel (ARGB). Premium ones are unlocked for the session
/// with a video, or forever with streak stars.
class WheelTheme {
  const WheelTheme(
    this.id,
    this.name,
    this.colors, {
    required this.rim,
    this.premium = false,
  });

  final String id;
  final String name;
  final List<int> colors;
  final int rim;
  final bool premium;

  /// Theme color of slice [i] of [count]; neighbors never match, not even
  /// where the last slice meets the first.
  int colorFor(int i, int count) {
    final n = colors.length;
    if (i > 0 && i == count - 1 && i % n == 0) return colors[n ~/ 2];
    return colors[i % n];
  }
}

const wheelThemes = [
  WheelTheme('carnival', 'Carnival', [
    0xFFF43F5E,
    0xFFFACC15,
    0xFF22D3EE,
    0xFFFFF1F2,
    0xFFFB923C,
    0xFF34D399,
  ], rim: 0xFFF59E0B),
  WheelTheme('candy', 'Candy Shop', [
    0xFFF9A8D4,
    0xFFFFF7ED,
    0xFFA5F3FC,
    0xFFFDE68A,
    0xFFDDD6FE,
    0xFFBBF7D0,
  ], rim: 0xFFF472B6),
  WheelTheme('lagoon', 'Lagoon', [
    0xFF0EA5E9,
    0xFFCFFAFE,
    0xFF2DD4BF,
    0xFFFEF3C7,
    0xFF38BDF8,
    0xFF99F6E4,
  ], rim: 0xFF14B8A6),
  WheelTheme(
    'neon',
    'Neon Night',
    [0xFF1E1B4B, 0xFFF0ABFC, 0xFF312E81, 0xFF67E8F9, 0xFF4C1D95, 0xFFBEF264],
    rim: 0xFFE879F9,
    premium: true,
  ),
  WheelTheme(
    'sunset',
    'Sunset',
    [0xFF7C2D12, 0xFFFDBA74, 0xFFBE123C, 0xFFFDE047, 0xFF9D174D, 0xFFFB923C],
    rim: 0xFFFBBF24,
    premium: true,
  ),
  WheelTheme(
    'meadow',
    'Meadow',
    [0xFF166534, 0xFFD9F99D, 0xFF4D7C0F, 0xFFFEF9C3, 0xFF15803D, 0xFFF9A8D4],
    rim: 0xFF84CC16,
    premium: true,
  ),
  WheelTheme(
    'royal',
    'Royal Gold',
    [0xFF4C1D95, 0xFFFDE68A, 0xFF6D28D9, 0xFFFBBF24, 0xFF581C87, 0xFFFFF7ED],
    rim: 0xFFFACC15,
    premium: true,
  ),
];

WheelTheme wheelThemeById(String? id) =>
    wheelThemes.firstWhere((t) => t.id == id, orElse: () => wheelThemes.first);
