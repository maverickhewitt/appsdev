import 'dart:isolate';

import 'package:flutter/services.dart';
import 'package:mav_ads/mav_ads.dart';
import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';

import '../ads_config.dart';
import '../game/board_view.dart';
import '../game/generator.dart';
import '../game/model.dart';
import '../game/solver.dart';
import '../services/progress.dart';

/// Top-level so the isolate closure captures only the board snapshot.
Future<List<(int, int)>?> _solveInBackground(
  List<List<int>> tubes,
  int capacity,
) => Isolate.run(
  () => solve(Puzzle(tubes, capacity: capacity), maxNodes: 300000),
);

class GameScreen extends StatefulWidget {
  const GameScreen({super.key});

  @override
  State<GameScreen> createState() => _GameScreenState();
}

class _GameScreenState extends State<GameScreen> {
  late int _level;
  late Puzzle _puzzle;
  final List<(int, int, int)> _history = [];
  int _undos = freeUndosPerLevel;
  bool _extraTubeUsed = false;
  (int, int)? _hint;
  bool _locked = false;
  bool _thinking = false;
  int _boardKey = 0;

  @override
  void initState() {
    super.initState();
    _startLevel(Progress.instance.level);
  }

  void _startLevel(int level) {
    _level = level;
    _puzzle = generateLevel(level);
    _history.clear();
    _undos = freeUndosPerLevel;
    _extraTubeUsed = false;
    _hint = null;
    _locked = false;
    _boardKey++;
  }

  bool get _adsAllowed => _level > firstInterstitialAfterLevel;

  void _haptic(Future<void> Function() f) {
    if (Progress.instance.vibration) f();
  }

  void _snack(String text) => ScaffoldMessenger.of(context)
    ..hideCurrentSnackBar()
    ..showSnackBar(SnackBar(content: Text(text)));

  // ----------------------------------------------------------------- events

  void _onMoved(int from, int to, int count) {
    _haptic(HapticFeedback.lightImpact);
    setState(() {
      _history.add((from, to, count));
      _hint = null;
    });
    if (_puzzle.isTubeDone(to)) _haptic(HapticFeedback.mediumImpact);
    if (_puzzle.isSolved) {
      Progress.instance.level = _level + 1;
      setState(() => _locked = true);
      _showWin();
    } else if (!_puzzle.hasMoves) {
      _showStuck();
    }
  }

  // ---------------------------------------------------------------- actions

  void _undo() {
    if (_history.isEmpty || _locked) return;
    if (_undos <= 0) {
      final shown = MavAds.instance.showRewarded(
        onReward: () {
          if (mounted) setState(() => _undos += freeUndosPerLevel);
        },
      );
      if (!shown) _snack('No video available. Try again soon.');
      return;
    }
    final (from, to, count) = _history.removeLast();
    setState(() {
      for (var i = 0; i < count; i++) {
        _puzzle.tubes[from].add(_puzzle.tubes[to].removeLast());
      }
      _undos--;
      _hint = null;
      _boardKey++;
    });
  }

  void _addTube({VoidCallback? then}) {
    if (_extraTubeUsed || _locked) return;
    final shown = MavAds.instance.showRewarded(
      onReward: () {
        if (!mounted) return;
        setState(() {
          _puzzle.tubes.add(<int>[]);
          _extraTubeUsed = true;
          _boardKey++;
        });
        then?.call();
      },
    );
    if (!shown) _snack('No video available. Try again soon.');
  }

  Future<void> _useHint() async {
    if (_locked || _thinking) return;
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
    setState(() => _thinking = true);
    final snapshot = [for (final t in _puzzle.tubes) List<int>.of(t)];
    final cap = _puzzle.capacity;
    final path = await _solveInBackground(snapshot, cap);
    if (!mounted) return;
    setState(() => _thinking = false);
    if (path == null || path.isEmpty) {
      _snack(
        _extraTubeUsed
            ? 'No way out from here — try Undo or Restart.'
            : 'No way out from here — try Undo or add a tube.',
      );
      return;
    }
    p.hints = p.hints - 1;
    setState(() => _hint = path.first);
  }

  void _restart() {
    void go() => setState(() => _startLevel(_level));
    if (_adsAllowed) {
      MavAds.instance.showInterstitial(onDone: go);
    } else {
      go();
    }
  }

  // ---------------------------------------------------------------- dialogs

