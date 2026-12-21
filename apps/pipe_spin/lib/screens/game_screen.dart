import 'dart:math';

import 'package:flutter/services.dart';
import 'package:mav_ads/mav_ads.dart';
import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';

import '../ads_config.dart';
import '../game/pipe_board.dart';
import '../game/pipe_puzzle.dart';
import '../services/progress.dart';
import '../theme.dart';

class GameScreen extends StatefulWidget {
  const GameScreen({super.key});

  @override
  State<GameScreen> createState() => _GameScreenState();
}

class _GameScreenState extends State<GameScreen> {
  late int _level;
  late PipePuzzle _puzzle;
  PipeTile? _hintHighlight;
  bool _locked = false;
  final _rnd = Random();

  @override
  void initState() {
    super.initState();
    _startLevel(Progress.instance.level);
  }

  void _startLevel(int level) {
    _level = level;
    _puzzle = generateLevel(level);
    _hintHighlight = null;
    _locked = false;
  }

  bool get _adsAllowed => _level > firstInterstitialAfterLevel;

  void _haptic(Future<void> Function() f) {
    if (Progress.instance.vibration) f();
  }

  void _snack(String text) => ScaffoldMessenger.of(context)
    ..hideCurrentSnackBar()
    ..showSnackBar(SnackBar(content: Text(text)));

  void _onTapTile(int row, int col) {
    if (_locked) return;
    final moved = _puzzle.tap(row, col);
    if (!moved) return;
    _haptic(HapticFeedback.selectionClick);
    setState(() => _hintHighlight = null);
    _checkWin();
  }

  void _undo() {
    if (_locked || !_puzzle.canUndo) return;
    _haptic(HapticFeedback.lightImpact);
    setState(() {
      _puzzle.undo();
      _hintHighlight = null;
    });
  }

  void _reset() {
    if (_locked) return;
    _haptic(HapticFeedback.mediumImpact);
    setState(() {
      _puzzle.reset();
      _hintHighlight = null;
    });
  }

  void _useHint() {
    if (_locked) return;
    final p = Progress.instance;
    if (p.hints <= 0) {
      final shown = MavAds.instance.showRewarded(
        onReward: () {
          p.hints = p.hints + 3;
          if (mounted) setState(() {});
        },
      );
      if (!shown) _snack('No video available. Try again soon.');
      return;
    }
    final lockedTile = _puzzle.applyHint(_rnd);
    if (lockedTile == null) return;
    p.hints = p.hints - 1;
    _haptic(HapticFeedback.mediumImpact);
    setState(() => _hintHighlight = lockedTile);
    _checkWin();
  }

  void _checkWin() {
    if (!_puzzle.solved) return;
    final stars = _puzzle.starsEarned;
    Progress.instance.addStars(stars);
    Progress.instance.level = _level + 1;
    setState(() => _locked = true);
    Future.delayed(const Duration(milliseconds: 520), () {
      if (mounted) _showWin(stars);
    });
  }

  Future<void> _showWin(int stars) async {
    _haptic(HapticFeedback.heavyImpact);
    final starBar = List.generate(3, (i) => i < stars ? '★' : '☆').join(' ');
    await showGameDialog<void>(
      context: context,
      icon: Icons.emoji_events_rounded,
      iconColor: GameColors.sun,
      title: 'LEVEL $_level\nCOMPLETE!',
      titleColor: GameColors.sun,
      message: '$starBar\nFlow connected in ${_puzzle.moves} taps!',
      actions: (ctx) => [
        ChunkyButton(
          label: 'NEXT',
          icon: Icons.play_arrow_rounded,
          color: GameColors.lime,
          onPressed: () => Navigator.of(ctx).pop(),
        ),
      ],
    );
    if (!mounted) return;
    void next() => setState(() => _startLevel(_level + 1));
    if (_adsAllowed) {
      MavAds.instance.showInterstitial(onDone: next);
    } else {
      next();
    }
  }

  @override
  Widget build(BuildContext context) {
    final hints = Progress.instance.hints;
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
                    const SizedBox(width: 8),
                    Expanded(
                      child: Align(
                        alignment: Alignment.centerLeft,
                        child: FittedBox(
                          fit: BoxFit.scaleDown,
                          child: HudChip(child: Text('Level $_level')),
                        ),
                      ),
                    ),
                    const SizedBox(width: 6),
                    ChunkyIconButton(
                      icon: Icons.undo_rounded,
                      size: 46,
                      color: GameColors.sky,
                      tooltip: 'Undo',
                      onPressed: !_locked && _puzzle.canUndo ? _undo : null,
                    ),
                    const SizedBox(width: 6),
                    ChunkyIconButton(
                      icon: Icons.replay_rounded,
                      size: 46,
                      color: GameColors.peach,
                      tooltip: 'Restart',
                      onPressed: _locked ? null : _reset,
                    ),
                    const SizedBox(width: 8),
                    ChunkyIconButton(
                      icon: Icons.lightbulb_rounded,
                      size: 46,
                      color: GameColors.sun,
                      tooltip: 'Hint (locks 1 pipe)',
                      badge: hints > 0
                          ? Text('$hints')
                          : const Icon(Icons.play_arrow_rounded),
                      badgeColor: hints > 0
                          ? GameColors.coral
                          : GameColors.lime,
                      onPressed: _locked ? null : _useHint,
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 10),
              Padding(
                padding: const EdgeInsets.symmetric(horizontal: 14),
                child: Row(
                  mainAxisAlignment: MainAxisAlignment.center,
                  children: [
                    Flexible(
                      child: FittedBox(
                        fit: BoxFit.scaleDown,
                        child: HudChip(
                          child: Row(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              const Icon(
                                Icons.water_drop_rounded,
                                color: waterGlow,
                                size: 20,
                              ),
                              const SizedBox(width: 4),
                              Text(
                                '${_puzzle.poweredCount}/${_puzzle.size * _puzzle.size}',
                              ),
                            ],
                          ),
                        ),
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
                                Icons.wb_incandescent_rounded,
                                color: bulbLit,
                                size: 20,
                              ),
                              const SizedBox(width: 4),
                              Text(
                                '${_puzzle.poweredEnds}/${_puzzle.totalEnds}',
                              ),
                            ],
                          ),
                        ),
                      ),
                    ),
                    const SizedBox(width: 10),
                    Flexible(
                      child: FittedBox(
                        fit: BoxFit.scaleDown,
                        child: HudChip(
                          child: Text('Taps ${_puzzle.moves}'),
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
                        child: PipeBoard(
                          puzzle: _puzzle,
                          enabled: !_locked,
                          highlightedTile: _hintHighlight,
                          onTapTile: _onTapTile,
                        ),
                      ),
                    ),
                  ),
                ),
              ),
              Padding(
                padding: const EdgeInsets.fromLTRB(16, 0, 16, 10),
                child: Text(
                  _puzzle.hasLeak
                      ? 'Tap pipes to rotate · Connect all pipes with no leaks'
                      : 'All pipes sealed! Keep connecting!',
                  textAlign: TextAlign.center,
                  style: const TextStyle(
                    fontSize: 14,
                    fontWeight: FontWeight.w600,
                    color: Colors.white70,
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
