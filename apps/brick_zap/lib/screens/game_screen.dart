import 'dart:async';

import 'package:mav_ads/mav_ads.dart';
import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';

import '../game/skins.dart';
import '../game/stage_data.dart';
import '../game/zap_game.dart';
import '../services/feedback.dart';
import '../services/progress.dart';
import '../theme.dart';
import '../widgets/board_controller.dart';
import '../widgets/help_dialog.dart';
import '../widgets/piece_icons.dart';
import '../widgets/zap_board.dart';

/// One run: endless classic mode, or stage number [stage].
class GameScreen extends StatefulWidget {
  const GameScreen({super.key, this.stage, this.seed});

  final int? stage;

  /// Fixed seed for new classic runs (tests).
  final int? seed;

  @override
  State<GameScreen> createState() => GameScreenState();
}

@visibleForTesting
class GameScreenState extends State<GameScreen> {
  late int? _stage = widget.stage;
  late final BoardController controller;
  final _bricks = ValueNotifier(0);
  bool _dialogOpen = false;
  bool _newBest = false;
  int _stars = 0, _runGems = 0;

  ZapGame get game => controller.game;

  @override
  void initState() {
    super.initState();
    final p = Progress.instance;
    final stage = _stage;
    final saved = stage == null ? p.classicRun : p.stageRun(stage);
    controller = BoardController(saved ?? _fresh())
      ..fast = p.fast
      ..onVolleyEnd = _onVolleyEnd
      ..onSettled = _onSettled
      ..addListener(_countBricks);
    _countBricks();
    WidgetsBinding.instance.addPostFrameCallback((_) async {
      if (!mounted) return;
      // The app may have been closed on the game-over dialog.
      if (game.phase == Phase.lost) return _onSettled();
      if (!p.helpSeen) await _help();
    });
  }

  @override
  void dispose() {
    controller.dispose();
    _bricks.dispose();
    super.dispose();
  }

  ZapGame _fresh() {
    final stage = _stage;
    return stage == null
        ? ZapGame.classic(
            seed:
                widget.seed ??
                DateTime.now().millisecondsSinceEpoch & 0x3fffffff,
          )
        : ZapGame.stage(stages[stage - 1]);
  }

  void _countBricks() => _bricks.value = game.bricksLeft;

  void _start(int? stage) {
    if (!mounted) return;
    Progress.instance.clearRun(classic: stage == null);
    setState(() {
      _stage = stage;
      _newBest = false;
      _runGems = 0;
      controller.game = _fresh();
    });
  }

  void _snackNoVideo() => ScaffoldMessenger.of(context)
    ..hideCurrentSnackBar()
    ..showSnackBar(
      const SnackBar(content: Text('No video available. Try again soon.')),
    );

  /// Saves the outcome at once, before any animation or dialog.
  void _onVolleyEnd() {
    final p = Progress.instance, g = game;
    final found = g.takeGems();
    _runGems += found;
    p.addGems(found);
    if (g.isClassic && p.recordScore(g.score)) _newBest = true;
    if (g.phase == Phase.won) {
      _stars = g.stage!.starsFor(g.round);
      _runGems += p.completeStage(g.stage!.number, _stars);
      p.clearRun(classic: false);
    } else {
      p.saveRun(g);
    }
    if (mounted) setState(() {});
  }

  void _onSettled() {
    if (!mounted || _dialogOpen) return;
    if (game.phase == Phase.won) unawaited(_showWin());
    if (game.phase == Phase.lost) unawaited(_showLost());
  }

  Future<T?> _dialog<T>(Future<T?> Function() show) async {
    if (_dialogOpen) return null;
    _dialogOpen = true;
    controller.paused = true;
    final result = await show();
    _dialogOpen = false;
    if (mounted) controller.paused = false;
    return result;
  }

  Future<void> _help() => _dialog(() => showHelp(context));

  // ------------------------------------------------------------- rewards

  @visibleForTesting
  void grantSecondChance() {
    if (!mounted || !game.useSecondChance()) return;
    controller.showCleared();
    // Only bricks near the line were left: that wins a stage.
    if (game.phase == Phase.won) {
      _onVolleyEnd();
      _onSettled();
    } else {
      Progress.instance.saveRun(game);
      setState(() {});
    }
  }

  @visibleForTesting
  void grantBoost() {
    if (!mounted || !game.useBoost()) return;
    Progress.instance.saveRun(game);
    Fx.play(Sfx.bonus);
    controller.wake();
    setState(() {});
  }

  void _askBoost() {
    if (!game.canBoost) return;
    if (!MavAds.instance.showRewarded(onReward: grantBoost)) _snackNoVideo();
  }

  // ------------------------------------------------------------- dialogs

