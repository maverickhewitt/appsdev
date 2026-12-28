import 'puzzle.dart';

/// How a hint was found, easiest first.
enum Rule { mistake, single, confined, blocker, pairs, triples, quads }

enum HintAction { placeCrown, cross, erase }

/// One deduction with the reason in words.
class Hint {
  const Hint({
    required this.rule,
    required this.action,
    required this.targets,
    required this.because,
    required this.text,
  });

  final Rule rule;
  final HintAction action;

  /// Cells the player can act on now.
  final List<int> targets;

  /// Cells that prove it; the board keeps them bright.
  final List<int> because;
  final String text;
}

/// Finds the next step a person could reason out, without ever guessing.
abstract final class Logic {
  /// Cells that can still hold a crown: not crossed, not occupied and not
  /// ruled out by a placed crown.
  static List<bool> candidates(
    CrownPuzzle p,
    Set<int> crowns,
    Set<int> crosses,
  ) => List.generate(
    p.cellCount,
    (i) =>
        !crowns.contains(i) &&
        !crosses.contains(i) &&
        !crowns.any((c) => p.clash(c, i)),
  );

  /// The simplest deduction for a mistake-free position, or null.
  static Hint? next(CrownPuzzle p, Set<int> crowns, Set<int> crosses) {
    final n = p.size;
    final cand = candidates(p, crowns, crosses);
    final free = [
      for (var i = 0; i < cand.length; i++)
        if (cand[i]) i,
    ];
    // Units still waiting for a crown: rows, then columns, then regions.
    final units = <_Unit>[
      for (var g = 0; g < n; g++) _Unit(_Kind.region, g),
      for (var r = 0; r < n; r++) _Unit(_Kind.row, r),
      for (var c = 0; c < n; c++) _Unit(_Kind.col, c),
    ];
    int unitOf(_Kind k, int cell) => switch (k) {
      _Kind.row => p.row(cell),
      _Kind.col => p.col(cell),
      _Kind.region => p.regions[cell],
    };
    for (final cell in free) {
      for (final k in _Kind.values) {
        units
            .firstWhere((u) => u.kind == k && u.index == unitOf(k, cell))
            .cells
            .add(cell);
      }
    }
    units.removeWhere((u) => u.cells.isEmpty);

    for (final u in units) {
      if (u.cells.length == 1) {
        return Hint(
          rule: Rule.single,
          action: HintAction.placeCrown,
          targets: u.cells,
          because: [
            for (var i = 0; i < p.cellCount; i++)
              if (unitOf(u.kind, i) == u.index) i,
          ],
          text:
              'Every other cell of ${u.name} is ruled out, '
              'so its crown must go here.',
        );
      }
    }

    // Groups of k units whose free cells all fall inside k units of another
    // kind: those k are used up, so nobody else can have a crown there.
    Hint? group(int k, _Kind from, _Kind to) {
      final list = units.where((u) => u.kind == from).toList();
      if (list.length <= k) return null;
      Hint? visit(int start, List<_Unit> chosen, Set<int> inside) {
        if (inside.length > k) return null;
        if (chosen.length == k) {
          final names = {for (final u in chosen) u.index};
          final targets = [
            for (final cell in free)
              if (inside.contains(unitOf(to, cell)) &&
                  !names.contains(unitOf(from, cell)))
                cell,
          ];
          if (targets.isEmpty) return null;
          final a = _names(from, names.toList()..sort());
          final b = _names(to, inside.toList()..sort());
          return Hint(
            rule: Rule.values[k == 1 ? Rule.confined.index : k + 2],
            action: HintAction.cross,
            targets: targets,
            because: [for (final u in chosen) ...u.cells],
            text: k == 1
                ? 'All free cells of $a are in $b. The crown of $b must be '
                      'one of them, so cross out the rest of $b.'
                : 'The crowns of $a can only be in $b. '
                      'They fill ${k == 2 ? 'both' : 'all $k'}, '
                      'so cross out every other cell there.',
          );
        }
        for (var i = start; i < list.length; i++) {
          final hint = visit(
            i + 1,
            [...chosen, list[i]],
            {...inside, for (final c in list[i].cells) unitOf(to, c)},
          );
          if (hint != null) return hint;
        }
        return null;
      }

      return visit(0, const [], const {});
    }

    const directions = [
      (_Kind.region, _Kind.row),
      (_Kind.region, _Kind.col),
      (_Kind.row, _Kind.region),
      (_Kind.col, _Kind.region),
    ];
    for (final (from, to) in directions) {
      final hint = group(1, from, to);
      if (hint != null) return hint;
    }

    for (final u in units) {
      final targets = [
        for (final cell in free)
          if (unitOf(u.kind, cell) != u.index &&
              u.cells.every((other) => p.clash(cell, other)))
            cell,
      ];
      if (targets.isNotEmpty) {
        final one = targets.length == 1;
        return Hint(
          rule: Rule.blocker,
          action: HintAction.cross,
          targets: targets,
          because: u.cells,
          text:
              'A crown ${one ? 'here' : 'on any marked cell'} would block '
              'every free cell of ${u.name}. '
              'Cross ${one ? 'it' : 'them'} out.',
        );
      }
    }

    for (var k = 2; k <= 4; k++) {
      for (final (from, to) in directions) {
        final hint = group(k, from, to);
        if (hint != null) return hint;
      }
    }
    return null;
  }

  /// Plays [next] from an empty board. Returns the rules used, or null if
  /// the board would need guessing.
  static List<Rule>? solvePath(CrownPuzzle p) {
    final crowns = <int>{}, crosses = <int>{};
    final path = <Rule>[];
    while (crowns.length < p.size) {
      final hint = next(p, crowns, crosses);
      if (hint == null) return null;
      path.add(hint.rule);
      (hint.action == HintAction.placeCrown ? crowns : crosses).addAll(
        hint.targets,
      );
    }
    return path;
  }

  /// Orders boards by the hardest rule needed, then by how much work it is.
  static int score(List<Rule> path) {
    var total = 0, top = 0;
    for (final r in path) {
      total += r.index;
      if (r.index > top) top = r.index;
    }
    return top * 1000 + total;
  }

  /// Player-facing grade of a board.
  static String grade(CrownPuzzle p) {
    final path = solvePath(p);
    if (path == null) return 'Expert';
    return switch (score(path) ~/ 1000) {
      <= 2 => 'Easy',
      3 => 'Medium',
      4 => 'Tricky',
      _ => 'Expert',
    };
  }
}

enum _Kind { row, col, region }

class _Unit {
  _Unit(this.kind, this.index);
  final _Kind kind;
  final int index;
  final cells = <int>[];
  String get name => _names(kind, [index]);
}

/// "row 3", "columns 2 and 3", "the pink, red and lime regions".
String _names(_Kind kind, List<int> ids) {
  final words = [
    for (final i in ids) kind == _Kind.region ? regionNames[i] : '${i + 1}',
  ];
  final joined = words.length == 1
      ? words.first
      : '${words.sublist(0, words.length - 1).join(', ')} and ${words.last}';
  final s = words.length == 1 ? '' : 's';
  return switch (kind) {
    _Kind.row => 'row$s $joined',
    _Kind.col => 'column$s $joined',
    _Kind.region => 'the $joined region$s',
  };
}
