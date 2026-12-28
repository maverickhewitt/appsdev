/// Small seeded generator (mulberry32). Own code, so the same date gives the
/// same puzzle on every phone and every Dart version.
class Rng {
  Rng(int seed) : _s = seed & _mask;

  /// Mixes a few numbers into one well spread seed.
  factory Rng.of(List<int> parts) {
    var h = 0x9E3779B9;
    for (final p in parts) {
      h = Rng(h ^ (p & _mask))._next();
    }
    return Rng(h);
  }

  static const _mask = 0xFFFFFFFF;
  int _s;

  int _next() {
    _s = (_s + 0x6D2B79F5) & _mask;
    var t = _s;
    t = ((t ^ (t >> 15)) * (t | 1)) & _mask;
    t ^= (t + (((t ^ (t >> 7)) * (t | 61)) & _mask)) & _mask;
    return (t ^ (t >> 14)) & _mask;
  }

  /// 0 <= result < [max].
  int nextInt(int max) => _next() % max;

  T pick<T>(List<T> list) => list[nextInt(list.length)];

  void shuffle<T>(List<T> list) {
    for (var i = list.length - 1; i > 0; i--) {
      final j = nextInt(i + 1);
      final t = list[i];
      list[i] = list[j];
      list[j] = t;
    }
  }
}