  Future<void> _showLost({bool noVideo = false}) async {
    if (!noVideo) {
      Fx.play(Sfx.lose);
      Fx.heavy();
    }
    final p = Progress.instance, stage = _stage;
    final choice = await _dialog(
      () => showGameDialog<String>(
        context: context,
        icon: _newBest ? Icons.emoji_events_rounded : Icons.bolt_rounded,
        iconColor: _newBest ? GameColors.sun : Neon.danger,
        title: _newBest ? 'NEW BEST!' : 'GAME OVER',
        titleColor: _newBest ? GameColors.sun : const Color(0xFFFF9CAF),
        message: noVideo
            ? 'No video available. Try again soon.'
            : stage == null
            ? 'Score ${game.score}  ·  Best ${p.best}'
            : 'Stage $stage: ${game.bricksLeft} bricks left',
        actions: (ctx) => [
          if (game.canSecondChance)
            ChunkyButton(
              label: 'CLEAR 3 ROWS',
              icon: Icons.ondemand_video_rounded,
              color: GameColors.sun,
              height: 54,
              fontSize: 20,
              onPressed: () => Navigator.of(ctx).pop('second'),
            ),
          ChunkyButton(
            label: stage == null ? 'PLAY AGAIN' : 'TRY AGAIN',
            icon: Icons.replay_rounded,
            height: 54,
            fontSize: 20,
            onPressed: () => Navigator.of(ctx).pop('again'),
          ),
          ChunkyButton(
            label: 'HOME',
            color: Neon.iris,
            height: 44,
            fontSize: 18,
            onPressed: () => Navigator.of(ctx).pop('home'),
          ),
        ],
      ),
    );
    if (!mounted) return;
    switch (choice) {
      case 'second':
        final shown = MavAds.instance.showRewarded(
          onReward: grantSecondChance,
          onClosed: () {
            // Closed early: the choice is still open.
            if (mounted && game.phase == Phase.lost) _showLost();
          },
        );
        if (!shown) {
          _snackNoVideo();
          unawaited(_showLost(noVideo: true));
        }
      case 'again':
        MavAds.instance.showInterstitial(onDone: () => _start(stage));
      case 'home':
        p.clearRun(classic: stage == null);
        Navigator.of(context).pop();
      default:
        // System back keeps the lost run, so the choice comes back next time.
        Navigator.of(context).pop();
    }
  }

