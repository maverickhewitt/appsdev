import 'package:flutter/services.dart';
import 'package:mav_ads/mav_ads.dart';
import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';

import '../ads_config.dart';
import '../game/board_view.dart';
import '../game/puzzle.dart';
import '../services/progress.dart';

class GameScreen extends StatefulWidget {
  const GameScreen({super.key});

  @override
  State<GameScreen> createState() => _GameScreenState();
}

class _GameScreenState extends State<GameScreen> {
  late int _level;
  late Board _board;
  var _view = GlobalKey<BoardViewState>();
  bool _locked = false;
  bool _fillTipShown = false;

  @override
  void initState() {
    super.initState();
    _startLevel(Progress.instance.level);
  }

  void _startLevel(int level) {
    _level = level;
    _board = Board(generateLevel(level));
    _view = GlobalKey<BoardViewState>();
    _locked = false;
    _fillTipShown = false;
  }

  bool get _adsAllowed => _level > firstInterstitialAfterLevel;

  void _haptic(Future<void> Function() f) {
    if (Progress.instance.vibration) f();
  }

  void _snack(String text) => ScaffoldMessenger.of(context)
    ..hideCurrentSnackBar()
    ..showSnackBar(SnackBar(content: Text(text)));

  void _onMove() {
    setState(() {});
    _checkWin();
  }

  void _checkWin() {
    final b = _board;
    if (b.won) {
      _haptic(HapticFeedback.heavyImpact);
      Progress.instance.level = _level + 1;
      _view.currentState?.celebrate();
      setState(() => _locked = true);
      Future.delayed(const Duration(milliseconds: 1100), () {
        if (mounted) _showWin();
      });
    } else if (b.allConnected && !_fillTipShown) {
      _fillTipShown = true;
      _snack('All dots joined! Now fill every square.');
    }
  }

  void _undo() {
    if (_board.undo()) {
      _haptic(HapticFeedback.selectionClick);
      setState(() {});
    }
  }

  void _restart() {
    _board.reset();
    _fillTipShown = false;
    setState(() {});
  }

  void _hint() {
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
    final c = _board.hint();
    if (c == null) return;
    p.hints = p.hints - 1;
    _view.currentState?.pop(c);
    _haptic(HapticFeedback.mediumImpact);
    setState(() {});
    _checkWin();
  }

  Future<void> _showWin() async {
    final b = _board;
    await showGameDialog<void>(
      context: context,
      icon: b.perfect ? Icons.star_rounded : Icons.emoji_events_rounded,
      title: b.perfect ? 'PERFECT!' : 'LEVEL $_level\nCOMPLETE!',
      titleColor: GameColors.sun,
      message: b.perfect
          ? 'Level $_level solved in the fewest moves!'
          : 'Moves ${b.moves} · Best ${b.puzzle.colors}',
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
    void next() {
      if (mounted) setState(() => _startLevel(_level + 1));
    }

    if (_adsAllowed) {
      MavAds.instance.showInterstitial(onDone: next);
    } else {
      next();
    }
  }

  @override
  Widget build(BuildContext context) {
    final b = _board;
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
                    const SizedBox(width: 10),
                    HudChip(child: Text('Level $_level')),
                    const Spacer(),
                    HudChip(
                      child: Row(
                        children: [
                          const Icon(
                            Icons.timeline_rounded,
                            size: 18,
                            color: GameColors.mint,
                          ),
                          const SizedBox(width: 4),
                          Text('${b.flowsDone}/${b.puzzle.colors}'),
                        ],
                      ),
                    ),
                    const SizedBox(width: 8),
                    HudChip(child: Text('${b.fillPercent}%')),
                  ],
                ),
              ),
              const SizedBox(height: 6),
              Text(
                '${b.puzzle.size}×${b.puzzle.size} · Moves ${b.moves}',
                style: const TextStyle(
                  fontSize: 15,
                  fontWeight: FontWeight.w600,
                  color: Colors.white70,
                ),
              ),
              Expanded(
                child: Padding(
                  padding: const EdgeInsets.fromLTRB(16, 8, 16, 8),
                  child: BoardView(
                    key: _view,
                    board: b,
                    enabled: !_locked,
                    onMove: _onMove,
                    onConnect: () => _haptic(HapticFeedback.lightImpact),
                  ),
                ),
              ),
              Padding(
                padding: const EdgeInsets.fromLTRB(24, 2, 24, 10),
                child: Row(
                  mainAxisAlignment: MainAxisAlignment.spaceEvenly,
                  children: [
                    _Tool(
                      label: 'Restart',
                      child: ChunkyIconButton(
                        icon: Icons.refresh_rounded,
                        size: 56,
                        color: GameColors.peach,
                        onPressed: _locked ? null : _restart,
                      ),
                    ),
                    _Tool(
                      label: 'Undo',
                      child: ChunkyIconButton(
                        icon: Icons.undo_rounded,
                        size: 56,
                        color: GameColors.sky,
                        onPressed: b.canUndo && !_locked ? _undo : null,
                      ),
                    ),
                    _Tool(
                      label: 'Hint',
                      child: ChunkyIconButton(
                        icon: Icons.lightbulb_rounded,
                        size: 56,
                        color: GameColors.sun,
                        badge: hints > 0
                            ? Text('$hints')
                            : const Icon(Icons.play_arrow_rounded),
                        badgeColor: hints > 0
                            ? GameColors.coral
                            : GameColors.lime,
                        onPressed: _locked ? null : _hint,
                      ),
                    ),
                  ],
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

class _Tool extends StatelessWidget {
  const _Tool({required this.label, required this.child});
  final String label;
  final Widget child;

  @override
  Widget build(BuildContext context) {
    return Column(
      mainAxisSize: MainAxisSize.min,
      children: [
        child,
        const SizedBox(height: 4),
        Text(
          label,
          style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w700),
        ),
      ],
    );
  }
}
