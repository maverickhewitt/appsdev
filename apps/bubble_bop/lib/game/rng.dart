/// Small seeded generator (mulberry32). Its whole state is one int, so a saved
/// game continues with the same bubbles.
class Rng {
  Rng(int seed) : state = seed & _mask;

  static const _mask = 0xFFFFFFFF;
  int state;

  int _next() {
    state = (state + 0x6D2B79F5) & _mask;
    var t = state;
    t = ((t ^ (t >> 15)) * (t | 1)) & _mask;
    t ^= (t + (((t ^ (t >> 7)) * (t | 61)) & _mask)) & _mask;
    return (t ^ (t >> 14)) & _mask;
  }

  /// 0 <= result < [n].
  int below(int n) => _next() % n;

  /// 0 <= result < 1.
  double unit() => _next() / 4294967296;
}
