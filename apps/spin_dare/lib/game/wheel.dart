/// One choice on a wheel. [color] is an index into [sliceColors]; null means
/// "use the wheel theme".
class WheelSlice {
  const WheelSlice(this.label, {this.color});

  final String label;
  final int? color;

  Map<String, Object?> toJson() => {'l': label, if (color != null) 'c': color};

  static WheelSlice? fromJson(Object? j) {
    if (j is! Map || j['l'] is! String) return null;
    final label = cleanLabel(j['l'] as String, maxLabel);
    if (label.isEmpty) return null;
    final c = j['c'];
    return WheelSlice(
      label,
      color: c is int && c >= 0 && c < sliceColors.length ? c : null,
    );
  }
}

const minSlices = 2;
const maxSlices = 24;
const maxLabel = 32;
const maxWheelName = 24;
const maxSavedWheels = 30;

/// Colors offered for a single slice (ARGB).
const sliceColors = [
  0xFFF43F5E,
  0xFFFB7185,
  0xFFFB923C,
  0xFFFACC15,
  0xFFA3E635,
  0xFF34D399,
  0xFF22D3EE,
  0xFF60A5FA,
  0xFF818CF8,
  0xFFC084FC,
  0xFFF472B6,
  0xFFFFF1F2,
];

String cleanLabel(String s, int max) {
  final t = s.replaceAll(RegExp(r'\s+'), ' ').trim();
  // Cut by runes so an emoji is never split in half.
  return t.length <= max
      ? t
      : String.fromCharCodes(t.runes.take(max)).trimRight();
}

class Wheel {
  const Wheel({required this.id, required this.name, required this.slices});

  final String id;
  final String name;
  final List<WheelSlice> slices;

  bool get isPreset => presetWheels.any((w) => w.id == id);

  Map<String, Object?> toJson() => {
    'id': id,
    'name': name,
    'slices': [for (final s in slices) s.toJson()],
  };

  static Wheel? fromJson(Object? j) {
    if (j is! Map || j['id'] is! String || j['slices'] is! List) return null;
    final slices = (j['slices'] as List)
        .map(WheelSlice.fromJson)
        .nonNulls
        .take(maxSlices)
        .toList();
    if (slices.length < minSlices) return null;
    final name = cleanLabel('${j['name'] ?? ''}', maxWheelName);
    return Wheel(
      id: j['id'] as String,
      name: name.isEmpty ? 'My wheel' : name,
      slices: slices,
    );
  }
}

/// The starting point of the "Custom" preset.
const customStarter = Wheel(
  id: 'custom',
  name: 'My wheel',
  slices: [
    WheelSlice('Choice 1'),
    WheelSlice('Choice 2'),
    WheelSlice('Choice 3'),
    WheelSlice('Choice 4'),
  ],
);

const presetWheels = [
  Wheel(
    id: 'eat',
    name: 'What to Eat',
    slices: [
      WheelSlice('Pizza'),
      WheelSlice('Noodles'),
      WheelSlice('Burgers'),
      WheelSlice('Salad'),
      WheelSlice('Tacos'),
      WheelSlice('Rice bowl'),
      WheelSlice('Sushi'),
      WheelSlice('Soup'),
      WheelSlice('Curry'),
      WheelSlice('Cook together'),
    ],
  ),
  Wheel(
    id: 'movie',
    name: 'Movie Night',
    slices: [
      WheelSlice('Comedy'),
      WheelSlice('Adventure'),
      WheelSlice('Animation'),
      WheelSlice('Mystery'),
      WheelSlice('Science fiction'),
      WheelSlice('Documentary'),
      WheelSlice('Musical'),
      WheelSlice('An old favorite'),
    ],
  ),
  Wheel(
    id: 'pays',
    name: 'Who Pays',
    slices: [
      WheelSlice('Split it evenly'),
      WheelSlice('Whoever spun'),
      WheelSlice('Person on the left'),
      WheelSlice('Person on the right'),
      WheelSlice('Next birthday pays'),
      WheelSlice('Everyone pays their own'),
    ],
  ),
  Wheel(
    id: 'chores',
    name: 'Chores',
    slices: [
      WheelSlice('Wash the dishes'),
      WheelSlice('Vacuum'),
      WheelSlice('Take out the trash'),
      WheelSlice('Do the laundry'),
      WheelSlice('Water the plants'),
      WheelSlice('Tidy the table'),
      WheelSlice('Dust the shelves'),
      WheelSlice('Lucky day off'),
    ],
  ),
];
