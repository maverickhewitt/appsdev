import 'dart:math';

/// A card is an int 0..51: suit = c ~/ 13 (0 ♠, 1 ♥, 2 ♦, 3 ♣),
/// rank = c % 13 + 1 (1 = Ace ... 13 = King).
int suitOf(int c) => c ~/ 13;
int rankOf(int c) => c % 13 + 1;
bool isRed(int c) => suitOf(c) == 1 || suitOf(c) == 2;

enum PileKind { stock, waste, foundation, tableau }

typedef Pile = (PileKind, int);

const stockPile = (PileKind.stock, 0);
const wastePile = (PileKind.waste, 0);

/// A move: [count] cards from the top of [from] onto [to].
typedef Move = (Pile from, int count, Pile to);

class _Snap {
  _Snap(Klondike k)
    : stock = List.of(k.stock),
      waste = List.of(k.waste),
      found = [for (final f in k.foundations) List.of(f)],
      tab = [for (final t in k.tableau) List.of(t)],
      up = List.of(k.faceUp),
      moves = k.moves;
  final List<int> stock, waste;
  final List<List<int>> found, tab;
  final List<bool> up;
  final int moves;
}

class Klondike {
  Klondike({required this.draw3});

  final bool draw3;
  final List<int> stock = [];
  final List<int> waste = [];
  final List<List<int>> foundations = List.generate(4, (_) => <int>[]);
  final List<List<int>> tableau = List.generate(7, (_) => <int>[]);
  final List<bool> faceUp = List.filled(52, false);
  int moves = 0;
  int seconds = 0;
  final List<_Snap> _history = [];

  /// Shuffles and deals: column i gets i+1 cards, the top one face up.
  void deal(Random rnd) {
    final deck = List.generate(52, (i) => i)..shuffle(rnd);
    var k = 0;
    for (var col = 0; col < 7; col++) {
      for (var j = 0; j <= col; j++) {
        tableau[col].add(deck[k++]);
      }
      faceUp[tableau[col].last] = true;
    }
    stock.addAll(deck.sublist(k).reversed);
  }

  List<int> pile(Pile p) => switch (p.$1) {
    PileKind.stock => stock,
    PileKind.waste => waste,
    PileKind.foundation => foundations[p.$2],
    PileKind.tableau => tableau[p.$2],
  };

  bool get won => foundations.every((f) => f.length == 13);
  bool get canUndo => _history.isNotEmpty;

  void _save() => _history.add(_Snap(this));

  bool undo() {
    if (_history.isEmpty) return false;
    final s = _history.removeLast();
    stock
      ..clear()
      ..addAll(s.stock);
    waste
      ..clear()
      ..addAll(s.waste);
    for (var i = 0; i < 4; i++) {
      foundations[i]
        ..clear()
        ..addAll(s.found[i]);
    }
    for (var i = 0; i < 7; i++) {
      tableau[i]
        ..clear()
        ..addAll(s.tab[i]);
    }
    faceUp.setAll(0, s.up);
    moves = s.moves;
    return true;
  }

  bool canOnFoundation(int c, int f) {
    final p = foundations[f];
    if (p.isEmpty) return rankOf(c) == 1;
    return suitOf(p.last) == suitOf(c) && rankOf(p.last) + 1 == rankOf(c);
  }

  bool canOnTableau(int c, int t) {
    final p = tableau[t];
    if (p.isEmpty) return rankOf(c) == 13;
    final top = p.last;
    return faceUp[top] &&
        isRed(top) != isRed(c) &&
        rankOf(top) == rankOf(c) + 1;
  }

  /// Can [count] cards be lifted from [from]?
  bool canLift(Pile from, int count) {
    final p = pile(from);
    if (count < 1 || count > p.length) return false;
    switch (from.$1) {
      case PileKind.stock:
        return false;
      case PileKind.waste:
      case PileKind.foundation:
        return count == 1;
      case PileKind.tableau:
        final start = p.length - count;
        if (!faceUp[p[start]]) return false;
        for (var i = start; i < p.length - 1; i++) {
          final a = p[i], b = p[i + 1];
          if (isRed(a) == isRed(b) || rankOf(a) != rankOf(b) + 1) return false;
        }
        return true;
    }
  }

  bool isLegal(Move m) {
    final (from, count, to) = m;
    if (from == to || !canLift(from, count)) return false;
    final p = pile(from);
    final c = p[p.length - count];
    return switch (to.$1) {
      PileKind.foundation => count == 1 && canOnFoundation(c, to.$2),
      PileKind.tableau => canOnTableau(c, to.$2),
      _ => false,
    };
  }

  bool apply(Move m) {
    if (!isLegal(m)) return false;
    _save();
    final (from, count, to) = m;
    final src = pile(from);
    final cards = src.sublist(src.length - count);
    src.removeRange(src.length - count, src.length);
    pile(to).addAll(cards);
    if (from.$1 == PileKind.tableau && src.isNotEmpty) faceUp[src.last] = true;
    moves++;
    return true;
  }

  /// Tap on the stock: draw 1 or 3, or turn the waste over.
  bool drawStock() {
    if (stock.isEmpty && waste.isEmpty) return false;
    _save();
    if (stock.isEmpty) {
      for (final c in waste) {
        faceUp[c] = false;
      }
      stock.addAll(waste.reversed);
      waste.clear();
    } else {
      final n = min(draw3 ? 3 : 1, stock.length);
      for (var i = 0; i < n; i++) {
        final c = stock.removeLast();
        faceUp[c] = true;
        waste.add(c);
      }
    }
    moves++;
    return true;
  }