  Future<void> _showWin() async {
    Fx.play(Sfx.win);
    Fx.heavy();
    final stage = _stage!, last = stage == stages.length;
    final volleys = game.round, par = game.stage!.par;
    final choice = await _dialog(
      () => showGameDialog<String>(
        context: context,
        title: last ? 'LAST STAGE CLEAR!' : 'STAGE CLEAR!',
        titleColor: GameColors.sun,
        actions: (ctx) => [
          FittedBox(
            child: Row(
              children: [
                for (var i = 0; i < 3; i++)
                  Icon(
                    Icons.star_rounded,
                    size: 72,
                    color: i < _stars ? GameColors.sun : Neon.ink,
                    shadows: const [
                      Shadow(color: Neon.ink, offset: Offset(0, 4)),
                    ],
                  ),
              ],
            ),
          ),
          Text(
            _stars == 3
                ? 'Cleared in $volleys volleys!'
                : 'Cleared in $volleys volleys.\n3 stars: $par or fewer.',
            textAlign: TextAlign.center,
            style: const TextStyle(
              fontFamily: gameFont,
              fontWeight: FontWeight.w600,
              fontSize: 18,
              color: Colors.white,
            ),
          ),
          if (_runGems > 0) GemChip(_runGems),
          const SizedBox(height: 2),
          if (!last)
            ChunkyButton(
              label: 'NEXT STAGE',
              icon: Icons.play_arrow_rounded,
              height: 56,
              fontSize: 22,
              onPressed: () => Navigator.of(ctx).pop('next'),
            ),
          Row(
            children: [
              Expanded(
                child: ChunkyButton(
                  label: 'REPLAY',
                  color: GameColors.sun,
                  height: 44,
                  fontSize: 16,
                  onPressed: () => Navigator.of(ctx).pop('again'),
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: ChunkyButton(
                  label: 'STAGES',
                  color: Neon.iris,
                  height: 44,
                  fontSize: 16,
                  onPressed: () => Navigator.of(ctx).pop('home'),
                ),
              ),
            ],
          ),
        ],
      ),
    );
    if (!mounted) return;
    switch (choice) {
      case 'next':
        MavAds.instance.showInterstitial(onDone: () => _start(stage + 1));
      case 'again':
        MavAds.instance.showInterstitial(onDone: () => _start(stage));
      default:
        Navigator.of(context).pop();
    }
  }

  Future<void> _pause() async {
    final choice = await _dialog(
      () => showGameDialog<String>(
        context: context,
        icon: Icons.pause_circle_rounded,
        iconColor: Neon.cyan,
        title: 'PAUSED',
        message: 'Your run is saved after every volley.',
        dismissible: true,
        actions: (ctx) => [
          ChunkyButton(
            label: 'RESUME',
            icon: Icons.play_arrow_rounded,
            height: 54,
            onPressed: () => Navigator.of(ctx).pop(),
          ),
          ChunkyButton(
            label: 'RESTART',
            icon: Icons.replay_rounded,
            color: GameColors.sun,
            height: 48,
            fontSize: 20,
            onPressed: () => Navigator.of(ctx).pop('again'),
          ),
          ChunkyButton(
            label: 'SAVE AND EXIT',
            icon: Icons.home_rounded,
            color: Neon.iris,
            height: 48,
            fontSize: 18,
            onPressed: () => Navigator.of(ctx).pop('home'),
          ),
        ],
      ),
    );
    if (!mounted) return;
    if (choice == 'again') _start(_stage);
    if (choice == 'home') Navigator.of(context).pop();
  }

  // -------------------------------------------------------------- layout

  List<Widget> _chips() {
    final stage = game.stage;
    if (stage == null) {
      return [
        HudChip(
          color: Neon.lime,
          child: Text(
            'Score ${game.score}',
            style: const TextStyle(color: Neon.ink),
          ),
        ),
        HudChip(
          child: Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              const Icon(
                Icons.emoji_events_rounded,
                color: GameColors.sun,
                size: 20,
              ),
              const SizedBox(width: 4),
              Text('${Progress.instance.best}'),
            ],
          ),
        ),
      ];
    }
    final stars = stage.starsFor(game.round);
    return [
      HudChip(
        color: Neon.lime,
        child: Text(
          'Stage ${stage.number}',
          style: const TextStyle(color: Neon.ink),
        ),
      ),
      HudChip(
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            for (var i = 0; i < 3; i++)
              Icon(
                Icons.star_rounded,
                size: 20,
                color: i < stars ? GameColors.sun : const Color(0xFF6A6FA8),
              ),
          ],
        ),
      ),
      HudChip(
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            const Icon(Icons.grid_view_rounded, color: Neon.cyan, size: 20),
            const SizedBox(width: 4),
            ValueListenableBuilder(
              valueListenable: _bricks,
              builder: (_, n, _) => Text('$n'),
            ),
          ],
        ),
      ),
    ];
  }

  Widget _controls() {
    if (game.phase == Phase.volley) {
      final fast = controller.fast;
      return Row(
        children: [
          Expanded(
            child: ChunkyButton(
              label: '2x SPEED',
              icon: Icons.fast_forward_rounded,
              color: fast ? Neon.lime : Neon.iris,
              height: 46,
              fontSize: 17,
              depth: 5,
              radius: 18,
              onPressed: () => setState(() {
                controller.fast = Progress.instance.fast = !fast;
              }),
            ),
          ),
          const SizedBox(width: 10),
          Expanded(
            child: ChunkyButton(
              label: 'RECALL',
              icon: Icons.south_rounded,
              color: GameColors.sun,
              height: 46,
              fontSize: 17,
              depth: 5,
              radius: 18,
              onPressed: controller.recall,
            ),
          ),
        ],
      );
    }
    if (game.canBoost) {
      return Center(
        child: ChunkyButton(
          label: '+10 BALLS',
          icon: Icons.ondemand_video_rounded,
          color: GameColors.sun,
          width: 230,
          height: 46,
          fontSize: 19,
          depth: 5,
          radius: 18,
          onPressed: _askBoost,
        ),
      );
    }
    return const Center(
      child: Text(
        'Drag down to aim, let go to fire',
        textAlign: TextAlign.center,
        maxLines: 2,
        style: TextStyle(
          fontSize: 16,
          fontWeight: FontWeight.w600,
          color: Colors.white70,
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final chips = _chips();
    return Scaffold(
      body: GameBackground(
        child: SafeArea(
          child: Column(
            children: [
              Padding(
                padding: const EdgeInsets.fromLTRB(12, 8, 12, 8),
                child: Row(
                  children: [
                    ChunkyIconButton(
                      icon: Icons.pause_rounded,
                      tooltip: 'Pause',
                      size: 44,
                      color: Neon.iris,
                      onPressed: _pause,
                    ),
                    Expanded(
                      child: Padding(
                        padding: const EdgeInsets.symmetric(horizontal: 8),
                        child: FittedBox(
                          fit: BoxFit.scaleDown,
                          child: Padding(
                            // Room for the drop shadow of the chips.
                            padding: const EdgeInsets.only(bottom: 4),
                            child: Row(
                              children: [
                                for (final (i, chip) in chips.indexed) ...[
                                  if (i > 0) const SizedBox(width: 8),
                                  chip,
                                ],
                              ],
                            ),
                          ),
                        ),
                      ),
                    ),
                    ChunkyIconButton(
                      icon: Icons.question_mark_rounded,
                      tooltip: 'How to play',
                      size: 44,
                      color: Neon.iris,
                      onPressed: _help,
                    ),
                  ],
                ),
              ),
              Expanded(
                child: Padding(
                  padding: const EdgeInsets.symmetric(horizontal: 12),
                  child: ZapBoard(
                    controller: controller,
                    skin: ballSkins[Progress.instance.skin],
                    onFire: () => setState(() {}),
                  ),
                ),
              ),
              Padding(
                padding: const EdgeInsets.fromLTRB(16, 8, 16, 6),
                child: SizedBox(height: 51, child: _controls()),
              ),
              const MavBannerAd(),
            ],
          ),
        ),
      ),
    );
  }
}
