import 'dart:math' as math;

import 'flight.dart';
import 'hex_grid.dart';
import 'level.dart';
import 'rng.dart';

enum GameStatus {
  playing,
  won,

  /// The budget is used up; [BubbleGame.addShots] continues the level.
  outOfShots,

  /// Bubbles reached the danger line.
  overflow,
}

/// A bubble leaving the board, where it was when the shot landed.
class Gone {
  const Gone(this.kind, this.x, this.y);
  final int kind;
  final double x;
  final double y;
}

/// Everything one landed shot did, for the animations.
class Landing {
  Landing({
    required this.x,
    required this.y,
    required this.kind,
    required this.stayed,
  });

  /// Center of the cell the shot settled in.
  final double x;
  final double y;
  final int kind;

  /// The shot is now part of the board.
  bool stayed;

  final popped = <Gone>[];
  final dropped = <Gone>[];

  /// Bubbles left over when the last star came free; they just fall away.
  final leftovers = <Gone>[];
  int popPoints = 0;
  int dropPoints = 0;
  int starsFreed = 0;
  int bonus = 0;

  /// Rows that came in at the ceiling after this shot.
  int newRows = 0;
  bool boardCleared = false;

  int get points => popPoints + dropPoints + bonus;
}

/// Rules of both modes. No clocks and no randomness outside [Rng], so the same
/// shots always give the same game.
class BubbleGame {
  BubbleGame._({
    required this.levelIndex,
    required this.level,
    required this.grid,
    required this._rng,
  });

  /// Starts level [index] (0-based).
  factory BubbleGame.level(int index, Level level) {
    final game = BubbleGame._(
      levelIndex: index,
      level: level,
      grid: HexGrid.decode(level.board),
      rng: Rng(level.seed),
    ).._shots = level.shots;
    game.totalStars = game.grid.stars;
    game._load();
    return game;
  }

  /// Starts an endless run; the same [seed] gives the same run.
  factory BubbleGame.endless(int seed) {
    final game = BubbleGame._(
      levelIndex: null,
      level: null,
      grid: HexGrid(),
      rng: Rng(seed),
    );
    for (var i = 0; i < startRows; i++) {
      game._pushRow();
    }
    game.rowsPushed = 0;
    game.untilRow = game.rowInterval;
    game._load();
    return game;
  }

  static const startRows = 5;
  static const extraShots = 5;
  static const starPoints = 500;
  static const shotLeftPoints = 100;
  static const clearPoints = 1000;

  /// Null in endless mode.
  final int? levelIndex;
  final Level? level;
  final HexGrid grid;
  final Rng _rng;

  bool get isEndless => level == null;

  int score = 0;

  /// Shots taken; power bubbles are free and not counted.
  int shotsUsed = 0;
  int _shots = 0;

  /// Shots left in a level.
  int get shotsLeft => _shots;

  /// Popping shots in a row.
  int combo = 0;
  int totalStars = 0;
  int get starsLeft => isEndless ? 0 : grid.stars;

  int rowsPushed = 0;

  /// Shots until the ceiling comes down in endless mode.
  int untilRow = 0;

  int current = Kind.empty;
  int next = Kind.empty;

  /// The power bubble in the launcher instead of [current], or empty.
  int power = Kind.empty;

  GameStatus status = GameStatus.playing;

  /// What the launcher will fire.
  int get loaded => power != Kind.empty ? power : current;

  /// Endless speeds up: 8 shots per new row at first, 5 in the end.
  int get rowInterval => math.max(5, 8 - rowsPushed ~/ 6);
  int get endlessColors => math.min(Kind.colors, 4 + rowsPushed ~/ 8);

  /// Stars earned by a won level.
  int get starRating => level?.starsFor(shotsUsed) ?? 0;

  Flight aim(double angle) => Flight(grid, angle);

  bool get canSwap =>
      status == GameStatus.playing && power == Kind.empty && next != Kind.empty;

