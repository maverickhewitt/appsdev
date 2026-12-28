import 'dart:math';

/// What a search found out about a position.
enum Outlook { solvable, dead, unknown }

/// One pour from flask [from] into flask [to].
typedef Step = (int from, int to);

/// Searches water-sort positions.
///
/// A flask is packed into one int: 4 bits per layer, bottom layer lowest.
/// Colors are 1..15, 0 means no liquid.
class Solver {
  Solver._();

  static int pack(List<int> flask) {
    var v = 0;
    for (var i = 0; i < flask.length; i++) {
      v |= flask[i] << (4 * i);
    }
    return v;
  }

  static int _count(int v) => v > 0xFFF
      ? 4
      : v > 0xFF
      ? 3
      : v > 0xF
      ? 2
      : v > 0
      ? 1
      : 0;

  /// Length of the same-colored run on top of [v], which holds [n] layers.
  static int _run(int v, int n) {
    final c = (v >> (4 * (n - 1))) & 15;
    var r = 1;
    while (r < n && (v >> (4 * (n - 1 - r))) & 15 == c) {
      r++;
    }
    return r;
  }

  static bool _solved(List<int> s) {
    for (final v in s) {
      if (v != 0 && v != (v & 15) * 0x1111) return false;
    }
    return true;
  }

  /// Flask order does not matter, so positions are compared sorted.
  static String _key(List<int> s) => String.fromCharCodes([...s]..sort());

  /// Pours that can matter, best first. Skipping "whole flask into an empty
  /// one" and all but one empty target loses nothing: the result is the same
  /// position up to flask order.
  static List<Step> _steps(List<int> s) {
    final finishing = <Step>[], merging = <Step>[], other = <Step>[];
    for (var a = 0; a < s.length; a++) {
      final va = s[a];
      final na = _count(va);
      if (na == 0) continue;
      final run = _run(va, na);
      if (run == 4) continue;
      final color = (va >> (4 * (na - 1))) & 15;
      var emptyTried = false;
      for (var b = 0; b < s.length; b++) {
        if (a == b) continue;
        final vb = s[b];
        final nb = _count(vb);
        if (nb == 0) {
          if (emptyTried || run == na) continue;
          emptyTried = true;
          other.add((a, b));
        } else if (nb < 4 && (vb >> (4 * (nb - 1))) & 15 == color) {
          if (run > 4 - nb) {
            other.add((a, b));
          } else if (run == na) {
            finishing.add((a, b));
          } else {
            merging.add((a, b));
          }
        }
      }
    }
    return [...finishing, ...merging, ...other];
  }

  static List<int> _apply(List<int> s, Step step) {
    final (a, b) = step;
    final na = _count(s[a]), nb = _count(s[b]);
    final color = (s[a] >> (4 * (na - 1))) & 15;
    final k = min(_run(s[a], na), 4 - nb);
    final next = [...s];
    next[a] = s[a] & ((1 << (4 * (na - k))) - 1);
    for (var i = 0; i < k; i++) {
      next[b] |= color << (4 * (nb + i));
    }
    return next;
  }

  /// Depth-first search. Returns the pours of a (not shortest) solution, or
  /// null; [dead] tells whether every reachable position was visited.
  static ({List<Step>? path, bool dead}) search(
    List<List<int>> flasks, {
    int maxStates = 200000,
  }) {
    final seen = <String>{};
    final path = <Step>[];
    var cut = false;
    bool visit(List<int> s) {
      if (_solved(s)) return true;
      if (seen.length >= maxStates) {
        cut = true;
        return false;
      }
      if (!seen.add(_key(s))) return false;
      for (final step in _steps(s)) {
        path.add(step);
        if (visit(_apply(s, step))) return true;
        path.removeLast();
        if (cut) return false;
      }
      return false;
    }

    final ok = visit([for (final f in flasks) pack(f)]);
    return (path: ok ? path : null, dead: !ok && !cut);
  }

  /// Quick check while playing. [Outlook.dead] is a proof: no sequence of
  /// pours wins from here. Hard positions come back as unknown.
  static Outlook outlook(List<List<int>> flasks, {int maxStates = 1200}) {
    final r = search(flasks, maxStates: maxStates);
    return r.path != null
        ? Outlook.solvable
        : r.dead
        ? Outlook.dead
        : Outlook.unknown;
  }

  /// Color runs that still have to be joined. Every pour joins at most one,
  /// so this is also a lower bound for the number of pours.
  static int breaks(List<List<int>> flasks) =>
      _breaks([for (final f in flasks) pack(f)]);

  static int _breaks(List<int> s) {
    var runs = 0;
    final colors = <int>{};
    for (var v in s) {
      var last = 0;
      while (v > 0) {
        final c = v & 15;
        if (c != last) runs++;
        colors.add(c);
        last = c;
        v >>= 4;
      }
    }
    return runs - colors.length;
  }

  /// Length of a short solution (beam search: near the minimum, not proven).
  static int? shortest(List<List<int>> flasks, {int width = 150}) {
    var beam = [
      [for (final f in flasks) pack(f)],
    ];
    final seen = <String>{_key(beam.first)};
    for (var depth = 0; beam.isNotEmpty; depth++) {
      if (beam.any(_solved)) return depth;
      final next = <(int, List<int>)>[];
      for (final s in beam) {
        for (final step in _steps(s)) {
          final n = _apply(s, step);
          if (seen.add(_key(n))) {
            next.add((_breaks(n) * 4 - n.where((v) => v == 0).length, n));
          }
        }
      }
      next.sort((a, b) => a.$1 - b.$1);
      beam = [for (final n in next.take(width)) n.$2];
    }
    return null;
  }

  /// Share of random play-throughs that win: a cheap difficulty measure.
  static double easiness(List<List<int>> flasks, Random random, int tries) {
    var wins = 0;
    for (var t = 0; t < tries; t++) {
      var s = [for (final f in flasks) pack(f)];
      for (var i = 0; i < 150; i++) {
        final steps = _steps(s);
        if (steps.isEmpty) break;
        // Lean towards joining colors, like a casual player does.
        s = _apply(
          s,
          steps[min(
            random.nextInt(steps.length),
            random.nextInt(steps.length),
          )],
        );
        if (_solved(s)) {
          wins++;
          break;
        }
      }
    }
    return wins / tries;
  }
}
