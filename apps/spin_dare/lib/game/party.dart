import 'decks.dart';
import 'wheel.dart' show cleanLabel;

const minPlayers = 2;
const maxPlayers = 10;
const maxPlayerName = 14;

enum PartyStage { pick, choose, card, roundEnd, gameEnd }

class PartyPlayer {
  PartyPlayer(this.name);
  final String name;
  int points = 0, truths = 0, dares = 0, skips = 0;

  Map<String, Object?> toJson() => {
    'n': name,
    'p': points,
    't': truths,
    'd': dares,
    's': skips,
  };

  static PartyPlayer? fromJson(Object? j) {
    if (j is! Map || j['n'] is! String) return null;
    int read(String k) => j[k] is int ? j[k] as int : 0;
    return PartyPlayer(j['n'] as String)
      ..points = read('p')
      ..truths = read('t')
      ..dares = read('d')
      ..skips = read('s');
  }
}

/// Rules of a Truth or Dare party: a round has one turn per player.
class Party {
  Party({
    required List<String> names,
    required this.deckId,
    this.rounds = 5,
    this.fairTurns = true,
  }) : players = [for (final n in names) PartyPlayer(n)] {
    assert(names.length >= minPlayers && names.length <= maxPlayers);
  }

  Party._(this.players, this.deckId, this.rounds, this.fairTurns);

  static const truthPoints = 1;
  static const darePoints = 2;

  final List<PartyPlayer> players;
  String deckId;

  /// 0 = play until the group has had enough.
  final int rounds;

  /// Everyone gets exactly one turn per round.
  final bool fairTurns;

  int round = 1;
  int turnsThisRound = 0;
  final Set<int> gone = {};
  PartyStage stage = PartyStage.pick;
  int? current;
  PromptKind? kind;
  String? prompt;

  Deck get deck => deckById(deckId);
  PartyPlayer? get currentPlayer => current == null ? null : players[current!];

  /// Players on the wheel for the next spin.
  List<int> get onWheel => [
    for (var i = 0; i < players.length; i++)
      if (!fairTurns || !gone.contains(i)) i,
  ];

  void pick(int player) {
    if (stage != PartyStage.pick || !onWheel.contains(player)) return;
    current = player;
    stage = PartyStage.choose;
  }

  void choose(PromptKind k, String text) {
    if (stage != PartyStage.choose) return;
    kind = k;
    prompt = text;
    stage = PartyStage.card;
  }

  void finishTurn({required bool done}) {
    if (stage != PartyStage.card) return;
    final p = currentPlayer!;
    if (!done) {
      p.skips++;
    } else if (kind == PromptKind.truth) {
      p.truths++;
      p.points += truthPoints;
    } else {
      p.dares++;
      p.points += darePoints;
    }
    gone.add(current!);
    turnsThisRound++;
    current = null;
    kind = null;
    prompt = null;
    stage = turnsThisRound < players.length
        ? PartyStage.pick
        : rounds > 0 && round >= rounds
        ? PartyStage.gameEnd
        : PartyStage.roundEnd;
  }

  void nextRound() {
    if (stage != PartyStage.roundEnd) return;
    round++;
    turnsThisRound = 0;
    gone.clear();
    stage = PartyStage.pick;
  }

  /// Best first; equal points keep the seating order.
  List<PartyPlayer> get ranking {
    final order = List.generate(players.length, (i) => i)
      ..sort((a, b) {
        final c = players[b].points.compareTo(players[a].points);
        return c != 0 ? c : a.compareTo(b);
      });
    return [for (final i in order) players[i]];
  }

  List<PartyPlayer> get leaders {
    final r = ranking;
    return r.where((p) => p.points == r.first.points).toList();
  }

  Map<String, Object?> toJson() => {
    'players': [for (final p in players) p.toJson()],
    'deck': deckId,
    'rounds': rounds,
    'fair': fairTurns,
    'round': round,
    'turns': turnsThisRound,
    'gone': gone.toList(),
    'stage': stage.name,
    'current': current,
    'kind': kind?.name,
    'prompt': prompt,
  };

  /// Null if the save is damaged or finished.
  static Party? fromJson(Object? j) {
    if (j is! Map || j['players'] is! List) return null;
    final players = (j['players'] as List)
        .map(PartyPlayer.fromJson)
        .nonNulls
        .toList();
    if (players.length < minPlayers || players.length > maxPlayers) return null;
    int read(String k, int d) => j[k] is int ? j[k] as int : d;
    final p = Party._(
      players,
      deckById('${j['deck']}').id,
      read('rounds', 5).clamp(0, 99),
      j['fair'] != false,
    );
    p.round = read('round', 1).clamp(1, 9999);
    if (j['gone'] is List) {
      p.gone.addAll(
        (j['gone'] as List).whereType<int>().where(
          (i) => i >= 0 && i < players.length,
        ),
      );
    }
    p.turnsThisRound = p.fairTurns ? p.gone.length : read('turns', 0);
    final stage = PartyStage.values.asNameMap()['${j['stage']}'];
    final cur = j['current'];
    if (stage == PartyStage.gameEnd) return null;
    if (stage == PartyStage.roundEnd || p.turnsThisRound >= players.length) {
      p.stage = PartyStage.roundEnd;
      return p;
    }
    if (cur is int && p.onWheel.contains(cur)) {
      if (stage == PartyStage.choose || stage == PartyStage.card) {
        p.current = cur;
        p.stage = PartyStage.choose;
      }
      final kind = PromptKind.values.asNameMap()['${j['kind']}'];
      if (stage == PartyStage.card && kind != null && j['prompt'] is String) {
        p.choose(kind, j['prompt'] as String);
      }
    }
    return p;
  }
}

/// Tidies typed names: blanks get "Player N" and repeats get a number, so the
/// wheel is never ambiguous.
List<String> tidyNames(List<String> raw) {
  final out = <String>[];
  for (var i = 0; i < raw.length; i++) {
    var name = cleanLabel(raw[i], maxPlayerName);
    if (name.isEmpty) name = 'Player ${i + 1}';
    final base = name;
    for (
      var n = 2;
      out.any((o) => o.toLowerCase() == name.toLowerCase());
      n++
    ) {
      name = '$base $n';
    }
    out.add(name);
  }
  return out;
}
