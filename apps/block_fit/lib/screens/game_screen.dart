import 'package:flutter/services.dart';
import 'package:mav_ads/mav_ads.dart';
import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';

import '../ads_config.dart';
import '../game/board_view.dart';
import '../game/model.dart';
import '../services/progress.dart';

class GameScreen extends StatefulWidget {
  const GameScreen({super.key});

  @override
  State<GameScreen> createState() => _GameScreenState();
}

class _GameScreenState extends State<GameScreen> {
  late Game _game;
  var _board = GlobalKey<BoardViewState>();
  bool _overShown = false;
  late int _bestAtStart;

  @override
  void initState() {
    super.initState();
    _game = Progress.instance.savedGame ?? Game();
    _bestAtStart = Progress.instance.best;
    // A saved game might already be over: offer the revive right away.
    if (_game.isOver) {
      WidgetsBinding.instance.addPostFrameCallback((_) => _showGameOver());
    }
  }

  void _haptic(Future<void> Function() f) {
    if (Progress.instance.vibration) f();
  }

  void _snack(String text) => ScaffoldMessenger.of(context)
    ..hideCurrentSnackBar()
    ..showSnackBar(SnackBar(content: Text(text)));

  void _save() {
    final p = Progress.instance;
    p.savedGame = _game;
    if (_game.score > p.best) p.best = _game.score;
  }

  void _onPlaced(PlacedInfo info) {
    final lines = info.result.lines;
    _haptic(
      lines >= 2
          ? HapticFeedback.heavyImpact
          : lines == 1
          ? HapticFeedback.mediumImpact
          : HapticFeedback.lightImpact,
    );
    _save();
    setState(() {});
    if (_game.isOver) {
      Future.delayed(Duration(milliseconds: info.settleMs + 350), () {
        if (mounted && _game.isOver) _showGameOver();
      });
    }
  }

  void _newGame() {
    final p = Progress.instance;
    p.gamesPlayed = p.gamesPlayed + 1;
    p.savedGame = null;
    void go() => setState(() {
      _game = Game();
      _bestAtStart = p.best;
      _overShown = false;
      _board = GlobalKey<BoardViewState>();
    });
    if (p.gamesPlayed > firstInterstitialAfterGames) {
      MavAds.instance.showInterstitial(onDone: go);
    } else {
      go();
    }
  }

  void _revive() {
    final shown = MavAds.instance.showRewarded(
      onReward: () {
        if (!mounted) return;
        final cleared = _game.revive();
        _board.currentState?.animateClear(cleared);
        _save();
        setState(() => _overShown = false);
      },
      onClosed: () {
        // Closed without the reward: show the choice again.
        if (mounted && _game.isOver) {
          Future.delayed(const Duration(milliseconds: 300), _showGameOver);
        }
      },
    );
    if (!shown) {
      _snack('No video available. Try again soon.');
      Future.delayed(const Duration(milliseconds: 600), () {
        if (mounted && _game.isOver) _showGameOver();
      });
    }
  }

  Future<void> _showGameOver() async {
    if (_overShown) return;
    _overShown = true;
    _haptic(HapticFeedback.heavyImpact);
    final newBest = _game.score > _bestAtStart && _game.score > 0;
    final choice = await showGameDialog<String>(
      context: context,
      dismissible: false,
      icon: newBest ? Icons.emoji_events_rounded : Icons.grid_off_rounded,
      iconColor: newBest ? GameColors.sun : GameColors.peach,
      title: newBest ? 'NEW BEST!' : 'NO SPACE LEFT',
      titleColor: newBest ? GameColors.sun : GameColors.peach,
      message: 'Score ${_game.score}',
      actions: (ctx) => [
        if (!_game.revived)
          ChunkyButton(
            label: 'Revive',
            icon: Icons.ondemand_video_rounded,
            color: GameColors.lime,
            onPressed: () => Navigator.of(ctx).pop('revive'),
          ),
        ChunkyButton(
          label: 'New Game',
          icon: Icons.refresh_rounded,
          color: GameColors.sky,
          height: 54,
          fontSize: 21,
          onPressed: () => Navigator.of(ctx).pop('new'),
        ),
      ],
    );
    if (!mounted) return;
    if (choice == 'revive') {
      _overShown = false;
      _revive();
    } else {
      _newGame();
    }
  }

  Future<void> _confirmRestart() async {
    final ok = await showGameDialog<bool>(
      context: context,
      dismissible: true,
      icon: Icons.refresh_rounded,
      title: 'NEW GAME?',
      message: 'Your current score will be lost.',
      actions: (ctx) => [
        Row(
          children: [
            Expanded(
              child: ChunkyButton(
                label: 'No',
                color: GameColors.sky,
                height: 52,
                fontSize: 20,
                onPressed: () => Navigator.of(ctx).pop(false),
              ),
            ),
            const SizedBox(width: 10),
            Expanded(
              child: ChunkyButton(
                label: 'Yes',
                color: GameColors.peach,
                height: 52,
                fontSize: 20,
                onPressed: () => Navigator.of(ctx).pop(true),
              ),
            ),
          ],
        ),
      ],
    );
    if (ok == true && mounted) _newGame();
  }

  @override
  Widget build(BuildContext context) {
    final best = Progress.instance.best;
    return Scaffold(
      body: GameBackground(
        child: SafeArea(
          child: Column(
            children: [
              Padding(
                padding: const EdgeInsets.fromLTRB(14, 10, 14, 0),
                child: Row(
                  children: [
                    ChunkyIconButton(
                      icon: Icons.arrow_back_rounded,
                      size: 46,
                      onPressed: () => Navigator.of(context).pop(),
                    ),
                    const SizedBox(width: 10),
                    HudChip(
                      child: Row(
                        children: [
                          const Icon(
                            Icons.emoji_events_rounded,
                            color: GameColors.sun,
                            size: 20,
                          ),
                          const SizedBox(width: 5),
                          Text('$best'),
                        ],
                      ),
                    ),
                    const Spacer(),
                    ChunkyIconButton(
                      icon: Icons.refresh_rounded,
                      size: 46,
                      tooltip: 'New game',
                      onPressed: _confirmRestart,
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 4),
              TweenAnimationBuilder<double>(
                tween: Tween(end: _game.score.toDouble()),
                duration: const Duration(milliseconds: 400),
                builder: (_, v, _) =>
                    OutlinedText('${v.round()}', size: 52, color: Colors.white),
              ),
              Expanded(
                child: Padding(
                  padding: const EdgeInsets.fromLTRB(12, 6, 12, 8),
                  child: BoardView(
                    key: _board,
                    game: _game,
                    enabled: !_overShown,
                    onPlaced: _onPlaced,
                    onPickUp: () => _haptic(HapticFeedback.selectionClick),
                  ),
                ),
              ),
              const MavBannerAd(),
            ],
          ),
        ),
      ),
    );
  }
}
