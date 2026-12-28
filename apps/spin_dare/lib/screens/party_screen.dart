import 'dart:async';
import 'dart:math';

import 'package:mav_ads/mav_ads.dart';
import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';

import '../game/decks.dart';
import '../game/party.dart';
import '../services/feedback.dart';
import '../services/progress.dart';
import '../theme.dart';
import '../widgets/common.dart';
import '../widgets/confetti.dart';
import '../widgets/prompt_card.dart';
import '../widgets/spin_controller.dart';
import '../widgets/spin_wheel.dart';
import 'deck_screen.dart';

class PartyScreen extends StatefulWidget {
  const PartyScreen({super.key, required this.party, this.rng});
  final Party party;
  final Random? rng;

  @override
  State<PartyScreen> createState() => _PartyScreenState();
}

class _PartyScreenState extends State<PartyScreen>
    with SingleTickerProviderStateMixin {
  late final _spin = SpinController(this);
  late final Random _rng = widget.rng ?? Random();
  late final PromptBag _bag = Progress.instance.promptBag;
  late Party _party = widget.party;
  bool _spinning = false;
  bool _leaving = false;

  /// The wheel shows who was picked; after a resume a name badge does.
  bool _wheelLanded = false;
  int _burst = 0;

  @override
  void initState() {
    super.initState();
    // The app was closed between two rounds.
    if (_party.stage == PartyStage.roundEnd) {
      WidgetsBinding.instance.addPostFrameCallback((_) => _roundOver());
    }
  }

  @override
  void dispose() {
    _spin.dispose();
    super.dispose();
  }

  void _persist() => Progress.instance.party =
      _party.stage == PartyStage.gameEnd ? null : _party;

  void _go([int? turns, int direction = 1]) {
    if (_spinning || _party.stage != PartyStage.pick) return;
    final on = _party.onWheel;
    if (on.length == 1) {
      _landed(on.single, false);
      return;
    }
    setState(() => _spinning = true);
    Fx.play(Sfx.whoosh);
    SpinWheel.spin(
      _spin,
      on.length,
      rng: _rng,
      turns: turns ?? 3 + _rng.nextInt(3),
      direction: direction,
      onResult: (slot) => _landed(on[slot], true),
    );
  }

  void _landed(int player, bool viaWheel) {
    Fx.play(Sfx.bonus);
    Fx.heavy();
    setState(() {
      _spinning = false;
      _wheelLanded = viaWheel;
      _burst++;
      _party.pick(player);
    });
    _persist();
  }

  void _choose(PromptKind kind) {
    if (_party.stage != PartyStage.choose) return;
    Fx.play(Sfx.slide);
    final text = _bag.draw(_party.deck, kind, _rng);
    Progress.instance.promptBag = _bag;
    setState(() => _party.choose(kind, text));
    _persist();
  }

  void _finish(bool done) {
    if (_party.stage != PartyStage.card) return;
    Fx.play(done ? Sfx.clear : Sfx.tap);
    setState(() {
      if (done) _burst++;
      _party.finishTurn(done: done);
      _wheelLanded = false;
    });
    _persist();
    if (_party.stage == PartyStage.roundEnd) _roundOver();
    if (_party.stage == PartyStage.gameEnd) _gameOver();
  }

  Future<void> _roundOver() async {
    if (!mounted) return;
    await showPartyDialog<void>(
      context: context,
      title: 'ROUND ${_party.round} DONE!',
      titleColor: GameColors.sun,
      actions: (ctx) => [
        Standings(_party),
        ChunkyButton(
          label: _party.rounds == 0
              ? 'Round ${_party.round + 1}'
              : 'Round ${_party.round + 1} of ${_party.rounds}',
          icon: Icons.play_arrow_rounded,
          color: GameColors.lime,
          height: 54,
          fontSize: 20,
          onPressed: () => Navigator.of(ctx).pop(),
        ),
      ],
    );
    if (!mounted) return;
    MavAds.instance.showInterstitial(
      onDone: () {
        if (!mounted) return;
        setState(_party.nextRound);
        _persist();
      },
    );
  }

  Future<void> _gameOver() async {
    Fx.play(Sfx.win);
    final top = _party.leaders;
    final again = await showPartyDialog<bool>(
      context: context,
      icon: Icons.emoji_events_rounded,
      title: top.length == 1 ? '${top.first.name} wins!' : 'It is a tie!',
      titleColor: GameColors.sun,
      actions: (ctx) => [
        Standings(_party, maxHeight: 132),
        ChunkyButton(
          label: 'Play again',
          icon: Icons.replay_rounded,
          color: GameColors.lime,
          height: 54,
          fontSize: 20,
          onPressed: () => Navigator.of(ctx).pop(true),
        ),
        ChunkyButton(
          label: 'Finish',
          color: GameColors.lilac,
          height: 46,
          fontSize: 18,
          onPressed: () => Navigator.of(ctx).pop(false),
        ),
      ],
    );
    if (!mounted) return;
    MavAds.instance.showInterstitial(
      onDone: () {
        if (!mounted) return;
        if (again == true) {
          setState(
            () => _party = Party(
              names: [for (final p in _party.players) p.name],
              deckId: _party.deckId,
              rounds: _party.rounds,
              fairTurns: _party.fairTurns,
            ),
          );
          _persist();
        } else {
          _close();
        }
      },
    );
  }

  void _close() {
    if (_leaving) return;
    _leaving = true;
    Navigator.of(context).pop();
  }

  Future<void> _switchDeck() async {
    if (_spinning) return;
    if (_party.stage != PartyStage.pick && _party.stage != PartyStage.choose) {
      showSnack(context, 'Finish this turn, then switch decks.');
      return;
    }
    final choice = await Navigator.of(context).push(
      MaterialPageRoute<DeckChoice>(
        builder: (_) => DeckScreen(current: _party.deck),
      ),
    );
    if (choice == null || !mounted || choice.deck.id == _party.deckId) return;
    void apply() {
      if (!mounted) return;
      Progress.instance.deck = choice.deck;
      setState(() => _party.deckId = choice.deck.id);
      _persist();
    }

    // No second ad right after the unlock video.
    choice.viaVideo ? apply() : MavAds.instance.showInterstitial(onDone: apply);
  }

  Future<void> _showScores() => showPartyDialog<void>(
    context: context,
    title: 'SCORES',
    titleColor: GameColors.sun,
    dismissible: true,
    actions: (ctx) => [
      Standings(_party),
      const Text(
        'Truth 1 point, dare 2 points',
        textAlign: TextAlign.center,
        style: TextStyle(fontSize: 16, color: Colors.white70),
      ),
      ChunkyButton(
        label: 'Back to the party',
        color: GameColors.lime,
        height: 50,
        fontSize: 19,
        onPressed: () => Navigator.of(ctx).pop(),
      ),
    ],
  );

  String get _headline => switch (_party.stage) {
    PartyStage.pick when _spinning => 'Who will it be?',
    PartyStage.pick when _party.onWheel.length == 1 => 'Last one this round!',
    PartyStage.pick => 'Who is next?',
    PartyStage.choose => '${_party.currentPlayer!.name}, you are up!',
    PartyStage.card => _party.currentPlayer!.name,
    _ => 'Round ${_party.round} done!',
  };

  Color _colorOf(int i) => AppColors.people[i % AppColors.people.length];

  Widget _center() {
    final onWheel = _party.onWheel;
    if (_party.stage == PartyStage.card) {
      return PromptCard(
        key: ValueKey(_party.prompt),
        kind: _party.kind!,
        text: _party.prompt!,
        deckName: _party.deck.name,
      );
    }
    final badge = _party.stage == PartyStage.choose && !_wheelLanded
        ? _party.current
        : _party.stage == PartyStage.pick && onWheel.length == 1
        ? onWheel.single
        : null;
    if (badge != null) {
      return NameBadge(
        key: const ValueKey('badge'),
        name: _party.players[badge].name,
        color: _colorOf(badge),
      );
    }
    return SpinWheel(
      key: const ValueKey('wheel'),
      controller: _spin,
      rim: Color(Progress.instance.theme.rim),
      slices: [
        for (final i
            in onWheel.isEmpty
                ? List.generate(_party.players.length, (i) => i)
                : onWheel)
          SliceLook(_party.players[i].name, _colorOf(i)),
      ],
      onSpin: _party.stage == PartyStage.pick && !_spinning ? _go : null,
    );
  }

  Widget _buttons() {
    Widget pair(Widget a, Widget b) => Row(
      children: [
        Expanded(child: a),
        const SizedBox(width: 12),
        Expanded(child: b),
      ],
    );
    return switch (_party.stage) {
      PartyStage.choose => pair(
        ChunkyButton(
          label: 'TRUTH',
          color: AppColors.truth,
          fontSize: 24,
          onPressed: () => _choose(PromptKind.truth),
        ),
        ChunkyButton(
          label: 'DARE',
          color: AppColors.dare,
          fontSize: 24,
          onPressed: () => _choose(PromptKind.dare),
        ),
      ),
      PartyStage.card => pair(
        ChunkyButton(
          label: 'Skip',
          color: GameColors.lilac,
          fontSize: 22,
          onPressed: () => _finish(false),
        ),
        ChunkyButton(
          label:
              'Done +${_party.kind == PromptKind.truth ? Party.truthPoints : Party.darePoints}',
          color: GameColors.lime,
          fontSize: 22,
          onPressed: () => _finish(true),
        ),
      ),
      _ => ChunkyButton(
        label: _party.onWheel.length == 1 ? 'YOUR TURN' : 'SPIN',
        icon: _party.onWheel.length == 1
            ? Icons.play_arrow_rounded
            : Icons.refresh_rounded,
        fontSize: 26,
        onPressed: _party.stage == PartyStage.pick && !_spinning ? _go : null,
      ),
    };
  }

  @override
  Widget build(BuildContext context) {
    final p = _party;
    return Scaffold(
      body: CarnivalBackground(
        child: SafeArea(
          child: Stack(
            children: [
              Column(
                children: [
                  ScreenHeader(
                    title: p.rounds == 0
                        ? 'Round ${p.round}'
                        : 'Round ${p.round}/${p.rounds}',
                    onBack: _close,
                    actions: [
                      ChunkyIconButton(
                        icon: Icons.leaderboard_rounded,
                        size: 46,
                        color: GameColors.sun,
                        tooltip: 'Scores',
                        onPressed: _spinning ? null : _showScores,
                      ),
                      const HelpButton(HelpTopic.party),
                    ],
                  ),
                  Padding(
                    padding: const EdgeInsets.fromLTRB(18, 6, 18, 4),
                    child: ChunkyButton(
                      label: p.deck.name,
                      icon: deckIcon(p.deck),
                      trailing: const Icon(
                        Icons.swap_horiz_rounded,
                        color: AppColors.ink,
                      ),
                      color: deckColor(p.deck),
                      height: 42,
                      fontSize: 18,
                      onPressed: _switchDeck,
                    ),
                  ),
                  SizedBox(
                    height: 46,
                    child: Padding(
                      padding: const EdgeInsets.symmetric(horizontal: 16),
                      child: FittedBox(
                        fit: BoxFit.scaleDown,
                        child: OutlinedText(_headline, size: 27),
                      ),
                    ),
                  ),
                  Expanded(
                    child: Padding(
                      padding: const EdgeInsets.fromLTRB(16, 4, 16, 10),
                      child: AnimatedSwitcher(
                        duration: const Duration(milliseconds: 320),
                        switchInCurve: Curves.easeOutBack,
                        transitionBuilder: (child, a) =>
                            ScaleTransition(scale: a, child: child),
                        // One controller cannot serve two wheels at once.
                        layoutBuilder: (now, _) => now ?? const SizedBox(),
                        child: _center(),
                      ),
                    ),
                  ),
                  Padding(
                    padding: const EdgeInsets.fromLTRB(20, 0, 20, 12),
                    child: _buttons(),
                  ),
                  const MavBannerAd(),
                ],
              ),
              Positioned.fill(child: ConfettiLayer(burst: _burst)),
            ],
          ),
        ),
      ),
    );
  }
}

/// Points per player, best first.
class Standings extends StatelessWidget {
  const Standings(this.party, {super.key, this.maxHeight = 220});
  final Party party;
  final double maxHeight;

  @override
  Widget build(BuildContext context) {
    final best = party.ranking.first.points;
    return ConstrainedBox(
      constraints: BoxConstraints(maxHeight: maxHeight),
      child: SingleChildScrollView(
        child: Column(
          children: [
            for (final p in party.ranking)
              Padding(
                padding: const EdgeInsets.symmetric(vertical: 4),
                child: Row(
                  children: [
                    Icon(
                      best > 0 && p.points == best
                          ? Icons.star_rounded
                          : Icons.person_rounded,
                      color:
                          AppColors.people[party.players.indexOf(p) %
                              AppColors.people.length],
                      size: 26,
                    ),
                    const SizedBox(width: 8),
                    Expanded(
                      child: Text(
                        p.name,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(
                          fontSize: 19,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                    ),
                    Text(
                      '${p.points}',
                      style: const TextStyle(
                        fontSize: 21,
                        fontWeight: FontWeight.w700,
                        color: GameColors.sun,
                      ),
                    ),
                  ],
                ),
              ),
          ],
        ),
      ),
    );
  }
}
