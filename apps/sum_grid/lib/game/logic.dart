import 'puzzle.dart';

/// How a number was found; also how hard that step is for a person.
enum Proof {
  /// Its equation misses only this number.
  lastGap,

  /// One equation leaves a single choice among the tiles.
  oneEquation,

  /// Two crossing equations leave a single choice.
  crossing,

  /// The number fits nowhere else on the grid.
  onlyPlace,

  /// Several equations have to be combined.
  chain,
}

class Deduction {
  const Deduction(this.cell, this.value, this.proof, this.equations);
  final int cell;
  final int value;
  final Proof proof;

  /// Indexes of the equations that prove it (empty for [Proof.onlyPlace]).
  final List<int> equations;
}

/// Finds the easiest provable next number.
///
/// [known] holds the value of each cell or null. Every step is sound, so a
/// puzzle that can be finished this way has exactly one solution.
Deduction? deduce(Puzzle p, List<int?> known, {Proof hardest = Proof.chain}) {
  final left = <int, int>{};
  for (final v in p.tiles) {
    left[v] = (left[v] ?? 0) + 1;
  }
  for (final b in p.blanks) {
    final v = known[b];
    if (v != null) left[v] = (left[v] ?? 0) - 1;
  }
  left.removeWhere((_, n) => n <= 0);

  for (var e = 0; e < p.equations.length; e++) {
    final eq = p.equations[e];
    final open = eq.cells.where((c) => known[c] == null).toList();
    if (open.length != 1) continue;
    final v = eq.op.solve(
      known[eq.cells[0]],
      known[eq.cells[1]],
      known[eq.cells[2]],
    );
    if (v != null) return Deduction(open.first, v, Proof.lastGap, [e]);
  }
  if (hardest == Proof.lastGap) return null;

  final all = left.keys.toSet();
  final domains = [
    for (final v in known) v != null ? {v} : all,
  ];
  final unknown = [
    for (final b in p.blanks)
      if (known[b] == null) b,
  ];
  // Numbers each equation allows in each of its cells.
  List<List<Set<int>>> support() => [
    for (final eq in p.equations) _supported(eq, domains, known, left),
  ];

  var sup = support();
  Set<int> allowed(int cell) {
    var s = domains[cell];
    for (final e in p.equationsAt[cell]) {
      s = s.intersection(sup[e][p.equations[e].cells.indexOf(cell)]);
    }
    return s;
  }

  for (final c in unknown) {
    for (final e in p.equationsAt[c]) {
      final s = sup[e][p.equations[e].cells.indexOf(c)];
      if (s.length == 1) {
        return Deduction(c, s.first, Proof.oneEquation, [e]);
      }
    }
  }
  final options = {for (final c in unknown) c: allowed(c)};
  for (final c in unknown) {
    if (options[c]!.length == 1) {
      return Deduction(c, options[c]!.first, Proof.crossing, p.equationsAt[c]);
    }
  }
  for (final v in left.keys) {
    final places = unknown.where((c) => options[c]!.contains(v)).toList();
    if (places.length == left[v]) {
      return Deduction(places.first, v, Proof.onlyPlace, const []);
    }
  }
  if (hardest != Proof.chain) return null;

  // Keep narrowing until something gives.
  while (true) {
    var changed = false;
    for (final c in unknown) {
      final s = allowed(c);
      if (s.length < domains[c].length) {
        domains[c] = s;
        changed = true;
      }
    }
    for (final c in unknown) {
      if (domains[c].length == 1) {
        return Deduction(c, domains[c].first, Proof.chain, p.equationsAt[c]);
      }
    }
    for (final v in left.keys) {
      final places = unknown.where((c) => domains[c].contains(v)).toList();
      if (places.length == left[v]) {
        return Deduction(places.first, v, Proof.onlyPlace, const []);
      }
    }
    if (!changed) return null;
    sup = support();
  }
}

/// For each of the three cells, the values that some allowed trio of an
/// equation uses, never using a tile more often than it is [left].
List<Set<int>> _supported(
  Equation eq,
  List<Set<int>> domains,
  List<int?> known,
  Map<int, int> left,
) {
  final out = [<int>{}, <int>{}, <int>{}];
  final [ca, cb, cc] = eq.cells;
  final free = [for (final c in eq.cells) known[c] == null];
  bool enough(int v, List<int> trio) {
    var n = 0;
    for (var i = 0; i < 3; i++) {
      if (free[i] && trio[i] == v) n++;
    }
    return n <= (left[v] ?? 0);
  }

  for (final a in domains[ca]) {
    for (final b in domains[cb]) {
      final c = eq.op.apply(a, b);
      if (c == null || !domains[cc].contains(c)) continue;
      final trio = [a, b, c];
      if ((free[0] && !enough(a, trio)) ||
          (free[1] && !enough(b, trio)) ||
          (free[2] && !enough(c, trio))) {
        continue;
      }
      out[0].add(a);
      out[1].add(b);
      out[2].add(c);
    }
  }
  return out;
}

/// True if [p] can be finished step by step without guessing.
bool solvableByLogic(Puzzle p, Proof hardest) {
  final known = [
    for (var i = 0; i < p.cells.length; i++) p.given[i] ? p.solution[i] : null,
  ];
  for (var n = p.blanks.length; n > 0; n--) {
    final d = deduce(p, known, hardest: hardest);
    if (d == null) return false;
    known[d.cell] = d.value;
  }
  return true;
}

/// Counts the solutions by plain search, stopping at [limit]. Knows nothing of
/// [deduce], so tests use it to check the generator independently.
int countSolutions(Puzzle p, {int limit = 2}) {
  final known = [
    for (var i = 0; i < p.cells.length; i++) p.given[i] ? p.solution[i] : null,
  ];
  final left = <int, int>{};
  for (final v in p.tiles) {
    left[v] = (left[v] ?? 0) + 1;
  }
  var found = 0;

  bool consistent(int cell) => p.equationsAt[cell].every((e) {
    final eq = p.equations[e];
    final v = [for (final c in eq.cells) known[c]];
    final gaps = v.where((x) => x == null).length;
    if (gaps == 0) return eq.holds(v[0]!, v[1]!, v[2]!);
    if (gaps == 1) {
      final need = eq.op.solve(v[0], v[1], v[2]);
      return need != null && (left[need] ?? 0) > 0;
    }
    return true;
  });

  void search() {
    // The blank whose equation has the fewest gaps goes first.
    int? best;
    var bestGaps = 4;
    for (final b in p.blanks) {
      if (known[b] != null) continue;
      for (final e in p.equationsAt[b]) {
        final gaps = p.equations[e].cells.where((c) => known[c] == null).length;
        if (gaps < bestGaps) {
          bestGaps = gaps;
          best = b;
        }
      }
    }
    if (best == null) {
      found++;
      return;
    }
    for (final v in left.keys.toList()) {
      if (left[v] == 0) continue;
      left[v] = left[v]! - 1;
      known[best] = v;
      if (consistent(best)) search();
      known[best] = null;
      left[v] = left[v]! + 1;
      if (found >= limit) return;
    }
  }

  search();
  return found;
}