  bool swap() {
    if (!canSwap) return false;
    final held = current;
    current = next;
    next = held;
    return true;
  }

  /// Loads a rainbow or fireball, or takes it out again.
  void togglePower(int kind) {
    if (status != GameStatus.playing) return;
    power = power == kind ? Kind.empty : kind;
  }

  /// Settles a finished [flight] of the loaded bubble and applies the rules.
  Landing land(Flight flight) {
    assert(flight.done && status == GameStatus.playing);
    final cell = flight.landing!;
    final kind = loaded;
    final result = Landing(
      x: grid.x(cell),
      y: grid.y(cell),
      kind: kind,
      stayed: Kind.isColor(kind),
    );

    if (power != Kind.empty) {
      power = Kind.empty;
    } else {
      shotsUsed++;
      if (!isEndless) _shots--;
      current = next;
      next = Kind.empty;
    }

    if (Kind.isColor(kind)) {
      grid.cells[cell] = kind;
      final cluster = grid.cluster(cell);
      if (cluster.length >= 3) {
        result.stayed = false;
        _remove(cluster, result.popped);
      }
    } else if (kind == Kind.rainbow) {
      // Pops every color group it touches, whatever its size.
      final hit = <int>{};
      grid.neighbours(cell, (n) {
        if (Kind.isColor(grid.cells[n]) && !hit.contains(n)) {
          hit.addAll(grid.cluster(n));
        }
      });
      _remove(hit, result.popped);
    } else {
      // The fireball blasts two rings of cells; stars inside are freed.
      final x = grid.x(cell), y = grid.y(cell);
      final hit = [
        for (var i = 0; i < grid.cells.length; i++)
          if (grid.cells[i] != Kind.empty &&
              math.pow(grid.x(i) - x, 2) + math.pow(grid.y(i) - y, 2) < 16.5)
            i,
      ];
      result.starsFreed += hit.where((i) => grid.cells[i] == Kind.star).length;
      _remove(hit, result.popped);
    }

    if (result.popped.isNotEmpty) {
      combo++;
      final n = result.popped.length;
      result.popPoints =
          n * 10 + math.max(0, n - 3) * 10 + (combo - 1).clamp(0, 10) * 10;
      _dropFloating(result);
    } else {
      combo = 0;
    }
    result.bonus += result.starsFreed * starPoints;
    score += result.points;
    _afterShot(result);
    return result;
  }

  /// Continues a level after [GameStatus.outOfShots].
  void addShots([int count = extraShots]) {
    if (isEndless || status != GameStatus.outOfShots) return;
    _shots += count;
    status = GameStatus.playing;
    _load();
  }

  void _remove(Iterable<int> cells, List<Gone> into) {
    for (final c in cells) {
      into.add(Gone(grid.cells[c], grid.x(c), grid.y(c)));
      grid.cells[c] = Kind.empty;
    }
  }

  void _dropFloating(Landing result) {
    final loose = grid.floating();
    for (final c in loose) {
      if (grid.cells[c] == Kind.star) result.starsFreed++;
    }
    _remove(loose, result.dropped);
    // Cascade: each further bubble of one drop is worth 20 more, up to 200.
    for (var i = 1; i <= loose.length; i++) {
      result.dropPoints += math.min(200, i * 20);
    }
  }