  Future<void> _showWin() async {
    _haptic(HapticFeedback.heavyImpact);
    await showGameDialog<void>(
      context: context,
      icon: Icons.emoji_events_rounded,
      title: 'LEVEL $_level\nCOMPLETE!',
      titleColor: GameColors.sun,
      message: '${_history.length} moves',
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

  Future<void> _showStuck() async {
    final choice = await showGameDialog<String>(
      context: context,
      dismissible: true,
      icon: Icons.block_rounded,
      iconColor: GameColors.peach,
      title: 'NO MORE MOVES',
      titleColor: GameColors.peach,
      message: _extraTubeUsed
          ? 'Undo a few moves or restart the level.'
          : 'Get an extra tube to keep going!',
      actions: (ctx) => [
        if (!_extraTubeUsed)
          ChunkyButton(
            label: '+1 Tube',
            icon: Icons.ondemand_video_rounded,
            color: GameColors.lime,
            onPressed: () => Navigator.of(ctx).pop('tube'),
          ),
        Row(
          children: [
            Expanded(
              child: ChunkyButton(
                label: 'Undo',
                icon: Icons.undo_rounded,
                color: GameColors.sky,
                height: 52,
                fontSize: 20,
                onPressed: () => Navigator.of(ctx).pop('undo'),
              ),
            ),
            const SizedBox(width: 10),
            Expanded(
              child: ChunkyButton(
                label: 'Restart',
                icon: Icons.refresh_rounded,
                color: GameColors.peach,
                height: 52,
                fontSize: 20,
                onPressed: () => Navigator.of(ctx).pop('restart'),
              ),
            ),
          ],
        ),
      ],
    );
    if (!mounted) return;
    switch (choice) {
      case 'tube':
        _addTube();
      case 'undo':
        _undo();
      case 'restart':
        _restart();
    }
  }

  // ------------------------------------------------------------------ build

  @override
  Widget build(BuildContext context) {
    final hints = Progress.instance.hints;
    Widget adBadge() => const Icon(Icons.play_arrow_rounded);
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
                    ChunkyIconButton(
                      icon: Icons.refresh_rounded,
                      size: 46,
                      tooltip: 'Restart',
                      onPressed: _locked ? null : _restart,
                    ),
                  ],
                ),
              ),
              if (_level <= 2)
                Padding(
                  padding: const EdgeInsets.fromLTRB(24, 14, 24, 0),
                  child: Text(
                    'Tap a tube, then tap another to pour.\n'
                    'A ball can only go on the same color or an empty tube.',
                    textAlign: TextAlign.center,
                    style: TextStyle(
                      fontSize: 16,
                      fontWeight: FontWeight.w600,
                      color: Colors.white.withValues(alpha: 0.8),
                    ),
                  ),
                ),
              Expanded(
                child: Padding(
                  padding: const EdgeInsets.all(12),
                  child: BoardView(
                    key: ValueKey(_boardKey),
                    puzzle: _puzzle,
                    enabled: !_locked,
                    hint: _hint,
                    onMoved: _onMoved,
                    onInvalid: () => _haptic(HapticFeedback.selectionClick),
                  ),
                ),
              ),
              Padding(
                padding: const EdgeInsets.fromLTRB(24, 4, 24, 12),
                child: Row(
                  mainAxisAlignment: MainAxisAlignment.spaceEvenly,
                  children: [
                    _Tool(
                      label: 'Undo',
                      child: ChunkyIconButton(
                        icon: Icons.undo_rounded,
                        size: 62,
                        color: GameColors.sky,
                        badge: _undos > 0 ? Text('$_undos') : adBadge(),
                        badgeColor: _undos > 0
                            ? GameColors.sun
                            : GameColors.lime,
                        onPressed: _history.isEmpty || _locked ? null : _undo,
                      ),
                    ),
                    _Tool(
                      label: '+1 Tube',
                      child: ChunkyIconButton(
                        icon: Icons.add_rounded,
                        size: 62,
                        color: GameColors.mint,
                        badge: adBadge(),
                        badgeColor: GameColors.lime,
                        onPressed: _extraTubeUsed || _locked ? null : _addTube,
                      ),
                    ),
                    _Tool(
                      label: 'Hint',
                      child: _thinking
                          ? const SizedBox(
                              width: 62,
                              height: 67,
                              child: Center(child: CircularProgressIndicator()),
                            )
                          : ChunkyIconButton(
                              icon: Icons.lightbulb_rounded,
                              size: 62,
                              color: GameColors.sun,
                              badge: hints > 0 ? Text('$hints') : adBadge(),
                              badgeColor: hints > 0
                                  ? GameColors.coral
                                  : GameColors.lime,
                              onPressed: _locked ? null : _useHint,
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
        const SizedBox(height: 6),
        Text(
          label,
          style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w700),
        ),
      ],
    );
  }
}
