import 'package:flutter/services.dart';
import 'package:mav_ads/mav_ads.dart';
import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';

import '../game/merge_board.dart';
import '../game/merge_game.dart';
import '../services/progress.dart';
import '../theme.dart';

class GameScreen extends StatefulWidget {
  const GameScreen({super.key, this.boardSize = 4});

  final int boardSize;

  @override
  State<GameScreen> createState() => _GameScreenState();
}

class _GameScreenState extends State<GameScreen> {
  late MergeGame _game;
  bool _smashMode = false;
  bool _dialogOpen = false;
  bool _revivedThisGame = false;

  @override
  void initState() {
    super.initState();
    final saved = MergeGame.fromJson(
      Progress.instance.savedBoard(widget.boardSize),
      widget.boardSize,
    );
    _game = (saved != null && !saved.isGameOver)
        ? saved
        : MergeGame(size: widget.boardSize);
  }

  void _haptic(Future<void> Function() f) {
    if (Progress.instance.vibration) f();
  }

  void _snack(String text) => ScaffoldMessenger.of(context)
    ..hideCurrentSnackBar()
    ..showSnackBar(SnackBar(content: Text(text)));

  void _persist() {
    final p = Progress.instance;
    p.recordScore(widget.boardSize, _game.score);
    p.recordTile(_game.highestTile);
    p.saveBoard(widget.boardSize, _game.isGameOver ? null : _game.toJson());
  }

  void _onMove(MoveDir dir) {
    if (_dialogOpen) return;
    final outcome = _game.move(dir);
    if (!outcome.moved) return;

    _haptic(
      outcome.maxMergedValue >= 64
          ? HapticFeedback.mediumImpact
          : HapticFeedback.selectionClick,
    );
    _persist();
    setState(() {});

    if (outcome.newMilestone != null && outcome.newMilestone! >= 256) {
      _showMilestone(outcome.newMilestone!);
      return;
    }
    if (_game.isGameOver) {
      _showGameOver();
    }
  }

  void _undo() {
    if (_dialogOpen || !_game.canUndo) return;
    _haptic(HapticFeedback.lightImpact);
    setState(() {
      _smashMode = false;
      _game.undo();
      _persist();
    });
  }

  void _toggleSmash() {
    if (_dialogOpen) return;
    if (_smashMode) {
      setState(() => _smashMode = false);
      return;
    }
    final p = Progress.instance;
    if (p.smashes <= 0) {
      final shown = MavAds.instance.showRewarded(
        onReward: () {
          p.smashes = p.smashes + 3;
          if (mounted) setState(() => _smashMode = true);
        },
      );
      if (!shown) _snack('No video available. Try again soon.');
      return;
    }
    _haptic(HapticFeedback.selectionClick);
    setState(() => _smashMode = true);
  }

  void _onTapSmash(int row, int col) {
    if (!_smashMode || _dialogOpen) return;
    final ok = _game.smashTile(row, col);
    if (!ok) {
      _snack('Need at least 2 tiles on the board!');
      return;
    }
    Progress.instance.smashes = Progress.instance.smashes - 1;
    _haptic(HapticFeedback.heavyImpact);
    setState(() {
      _smashMode = false;
      _persist();
    });
  }

  Future<void> _confirmRestart() async {
    if (_dialogOpen) return;
    _dialogOpen = true;
    final restart = await showGameDialog<bool>(
      context: context,
      icon: Icons.replay_rounded,
      iconColor: GameColors.peach,
      title: 'NEW GAME?',
      titleColor: GameColors.sun,
      message: 'Start a fresh ${widget.boardSize}×${widget.boardSize} board?',
      dismissible: true,
      actions: (ctx) => [
        ChunkyButton(
          label: 'NEW GAME',
          color: GameColors.lime,
          onPressed: () => Navigator.of(ctx).pop(true),
        ),
        ChunkyButton(
          label: 'KEEP PLAYING',
          color: GameColors.sky,
          height: 50,
          fontSize: 20,
          onPressed: () => Navigator.of(ctx).pop(false),
        ),
      ],
    );
    _dialogOpen = false;
    if (restart == true && mounted) {
      _startNewGame(allowAd: _game.score >= 400);
    }
  }

  Future<void> _showMilestone(int tileValue) async {
    _dialogOpen = true;
    _haptic(HapticFeedback.heavyImpact);
    await showGameDialog<void>(
      context: context,
      icon: Icons.emoji_events_rounded,
      iconColor: tileColorFor(tileValue),
      title: tileValue == 2048 ? '2048 REACHED!' : 'TILE $tileValue!',
      titleColor: GameColors.sun,
      message: tileValue == 2048
          ? 'Amazing! Keep merging for an endless high score!'
          : 'Next goal: ${_game.nextMilestone} · Score: ${_game.score}',
      actions: (ctx) => [
        ChunkyButton(
          label: 'KEEP GOING',
          icon: Icons.play_arrow_rounded,
          color: GameColors.lime,
          onPressed: () => Navigator.of(ctx).pop(),
        ),
      ],
    );
    _dialogOpen = false;
    if (!mounted) return;
    if (tileValue >= 512) {
      MavAds.instance.showInterstitial();
    }
    if (_game.isGameOver) {
      _showGameOver();
    }
  }