  /// Best destination for lifting [count] cards from [from] (tap to move).
  Pile? autoTarget(Pile from, int count) {
    if (!canLift(from, count)) return null;
    if (count == 1 && from.$1 != PileKind.foundation) {
      for (var f = 0; f < 4; f++) {
        if (isLegal((from, 1, (PileKind.foundation, f)))) {
          return (PileKind.foundation, f);
        }
      }
    }
    final p = pile(from);
    final movingKingFromBottom =
        from.$1 == PileKind.tableau && count == p.length;
    Pile? empty;
    for (var t = 0; t < 7; t++) {
      final to = (PileKind.tableau, t);
      if (!isLegal((from, count, to))) continue;
      if (tableau[t].isNotEmpty) return to;
      empty ??= movingKingFromBottom ? null : to;
    }
    return empty;
  }

  /// All legal, useful moves (no pointless shuffling between columns).
  List<Move> usefulMoves() {
    final out = <Move>[];
    final sources = <Pile>[
      wastePile,
      for (var t = 0; t < 7; t++) (PileKind.tableau, t),
    ];
    for (final from in sources) {
      final p = pile(from);
      if (p.isEmpty) continue;
      // Single top card to a foundation.
      for (var f = 0; f < 4; f++) {
        final m = (from, 1, (PileKind.foundation, f));
        if (isLegal(m)) out.add(m);
      }
      final maxCount = from.$1 == PileKind.waste ? 1 : p.length;
      for (var count = 1; count <= maxCount; count++) {
        if (!canLift(from, count)) continue;
        final revealsOrEmpties =
            from.$1 == PileKind.waste ||
            count < p.length && !faceUp[p[p.length - count - 1]] ||
            count == p.length;
        for (var t = 0; t < 7; t++) {
          final to = (PileKind.tableau, t);
          if (!isLegal((from, count, to))) continue;
          // A whole column onto an empty column changes nothing.
          if (count == p.length && tableau[t].isEmpty) continue;
          if (revealsOrEmpties) out.add((from, count, to));
        }
      }
    }
    return out;
  }

  /// Is there anything left to do (including cycling the stock)?
  bool get hasMoves {
    if (won) return false;
    if (usefulMoves().isNotEmpty) return true;
    // Any card reachable through the stock that can be played?
    for (final c in [...stock, ...waste]) {
      for (var f = 0; f < 4; f++) {
        if (canOnFoundation(c, f)) return true;
      }
      for (var t = 0; t < 7; t++) {
        if (canOnTableau(c, t)) return true;
      }
    }
    return false;
  }

  /// A hint: a move, or null meaning "tap the stock".
  Move? hint() {
    final ms = usefulMoves();
    if (ms.isEmpty) return null;
    int score(Move m) {
      final (from, count, to) = m;
      var s = 0;
      if (to.$1 == PileKind.foundation) s += 50;
      if (from.$1 == PileKind.tableau) {
        final p = pile(from);
        if (count < p.length && !faceUp[p[p.length - count - 1]]) s += 80;
      }
      if (from.$1 == PileKind.waste) s += 20;
      return s;
    }

    ms.sort((a, b) => score(b) - score(a));
    return ms.first;
  }

  /// Everything face up and no stock: the rest plays itself.
  bool get canAutoFinish =>
      !won &&
      stock.isEmpty &&
      waste.isEmpty &&
      tableau.every((t) => t.every((c) => faceUp[c]));

  /// One step of auto-finish (lowest card to its foundation).
  Move? autoStep() {
    Move? best;
    var bestRank = 99;
    for (var t = 0; t < 7; t++) {
      final p = tableau[t];
      if (p.isEmpty) continue;
      for (var f = 0; f < 4; f++) {
        final m = ((PileKind.tableau, t), 1, (PileKind.foundation, f));
        if (isLegal(m) && rankOf(p.last) < bestRank) {
          best = m;
          bestRank = rankOf(p.last);
        }
      }
    }
    if (best != null) apply(best);
    return best;
  }

  Map<String, Object?> toJson() => {
    'd3': draw3,
    's': stock,
    'w': waste,
    'f': foundations,
    't': tableau,
    'u': [for (final u in faceUp) u ? 1 : 0].join(),
    'm': moves,
    'sec': seconds,
  };

  static Klondike? fromJson(Map<String, Object?> j) {
    try {
      List<int> ints(Object? o) => (o as List).cast<int>().toList();
      final k = Klondike(draw3: j['d3'] as bool);
      k.stock.addAll(ints(j['s']));
      k.waste.addAll(ints(j['w']));
      final f = j['f'] as List, t = j['t'] as List;
      for (var i = 0; i < 4; i++) {
        k.foundations[i].addAll(ints(f[i]));
      }
      for (var i = 0; i < 7; i++) {
        k.tableau[i].addAll(ints(t[i]));
      }
      final u = j['u'] as String;
      for (var i = 0; i < 52; i++) {
        k.faceUp[i] = u[i] == '1';
      }
      k.moves = j['m'] as int;
      k.seconds = j['sec'] as int;
      final all = [
        ...k.stock,
        ...k.waste,
        ...k.foundations.expand((x) => x),
        ...k.tableau.expand((x) => x),
      ];
      if (all.length != 52 || all.toSet().length != 52) return null;
      return k;
    } catch (_) {
      return null;
    }
  }
}