  void _afterShot(Landing result) {
    if (isEndless) {
      if (grid.lowestRow >= HexGrid.dangerRow) {
        status = GameStatus.overflow;
        return;
      }
      if (grid.bubbles == 0) {
        result.boardCleared = true;
        result.bonus += clearPoints;
        score += clearPoints;
        for (var i = 0; i < startRows; i++) {
          _pushRow();
        }
        result.newRows = startRows;
        untilRow = rowInterval;
      } else if (Kind.isColor(result.kind) && --untilRow <= 0) {
        _pushRow();
        result.newRows = 1;
        untilRow = rowInterval;
        if (grid.lowestRow >= HexGrid.dangerRow) {
          status = GameStatus.overflow;
          return;
        }
      }
      _load();
      return;
    }

    final won = level!.goal == Goal.stars ? grid.stars == 0 : grid.bubbles == 0;
    if (won) {
      status = GameStatus.won;
      result.boardCleared = grid.bubbles == 0;
      _remove([
        for (var i = 0; i < grid.cells.length; i++)
          if (grid.cells[i] != Kind.empty) i,
      ], result.leftovers);
      score += _shots * shotLeftPoints;
      return;
    }
    if (grid.lowestRow >= HexGrid.dangerRow) {
      status = GameStatus.overflow;
      return;
    }
    if (_shots <= 0) {
      status = GameStatus.outOfShots;
      return;
    }
    _load();
  }

  /// Fills the launcher with colors that are still on the board only, also
  /// replacing a waiting bubble whose color has just been cleared.
  void _load() {
    final colors = grid.colorsPresent();
    if (colors.isEmpty) return;
    int pick() => colors[_rng.below(colors.length)];
    if (!colors.contains(current)) current = pick();
    if (!isEndless && _shots < 2) {
      next = Kind.empty;
    } else if (!colors.contains(next)) {
      next = pick();
    }
  }

  void _pushRow() {
    // Runs of one color make a random row playable.
    final row = <int>[];
    for (var c = 0; c < HexGrid.cols; c++) {
      row.add(
        c > 0 && _rng.unit() < 0.45
            ? row[c - 1]
            : 1 + _rng.below(endlessColors),
      );
    }
    grid.pushRow(row);
    rowsPushed++;
  }

  Map<String, Object?> toJson() => {
    'v': 1,
    'level': levelIndex,
    'seed': level?.seed,
    'board': grid.encode(),
    'short': grid.topShort,
    'rng': _rng.state,
    'score': score,
    'used': shotsUsed,
    'shots': _shots,
    'combo': combo,
    'stars': totalStars,
    'rows': rowsPushed,
    'until': untilRow,
    'cur': current,
    'next': next,
    'out': status == GameStatus.outOfShots,
  };

  /// Null if [json] is damaged, finished, or from another version of a level.
  static BubbleGame? fromJson(Object? json, List<Level> levels) {
    try {
      final j = json! as Map<String, Object?>;
      int number(String key, int low, int high) {
        final v = j[key]! as int;
        if (v < low || v > high) throw FormatException(key);
        return v;
      }

      if (j['v'] != 1) return null;
      final index = j['level'] as int?;
      final level = index == null ? null : levels[index];
      if (level?.seed != j['seed']) return null;
      const big = 1 << 40;
      final game =
          BubbleGame._(
              levelIndex: index,
              level: level,
              grid: HexGrid.decode(
                j['board']! as String,
                topShort: j['short']! as bool,
              ),
              rng: Rng(number('rng', 0, 0xFFFFFFFF)),
            )
            ..score = number('score', 0, big)
            ..shotsUsed = number('used', 0, big)
            .._shots = number('shots', 0, 9999)
            ..combo = number('combo', 0, big)
            ..totalStars = number('stars', 0, 200)
            ..rowsPushed = number('rows', 0, big)
            ..untilRow = number('until', 0, 99)
            ..current = number('cur', 0, Kind.colors)
            ..next = number('next', 0, Kind.colors);
      if (game.grid.bubbles == 0 ||
          game.grid.floating().isNotEmpty ||
          game.grid.lowestRow >= HexGrid.dangerRow) {
        return null;
      }
      if (level?.goal == Goal.stars && game.grid.stars == 0) return null;
      if (level != null && game._shots == 0) {
        game.status = GameStatus.outOfShots;
      } else {
        game._load();
      }
      return game;
    } catch (_) {
      return null;
    }
  }
}
