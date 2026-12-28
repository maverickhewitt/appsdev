/// Art colors by letter (ARGB). `.` is an empty square.
const palette = <String, int>{
  'k': 0xFF332B3A, // ink
  'w': 0xFFFFFDF6, // white
  's': 0xFFB9C4D0, // silver
  'z': 0xFF6F7D8C, // slate
  'r': 0xFFE5383B, // red
  'm': 0xFF9B2335, // maroon
  'p': 0xFFFF7FA8, // pink
  'h': 0xFFFFC4D6, // light pink
  'o': 0xFFF7892B, // orange
  't': 0xFFBF6A34, // terracotta
  'b': 0xFF74432A, // brown
  'n': 0xFFF3C48F, // sand
  'y': 0xFFFFCB2E, // yellow
  'l': 0xFFFFEE99, // lemon
  'g': 0xFF3FAF4B, // green
  'd': 0xFF1F7A3D, // dark green
  'i': 0xFFA9DB63, // lime
  'c': 0xFF7CD0F2, // sky
  'u': 0xFF2F7DE0, // blue
  'v': 0xFF27408B, // navy
  'e': 0xFF1FB2A0, // teal
  'x': 0xFF8B55CC, // purple
  'q': 0xFFCDADF5, // lilac
};

/// Soft backdrops for the empty squares of finished art.
const backdrops = <int>[
  0xFFCFE9F7,
  0xFFDDEFC4,
  0xFFFBE0D6,
  0xFFE6DDF7,
  0xFFF7EDC6,
  0xFFBFDDE8,
];

/// One nonogram: a square picture of palette letters.
class Picture {
  const Picture(this.name, this.size, this.backdropIndex, this.cells);

  final String name;
  final int size;
  final int backdropIndex;

  /// Row by row, `size * size` letters.
  final String cells;

  int get backdrop => backdrops[backdropIndex];
  int get length => size * size;

  bool filled(int index) => cells[index] != '.';

  /// Color of a filled square, null for an empty one.
  int? colorAt(int index) => palette[cells[index]];

  int get filledCount {
    var n = 0;
    for (var i = 0; i < length; i++) {
      if (filled(i)) n++;
    }
    return n;
  }

  List<int> rowClue(int row) =>
      clueOf([for (var x = 0; x < size; x++) filled(row * size + x)]);

  List<int> columnClue(int column) =>
      clueOf([for (var y = 0; y < size; y++) filled(y * size + column)]);
}

/// Lengths of the groups of filled squares; empty list for a blank line.
List<int> clueOf(List<bool> line) {
  final out = <int>[];
  var run = 0;
  for (final on in line) {
    if (on) {
      run++;
    } else if (run > 0) {
      out.add(run);
      run = 0;
    }
  }
  if (run > 0) out.add(run);
  return out;
}