  Future<void> _showGameOver() async {
    _dialogOpen = true;
    _haptic(HapticFeedback.heavyImpact);
    Progress.instance.addGameFinished();
    final choice = await showGameDialog<String>(
      context: context,
      icon: Icons.grid_off_rounded,
      iconColor: GameColors.coral,
      title: 'NO MOVES LEFT!',
      titleColor: GameColors.coral,
      message:
          'Score: ${_game.score}  ·  Best Tile: ${_game.highestTile}\n'
          'Best Score: ${Progress.instance.bestScore(widget.boardSize)}',
      actions: (ctx) => [
        if (!_revivedThisGame)
          ChunkyButton(
            label: 'REVIVE (CLEAR 2 & 4)',
            icon: Icons.ondemand_video_rounded,
            color: GameColors.sun,
            fontSize: 19,
            onPressed: () => Navigator.of(ctx).pop('revive'),
          ),
        ChunkyButton(
          label: 'NEW GAME',
          icon: Icons.replay_rounded,
          color: GameColors.lime,
          onPressed: () => Navigator.of(ctx).pop('new'),
        ),
      ],
    );
    _dialogOpen = false;
    if (!mounted) return;

    if (choice == 'revive') {
      final shown = MavAds.instance.showRewarded(
        onReward: () {
          if (!mounted) return;
          setState(() {
            _revivedThisGame = true;
            _game.revive();
            _persist();
          });
        },
      );
      if (!shown) {
        _snack('No video available. Starting a fresh board!');
        _startNewGame(allowAd: false);
      }
      return;
    }

    _startNewGame(allowAd: Progress.instance.gamesFinished >= 1);
  }

  void _startNewGame({required bool allowAd}) {
    void resetBoard() {
      if (!mounted) return;
      setState(() {
        _game = MergeGame(size: widget.boardSize);
        _smashMode = false;
        _revivedThisGame = false;
        _persist();
      });
    }

    if (allowAd) {
      MavAds.instance.showInterstitial(onDone: resetBoard);
    } else {
      resetBoard();
    }
  }

  @override
  Widget build(BuildContext context) {
    final p = Progress.instance;
    final smashes = p.smashes;
    final best = p.bestScore(widget.boardSize);
    final style = GameStyle.of(context);
    return Scaffold(
      body: GameBackground(
        child: SafeArea(
          child: Column(
            children: [
              // Top bar
              Padding(
                padding: const EdgeInsets.fromLTRB(14, 10, 14, 0),
                child: Row(
                  children: [
                    ChunkyIconButton(
                      icon: Icons.arrow_back_rounded,
                      size: 46,
                      onPressed: () => Navigator.of(context).pop(),
                    ),
                    const SizedBox(width: 8),
                    Expanded(
                      child: Align(
                        alignment: Alignment.centerLeft,
                        child: FittedBox(
                          fit: BoxFit.scaleDown,
                          child: HudChip(
                            color: tileColorFor(_game.nextMilestone),
                            child: Text(
                              'Goal ${_game.nextMilestone}',
                              style: TextStyle(color: style.outline),
                            ),
                          ),
                        ),
                      ),
                    ),
                    const SizedBox(width: 6),
                    ChunkyIconButton(
                      icon: Icons.undo_rounded,
                      size: 46,
                      color: GameColors.sky,
                      tooltip: 'Undo',
                      onPressed: _game.canUndo ? _undo : null,
                    ),
                    const SizedBox(width: 6),
                    ChunkyIconButton(
                      icon: Icons.replay_rounded,
                      size: 46,
                      color: GameColors.peach,
                      tooltip: 'New game',
                      onPressed: _confirmRestart,
                    ),
                    const SizedBox(width: 8),
                    ChunkyIconButton(
                      icon: Icons.auto_fix_high_rounded,
                      size: 46,
                      color: _smashMode ? GameColors.coral : GameColors.sun,
                      tooltip: 'Smash 1 tile',
                      badge: smashes > 0
                          ? Text('$smashes')
                          : const Icon(Icons.play_arrow_rounded),
                      badgeColor: smashes > 0
                          ? GameColors.coral
                          : GameColors.lime,
                      onPressed: _toggleSmash,
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 10),
              // Score & Best chips
              Padding(
                padding: const EdgeInsets.symmetric(horizontal: 14),
                child: Row(
                  mainAxisAlignment: MainAxisAlignment.center,
                  children: [
                    Flexible(
                      child: FittedBox(
                        fit: BoxFit.scaleDown,
                        child: HudChip(child: Text('Score ${_game.score}')),
                      ),
                    ),
                    const SizedBox(width: 10),
                    Flexible(
                      child: FittedBox(
                        fit: BoxFit.scaleDown,
                        child: HudChip(
                          child: Row(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              const Icon(
                                Icons.emoji_events_rounded,
                                color: GameColors.sun,
                                size: 20,
                              ),
                              const SizedBox(width: 4),
                              Text('Best $best'),
                            ],
                          ),
                        ),
                      ),
                    ),
                  ],
                ),
              ),
              Expanded(
                child: Padding(
                  padding: const EdgeInsets.fromLTRB(14, 12, 14, 8),
                  child: Center(
                    child: AspectRatio(
                      aspectRatio: 1,
                      child: GamePanel(
                        padding: const EdgeInsets.all(10),
                        child: MergeBoard(
                          game: _game,
                          smashMode: _smashMode,
                          enabled: !_dialogOpen,
                          onMove: _onMove,
                          onTapSmash: _onTapSmash,
                        ),
                      ),
                    ),
                  ),
                ),
              ),
              Padding(
                padding: const EdgeInsets.fromLTRB(16, 0, 16, 10),
                child: Text(
                  _smashMode
                      ? 'Tap any tile to smash it! (Tap wand again to cancel)'
                      : 'Swipe up, down, left or right to merge matching numbers',
                  textAlign: TextAlign.center,
                  style: TextStyle(
                    fontSize: 14,
                    fontWeight: FontWeight.w700,
                    color: _smashMode ? GameColors.sun : Colors.white70,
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
